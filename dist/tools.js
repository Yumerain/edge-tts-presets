/**
 * Agent tools for Edge TTS: list saved presets, and synthesize text into an
 * mp3 file using a preset (or explicit parameters). Both tools call the same
 * Host engine and preset store as the page's HTTP surface.
 */
import { mkdir, rename, writeFile } from 'node:fs/promises';
import { dirname, extname, isAbsolute, resolve } from 'node:path';
import { normalizeText, resolveParams } from './params.js';
import { synthesizeMp3 } from './engine.js';
import { audioFileName, audioDirOf, recordError, recordSuccess, safeStem, writeAudioFile } from './runtime.js';
function fail(message, code = 'edge-tts-error') {
    const error = new Error(message);
    error.code = code;
    return error;
}
function workingDirectory(host, exec) {
    try {
        const session = exec?.agent?.session;
        const directory = host.workingDirectory?.()?.get?.(session);
        if (typeof directory === 'string' && directory.length > 0)
            return directory;
    }
    catch {
        // Fall through to the process directory.
    }
    return process.cwd();
}
function resolveOutputPath(outputPath, cwd) {
    const target = isAbsolute(outputPath) ? outputPath : resolve(cwd, outputPath);
    return extname(target).length === 0 ? `${target}.mp3` : target;
}
async function writeOutputFile(target, audio) {
    await mkdir(dirname(target), { recursive: true });
    const temporary = `${target}.${process.pid}.${Date.now()}.tmp`;
    await writeFile(temporary, audio);
    await rename(temporary, target);
    return target;
}
function firstParamError(result) {
    if (typeof result !== 'string')
        throw fail(result.message, result.code);
    return result;
}
function presetNames(runtime) {
    const names = runtime.presets.list().map((preset) => `「${preset.name}」`);
    return names.length > 0 ? names.join('、') : '暂无预设';
}
function resolvePreset(runtime, raw) {
    if (typeof raw !== 'string' || raw.trim() === '') {
        throw fail('preset 需要预设名称或 id。', 'bad-preset');
    }
    const preset = runtime.presets.get(raw);
    if (!preset) {
        throw fail(`预设不存在：「${raw}」。可用预设：${presetNames(runtime)}。请先在 Edge TTS 页面创建，或用 edge_tts_list_presets 查看。`, 'preset-not-found');
    }
    return preset;
}
function buildRequest(runtime, args) {
    const preset = args.preset === undefined ? undefined : resolvePreset(runtime, args.preset);
    const base = preset ?? {
        voice: 'zh-CN-XiaoxiaoNeural',
        rate: '+0%',
        volume: '+0%',
        pitch: '+0Hz',
    };
    const merged = resolveParams({
        voice: args.voice ?? base.voice,
        rate: args.rate ?? base.rate,
        volume: args.volume ?? base.volume,
        pitch: args.pitch ?? base.pitch,
    });
    if ('message' in merged)
        throw fail(merged.message, merged.code);
    const text = firstParamError(normalizeText(args.text));
    return {
        request: { text, voice: merged.voice, rate: merged.rate, volume: merged.volume, pitch: merged.pitch },
        ...(preset ? { preset } : {}),
    };
}
export function createEdgeTtsTools(runtime, ready, host = {}) {
    const listPresets = {
        name: 'edge_tts_list_presets',
        description: '列出用户为 Edge TTS 保存的语音预设（每个预设包含音色与语速、音量、音调）。无必填入参；返回预设的 id、名称、音色、参数、备注和更新时间。',
        parameters: {
            type: 'object',
            additionalProperties: false,
            properties: {},
            required: [],
        },
        output: {
            schema: {
                type: 'object',
                properties: {
                    presets: {
                        type: 'array',
                        items: {
                            type: 'object',
                            properties: {
                                id: { type: 'string' },
                                name: { type: 'string' },
                                voice: { type: 'string' },
                                rate: { type: 'string' },
                                volume: { type: 'string' },
                                pitch: { type: 'string' },
                                note: { type: 'string' },
                                updatedAt: { type: 'string' },
                            },
                            additionalProperties: true,
                        },
                    },
                },
                additionalProperties: true,
            },
            render: (_args, value) => [{ type: 'text', text: JSON.stringify(value, null, 2) }],
        },
        timeoutMs: 30000,
        async execute() {
            await ready;
            const presets = runtime.presets.list().map((preset) => ({
                id: preset.id,
                name: preset.name,
                voice: preset.voice,
                rate: preset.rate,
                volume: preset.volume,
                pitch: preset.pitch,
                ...(preset.note ? { note: preset.note } : {}),
                updatedAt: preset.updatedAt,
            }));
            if (presets.length === 0) {
                return { presets, hint: '用户还没有保存任何预设。请在 Edge TTS 页面创建，或直接调用 edge_tts_synthesize 并传入 voice/rate/volume/pitch。' };
            }
            return { presets };
        },
    };
    const synthesize = {
        name: 'edge_tts_synthesize',
        description: '按用户保存的 Edge TTS 预设把文本合成为语音文件，返回可播放的 mp3 路径。传 preset 时使用该预设的音色与语速/音量/音调，显式参数覆盖预设；都不传时使用默认参数（晓晓、+0%/+0%/+0Hz）。文本最长 5000 字符，长文本会自动分块后拼接为一个 mp3。文本会发送到微软 Edge 在线朗读服务，仅供个人使用。',
        parameters: {
            type: 'object',
            additionalProperties: false,
            required: ['text'],
            properties: {
                preset: {
                    type: 'string',
                    description: '预设名称或 id。设置后使用该预设的音色与参数；省略则使用默认参数。可用 edge_tts_list_presets 查看。',
                },
                text: {
                    type: 'string',
                    description: '要合成的文本，最多 5000 字符；长文本会自动分块。',
                },
                voice: {
                    type: 'string',
                    description: '音色 ShortName，例如 "zh-CN-XiaoxiaoNeural"；省略则用预设或默认值。',
                },
                rate: {
                    type: 'string',
                    description: '语速，格式如 "+10%"、"-20%"；范围 -50% ~ +50%。省略则用预设或默认值。',
                },
                volume: {
                    type: 'string',
                    description: '音量，格式如 "+10%"、"-20%"；范围 -50% ~ +50%。省略则用预设或默认值。',
                },
                pitch: {
                    type: 'string',
                    description: '音调，格式如 "+10Hz"、"-20Hz"；范围 -50Hz ~ +50Hz。省略则用预设或默认值。',
                },
                outputPath: {
                    type: 'string',
                    description: '输出 mp3 的路径，可为相对工作区的路径或绝对路径；省略时写入插件数据目录并返回绝对路径。',
                },
            },
        },
        output: {
            schema: {
                type: 'object',
                properties: {
                    path: { type: 'string' },
                    bytes: { type: 'integer' },
                    chars: { type: 'integer' },
                    voice: { type: 'string' },
                    rate: { type: 'string' },
                    volume: { type: 'string' },
                    pitch: { type: 'string' },
                    preset: { type: 'string' },
                },
                additionalProperties: true,
            },
            render: (_args, value) => {
                const result = value;
                const size = typeof result.bytes === 'number' ? `${(result.bytes / 1024).toFixed(1)} KB` : '未知大小';
                const presetLine = result.preset ? `预设：${result.preset}\n` : '';
                return [
                    {
                        type: 'text',
                        text: `已生成语音文件：${result.path ?? ''}\n` +
                            presetLine +
                            `音色：${result.voice ?? ''} · 语速 ${result.rate ?? ''} · 音量 ${result.volume ?? ''} · 音调 ${result.pitch ?? ''}\n` +
                            `字符：${result.chars ?? 0} · 大小：${size}`,
                    },
                ];
            },
        },
        timeoutMs: 180000,
        async execute(rawArgs, exec) {
            await ready;
            const args = (rawArgs ?? {});
            const { request, preset } = buildRequest(runtime, args);
            const cwd = workingDirectory(host, exec);
            try {
                const result = await synthesizeMp3(request, { signal: exec?.signal });
                let output;
                if (typeof args.outputPath === 'string' && args.outputPath.trim() !== '') {
                    output = await writeOutputFile(resolveOutputPath(args.outputPath.trim(), cwd), result.audio);
                }
                else {
                    const fileName = audioFileName(preset?.name ?? safeStem(request.voice));
                    output = await writeAudioFile(audioDirOf(runtime.dataDir), fileName, result.audio);
                }
                recordSuccess(runtime);
                return {
                    path: output,
                    bytes: result.bytes,
                    chars: result.chars,
                    chunks: result.chunks,
                    voice: request.voice,
                    rate: request.rate,
                    volume: request.volume,
                    pitch: request.pitch,
                    ...(preset ? { preset: preset.name } : {}),
                };
            }
            catch (error) {
                if (error?.name !== 'AbortError') {
                    recordError(runtime, error?.code ?? 'tool', error.message);
                }
                throw error;
            }
        },
    };
    return [listPresets, synthesize];
}
