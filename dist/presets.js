/**
 * Preset persistence: one JSON document in the plugin's data directory.
 * Writes are atomic (temp file + rename) and serialized so overlapping UI
 * requests cannot interleave partial documents.
 */
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { normalizeVoice, resolveParams } from './params.js';
export class PresetError extends Error {
    code;
    constructor(code, message) {
        super(message);
        this.name = 'PresetError';
        this.code = code;
    }
}
const NAME_LIMIT = 60;
const NOTE_LIMIT = 200;
function now() {
    return new Date().toISOString();
}
function sanitizeName(raw) {
    if (typeof raw !== 'string')
        return new PresetError('bad-name', '预设名称需要一个字符串');
    const name = raw.trim().replace(/[\r\n\t]/gu, ' ');
    if (name.length === 0)
        return new PresetError('bad-name', '预设名称不能为空');
    if (Array.from(name).length > NAME_LIMIT) {
        return new PresetError('bad-name', `预设名称最多 ${NAME_LIMIT} 个字符`);
    }
    return name;
}
function sanitizeNote(raw) {
    if (raw === undefined || raw === null || raw === '')
        return undefined;
    if (typeof raw !== 'string')
        return new PresetError('bad-note', '备注需要一个字符串');
    const note = raw.trim();
    if (Array.from(note).length > NOTE_LIMIT) {
        return new PresetError('bad-note', `备注最多 ${NOTE_LIMIT} 个字符`);
    }
    return note.length > 0 ? note : undefined;
}
/** Normalize one complete preset from request data; throws `PresetError` on bad input. */
export function buildPreset(input, base) {
    const name = sanitizeName(input.name ?? base?.name);
    if (name instanceof PresetError)
        throw name;
    const params = resolveParams({
        voice: input.voice ?? base?.voice,
        rate: input.rate ?? base?.rate,
        volume: input.volume ?? base?.volume,
        pitch: input.pitch ?? base?.pitch,
    });
    if ('message' in params)
        throw new PresetError(params.code, params.message);
    const note = sanitizeNote(input.note ?? base?.note);
    if (note instanceof PresetError)
        throw note;
    const stamp = now();
    return {
        id: base?.id ?? randomUUID(),
        name,
        voice: params.voice,
        rate: params.rate,
        volume: params.volume,
        pitch: params.pitch,
        ...(note ? { note } : {}),
        createdAt: base?.createdAt ?? stamp,
        updatedAt: stamp,
    };
}
function looksLikePreset(value) {
    if (typeof value !== 'object' || value === null)
        return false;
    const record = value;
    return typeof record.id === 'string' && typeof record.name === 'string' && typeof record.voice === 'string';
}
export class PresetStore {
    file;
    presets = [];
    loadFailure = null;
    writeQueue = Promise.resolve();
    constructor(dataDir) {
        this.file = join(dataDir, 'presets.json');
    }
    async load() {
        try {
            const raw = await readFile(this.file, 'utf8');
            const parsed = JSON.parse(raw);
            const list = Array.isArray(parsed)
                ? parsed
                : typeof parsed === 'object' && parsed !== null && Array.isArray(parsed.presets)
                    ? parsed.presets
                    : [];
            this.presets = list
                .filter(looksLikePreset)
                .map((preset) => ({
                id: preset.id,
                name: preset.name,
                voice: preset.voice,
                rate: String(preset.rate ?? '+0%'),
                volume: String(preset.volume ?? '+0%'),
                pitch: String(preset.pitch ?? '+0Hz'),
                ...(typeof preset.note === 'string' && preset.note.length > 0 ? { note: preset.note } : {}),
                createdAt: typeof preset.createdAt === 'string' ? preset.createdAt : now(),
                updatedAt: typeof preset.updatedAt === 'string' ? preset.updatedAt : now(),
            }));
            this.loadFailure = null;
        }
        catch (error) {
            const code = error?.code;
            if (code !== 'ENOENT') {
                this.loadFailure = `预设文件读取失败（${error.message}），本次以空列表启动`;
            }
            this.presets = [];
        }
    }
    get readFailure() {
        return this.loadFailure;
    }
    list() {
        return this.presets.map((preset) => ({ ...preset }));
    }
    get(idOrName) {
        const needle = idOrName.trim();
        const byId = this.presets.find((preset) => preset.id === needle);
        if (byId)
            return { ...byId };
        const lower = needle.toLowerCase();
        const byName = this.presets.find((preset) => preset.name.toLowerCase() === lower);
        return byName ? { ...byName } : undefined;
    }
    conflict(name, ignoreId) {
        const lower = name.toLowerCase();
        return this.presets.find((preset) => preset.id !== ignoreId && preset.name.toLowerCase() === lower);
    }
    async create(input) {
        const preset = buildPreset(input);
        const existing = this.conflict(preset.name);
        if (existing) {
            throw new PresetError('duplicate-name', `预设名称「${preset.name}」已存在。请改名，或覆盖已有预设（id: ${existing.id}）。`);
        }
        this.presets = [...this.presets, preset];
        await this.persist();
        return { ...preset };
    }
    async update(id, input) {
        const index = this.presets.findIndex((preset) => preset.id === id);
        if (index < 0)
            throw new PresetError('not-found', `预设不存在（id: ${id}）`);
        const base = this.presets[index];
        const next = buildPreset(input, base);
        const existing = this.conflict(next.name, id);
        if (existing) {
            throw new PresetError('duplicate-name', `预设名称「${next.name}」已被另一个预设使用（id: ${existing.id}）。请改名。`);
        }
        this.presets = [...this.presets.slice(0, index), next, ...this.presets.slice(index + 1)];
        await this.persist();
        return { ...next };
    }
    /** Overwrite an existing preset selected by name (the UI's "覆盖" path). */
    async overwriteByName(name, input) {
        const existing = this.get(name);
        if (!existing)
            throw new PresetError('not-found', `预设「${name}」不存在`);
        return this.update(existing.id, { ...input, name: existing.name });
    }
    async remove(id) {
        const preset = this.presets.find((item) => item.id === id);
        if (!preset)
            throw new PresetError('not-found', `预设不存在（id: ${id}）`);
        this.presets = this.presets.filter((item) => item.id !== id);
        await this.persist();
        return { ...preset };
    }
    /**
     * Merge imported presets: an id match replaces, a name match is renamed
     * (`name (2)`) so the import never silently destroys a saved preset.
     */
    async import(list) {
        if (!Array.isArray(list))
            throw new PresetError('bad-import', '导入文件需要是一个预设数组，例如导出的 JSON');
        let imported = 0;
        let renamed = 0;
        let skipped = 0;
        const next = [...this.presets];
        for (const item of list) {
            try {
                if (typeof item !== 'object' || item === null)
                    throw new PresetError('bad-import', '条目不是对象');
                const incoming = item;
                const candidate = buildPreset({
                    name: incoming.name,
                    voice: incoming.voice,
                    rate: incoming.rate,
                    volume: incoming.volume,
                    pitch: incoming.pitch,
                    note: incoming.note,
                });
                const byId = typeof incoming.id === 'string' ? next.findIndex((preset) => preset.id === incoming.id) : -1;
                if (byId >= 0) {
                    const replaced = { ...candidate, id: next[byId].id, createdAt: next[byId].createdAt };
                    next[byId] = replaced;
                    imported += 1;
                    continue;
                }
                let uniqueName = candidate.name;
                if (next.some((preset) => preset.name.toLowerCase() === uniqueName.toLowerCase())) {
                    let suffix = 2;
                    while (next.some((preset) => preset.name.toLowerCase() === `${candidate.name} (${suffix})`.toLowerCase()))
                        suffix += 1;
                    uniqueName = `${candidate.name} (${suffix})`;
                    renamed += 1;
                }
                next.push({ ...candidate, name: uniqueName });
                imported += 1;
            }
            catch {
                skipped += 1;
            }
        }
        this.presets = next;
        await this.persist();
        return { imported, renamed, skipped };
    }
    persist() {
        const document = `${JSON.stringify({ version: 1, presets: this.presets }, null, 2)}\n`;
        this.writeQueue = this.writeQueue.then(async () => {
            await mkdir(dirname(this.file), { recursive: true });
            const temporary = `${this.file}.${process.pid}.${Date.now()}.tmp`;
            await writeFile(temporary, document, 'utf8');
            await rename(temporary, this.file);
        });
        return this.writeQueue;
    }
}
/** Convenience wrapper used where only voice validation is needed. */
export function validateVoice(value) {
    const voice = normalizeVoice(value);
    if (typeof voice !== 'string')
        throw new PresetError(voice.code, voice.message);
    return voice;
}
