/**
 * Edge Read Aloud synthesis engine (pure TypeScript, no Python, no CLI tools).
 *
 * Implementation choice (a): built in-house on Node builtins only. The plugin
 * does not depend on `msedge-tts` (or any npm package) at runtime.
 *
 * Protocol: WebSocket to the consumer Read Aloud endpoint, `speech.config`
 * first, then one SSML request per text chunk, collecting binary `audio`
 * frames until `turn.end`. Chunks are concatenated into one MP3.
 *
 * Token: Sec-MS-GEC v2 (see `token.ts`). Clock offset is learned from the
 * `Date` header on a 403 handshake and the connection is retried once.
 */
import { randomBytes, randomUUID } from 'node:crypto';
import { EdgeSocket, WsHandshakeError } from './websocket.js';
import { calibrateClock, getClockOffsetMs, secMsGec } from './token.js';
import { chunkText, escapeXml, MAX_TEXT_CHARS } from './params.js';
export const TRUSTED_CLIENT_TOKEN = '6A5AA1D4EAFF4E9FB37E23D68491D6F4';
export const WSS_URL = 'wss://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1';
export const VOICES_URL = `https://speech.platform.bing.com/consumer/speech/synthesize/readaloud/voices/list?trustedclienttoken=${TRUSTED_CLIENT_TOKEN}`;
export const PROTOCOL_VERSION = 'v2';
export const OUTPUT_FORMAT = 'audio-24khz-48kbitrate-mono-mp3';
/** Edge 143 desktop headers: the endpoint rejects requests with other origins. */
const EDGE_HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0',
    Origin: 'chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold',
};
/** Maximum UTF-8 bytes per SSML request (the service truncates larger payloads). */
const CHUNK_BYTES = 2000;
const CONNECTION_TIMEOUT_MS = 15000;
const ACTIVITY_TIMEOUT_MS = 30000;
const JSON_XML_DELIM = '\r\n\r\n';
const AUDIO_PATH = 'Path:audio';
export class TtsError extends Error {
    code;
    constructor(code, message) {
        super(message);
        this.name = 'TtsError';
        this.code = code;
    }
}
function requestId() {
    return Array.from(randomBytes(16), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
function synthesisUrl() {
    const query = new URLSearchParams({
        TrustedClientToken: TRUSTED_CLIENT_TOKEN,
        'Sec-MS-GEC': secMsGec(TRUSTED_CLIENT_TOKEN, Date.now(), getClockOffsetMs()),
        'Sec-MS-GEC-Version': '2-143.0.3650.96',
        ConnectionId: randomUUID(),
    });
    return `${WSS_URL}?${query.toString()}`;
}
/** Edge's own SSML template. Text is XML-escaped before it enters the prosody element. */
export function buildSsml(text, params) {
    return (`<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='en-US'>` +
        `<voice name='${escapeXml(params.voice)}'>` +
        `<prosody pitch='${params.pitch}' rate='${params.rate}' volume='${params.volume}'>` +
        `${escapeXml(text)}` +
        '</prosody></voice></speak>');
}
const SPEECH_CONFIG = `Content-Type:application/json; charset=utf-8\r\nPath:speech.config${JSON_XML_DELIM}` +
    JSON.stringify({
        context: {
            synthesis: {
                audio: {
                    metadataoptions: { sentenceBoundaryEnabled: 'false', wordBoundaryEnabled: 'false' },
                    outputFormat: OUTPUT_FORMAT,
                },
            },
        },
    });
function ssmlMessage(id, ssml) {
    return `X-RequestId:${id}\r\nContent-Type:application/ssml+xml\r\nPath:ssml${JSON_XML_DELIM}${ssml}`;
}
function abortError() {
    const error = new Error('合成已取消');
    error.name = 'AbortError';
    return error;
}
function describeHandshakeError(error, retriedClock) {
    if (error.statusCode === 403) {
        const hint = retriedClock
            ? '已根据响应头 Date 校准时钟并重试一次，仍被拒绝。请检查系统时间是否准确（误差需小于 5 分钟）后重试。'
            : '系统时钟可能偏差超过 5 分钟，且无法从响应头校准时间。请校准系统时间后重试。';
        return new TtsError('http-403', `微软语音服务拒绝握手（HTTP 403）。${hint}`);
    }
    if (error.statusCode === 401 || error.statusCode === 404) {
        return new TtsError('http-status', `微软语音服务接口不可用（HTTP ${error.statusCode}），可能服务地址或令牌已变更。`);
    }
    if (error.statusCode !== undefined) {
        return new TtsError('http-status', `微软语音服务握手失败（HTTP ${error.statusCode}）。`);
    }
    const detail = String(error.message ?? error);
    if (/ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ECONNRESET|ETIMEDOUT|socket hang up/iu.test(detail)) {
        return new TtsError('network', `无法连接微软语音服务（网络不可用或 DNS 失败）：${detail}。请检查网络后重试。`);
    }
    return new TtsError('connection', `无法建立语音合成连接：${detail}`);
}
function describeSocketError(error) {
    const detail = String(error?.message ?? error);
    const code = error?.code ?? '';
    if (/ECONNRESET|ETIMEDOUT|EPIPE|ECONNREFUSED|ENOTFOUND|EAI_AGAIN|socket hang up/iu.test(`${code} ${detail}`)) {
        return new TtsError('network', `与微软语音服务的连接中断（${detail}）。请检查网络或代理后重试。`);
    }
    return new TtsError('socket', `语音连接出错：${detail}`);
}
async function synthesizeOnce(request, options) {
    const activityTimeoutMs = options.activityTimeoutMs ?? ACTIVITY_TIMEOUT_MS;
    const chunks = chunkText(request.text, CHUNK_BYTES);
    const ws = new EdgeSocket(synthesisUrl(), EDGE_HEADERS);
    let pending = null;
    let abortReason = null;
    let closed = false;
    const settlePending = (error) => {
        if (!pending)
            return;
        const current = pending;
        pending = null;
        clearTimeout(current.timer);
        current.reject(error);
    };
    ws.onMessage((message) => {
        // Binary frames start with a 2-byte big-endian header length, then the
        // header (ending with `Path:audio\r\n`), then MP3 bytes. Text frames are
        // header lines followed by a blank line and a JSON body.
        let header;
        let audioStart = -1;
        if (message.binary) {
            if (message.data.length < 2)
                return;
            const headerLength = message.data.readUInt16BE(0);
            const headerEnd = Math.min(message.data.length, 2 + headerLength);
            header = message.data.subarray(2, headerEnd);
            audioStart = 2 + headerLength;
        }
        else {
            const headerEnd = message.data.indexOf(JSON_XML_DELIM);
            header =
                headerEnd >= 0
                    ? message.data.subarray(0, headerEnd)
                    : message.data.subarray(0, Math.min(512, message.data.length));
        }
        const idMatch = /X-RequestId:\s*([^\r\n]+)/u.exec(header.toString('utf8'));
        const id = idMatch?.[1]?.trim();
        if (pending && id && id === pending.id) {
            if (pending.timer)
                clearTimeout(pending.timer);
            pending.timer = setTimeout(() => {
                settlePending(new TtsError('timeout', `语音合成超时：${activityTimeoutMs / 1000} 秒内没有收到音频数据。请检查网络后重试。`));
                ws.destroy();
            }, activityTimeoutMs);
            if (message.binary && header.includes(AUDIO_PATH) && audioStart >= 0 && audioStart < message.data.length) {
                const audio = message.data.subarray(audioStart);
                if (audio.length > 0)
                    pending.chunks.push(audio);
                return;
            }
            if (!message.binary && header.includes('Path:turn.end')) {
                const current = pending;
                pending = null;
                clearTimeout(current.timer);
                current.resolve();
                return;
            }
            if (!message.binary && (header.includes('Path:turn.start') || header.includes('Path:response') || header.includes('Path:audio.metadata'))) {
                return;
            }
        }
    });
    ws.onError((error) => {
        settlePending(describeSocketError(error));
    });
    ws.onClose(() => {
        closed = true;
        if (abortReason) {
            settlePending(abortReason);
            return;
        }
        if (pending) {
            settlePending(new TtsError('truncated', '语音连接在合成完成前关闭，音频可能不完整。请重试。'));
        }
    });
    const onAbort = () => {
        abortReason = abortError();
        settlePending(abortReason);
        ws.destroy();
    };
    options.signal?.addEventListener('abort', onAbort, { once: true });
    try {
        await ws.connect(CONNECTION_TIMEOUT_MS);
        if (options.signal?.aborted)
            throw abortError();
        ws.sendText(SPEECH_CONFIG);
        const output = [];
        for (const chunk of chunks) {
            if (options.signal?.aborted)
                throw abortError();
            const id = requestId();
            const turn = {
                id,
                chunks: [],
                resolve: () => undefined,
                reject: () => undefined,
                timer: null,
            };
            const turnDone = new Promise((resolve, reject) => {
                turn.resolve = resolve;
                turn.reject = reject;
            });
            pending = turn;
            turn.timer = setTimeout(() => {
                settlePending(new TtsError('timeout', `语音合成超时：${activityTimeoutMs / 1000} 秒内没有收到音频数据。请检查网络后重试。`));
                ws.destroy();
            }, activityTimeoutMs);
            ws.sendText(ssmlMessage(id, buildSsml(chunk, request)));
            try {
                await turnDone;
            }
            catch (error) {
                if (options.signal?.aborted)
                    throw abortError();
                throw error;
            }
            output.push(...turn.chunks);
        }
        const audio = Buffer.concat(output);
        if (audio.length === 0) {
            throw new TtsError('no-audio', '微软语音服务未返回音频数据（可能是文本为空或音色不可用）。请更换音色或缩短文本后重试。');
        }
        return audio;
    }
    finally {
        options.signal?.removeEventListener('abort', onAbort);
        if (!closed)
            ws.close();
    }
}
/**
 * Synthesize text to one MP3 buffer. Opens one WebSocket per call, sends every
 * chunk sequentially, and closes the connection when finished or on cancel.
 * A 403 handshake is retried once after calibrating the clock from `Date`.
 */
export async function synthesizeMp3(request, options = {}) {
    if (Array.from(request.text).length > MAX_TEXT_CHARS) {
        throw new TtsError('text-too-long', `文本超长：单次上限 ${MAX_TEXT_CHARS} 字符。`);
    }
    // One clock-calibration retry (403) and one network-drop retry are allowed;
    // a third failure is reported. Timeouts and aborts are never retried.
    let audio = null;
    let lastError = null;
    let clockRetried = false;
    let networkRetried = false;
    for (let attempt = 0; attempt < 3 && audio === null; attempt += 1) {
        try {
            audio = await synthesizeOnce(request, options);
        }
        catch (error) {
            if (options.signal?.aborted)
                throw abortError();
            lastError = error;
            if (error instanceof WsHandshakeError) {
                if (error.statusCode === 403 && !clockRetried && calibrateClock(error.headers?.date)) {
                    clockRetried = true;
                    continue;
                }
                throw describeHandshakeError(error, clockRetried);
            }
            if (error instanceof TtsError) {
                if (error.code === 'network' && !networkRetried) {
                    networkRetried = true;
                    continue;
                }
                throw error;
            }
            throw new TtsError('unknown', `语音合成失败：${error?.message ?? String(error)}`);
        }
    }
    if (audio === null)
        throw lastError instanceof Error ? lastError : new TtsError('unknown', '语音合成失败');
    return {
        audio,
        bytes: audio.length,
        chars: Array.from(request.text).length,
        chunks: chunkText(request.text, CHUNK_BYTES).length,
    };
}
