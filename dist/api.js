/**
 * Authenticated HTTP surface for the Edge TTS page: presets, voices,
 * preview synthesis, self-check, and audio delivery. The browser never talks
 * to Microsoft directly; all network work happens in the Host.
 */
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { normalizeText, resolveParams } from './params.js';
import { PresetError } from './presets.js';
import { PROTOCOL_VERSION, TtsError, synthesizeMp3 } from './engine.js';
import { audioFileName, pruneAudio, recordError, recordSuccess, writeAudioFile, stampOf } from './runtime.js';
import { filterVoices, voiceFacets } from './voices.js';
export const API_PREFIX = '/edge-tts';
const MAX_BODY_BYTES = 512 * 1024;
const SELF_CHECK_TEXT = '你好，这是 Edge TTS 自检。';
class ApiError extends Error {
    status;
    code;
    constructor(status, code, message) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
        this.code = code;
    }
}
function sendJson(res, status, value) {
    if (res.headersSent || res.destroyed)
        return;
    const body = Buffer.from(JSON.stringify(value));
    res.writeHead(status, {
        'content-type': 'application/json; charset=utf-8',
        'content-length': String(body.length),
        'cache-control': 'no-store',
    });
    res.end(body);
}
function sendError(res, error) {
    if (res.headersSent || res.destroyed)
        return;
    if (error instanceof ApiError) {
        sendJson(res, error.status, { error: error.code, message: error.message });
        return;
    }
    if (error instanceof PresetError) {
        const status = error.code === 'not-found' ? 404 : error.code === 'duplicate-name' ? 409 : 400;
        sendJson(res, status, { error: error.code, message: error.message });
        return;
    }
    if (error instanceof TtsError) {
        const status = error.code === 'timeout' ? 504 : error.code === 'aborted' ? 499 : 502;
        sendJson(res, status, { error: error.code, message: error.message });
        return;
    }
    const name = error?.name;
    if (name === 'AbortError') {
        sendJson(res, 499, { error: 'aborted', message: '合成已取消' });
        return;
    }
    sendJson(res, 500, { error: 'internal', message: error?.message ?? String(error) });
}
function readJsonBody(req) {
    return new Promise((resolve, reject) => {
        let total = 0;
        const chunks = [];
        req.on('data', (chunk) => {
            total += chunk.length;
            if (total > MAX_BODY_BYTES) {
                reject(new ApiError(413, 'body-too-large', '请求体过大'));
                req.destroy();
                return;
            }
            chunks.push(chunk);
        });
        req.on('end', () => {
            if (chunks.length === 0) {
                resolve({});
                return;
            }
            try {
                resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
            }
            catch {
                reject(new ApiError(400, 'bad-json', '请求体不是合法 JSON'));
            }
        });
        req.on('error', reject);
    });
}
function requireParamError(result) {
    if (typeof result !== 'string')
        throw new ApiError(400, result.code, result.message);
    return result;
}
function isAbort(error) {
    const name = error?.name;
    const code = error?.code;
    return name === 'AbortError' || code === 'aborted';
}
function disposition(fileName) {
    const ascii = fileName.replace(/[^\x20-\x7e]/gu, '_').replace(/"/gu, '_');
    return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(fileName)}`;
}
export function createEdgeApi(runtime, ready) {
    let active = null;
    function acquire(kind) {
        if (active) {
            throw new ApiError(409, 'busy', '正在合成中，请等待当前试听结束（或先取消）。');
        }
        active = { kind, controller: new AbortController(), startedAt: Date.now() };
        return active;
    }
    function release(target) {
        if (active === target)
            active = null;
    }
    async function status() {
        const voiceSnapshot = runtime.voices.current();
        const lastError = runtime.state.lastError;
        const available = lastError === null ||
            (runtime.state.lastSuccessAt !== null && runtime.state.lastSuccessAt > lastError.at);
        return {
            ok: true,
            state: available ? 'ready' : 'unavailable',
            protocol: PROTOCOL_VERSION,
            protocolDetail: '2-143.0.3650.96',
            engine: 'Edge Read Aloud（微软在线朗读服务）',
            lastError,
            lastSuccessAt: runtime.state.lastSuccessAt,
            lastSelfCheck: runtime.state.lastSelfCheck,
            presetCount: runtime.presets.list().length,
            voices: voiceSnapshot
                ? {
                    count: voiceSnapshot.voices.length,
                    fetchedAt: new Date(voiceSnapshot.fetchedAt).toISOString(),
                    source: voiceSnapshot.source,
                }
                : null,
            presetFileReadFailure: runtime.presets.readFailure,
        };
    }
    async function listVoices(url) {
        const force = url.searchParams.get('refresh') === '1';
        const langRaw = (url.searchParams.get('lang') ?? '').trim();
        const regionRaw = (url.searchParams.get('region') ?? '').trim();
        let lang = /^[A-Za-z]{2,3}$/u.test(langRaw) ? langRaw.toLowerCase() : '';
        let region = /^[A-Za-z]{2}$/u.test(regionRaw) ? regionRaw.toUpperCase() : '';
        if (!lang)
            region = '';
        const snapshot = await runtime.voices.get(force);
        const facets = voiceFacets(snapshot.voices);
        let filtered = filterVoices(snapshot.voices, lang, region);
        let fallback = false;
        // An environment language the catalogue does not offer (or an unknown
        // region) must not leave the picker empty: keep the language when it has
        // voices, otherwise fall back to the default zh-CN, then zh, then all.
        if (filtered.length === 0 && (lang !== '' || region !== '')) {
            fallback = true;
            const candidates = [];
            if (lang) {
                candidates.push({ lang, region: '' });
                for (const entry of facets.regions) {
                    if (entry.language === lang)
                        candidates.push({ lang, region: entry.region });
                }
            }
            candidates.push({ lang: 'zh', region: 'CN' }, { lang: 'zh', region: '' });
            const firstLanguage = facets.languages[0];
            if (firstLanguage) {
                const firstRegion = facets.regions.find((entry) => entry.language === firstLanguage.code);
                candidates.push({ lang: firstLanguage.code, region: firstRegion?.region ?? '' });
            }
            for (const candidate of candidates) {
                const match = filterVoices(snapshot.voices, candidate.lang, candidate.region);
                if (match.length > 0) {
                    lang = candidate.lang;
                    region = candidate.region;
                    filtered = match;
                    break;
                }
            }
            if (filtered.length === 0) {
                lang = '';
                region = '';
                filtered = snapshot.voices;
            }
        }
        return {
            ok: true,
            voices: filtered,
            total: snapshot.voices.length,
            filter: { lang, region, fallback },
            facets,
            fetchedAt: snapshot.fetchedAt > 0 ? new Date(snapshot.fetchedAt).toISOString() : null,
            source: snapshot.source,
            message: snapshot.error ?? null,
        };
    }
    async function preview(req, res) {
        const body = (await readJsonBody(req));
        const params = resolveParams({
            voice: body.voice,
            rate: body.rate,
            volume: body.volume,
            pitch: body.pitch,
        });
        if ('message' in params)
            throw new ApiError(400, params.code, params.message);
        const text = requireParamError(normalizeText(body.text));
        const job = acquire('preview');
        res.on('close', () => {
            if (!res.writableFinished)
                job.controller.abort();
        });
        try {
            const result = await synthesizeMp3({ text, voice: params.voice, rate: params.rate, volume: params.volume, pitch: params.pitch }, { signal: job.controller.signal });
            const stem = typeof body.presetName === 'string' && body.presetName.trim() !== '' ? body.presetName : params.voice;
            const fileName = audioFileName(stem);
            await writeAudioFile(runtime.audioDir, fileName, result.audio);
            void pruneAudio(runtime.audioDir);
            recordSuccess(runtime);
            sendJson(res, 200, {
                ok: true,
                file: fileName,
                url: `${API_PREFIX}/api/audio?name=${encodeURIComponent(fileName)}`,
                downloadUrl: `${API_PREFIX}/api/audio?name=${encodeURIComponent(fileName)}&download=1`,
                bytes: result.bytes,
                chars: result.chars,
                chunks: result.chunks,
                voice: params.voice,
                rate: params.rate,
                volume: params.volume,
                pitch: params.pitch,
            });
        }
        catch (error) {
            if (!isAbort(error)) {
                recordError(runtime, error?.code ?? 'preview', error.message);
            }
            throw error;
        }
        finally {
            release(job);
        }
    }
    async function selfCheck() {
        if (active)
            throw new ApiError(409, 'busy', '正在合成中，请等待当前试听结束（或先取消）。');
        const job = acquire('selfcheck');
        const startedAt = Date.now();
        try {
            const params = resolveParams({ voice: 'zh-CN-XiaoxiaoNeural', rate: '+0%', volume: '+0%', pitch: '+0Hz' });
            if ('message' in params)
                throw new ApiError(400, params.code, params.message);
            const result = await synthesizeMp3({ text: SELF_CHECK_TEXT, voice: params.voice, rate: params.rate, volume: params.volume, pitch: params.pitch }, { signal: job.controller.signal });
            if (result.audio.length === 0)
                throw new TtsError('no-audio', '自检失败：服务没有返回音频数据。');
            const ms = Date.now() - startedAt;
            runtime.state.lastSelfCheck = {
                at: new Date().toISOString(),
                ok: true,
                bytes: result.bytes,
                ms,
            };
            recordSuccess(runtime);
            return;
        }
        catch (error) {
            runtime.state.lastSelfCheck = {
                at: new Date().toISOString(),
                ok: false,
                message: error.message,
            };
            if (!isAbort(error)) {
                recordError(runtime, error?.code ?? 'selfcheck', error.message);
            }
            throw error;
        }
        finally {
            release(job);
        }
    }
    async function sendAudio(req, res, url) {
        const requested = url.searchParams.get('name') ?? '';
        if (requested.length === 0 || basename(requested) !== requested || !/^edge-tts-.+\.mp3$/u.test(requested)) {
            throw new ApiError(400, 'bad-file', '音频文件名无效');
        }
        const target = join(runtime.audioDir, requested);
        let info;
        try {
            info = await stat(target);
        }
        catch {
            throw new ApiError(404, 'not-found', '音频文件不存在或已被清理');
        }
        if (!info.isFile())
            throw new ApiError(404, 'not-found', '音频文件不存在');
        const download = url.searchParams.get('download') === '1';
        const headers = {
            'content-type': 'audio/mpeg',
            'content-length': String(info.size),
            'cache-control': 'no-store',
            'x-content-type-options': 'nosniff',
        };
        if (download)
            headers['content-disposition'] = disposition(requested);
        if (req.method === 'HEAD') {
            res.writeHead(200, headers);
            res.end();
            return;
        }
        res.writeHead(200, headers);
        createReadStream(target).pipe(res);
    }
    async function route(req, res) {
        await ready;
        const url = new URL(req.url ?? '/', 'http://edge-tts.invalid');
        if (!url.pathname.startsWith(`${API_PREFIX}/api/`)) {
            throw new ApiError(404, 'not-found', '未知接口');
        }
        const segments = url.pathname
            .slice(`${API_PREFIX}/api/`.length)
            .split('/')
            .filter((segment) => segment.length > 0);
        const method = req.method ?? 'GET';
        if (method === 'GET' || method === 'HEAD') {
            if (segments.length === 1 && segments[0] === 'status') {
                sendJson(res, 200, await status());
                return;
            }
            if (segments.length === 1 && segments[0] === 'presets') {
                sendJson(res, 200, { ok: true, presets: runtime.presets.list() });
                return;
            }
            if (segments.length === 2 && segments[0] === 'presets' && segments[1] === 'export') {
                const exportedAt = new Date().toISOString();
                const document = {
                    version: 1,
                    kind: 'edge-tts-presets',
                    exportedAt,
                    presets: runtime.presets.list(),
                };
                const body = Buffer.from(`${JSON.stringify(document, null, 2)}\n`);
                res.writeHead(200, {
                    'content-type': 'application/json; charset=utf-8',
                    'content-length': String(body.length),
                    'content-disposition': disposition(`edge-tts-presets-${stampOf()}.json`),
                    'cache-control': 'no-store',
                });
                res.end(body);
                return;
            }
            if (segments.length === 1 && segments[0] === 'voices') {
                sendJson(res, 200, await listVoices(url));
                return;
            }
            if (segments.length === 1 && segments[0] === 'audio') {
                await sendAudio(req, res, url);
                return;
            }
        }
        if (method === 'POST') {
            if (segments.length === 1 && segments[0] === 'preview') {
                await preview(req, res);
                return;
            }
            if (segments.length === 1 && segments[0] === 'selfcheck') {
                await selfCheck();
                const record = runtime.state.lastSelfCheck;
                sendJson(res, 200, { ok: true, ...record });
                return;
            }
            if (segments.length === 1 && segments[0] === 'presets') {
                const body = (await readJsonBody(req));
                const input = body.preset && typeof body.preset === 'object' ? body.preset : body;
                if (body.overwrite === true) {
                    const preset = await runtime.presets.overwriteByName(String(input.name ?? ''), input);
                    sendJson(res, 200, { ok: true, preset });
                    return;
                }
                const preset = await runtime.presets.create(input);
                sendJson(res, 200, { ok: true, preset });
                return;
            }
            if (segments.length === 2 && segments[0] === 'presets' && segments[1] === 'import') {
                const body = (await readJsonBody(req));
                const list = Array.isArray(body.presets)
                    ? body.presets
                    : Array.isArray(body)
                        ? body
                        : typeof body === 'object' && body !== null && Array.isArray(body.presets)
                            ? body.presets
                            : undefined;
                if (list === undefined)
                    throw new ApiError(400, 'bad-import', '导入文件需要包含 presets 数组');
                const result = await runtime.presets.import(list);
                sendJson(res, 200, { ok: true, ...result });
                return;
            }
        }
        if (method === 'DELETE') {
            if (segments.length === 1 && segments[0] === 'preview') {
                if (active) {
                    active.controller.abort();
                    sendJson(res, 200, { ok: true, canceled: true });
                }
                else {
                    sendJson(res, 200, { ok: true, canceled: false });
                }
                return;
            }
            if (segments.length === 2 && segments[0] === 'presets') {
                const preset = await runtime.presets.remove(segments[1]);
                sendJson(res, 200, { ok: true, preset });
                return;
            }
        }
        if (method === 'PUT' && segments.length === 2 && segments[0] === 'presets') {
            const body = (await readJsonBody(req));
            const preset = await runtime.presets.update(segments[1], body);
            sendJson(res, 200, { ok: true, preset });
            return;
        }
        throw new ApiError(404, 'not-found', '未知接口');
    }
    async function handle(req, res) {
        try {
            await route(req, res);
        }
        catch (error) {
            sendError(res, error);
        }
    }
    return {
        handle,
        dispose: () => {
            active?.controller.abort();
            active = null;
        },
    };
}
export { ApiError };
