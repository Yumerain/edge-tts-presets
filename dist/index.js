/**
 * Host half of the Edge TTS voice-preset bundle.
 *
 * Owns the preset store, the voice catalogue cache, the Read Aloud synthesis
 * engine, the authenticated page API, and the two agent tools. No background
 * process: a WebSocket lives only for the duration of one synthesis.
 */
import { mkdir } from 'node:fs/promises';
import { PresetStore } from './presets.js';
import { VoiceCache } from './voices.js';
import { audioDirOf, pruneAudio, resolveDataDir } from './runtime.js';
import { API_PREFIX, createEdgeApi } from './api.js';
import { createEdgeTtsTools } from './tools.js';
export const name = 'edge-tts';
export const inject = ['tools'];
export function apply(ctx, config = {}) {
    const dataDir = resolveDataDir();
    const audioDir = audioDirOf(dataDir);
    const presets = new PresetStore(dataDir);
    const voices = new VoiceCache(dataDir);
    const runtime = {
        dataDir,
        audioDir,
        presets,
        voices,
        logger: ctx.logger,
        state: { lastError: null, lastSuccessAt: null, lastSelfCheck: null },
    };
    // Initialization resolves `ready` even on failure so requests answer with a
    // readable error instead of hanging; failures are logged and reported by the
    // page's status line.
    const ready = (async () => {
        try {
            await mkdir(audioDir, { recursive: true });
            await presets.load();
            await voices.load();
            await pruneAudio(audioDir);
            ctx.logger?.info?.(`edge-tts ready (data: ${dataDir}, presets: ${presets.list().length})`);
        }
        catch (error) {
            ctx.logger?.warn?.(`edge-tts initialization failed: ${error?.message ?? String(error)}`);
        }
    })();
    // Agent tools: registered on the plugin context so unloading removes them.
    ctx.effect(() => {
        const disposers = createEdgeTtsTools(runtime, ready, {
            workingDirectory: () => ctx.get('workingDirectory'),
        }).map((tool) => ctx.tools.register(tool));
        return () => {
            for (const dispose of disposers)
                dispose();
        };
    }, 'edge-tts: agent tools');
    // Authenticated page API on the GUI web server.
    ctx.inject(['webServer'], (webCtx) => {
        const api = createEdgeApi(runtime, ready);
        webCtx.effect(() => webCtx.webServer.register({
            kind: 'prefix',
            path: API_PREFIX,
            auth: 'required',
            handler: (req, res) => {
                void api.handle(req, res);
            },
        }), 'edge-tts: http api');
        webCtx.effect(() => () => api.dispose(), 'edge-tts: abort synthesis on unload');
    });
}
