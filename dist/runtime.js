/** Filesystem layout and shared runtime state for the plugin. */
import { homedir } from 'node:os';
import { join } from 'node:path';
import { mkdir, readdir, rename, stat, unlink, writeFile } from 'node:fs/promises';
/** `$DSH_HOME/storages/edge-tts` — the same convention DSH uses for local stores. */
export function resolveDataDir() {
    const home = process.env.DSH_HOME || join(homedir(), '.dsh');
    return join(home, 'storages', 'edge-tts');
}
export function audioDirOf(dataDir) {
    return join(dataDir, 'audio');
}
function pad(value) {
    return String(value).padStart(2, '0');
}
/** Local `YYYYMMDD-HHmmss` stamp used in generated file names. */
export function stampOf(date = new Date()) {
    return (`${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}` +
        `-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`);
}
/** Keep letters, digits, dash, underscore and CJK; collapse everything else. */
export function safeStem(raw) {
    const stem = raw
        .normalize('NFKC')
        .replace(/[^\w\u4e00-\u9fff-]+/gu, '-')
        .replace(/-+/gu, '-')
        .replace(/^-|-$/gu, '')
        .slice(0, 40);
    return stem.length > 0 ? stem : 'preset';
}
/** Generated audio names carry the preset name and a timestamp so nothing is overwritten. */
export function audioFileName(stem, date = new Date()) {
    const random = Math.random().toString(16).slice(2, 6);
    return `edge-tts-${safeStem(stem)}-${stampOf(date)}-${random}.mp3`;
}
/** Write a finished mp3 into the plugin audio directory; returns the absolute path. */
export async function writeAudioFile(audioDir, fileName, audio) {
    await mkdir(audioDir, { recursive: true });
    const temporary = join(audioDir, `.${fileName}.tmp`);
    await writeFile(temporary, audio);
    const target = join(audioDir, fileName);
    await rename(temporary, target);
    return target;
}
/** Best-effort cleanup of old preview files so the data directory does not grow unbounded. */
export async function pruneAudio(audioDir, olderThanMs = 24 * 60 * 60 * 1000, keep = 40) {
    try {
        const names = await readdir(audioDir);
        const files = await Promise.all(names
            .filter((name) => name.startsWith('edge-tts-') && name.endsWith('.mp3'))
            .map(async (name) => {
            try {
                const info = await stat(join(audioDir, name));
                return { name, mtime: info.mtimeMs };
            }
            catch {
                return null;
            }
        }));
        const present = files.filter((file) => file !== null);
        present.sort((a, b) => a.mtime - b.mtime);
        const cutoff = Date.now() - olderThanMs;
        const removable = present.filter((file, index) => file.mtime < cutoff && index < present.length - keep);
        await Promise.all(removable.map((file) => unlink(join(audioDir, file.name)).catch(() => undefined)));
    }
    catch {
        // Pruning never fails the synthesis.
    }
}
/** Record a failure for the engine status line and keep it in the log. */
export function recordError(runtime, code, message) {
    runtime.state.lastError = { code, message, at: new Date().toISOString() };
    runtime.logger?.warn?.(`edge-tts: ${code}: ${message}`);
}
export function recordSuccess(runtime) {
    runtime.state.lastSuccessAt = new Date().toISOString();
}
