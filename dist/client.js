const hostWindow = window;
hostWindow.__ModuleLoader__.load({
    id: '@local/dsh-edge-tts',
    factory(require) {
        const React = require('react');
        const h = React.createElement;
        const { useState, useEffect, useRef, useCallback } = React;
        const NS = 'edge-tts';
        const API = '/edge-tts/api';
        const PANEL_ID = 'edge-tts';
        const DEFAULT_VOICE = 'zh-CN-XiaoxiaoNeural';
        const DEFAULT_TEXT = '你好，欢迎使用 Edge TTS 语音预设。这是一段中文试听文本，可以在这里输入任意内容。';
        const MAX_CHARS = 5000;
        const PARAM_LIMIT = 50;
        const zh = {
            panel: 'Edge TTS',
            title: 'Edge TTS 语音预设',
            notice: '语音由微软 Edge 在线朗读服务合成，文本会发送至微软；免费、无需注册，但无官方配额与 SLA，仅供个人使用。',
            statusReady: '就绪',
            statusUnavailable: '不可用',
            statusUnknown: '检查中',
            protocol: '协议 v2',
            selfCheck: '自检',
            selfCheckRunning: '自检中…',
            voicesRefresh: '刷新音色',
            voicesUpdated: '音色列表已刷新：{time}',
            voicesLoading: '音色加载中…',
            back: '返回会话',
            presetsTitle: '预设',
            presetCount: '{n} 个',
            newPreset: '新建',
            loading: '加载中…',
            retry: '重试',
            emptyTitle: '还没有预设',
            emptyBody: '先在右侧调好音色与语速、音量、音调，填写名称后点击「保存预设」；也可以直接试听而不保存。',
            emptyAction: '新建一个预设',
            nameLabel: '预设名称',
            namePlaceholder: '例如：晚间播报',
            noteLabel: '备注（可选）',
            notePlaceholder: '例如：适合长文，语速稍慢',
            voiceLabel: '音色',
            filterLanguage: '语言',
            filterRegion: '地区',
            allLanguages: '全部语言',
            allRegions: '全部地区',
            filterCount: '已加载 {n} 个音色',
            voiceOutsideFilter: '当前音色「{voice}」不在筛选结果中，仍可直接使用。',
            voiceSearch: '搜索音色名称、ShortName 或语言…',
            voiceNoMatch: '没有匹配的音色',
            voiceFallback: '音色列表拉取失败，已回退到内置常用列表',
            voiceRefreshError: '音色刷新失败',
            textLabel: '试听文本',
            charsCount: '{n} 字符',
            charsLimit: '上限 {n} 字符，超限请拆分',
            rateLabel: '语速',
            volumeLabel: '音量',
            pitchLabel: '音调',
            summaryLabel: '参数摘要',
            rateShort: '语速',
            volumeShort: '音量',
            pitchShort: '音调',
            preview: '试听',
            previewRunning: '合成中…',
            cancelPreview: '取消',
            stop: '停止',
            replay: '重播',
            download: '下载 mp3',
            audioReady: '试听音频已生成',
            save: '保存预设',
            update: '更新预设',
            saveRunning: '保存中…',
            copy: '复制',
            delete: '删除',
            confirmDeleteTitle: '删除预设',
            confirmDeleteBody: '确定删除预设「{name}」吗？删除后无法恢复。',
            cancel: '取消',
            confirm: '确定',
            duplicateTitle: '名称已存在',
            duplicateBody: '已有同名预设「{name}」。要覆盖它，还是改名后保存？',
            discardTitle: '放弃未保存的修改？',
            discardBody: '当前的名称或参数尚未保存，切换后会丢失。',
            discardConfirm: '放弃并切换',
            overwrite: '覆盖',
            rename: '改名',
            imported: '导入完成：新增或更新 {imported} 个，改名 {renamed} 个，跳过 {skipped} 个',
            importFailed: '导入失败：{message}',
            import: '导入 JSON',
            export: '导出 JSON',
            saved: '预设已保存',
            updated: '预设已更新',
            copied: '已复制为新预设「{name}」',
            deleted: '预设已删除',
            saveFailed: '保存失败：{message}',
            deleteFailed: '删除失败：{message}',
            previewFailed: '试听失败：{message}',
            selfCheckOk: '自检通过：{bytes} 字节，用时 {ms} 毫秒',
            selfCheckFailed: '自检失败：{message}',
            voicesHint: '上次更新：{time}',
            lastError: '最近一次错误：{message}',
            lastErrorRecovered: '最近一次错误（已恢复）：{message}',
            valueLabel: '{label} 数值',
            audioParams: '生成参数',
            audioStale: '参数已修改，请重新试听以应用新参数。',
            presetVoiceUnknown: '默认音色',
            noticeClose: '关闭提示',
            busyPreview: '正在合成中，请稍候或先取消。',
            noPresetsForTool: '暂无预设',
            voiceGroupZh: '中文',
        };
        const en = {
            panel: 'Edge TTS',
            title: 'Edge TTS voice presets',
            notice: 'Speech is synthesized by Microsoft Edge online Read Aloud; your text is sent to Microsoft. Free and registration-free, but with no official quota or SLA. Personal use only.',
            statusReady: 'Ready',
            statusUnavailable: 'Unavailable',
            statusUnknown: 'Checking',
            protocol: 'Protocol v2',
            selfCheck: 'Self-check',
            selfCheckRunning: 'Checking…',
            voicesRefresh: 'Refresh voices',
            voicesUpdated: 'Voice list refreshed: {time}',
            voicesLoading: 'Loading voices…',
            back: 'Back to chat',
            presetsTitle: 'Presets',
            presetCount: '{n}',
            newPreset: 'New',
            loading: 'Loading…',
            retry: 'Retry',
            emptyTitle: 'No presets yet',
            emptyBody: 'Pick a voice and adjust rate, volume, and pitch on the right, then name it and choose Save preset. You can also preview without saving.',
            emptyAction: 'Create a preset',
            nameLabel: 'Preset name',
            namePlaceholder: 'e.g. Evening briefing',
            noteLabel: 'Note (optional)',
            notePlaceholder: 'e.g. slower pace for long reads',
            voiceLabel: 'Voice',
            filterLanguage: 'Language',
            filterRegion: 'Region',
            allLanguages: 'All languages',
            allRegions: 'All regions',
            filterCount: '{n} voices loaded',
            voiceOutsideFilter: 'The current voice “{voice}” is outside this filter; it can still be used.',
            voiceSearch: 'Search voice name, ShortName, or language…',
            voiceNoMatch: 'No matching voices',
            voiceFallback: 'Could not fetch the voice list; using the built-in common voices',
            voiceRefreshError: 'Voice refresh failed',
            textLabel: 'Preview text',
            charsCount: '{n} characters',
            charsLimit: 'Limit {n} characters; split longer text',
            rateLabel: 'Rate',
            volumeLabel: 'Volume',
            pitchLabel: 'Pitch',
            summaryLabel: 'Summary',
            rateShort: 'Rate',
            volumeShort: 'Volume',
            pitchShort: 'Pitch',
            preview: 'Preview',
            previewRunning: 'Synthesizing…',
            cancelPreview: 'Cancel',
            stop: 'Stop',
            replay: 'Replay',
            download: 'Download mp3',
            audioReady: 'Preview audio generated',
            save: 'Save preset',
            update: 'Update preset',
            saveRunning: 'Saving…',
            copy: 'Duplicate',
            delete: 'Delete',
            confirmDeleteTitle: 'Delete preset',
            confirmDeleteBody: 'Delete preset “{name}”? This cannot be undone.',
            cancel: 'Cancel',
            confirm: 'Confirm',
            duplicateTitle: 'Name already exists',
            duplicateBody: 'A preset named “{name}” already exists. Overwrite it or rename before saving?',
            discardTitle: 'Discard unsaved changes?',
            discardBody: 'The current name or parameters are not saved; switching will discard them.',
            discardConfirm: 'Discard and switch',
            overwrite: 'Overwrite',
            rename: 'Rename',
            imported: 'Import finished: {imported} added or updated, {renamed} renamed, {skipped} skipped',
            importFailed: 'Import failed: {message}',
            import: 'Import JSON',
            export: 'Export JSON',
            saved: 'Preset saved',
            updated: 'Preset updated',
            copied: 'Duplicated as “{name}”',
            deleted: 'Preset deleted',
            saveFailed: 'Save failed: {message}',
            deleteFailed: 'Delete failed: {message}',
            previewFailed: 'Preview failed: {message}',
            selfCheckOk: 'Self-check passed: {bytes} bytes in {ms} ms',
            selfCheckFailed: 'Self-check failed: {message}',
            voicesHint: 'Updated {time}',
            lastError: 'Last error: {message}',
            lastErrorRecovered: 'Last error (recovered): {message}',
            valueLabel: '{label} value',
            audioParams: 'Generated with',
            audioStale: 'Parameters changed; preview again to apply them.',
            presetVoiceUnknown: 'Default voice',
            noticeClose: 'Dismiss notice',
            busyPreview: 'A synthesis is running; wait or cancel it.',
            noPresetsForTool: 'No presets',
            voiceGroupZh: 'Chinese',
        };
        /* ----------------------------------------------------------- utilities */
        function translate(t, key, params) {
            const text = t(key);
            if (typeof text !== 'string')
                return key;
            if (!params)
                return text;
            return text.replace(/\{([^}]+)\}/gu, (match, name) => params[name] === undefined ? match : String(params[name]));
        }
        function pad2(value) {
            return String(value).padStart(2, '0');
        }
        function formatTime(iso) {
            const date = new Date(iso);
            if (Number.isNaN(date.getTime()))
                return '';
            return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())} ${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
        }
        function formatSize(bytes) {
            if (typeof bytes !== 'number' || !Number.isFinite(bytes))
                return '—';
            if (bytes < 1024)
                return `${bytes} B`;
            return `${(bytes / 1024).toFixed(1)} KB`;
        }
        function charsOf(text) {
            return Array.from(String(text ?? '')).length;
        }
        function intOfParam(value) {
            const match = /([+-]?)(\d+)/u.exec(String(value ?? ''));
            if (!match)
                return 0;
            const magnitude = Number.parseInt(match[2], 10);
            return match[1] === '-' ? -magnitude : magnitude;
        }
        function percentOf(value) {
            const number = intOfParam(value);
            return `${number >= 0 ? '+' : ''}${number}%`;
        }
        function hertzOf(value) {
            const number = intOfParam(value);
            return `${number >= 0 ? '+' : ''}${number}Hz`;
        }
        /** Chinese short names for common voices; unknown voices fall back to FriendlyName. */
        const VOICE_ZH = {
            'zh-CN-XiaoxiaoNeural': '晓晓',
            'zh-CN-XiaoyiNeural': '晓伊',
            'zh-CN-XiaobeiNeural': '晓北',
            'zh-CN-XiaoniNeural': '晓妮',
            'zh-CN-YunxiNeural': '云希',
            'zh-CN-YunjianNeural': '云健',
            'zh-CN-YunxiaNeural': '云夏',
            'zh-CN-YunyangNeural': '云扬',
            'zh-CN-liaoning-XiaobeiNeural': '晓北（东北）',
            'zh-CN-shaanxi-XiaoniNeural': '晓妮（陕西）',
            'zh-TW-HsiaoChenNeural': '曉臻',
            'zh-TW-HsiaoYuNeural': '曉雨',
            'zh-TW-YunJheNeural': '雲哲',
            'zh-HK-HiuGaaiNeural': '曉佳',
            'zh-HK-HiuMaanNeural': '曉曼',
            'zh-HK-WanLungNeural': '雲龍',
        };
        function friendlyOf(voiceValue) {
            if (!voiceValue)
                return '';
            const tail = String(voiceValue).split('-').slice(2).join('-');
            return (tail || String(voiceValue)).replace(/Neural$/u, '');
        }
        function voiceLabelOf(voiceValue, voices) {
            if (!voiceValue)
                return '';
            if (VOICE_ZH[voiceValue])
                return VOICE_ZH[voiceValue];
            const found = (voices ?? []).find((voice) => voice.ShortName === voiceValue);
            if (!found)
                return friendlyOf(voiceValue);
            const match = /Microsoft (\w+) Online/u.exec(found.FriendlyName);
            if (match)
                return VOICE_ZH[`${found.Locale}-${match[1]}Neural`] ?? match[1];
            return friendlyOf(voiceValue);
        }
        function voiceFriendlyOf(voiceValue, voices) {
            const found = (voices ?? []).find((voice) => voice.ShortName === voiceValue);
            return found ? found.FriendlyName : voiceValue ?? '';
        }
        function summaryOf(t, voiceValue, rate, volume, pitch, voices) {
            return `${voiceLabelOf(voiceValue, voices)} · ${t('rateShort')} ${rate} · ${t('volumeShort')} ${volume} · ${t('pitchShort')} ${pitch}`;
        }
        function uniqueName(base, presets) {
            const names = new Set((presets ?? []).map((preset) => preset.name.toLowerCase()));
            if (!names.has(base.toLowerCase()))
                return base;
            let suffix = 2;
            while (names.has(`${base} ${suffix}`.toLowerCase()))
                suffix += 1;
            return `${base} ${suffix}`;
        }
        /**
         * Default voice filter: the environment language (DSH locale, then the
         * browser's language), with the browser's region when it matches. Chinese
         * falls back to zh-CN; other languages load all their regions.
         */
        function environmentVoiceFilter(appLocale) {
            let browser = '';
            try {
                browser = String((typeof navigator !== 'undefined' && navigator.language) || '').toLowerCase();
            }
            catch {
                browser = '';
            }
            const app = String(appLocale || '').toLowerCase();
            const appPrimary = app.split(/[-_]/u)[0];
            const browserPrimary = browser.split(/[-_]/u)[0];
            const language = appPrimary || browserPrimary || 'zh';
            const preferred = browserPrimary === language ? browser : appPrimary === language ? app : '';
            const match = /^[a-z]{2,3}[-_]([a-z]{2})\b/u.exec(preferred);
            let region = match ? match[1].toUpperCase() : '';
            if (!region && language === 'zh')
                region = 'CN';
            return { lang: language, region };
        }
        /** Localized language/region label from Intl.DisplayNames, falling back to the code. */
        function localeDisplayName(type, code, displayLocale) {
            try {
                let locale = displayLocale;
                if (!locale && typeof navigator !== 'undefined')
                    locale = navigator.language;
                const names = new Intl.DisplayNames([locale || 'en'], { type });
                const value = names.of(code);
                return value && value !== code ? String(value) : String(code);
            }
            catch {
                return String(code);
            }
        }
        async function api(path, options = {}) {
            const response = await fetch(`${API}${path}`, {
                headers: { 'content-type': 'application/json' },
                ...options,
            });
            const text = await response.text();
            let payload = null;
            try {
                payload = text.length > 0 ? JSON.parse(text) : null;
            }
            catch {
                payload = null;
            }
            if (!response.ok) {
                const error = new Error(payload?.message || `HTTP ${response.status}`);
                error.code = payload?.error;
                error.status = response.status;
                throw error;
            }
            return payload;
        }
        function errorMessage(error) {
            return (error && (error.message || error.code)) || String(error);
        }
        /* ------------------------------------------------------------ controls */
        function IconSpeaker(props) {
            return h('svg', {
                width: props.size || 16,
                height: props.size || 16,
                viewBox: '0 0 24 24',
                'aria-hidden': true,
                style: { display: 'block', color: 'inherit', flex: '0 0 auto' },
            }, h('path', {
                d: 'M4 9.5h3.2L12 5.5v13l-4.8-4H4z',
                fill: 'none',
                stroke: 'currentColor',
                'stroke-width': 1.6,
                'stroke-linejoin': 'round',
            }), h('path', {
                d: 'M16 8.4a5 5 0 0 1 0 7.2M18.5 6a8.2 8.2 0 0 1 0 12',
                fill: 'none',
                stroke: 'currentColor',
                'stroke-width': 1.6,
                'stroke-linecap': 'round',
            }));
        }
        function PanelIcon(props) {
            const size = props.size || 16;
            const active = props.active;
            const color = active ? 'var(--dsw-alias-brand-primary)' : 'var(--dsw-alias-label-secondary)';
            const waves = [
                { x: 10, y: 13.5, h: 5 },
                { x: 14.5, y: 11, h: 10 },
                { x: 19, y: 13, h: 6 },
            ];
            return h('svg', { width: size, height: size, viewBox: '0 0 28 28', 'aria-hidden': true, style: { display: 'block', color } }, h('path', {
                d: 'M5 6.5h18a2.5 2.5 0 0 1 2.5 2.5v10a2.5 2.5 0 0 1-2.5 2.5H12l-4.2 3v-3H5A2.5 2.5 0 0 1 2.5 19v-10A2.5 2.5 0 0 1 5 6.5z',
                fill: 'none',
                stroke: 'currentColor',
                'stroke-width': 1.5,
                'stroke-linejoin': 'round',
            }), ...waves.map((bar) => h('rect', {
                key: `bar-${bar.x}`,
                x: bar.x,
                y: bar.y,
                width: 2.6,
                height: bar.h,
                rx: 1.3,
                fill: 'currentColor',
            })));
        }
        function Slider(props) {
            const { label, value, onValue, min, max, step, unit, format, t } = props;
            const number = intOfParam(value);
            const [draft, setDraft] = useState(String(number));
            useEffect(() => {
                setDraft(String(intOfParam(value)));
            }, [value]);
            const clamp = (candidate) => Math.max(min, Math.min(max, candidate));
            const commit = (raw) => {
                const parsed = Number.parseInt(String(raw), 10);
                if (!Number.isFinite(parsed))
                    return;
                onValue(format(clamp(parsed)));
            };
            return h('div', { className: 'ettsp-slider' }, h('div', { className: 'ettsp-slider-top' }, h('span', { className: 'ettsp-label' }, label), h('input', {
                className: 'ettsp-range',
                type: 'range',
                min,
                max,
                step,
                value: number,
                'aria-label': label,
                'aria-valuetext': value,
                onChange: (event) => onValue(format(clamp(Number.parseInt(event.target.value, 10)))),
            }), h('input', {
                className: 'ettsp-num',
                type: 'number',
                min,
                max,
                step,
                value: draft,
                'aria-label': t('valueLabel', { label }),
                onChange: (event) => {
                    const raw = event.target.value;
                    setDraft(raw);
                    const parsed = Number.parseInt(raw, 10);
                    if (Number.isFinite(parsed) && parsed >= min && parsed <= max) {
                        onValue(format(parsed));
                    }
                },
                onBlur: () => {
                    commit(draft);
                    setDraft(String(intOfParam(value)));
                },
            }), h('span', { className: 'ettsp-slider-value' }, value)));
        }
        function VoicePicker(props) {
            const { voices, value, onChange, t, disabled, loading } = props;
            const [open, setOpen] = useState(false);
            const [query, setQuery] = useState('');
            const [active, setActive] = useState(0);
            const wrapRef = useRef(null);
            const listRef = useRef(null);
            const searchRef = useRef(null);
            const triggerRef = useRef(null);
            const filtered = (voices ?? [])
                .filter((voice) => {
                if (query.trim().length === 0)
                    return true;
                const needle = query.trim().toLowerCase();
                return (voice.ShortName.toLowerCase().includes(needle) ||
                    voice.FriendlyName.toLowerCase().includes(needle) ||
                    (voice.LocaleName ?? '').toLowerCase().includes(needle) ||
                    (voice.Locale ?? '').toLowerCase().includes(needle));
            })
                .slice()
                .sort((a, b) => {
                // Surface the default voice's language group first.
                if (a.Locale === 'zh-CN' && b.Locale !== 'zh-CN')
                    return -1;
                if (b.Locale === 'zh-CN' && a.Locale !== 'zh-CN')
                    return 1;
                const localeA = a.LocaleName ?? a.Locale ?? '';
                const localeB = b.LocaleName ?? b.Locale ?? '';
                if (localeA !== localeB)
                    return localeA.localeCompare(localeB);
                return a.FriendlyName.localeCompare(b.FriendlyName);
            });
            useEffect(() => {
                if (open) {
                    const index = filtered.findIndex((voice) => voice.ShortName === value);
                    setActive(index >= 0 ? index : 0);
                    const timer = setTimeout(() => searchRef.current?.focus(), 0);
                    return () => clearTimeout(timer);
                }
                setQuery('');
                return undefined;
            }, [open]);
            useEffect(() => {
                if (!open)
                    return undefined;
                const handlePointer = (event) => {
                    if (wrapRef.current && !wrapRef.current.contains(event.target))
                        setOpen(false);
                };
                document.addEventListener('mousedown', handlePointer);
                return () => document.removeEventListener('mousedown', handlePointer);
            }, [open]);
            useEffect(() => {
                if (!open || active < 0)
                    return;
                const list = listRef.current;
                const element = list?.querySelector(`[data-index="${active}"]`);
                if (element && typeof element.scrollIntoView === 'function') {
                    element.scrollIntoView({ block: 'nearest' });
                }
            }, [active, open]);
            const select = (voice) => {
                if (!voice)
                    return;
                onChange(voice.ShortName);
                setOpen(false);
            };
            const handleKey = (event) => {
                if (event.key === 'ArrowDown') {
                    event.preventDefault();
                    setActive((current) => Math.min(filtered.length - 1, current + 1));
                }
                else if (event.key === 'ArrowUp') {
                    event.preventDefault();
                    setActive((current) => Math.max(0, current - 1));
                }
                else if (event.key === 'Enter') {
                    if (filtered.length > 0) {
                        event.preventDefault();
                        select(filtered[Math.max(0, Math.min(filtered.length - 1, active))]);
                    }
                }
                else if (event.key === 'Escape') {
                    event.preventDefault();
                    setOpen(false);
                    triggerRef.current?.focus();
                }
                else if (event.key === 'Tab') {
                    setOpen(false);
                }
            };
            let lastLocale = '';
            const options = [];
            return h('div', { className: 'ettsp-voice', ref: wrapRef }, h('button', {
                type: 'button',
                ref: triggerRef,
                className: 'ettsp-input ettsp-voice-trigger',
                'aria-haspopup': 'listbox',
                'aria-expanded': open,
                'aria-controls': open ? 'ettsp-voice-listbox' : undefined,
                'aria-label': `${t('voiceLabel')}：${voiceLabelOf(value, voices)}`,
                disabled,
                onClick: () => setOpen((current) => !current),
            }, h('span', { style: { minWidth: 0 } }, h('span', { style: { fontWeight: 600 } }, voiceLabelOf(value, voices) || t('voiceLabel')), h('span', { style: { marginLeft: 8, fontSize: 11, color: 'var(--dsw-alias-label-secondary)' } }, value)), h('span', { style: { fontSize: 11, color: 'var(--dsw-alias-label-secondary)' } }, loading ? t('voicesLoading') : '▾')), open
                ? h('div', { className: 'ettsp-voice-pop' }, h('div', { className: 'ettsp-voice-search' }, h('input', {
                    ref: searchRef,
                    className: 'ettsp-input',
                    type: 'text',
                    role: 'combobox',
                    value: query,
                    placeholder: t('voiceSearch'),
                    'aria-label': t('voiceSearch'),
                    'aria-autocomplete': 'list',
                    'aria-expanded': open,
                    'aria-controls': 'ettsp-voice-listbox',
                    'aria-activedescendant': filtered.length > 0 ? `ettsp-voice-option-${Math.max(0, Math.min(filtered.length - 1, active))}` : undefined,
                    onChange: (event) => {
                        setQuery(event.target.value);
                        setActive(0);
                    },
                    onKeyDown: handleKey,
                })), h('div', { className: 'ettsp-voice-list', ref: listRef, id: 'ettsp-voice-listbox', role: 'listbox', 'aria-label': t('voiceLabel') }, filtered.length === 0
                    ? h('div', { className: 'ettsp-empty' }, t('voiceNoMatch'))
                    : filtered.map((voice, index) => {
                        const localeName = voice.LocaleName ?? voice.Locale ?? '';
                        const header = localeName !== lastLocale
                            ? ((lastLocale = localeName), h('div', { className: 'ettsp-voice-group', role: 'presentation', key: `group-${index}` }, localeName))
                            : null;
                        const option = h('button', {
                            type: 'button',
                            key: `voice-${voice.ShortName}`,
                            id: `ettsp-voice-option-${index}`,
                            'data-index': index,
                            role: 'option',
                            'aria-selected': voice.ShortName === value,
                            className: `ettsp-voice-option${index === active ? ' active' : ''}${voice.ShortName === value ? ' selected' : ''}`,
                            onMouseEnter: () => setActive(index),
                            onClick: () => select(voice),
                        }, h('span', { className: 'ettsp-voice-friendly' }, voice.FriendlyName), h('span', { className: 'ettsp-voice-short' }, `${voice.ShortName}${voice.Gender ? ` · ${voice.Gender}` : ''}`));
                        return header ? h(React.Fragment, { key: `option-${voice.ShortName}` }, header, option) : option;
                    })))
                : null);
        }
        function ConfirmDialog(props) {
            const { title, body, confirmLabel, cancelLabel, danger, extraLabel, onConfirm, onExtra, onCancel } = props;
            const cancelRef = useRef(null);
            const dialogRef = useRef(null);
            useEffect(() => {
                const previous = document.activeElement;
                const timer = setTimeout(() => cancelRef.current?.focus(), 0);
                const handleKey = (event) => {
                    if (event.key === 'Escape') {
                        event.preventDefault();
                        onCancel();
                        return;
                    }
                    if (event.key === 'Tab') {
                        const dialog = dialogRef.current;
                        if (!dialog)
                            return;
                        const focusable = Array.from(dialog.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')).filter((element) => !element.disabled);
                        if (focusable.length === 0)
                            return;
                        const first = focusable[0];
                        const last = focusable[focusable.length - 1];
                        if (event.shiftKey && document.activeElement === first) {
                            event.preventDefault();
                            last.focus();
                        }
                        else if (!event.shiftKey && document.activeElement === last) {
                            event.preventDefault();
                            first.focus();
                        }
                    }
                };
                document.addEventListener('keydown', handleKey);
                return () => {
                    clearTimeout(timer);
                    document.removeEventListener('keydown', handleKey);
                    if (previous && typeof previous.focus === 'function' && previous.isConnected)
                        previous.focus();
                };
            }, [onCancel]);
            return h('div', {
                className: 'ettsp-overlay',
                onMouseDown: (event) => {
                    if (event.target === event.currentTarget)
                        onCancel();
                },
            }, h('div', { className: 'ettsp-dialog', ref: dialogRef, role: 'dialog', 'aria-modal': 'true', 'aria-label': title }, h('div', { className: 'ettsp-dialog-title' }, title), h('div', { className: 'ettsp-dialog-body' }, body), h('div', { className: 'ettsp-dialog-actions' }, extraLabel
                ? h('button', { type: 'button', className: 'ettsp-btn', onClick: onExtra }, extraLabel)
                : null, h('button', { type: 'button', className: 'ettsp-btn', ref: cancelRef, onClick: onCancel }, cancelLabel), h('button', {
                type: 'button',
                className: `ettsp-btn${danger ? ' danger' : ' primary'}`,
                onClick: onConfirm,
            }, confirmLabel))));
        }
        /* ---------------------------------------------------------------- page */
        function EdgeTtsPage(props) {
            const translateFn = props.t || ((key) => key);
            const t = useCallback((key, params) => translate(translateFn, key, params), [translateFn]);
            const close = props.close;
            const filterProp = props.voiceFilter && typeof props.voiceFilter === 'object' ? props.voiceFilter : null;
            const initialLang = filterProp && typeof filterProp.lang === 'string' ? filterProp.lang : 'zh';
            const initialRegion = filterProp && typeof filterProp.region === 'string' ? filterProp.region : 'CN';
            const displayLocale = typeof props.displayLocale === 'string' ? props.displayLocale : '';
            const [presets, setPresets] = useState([]);
            const [presetsError, setPresetsError] = useState(null);
            const [presetsLoading, setPresetsLoading] = useState(true);
            const [selectedId, setSelectedId] = useState(null);
            const [name, setName] = useState('');
            const [voice, setVoice] = useState(DEFAULT_VOICE);
            const [rate, setRate] = useState('+0%');
            const [volume, setVolume] = useState('+0%');
            const [pitch, setPitch] = useState('+0Hz');
            const [note, setNote] = useState('');
            const [text, setText] = useState(DEFAULT_TEXT);
            const [voices, setVoices] = useState(null);
            const [voicesInfo, setVoicesInfo] = useState({ source: null, message: null, fetchedAt: null });
            const [voicesLoading, setVoicesLoading] = useState(true);
            const [voiceLang, setVoiceLang] = useState(initialLang);
            const [voiceRegion, setVoiceRegion] = useState(initialRegion);
            const [voiceFacets, setVoiceFacets] = useState({ languages: [], regions: [] });
            const [status, setStatus] = useState(null);
            const [statusError, setStatusError] = useState(null);
            const [selfCheck, setSelfCheck] = useState(null);
            const [previewBusy, setPreviewBusy] = useState(false);
            const [selfCheckBusy, setSelfCheckBusy] = useState(false);
            const [saveBusy, setSaveBusy] = useState(false);
            const [audio, setAudio] = useState(null);
            const [notice, setNotice] = useState(null);
            const [dialog, setDialog] = useState(null);
            const audioRef = useRef(null);
            const importRef = useRef(null);
            const nameRef = useRef(null);
            const previewAbort = useRef(null);
            const voicesSeq = useRef(0);
            const mounted = useRef(true);
            const selectedPreset = presets.find((preset) => preset.id === selectedId) ?? null;
            const baseline = selectedPreset ?? {
                name: '',
                voice: DEFAULT_VOICE,
                rate: '+0%',
                volume: '+0%',
                pitch: '+0Hz',
                note: '',
            };
            const dirty = name !== baseline.name ||
                voice !== baseline.voice ||
                rate !== percentOf(baseline.rate) ||
                volume !== percentOf(baseline.volume) ||
                pitch !== hertzOf(baseline.pitch) ||
                note.trim() !== (baseline.note ?? '');
            const showNotice = useCallback((kind, text) => {
                setNotice({ kind, text, at: Date.now() });
            }, []);
            useEffect(() => {
                mounted.current = true;
                return () => {
                    mounted.current = false;
                    previewAbort.current?.abort();
                };
            }, []);
            useEffect(() => {
                if (!notice)
                    return undefined;
                if (notice.kind === 'error')
                    return undefined;
                const timer = setTimeout(() => {
                    if (mounted.current)
                        setNotice(null);
                }, 6000);
                return () => clearTimeout(timer);
            }, [notice]);
            const loadPresets = useCallback(async () => {
                try {
                    const payload = await api('/presets');
                    if (!mounted.current)
                        return;
                    setPresets(payload.presets ?? []);
                    setPresetsError(null);
                }
                catch (error) {
                    if (mounted.current)
                        setPresetsError(errorMessage(error));
                }
                finally {
                    if (mounted.current)
                        setPresetsLoading(false);
                }
            }, []);
            const loadStatus = useCallback(async () => {
                try {
                    const payload = await api('/status');
                    if (!mounted.current)
                        return;
                    setStatus(payload);
                    setStatusError(null);
                }
                catch (error) {
                    if (mounted.current)
                        setStatusError(errorMessage(error));
                }
            }, []);
            const loadVoices = useCallback(async (force, lang, region) => {
                const seq = ++voicesSeq.current;
                setVoicesLoading(true);
                const query = new URLSearchParams();
                if (force)
                    query.set('refresh', '1');
                if (lang)
                    query.set('lang', lang);
                if (region)
                    query.set('region', region);
                const search = query.toString();
                try {
                    const payload = await api(`/voices${search.length > 0 ? `?${search}` : ''}`);
                    if (!mounted.current || seq !== voicesSeq.current)
                        return;
                    setVoices(payload.voices ?? []);
                    setVoiceFacets(payload.facets ?? { languages: [], regions: [] });
                    if (payload.filter) {
                        setVoiceLang(typeof payload.filter.lang === 'string' ? payload.filter.lang : '');
                        setVoiceRegion(typeof payload.filter.region === 'string' ? payload.filter.region : '');
                    }
                    setVoicesInfo({
                        source: payload.source,
                        message: payload.message,
                        fetchedAt: payload.fetchedAt,
                    });
                    if (!payload.message && force) {
                        showNotice('success', `${t('voicesUpdated', { time: payload.fetchedAt ? formatTime(payload.fetchedAt) : '' })} · ${t('filterCount', { n: (payload.voices ?? []).length })}`);
                    }
                }
                catch (error) {
                    if (!mounted.current || seq !== voicesSeq.current)
                        return;
                    setVoicesInfo({ source: 'builtin', message: errorMessage(error), fetchedAt: null });
                    showNotice('error', t('voiceRefreshError') + '：' + errorMessage(error));
                }
                finally {
                    if (mounted.current && seq === voicesSeq.current)
                        setVoicesLoading(false);
                }
            }, [showNotice, t]);
            const changeVoiceLanguage = useCallback((next) => {
                setVoiceLang(next);
                setVoiceRegion('');
                void loadVoices(false, next, '');
            }, [loadVoices]);
            const changeVoiceRegion = useCallback((next) => {
                setVoiceRegion(next);
                void loadVoices(false, voiceLang, next);
            }, [loadVoices, voiceLang]);
            useEffect(() => {
                void loadPresets();
                void loadVoices(false, initialLang, initialRegion);
                void loadStatus();
            }, []);
            useEffect(() => {
                if (!audio)
                    return;
                const element = audioRef.current;
                if (!element)
                    return;
                element.load();
                const promise = element.play();
                if (promise && typeof promise.catch === 'function')
                    promise.catch(() => undefined);
            }, [audio]);
            const applyPreset = useCallback((preset) => {
                setSelectedId(preset.id);
                setName(preset.name);
                setVoice(preset.voice);
                setRate(percentOf(preset.rate));
                setVolume(percentOf(preset.volume));
                setPitch(hertzOf(preset.pitch));
                setNote(preset.note ?? '');
                setAudio(null);
            }, []);
            const clearForm = useCallback(() => {
                setSelectedId(null);
                setName('');
                setVoice(DEFAULT_VOICE);
                setRate('+0%');
                setVolume('+0%');
                setPitch('+0Hz');
                setNote('');
                setAudio(null);
                const timer = setTimeout(() => nameRef.current?.focus(), 0);
                return () => clearTimeout(timer);
            }, []);
            const requestApplyPreset = useCallback((preset) => {
                if (dirty)
                    setDialog({ kind: 'discard', preset });
                else
                    applyPreset(preset);
            }, [applyPreset, dirty]);
            const requestNewPreset = useCallback(() => {
                if (dirty)
                    setDialog({ kind: 'discard', preset: null });
                else
                    clearForm();
            }, [clearForm, dirty]);
            const buildPayload = useCallback((overrideName) => ({
                name: overrideName ?? name,
                voice,
                rate,
                volume,
                pitch,
                note: note.trim().length > 0 ? note : undefined,
            }), [name, voice, rate, volume, pitch, note]);
            const savePreset = useCallback(async (mode, overrideName) => {
                const payload = buildPayload(overrideName);
                if (typeof payload.name !== 'string' || payload.name.trim().length === 0) {
                    showNotice('error', t('saveFailed', { message: t('nameLabel') + ' 不能为空' }));
                    nameRef.current?.focus();
                    return;
                }
                setSaveBusy(true);
                try {
                    let response;
                    if (mode === 'overwrite') {
                        response = await api('/presets', {
                            method: 'POST',
                            body: JSON.stringify({ preset: payload, overwrite: true }),
                        });
                    }
                    else if (mode === 'update' && selectedId) {
                        response = await api(`/presets/${encodeURIComponent(selectedId)}`, {
                            method: 'PUT',
                            body: JSON.stringify(payload),
                        });
                    }
                    else {
                        response = await api('/presets', {
                            method: 'POST',
                            body: JSON.stringify({ preset: payload }),
                        });
                    }
                    if (!mounted.current)
                        return;
                    const preset = response.preset;
                    setSelectedId(preset.id);
                    setName(preset.name);
                    setDialog(null);
                    showNotice('success', mode === 'update' ? t('updated') : t('saved'));
                    await loadPresets();
                    await loadStatus();
                }
                catch (error) {
                    if (!mounted.current)
                        return;
                    if (error.code === 'duplicate-name' && mode !== 'update') {
                        setDialog({ kind: 'duplicate', name: payload.name });
                    }
                    else {
                        showNotice('error', t('saveFailed', { message: errorMessage(error) }));
                    }
                }
                finally {
                    if (mounted.current)
                        setSaveBusy(false);
                }
            }, [buildPayload, loadPresets, loadStatus, selectedId, showNotice, t]);
            const copyPreset = useCallback(async () => {
                const baseName = name.trim().length > 0 ? `${name} 副本` : t('newPreset');
                const copyName = uniqueName(baseName, presets);
                setSaveBusy(true);
                try {
                    const response = await api('/presets', {
                        method: 'POST',
                        body: JSON.stringify({ preset: buildPayload(copyName) }),
                    });
                    if (!mounted.current)
                        return;
                    setSelectedId(response.preset.id);
                    setName(response.preset.name);
                    showNotice('success', t('copied', { name: response.preset.name }));
                    await loadPresets();
                }
                catch (error) {
                    if (mounted.current)
                        showNotice('error', t('saveFailed', { message: errorMessage(error) }));
                }
                finally {
                    if (mounted.current)
                        setSaveBusy(false);
                }
            }, [buildPayload, loadPresets, name, presets, showNotice, t]);
            const deletePreset = useCallback(async (preset) => {
                try {
                    await api(`/presets/${encodeURIComponent(preset.id)}`, { method: 'DELETE' });
                    if (!mounted.current)
                        return;
                    setDialog(null);
                    if (selectedId === preset.id) {
                        setSelectedId(null);
                        setName('');
                    }
                    showNotice('success', t('deleted'));
                    await loadPresets();
                    await loadStatus();
                }
                catch (error) {
                    if (mounted.current)
                        showNotice('error', t('deleteFailed', { message: errorMessage(error) }));
                }
            }, [loadPresets, loadStatus, selectedId, showNotice, t]);
            const runPreview = useCallback(async () => {
                if (previewBusy || selfCheckBusy)
                    return;
                const chars = charsOf(text);
                if (chars === 0) {
                    showNotice('error', t('previewFailed', { message: '文本为空' }));
                    return;
                }
                if (chars > MAX_CHARS) {
                    showNotice('error', t('previewFailed', { message: t('charsLimit', { n: MAX_CHARS }) }));
                    return;
                }
                setPreviewBusy(true);
                const controller = new AbortController();
                previewAbort.current = controller;
                try {
                    const payload = await api('/preview', {
                        method: 'POST',
                        signal: controller.signal,
                        body: JSON.stringify({
                            voice,
                            rate,
                            volume,
                            pitch,
                            text,
                            presetName: name.trim().length > 0 ? name : undefined,
                        }),
                    });
                    if (!mounted.current)
                        return;
                    setAudio({
                        url: payload.url,
                        downloadUrl: payload.downloadUrl,
                        filename: payload.file,
                        bytes: payload.bytes,
                        chars: payload.chars,
                        params: {
                            voice: payload.voice,
                            rate: payload.rate,
                            volume: payload.volume,
                            pitch: payload.pitch,
                        },
                    });
                    showNotice('success', `${t('audioReady')} · ${formatSize(payload.bytes)} · ${t('charsCount', { n: payload.chars })}`);
                    await loadStatus();
                }
                catch (error) {
                    if (!mounted.current)
                        return;
                    if (!controller.signal.aborted) {
                        showNotice('error', t('previewFailed', { message: errorMessage(error) }));
                        await loadStatus();
                    }
                }
                finally {
                    if (mounted.current)
                        setPreviewBusy(false);
                    if (previewAbort.current === controller)
                        previewAbort.current = null;
                }
            }, [loadStatus, name, pitch, previewBusy, rate, selfCheckBusy, showNotice, t, text, voice, volume]);
            const cancelPreview = useCallback(async () => {
                previewAbort.current?.abort();
                try {
                    await api('/preview', { method: 'DELETE' });
                }
                catch {
                    // The synth may have finished just before the cancel arrived.
                }
                if (mounted.current)
                    showNotice('info', t('cancelPreview'));
            }, [showNotice, t]);
            const runSelfCheck = useCallback(async () => {
                if (selfCheckBusy)
                    return;
                setSelfCheckBusy(true);
                try {
                    const payload = await api('/selfcheck', { method: 'POST' });
                    if (!mounted.current)
                        return;
                    setSelfCheck(payload);
                    showNotice('success', t('selfCheckOk', { bytes: payload.bytes, ms: payload.ms }));
                    await loadStatus();
                    await loadPresets();
                }
                catch (error) {
                    if (!mounted.current)
                        return;
                    setSelfCheck({ ok: false, message: errorMessage(error) });
                    showNotice('error', t('selfCheckFailed', { message: errorMessage(error) }));
                    await loadStatus();
                }
                finally {
                    if (mounted.current)
                        setSelfCheckBusy(false);
                }
            }, [loadPresets, loadStatus, selfCheckBusy, showNotice, t]);
            const importFile = useCallback((file) => {
                if (!file)
                    return;
                const reader = new FileReader();
                reader.onload = async () => {
                    try {
                        const parsed = JSON.parse(String(reader.result ?? ''));
                        const list = Array.isArray(parsed) ? parsed : parsed?.presets;
                        if (!Array.isArray(list))
                            throw new Error('文件需要包含 presets 数组');
                        const payload = await api('/presets/import', {
                            method: 'POST',
                            body: JSON.stringify({ presets: list }),
                        });
                        if (!mounted.current)
                            return;
                        showNotice('success', t('imported', { imported: payload.imported, renamed: payload.renamed, skipped: payload.skipped }));
                        await loadPresets();
                        await loadStatus();
                    }
                    catch (error) {
                        if (mounted.current)
                            showNotice('error', t('importFailed', { message: errorMessage(error) }));
                    }
                };
                reader.onerror = () => showNotice('error', t('importFailed', { message: '读取文件失败' }));
                reader.readAsText(file);
            }, [loadPresets, loadStatus, showNotice, t]);
            const chars = charsOf(text);
            const overLimit = chars > MAX_CHARS;
            const voiceInFilter = voices ? voices.some((entry) => entry.ShortName === voice) : true;
            const regionOptions = voiceFacets.regions.filter((entry) => !voiceLang || entry.language === voiceLang);
            const statusState = status ? (status.state ?? 'ready') : statusError ? 'unavailable' : 'checking';
            const lastError = status?.lastError ?? (statusError ? { message: statusError } : null);
            const selfCheckRecord = selfCheck ?? status?.lastSelfCheck ?? null;
            const header = h('header', { className: 'ettsp-header' }, h('div', { className: 'ettsp-title-row' }, h('h1', { className: 'ettsp-title' }, t('title')), h('span', { className: 'ettsp-pill', title: status?.engine ?? '' }, h('span', {
                className: `ettsp-dot${statusState === 'unavailable' ? ' bad' : statusState === 'checking' ? ' idle' : ''}`,
            }), statusState === 'checking'
                ? t('statusUnknown')
                : statusState === 'ready'
                    ? t('statusReady')
                    : t('statusUnavailable')), h('span', { className: 'ettsp-pill' }, t('protocol')), h('span', { className: 'ettsp-spacer' }), h('div', { className: 'ettsp-top-actions' }, h('button', {
                type: 'button',
                className: 'ettsp-btn',
                disabled: selfCheckBusy || previewBusy,
                onClick: () => void runSelfCheck(),
            }, selfCheckBusy ? t('selfCheckRunning') : t('selfCheck')), h('button', {
                type: 'button',
                className: 'ettsp-btn',
                disabled: voicesLoading,
                onClick: () => void loadVoices(true, voiceLang, voiceRegion),
            }, voicesLoading ? t('voicesLoading') : t('voicesRefresh')), close
                ? h('button', { type: 'button', className: 'ettsp-btn ghost', onClick: close }, t('back'))
                : null)), h('p', { className: 'ettsp-sub' }, t('notice')), lastError?.message
                ? h('div', {
                    className: `ettsp-error-line${statusState === 'ready' ? ' recovered' : ''}`,
                    role: 'status',
                }, statusState === 'ready'
                    ? t('lastErrorRecovered', { message: lastError.message })
                    : t('lastError', { message: lastError.message }))
                : null);
            const presetList = h('aside', { className: 'ettsp-presets' }, h('div', { className: 'ettsp-presets-head' }, h('span', { className: 'ettsp-presets-title' }, t('presetsTitle')), h('span', { className: 'ettsp-count' }, t('presetCount', { n: presets.length })), h('span', { className: 'ettsp-spacer' }), h('button', { type: 'button', className: 'ettsp-btn small', onClick: requestNewPreset }, `＋ ${t('newPreset')}`)), h('div', { className: 'ettsp-preset-list' }, presetsLoading
                ? h('div', { className: 'ettsp-empty', role: 'status' }, t('loading'))
                : presetsError
                    ? h('div', { className: 'ettsp-empty', role: 'alert' }, h('div', {}, presetsError), h('div', { style: { marginTop: 12 } }, h('button', { type: 'button', className: 'ettsp-btn', onClick: () => void loadPresets() }, t('retry'))))
                    : presets.length === 0
                        ? h('div', { className: 'ettsp-empty' }, h('div', { style: { fontWeight: 600, marginBottom: 6 } }, t('emptyTitle')), h('div', {}, t('emptyBody')), h('div', { style: { marginTop: 12 } }, h('button', { type: 'button', className: 'ettsp-btn', onClick: requestNewPreset }, t('emptyAction'))))
                        : presets.map((preset) => h('div', {
                            key: preset.id,
                            className: `ettsp-preset${preset.id === selectedId ? ' active' : ''}`,
                        }, h('button', {
                            type: 'button',
                            className: 'ettsp-preset-main',
                            'aria-current': preset.id === selectedId ? 'true' : undefined,
                            onClick: () => requestApplyPreset(preset),
                        }, h('span', { className: 'ettsp-preset-name' }, preset.name), h('span', { className: 'ettsp-preset-voice' }, `${voiceLabelOf(preset.voice, voices)} · ${preset.voice}`), h('span', { className: 'ettsp-preset-params' }, summaryOf(t, preset.voice, percentOf(preset.rate), percentOf(preset.volume), hertzOf(preset.pitch), voices)), h('span', { className: 'ettsp-preset-time' }, formatTime(preset.updatedAt))), h('div', { className: 'ettsp-preset-actions' }, h('button', {
                            type: 'button',
                            className: 'ettsp-btn small',
                            disabled: saveBusy,
                            onClick: () => {
                                if (saveBusy)
                                    return;
                                const copyName = uniqueName(`${preset.name} 副本`, presets);
                                setSaveBusy(true);
                                void api('/presets', {
                                    method: 'POST',
                                    body: JSON.stringify({
                                        preset: {
                                            name: copyName,
                                            voice: preset.voice,
                                            rate: preset.rate,
                                            volume: preset.volume,
                                            pitch: preset.pitch,
                                            note: preset.note,
                                        },
                                    }),
                                })
                                    .then(async (response) => {
                                    if (!mounted.current)
                                        return;
                                    showNotice('success', t('copied', { name: response.preset.name }));
                                    await loadPresets();
                                })
                                    .catch((error) => {
                                    if (mounted.current)
                                        showNotice('error', t('saveFailed', { message: errorMessage(error) }));
                                })
                                    .finally(() => {
                                    if (mounted.current)
                                        setSaveBusy(false);
                                });
                            },
                        }, t('copy')), h('button', {
                            type: 'button',
                            className: 'ettsp-btn small danger',
                            onClick: () => setDialog({ kind: 'delete', preset }),
                        }, t('delete')))))), h('div', { className: 'ettsp-presets-foot' }, h('button', { type: 'button', className: 'ettsp-btn small', onClick: () => importRef.current?.click() }, t('import')), h('a', { className: 'ettsp-btn small', href: `${API}/presets/export`, download: '' }, t('export')), h('input', {
                ref: importRef,
                type: 'file',
                accept: '.json,application/json',
                style: { display: 'none' },
                onChange: (event) => {
                    const file = event.target.files?.[0];
                    importFile(file);
                    event.target.value = '';
                },
            })));
            const editor = h('section', { className: 'ettsp-editor' }, notice
                ? h('div', {
                    className: `ettsp-notice ${notice.kind}`,
                    role: notice.kind === 'error' ? 'alert' : 'status',
                    'aria-live': 'polite',
                }, h('span', {}, notice.text), h('button', {
                    type: 'button',
                    className: 'ettsp-btn small ghost',
                    'aria-label': t('noticeClose'),
                    onClick: () => setNotice(null),
                }, '✕'))
                : null, h('div', { className: 'ettsp-section' }, h('div', { className: 'ettsp-field' }, h('label', { className: 'ettsp-label', htmlFor: 'ettsp-name' }, t('nameLabel')), h('input', {
                id: 'ettsp-name',
                ref: nameRef,
                className: 'ettsp-input',
                type: 'text',
                value: name,
                placeholder: t('namePlaceholder'),
                onChange: (event) => setName(event.target.value),
            })), h('div', { className: 'ettsp-field' }, h('span', { className: 'ettsp-label' }, t('voiceLabel')), h('div', { className: 'ettsp-voice-filters' }, h('label', {}, h('span', { className: 'ettsp-note' }, t('filterLanguage')), h('select', {
                className: 'ettsp-select',
                value: voiceLang,
                disabled: voicesLoading,
                'aria-label': t('filterLanguage'),
                onChange: (event) => changeVoiceLanguage(event.target.value),
            }, h('option', { value: '' }, t('allLanguages')), ...voiceFacets.languages.map((entry) => h('option', { key: entry.code, value: entry.code }, `${localeDisplayName('language', entry.code, displayLocale)} (${entry.count})`)))), h('label', {}, h('span', { className: 'ettsp-note' }, t('filterRegion')), h('select', {
                className: 'ettsp-select',
                value: voiceRegion,
                disabled: voicesLoading || !voiceLang,
                'aria-label': t('filterRegion'),
                onChange: (event) => changeVoiceRegion(event.target.value),
            }, h('option', { value: '' }, t('allRegions')), ...regionOptions.map((entry) => h('option', { key: `${entry.language}-${entry.region}`, value: entry.region }, `${localeDisplayName('region', entry.region, displayLocale)} (${entry.count})`)))), h('span', { className: 'ettsp-note' }, t('filterCount', { n: (voices ?? []).length }))), h(VoicePicker, {
                voices: voices ?? [],
                value: voice,
                onChange: setVoice,
                t,
                disabled: previewBusy,
                loading: voicesLoading,
            }), !voiceInFilter && voice
                ? h('span', { className: 'ettsp-note ettsp-audio-stale' }, t('voiceOutsideFilter', { voice: voiceLabelOf(voice, voices) }))
                : null, voicesInfo.message
                ? h('span', { className: 'ettsp-note' }, voicesInfo.message)
                : voicesInfo.fetchedAt
                    ? h('span', { className: 'ettsp-note' }, t('voicesHint', { time: formatTime(voicesInfo.fetchedAt) }))
                    : null), h('div', { className: 'ettsp-field' }, h('label', { className: 'ettsp-label', htmlFor: 'ettsp-text' }, t('textLabel')), h('textarea', {
                id: 'ettsp-text',
                className: 'ettsp-textarea',
                value: text,
                spellCheck: false,
                onChange: (event) => setText(event.target.value),
            }), h('div', { className: 'ettsp-meta' }, h('span', { style: overLimit ? { color: 'var(--dsw-alias-state-error-primary)' } : undefined }, t('charsCount', { n: chars })), h('span', {}, t('charsLimit', { n: MAX_CHARS })))), h('div', { className: 'ettsp-field' }, h('span', { className: 'ettsp-label' }, t('summaryLabel')), h('div', { className: 'ettsp-summary' }, summaryOf(t, voice, rate, volume, pitch, voices)), h(Slider, { label: t('rateLabel'), value: rate, onValue: setRate, min: -PARAM_LIMIT, max: PARAM_LIMIT, step: 1, unit: '%', format: percentOf, t }), h(Slider, { label: t('volumeLabel'), value: volume, onValue: setVolume, min: -PARAM_LIMIT, max: PARAM_LIMIT, step: 1, unit: '%', format: percentOf, t }), h(Slider, { label: t('pitchLabel'), value: pitch, onValue: setPitch, min: -PARAM_LIMIT, max: PARAM_LIMIT, step: 1, unit: 'Hz', format: hertzOf, t })), h('div', { className: 'ettsp-field' }, h('label', { className: 'ettsp-label', htmlFor: 'ettsp-note' }, t('noteLabel')), h('input', {
                id: 'ettsp-note',
                className: 'ettsp-input',
                type: 'text',
                value: note,
                placeholder: t('notePlaceholder'),
                onChange: (event) => setNote(event.target.value),
            })), h('div', { className: 'ettsp-actions' }, h('button', {
                type: 'button',
                className: 'ettsp-btn primary',
                disabled: saveBusy,
                onClick: () => void savePreset(selectedId ? 'update' : 'create'),
            }, saveBusy ? t('saveRunning') : selectedId ? t('update') : t('save')), h('button', {
                type: 'button',
                className: 'ettsp-btn',
                disabled: saveBusy,
                onClick: () => void copyPreset(),
            }, t('copy')), h('button', {
                type: 'button',
                className: 'ettsp-btn danger',
                disabled: saveBusy || !selectedPreset,
                onClick: () => selectedPreset && setDialog({ kind: 'delete', preset: selectedPreset }),
            }, t('delete')), h('span', { className: 'ettsp-spacer' }), previewBusy && h('button', { type: 'button', className: 'ettsp-btn', onClick: () => void cancelPreview() }, t('cancelPreview')), h('button', {
                type: 'button',
                className: 'ettsp-btn primary',
                disabled: previewBusy || selfCheckBusy || overLimit || chars === 0,
                onClick: () => void runPreview(),
            }, previewBusy ? t('previewRunning') : t('preview'))), audio
                ? h('div', { className: 'ettsp-audio-box' }, h('audio', {
                    ref: audioRef,
                    className: 'ettsp-audio',
                    controls: true,
                    preload: 'auto',
                    src: audio.url,
                }), audio.params
                    ? h('div', { className: 'ettsp-note' }, `${t('audioParams')}：${summaryOf(t, audio.params.voice, audio.params.rate, audio.params.volume, audio.params.pitch, voices)}`)
                    : null, audio.params &&
                    (audio.params.voice !== voice ||
                        audio.params.rate !== rate ||
                        audio.params.volume !== volume ||
                        audio.params.pitch !== pitch)
                    ? h('div', { className: 'ettsp-note ettsp-audio-stale' }, t('audioStale'))
                    : null, h('div', { className: 'ettsp-meta' }, h('span', {}, `${audio.filename} · ${formatSize(audio.bytes)} · ${t('charsCount', { n: audio.chars })}`), h('div', { className: 'ettsp-row' }, h('button', {
                    type: 'button',
                    className: 'ettsp-btn small',
                    onClick: () => {
                        const element = audioRef.current;
                        if (!element)
                            return;
                        element.pause();
                        element.currentTime = 0;
                    },
                }, t('stop')), h('button', {
                    type: 'button',
                    className: 'ettsp-btn small',
                    onClick: () => {
                        const element = audioRef.current;
                        if (!element)
                            return;
                        element.currentTime = 0;
                        const promise = element.play();
                        if (promise && typeof promise.catch === 'function')
                            promise.catch(() => undefined);
                    },
                }, t('replay')), h('a', {
                    className: 'ettsp-btn small',
                    href: audio.downloadUrl,
                    download: audio.filename,
                }, t('download')))))
                : null, selfCheckRecord
                ? h('div', {
                    className: 'ettsp-note',
                    style: selfCheckRecord.ok ? undefined : { color: 'var(--dsw-alias-state-error-primary)' },
                }, selfCheckRecord.ok
                    ? t('selfCheckOk', { bytes: selfCheckRecord.bytes, ms: selfCheckRecord.ms })
                    : t('selfCheckFailed', { message: selfCheckRecord.message }))
                : null));
            const dialogElement = !dialog
                ? null
                : dialog.kind === 'delete'
                    ? h(ConfirmDialog, {
                        title: t('confirmDeleteTitle'),
                        body: t('confirmDeleteBody', { name: dialog.preset.name }),
                        confirmLabel: t('delete'),
                        cancelLabel: t('cancel'),
                        danger: true,
                        onConfirm: () => void deletePreset(dialog.preset),
                        onCancel: () => setDialog(null),
                    })
                    : dialog.kind === 'duplicate'
                        ? h(ConfirmDialog, {
                            title: t('duplicateTitle'),
                            body: t('duplicateBody', { name: dialog.name }),
                            confirmLabel: t('overwrite'),
                            cancelLabel: t('cancel'),
                            extraLabel: t('rename'),
                            onConfirm: () => void savePreset('overwrite', dialog.name),
                            onExtra: () => {
                                setDialog(null);
                                setTimeout(() => nameRef.current?.focus(), 0);
                            },
                            onCancel: () => setDialog(null),
                        })
                        : h(ConfirmDialog, {
                            title: t('discardTitle'),
                            body: t('discardBody'),
                            confirmLabel: t('discardConfirm'),
                            cancelLabel: t('cancel'),
                            onConfirm: () => {
                                const target = dialog.preset;
                                setDialog(null);
                                if (target)
                                    applyPreset(target);
                                else
                                    clearForm();
                            },
                            onCancel: () => setDialog(null),
                        });
            return h('div', { className: 'ettsp-root' }, h('style', {}, STYLE_TEXT), header, h('div', { className: 'ettsp-body' }, presetList, editor), dialogElement);
        }
        const STYLE_TEXT = `
.ettsp-root{display:flex;flex-direction:column;height:100%;min-height:0;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-size:14px;container-type:inline-size}
.ettsp-header{padding:14px 18px 12px;border-bottom:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);flex:0 0 auto}
.ettsp-title-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.ettsp-title{font-size:17px;font-weight:600;margin:0}
.ettsp-pill{display:inline-flex;align-items:center;gap:6px;padding:2px 9px;border-radius:999px;border:1px solid var(--dsw-alias-border-l1);font-size:12px;color:var(--dsw-alias-label-secondary);white-space:nowrap}
.ettsp-dot{width:7px;height:7px;border-radius:50%;background:var(--dsw-alias-state-success-primary)}
.ettsp-dot.bad{background:var(--dsw-alias-state-error-primary)}
.ettsp-dot.idle{background:var(--dsw-alias-state-idle-primary)}
.ettsp-spacer{flex:1 1 auto}
.ettsp-top-actions{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.ettsp-sub{margin:8px 0 0;font-size:12px;line-height:1.6;color:var(--dsw-alias-label-secondary)}
.ettsp-error-line{margin-top:8px;padding:6px 10px;border-radius:8px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-state-error-primary);font-size:12px;line-height:1.5;overflow-wrap:anywhere}
.ettsp-error-line.recovered{color:var(--dsw-alias-label-secondary)}
.ettsp-body{display:flex;flex:1 1 auto;min-height:0}
.ettsp-presets{width:322px;flex:0 0 322px;display:flex;flex-direction:column;min-height:0;border-right:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1)}
.ettsp-presets-head{display:flex;align-items:center;gap:8px;padding:10px 14px;border-bottom:1px solid var(--dsw-alias-border-l1)}
.ettsp-presets-title{font-size:13px;font-weight:600}
.ettsp-count{font-size:12px;color:var(--dsw-alias-label-secondary)}
.ettsp-preset-list{flex:1 1 auto;overflow:auto;padding:8px;display:flex;flex-direction:column;gap:6px}
.ettsp-preset{display:flex;flex-direction:column;border:1px solid transparent;border-radius:10px;background:var(--dsw-alias-bg-base)}
.ettsp-preset:hover{border-color:var(--dsw-alias-border-l1)}
.ettsp-preset.active{border-color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-bg-layer-2)}
.ettsp-preset-main{display:block;width:100%;text-align:left;background:transparent;border:0;padding:9px 10px 4px;color:inherit;cursor:pointer;font:inherit;border-radius:10px}
.ettsp-preset-name{display:block;font-size:13px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ettsp-preset-voice,.ettsp-preset-params{display:block;font-size:12px;color:var(--dsw-alias-label-secondary);margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ettsp-preset-time{display:block;font-size:11px;color:var(--dsw-alias-label-secondary);opacity:.8;margin-top:3px}
.ettsp-preset-actions{display:flex;gap:4px;padding:2px 8px 8px}
.ettsp-empty{padding:26px 16px;text-align:center;color:var(--dsw-alias-label-secondary);font-size:13px;line-height:1.7}
.ettsp-presets-foot{display:flex;gap:8px;padding:10px 14px;border-top:1px solid var(--dsw-alias-border-l1)}
.ettsp-editor{flex:1 1 auto;min-width:0;overflow:auto;padding:16px 20px 28px}
.ettsp-section{display:flex;flex-direction:column;gap:2px;max-width:760px}
.ettsp-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.ettsp-label{font-size:12px;font-weight:600;color:var(--dsw-alias-label-secondary);letter-spacing:.2px}
.ettsp-field{display:flex;flex-direction:column;gap:6px;margin-bottom:14px}
.ettsp-input,.ettsp-textarea{width:100%;box-sizing:border-box;padding:8px 10px;border-radius:8px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;outline:none}
.ettsp-input:focus,.ettsp-textarea:focus{border-color:var(--dsw-alias-brand-primary)}
.ettsp-select{box-sizing:border-box;padding:5px 8px;border-radius:8px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;max-width:230px}
.ettsp-select:disabled{opacity:.55;cursor:not-allowed}
.ettsp-voice-filters{display:flex;align-items:center;gap:8px 14px;flex-wrap:wrap}
.ettsp-voice-filters label{display:inline-flex;align-items:center;gap:6px}
.ettsp-voice-filters .ettsp-note{margin-top:0}
.ettsp-textarea{min-height:96px;resize:vertical;line-height:1.6}
.ettsp-meta{display:flex;justify-content:space-between;gap:10px;font-size:11px;color:var(--dsw-alias-label-secondary);align-items:center;flex-wrap:wrap}
.ettsp-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:6px 12px;min-height:30px;border-radius:8px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;cursor:pointer;text-decoration:none;box-sizing:border-box}
.ettsp-btn:hover:not(:disabled){border-color:var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2)}
.ettsp-btn:disabled{opacity:.55;cursor:not-allowed}
.ettsp-btn.primary{background:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary);color:#fff}
.ettsp-btn.danger{color:var(--dsw-alias-state-error-primary)}
.ettsp-btn.ghost{border-color:transparent;background:transparent}
.ettsp-btn.small{padding:3px 8px;min-height:24px;font-size:12px}
.ettsp-slider{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:4px 0 10px}
.ettsp-slider-top{display:flex;align-items:center;gap:10px;flex:1 1 auto;min-width:0}
.ettsp-slider-top .ettsp-label{flex:0 0 40px}
.ettsp-slider-value{font-variant-numeric:tabular-nums;font-size:13px;font-weight:600;min-width:62px;text-align:right}
.ettsp-range{flex:1 1 auto;min-width:120px;accent-color:var(--dsw-alias-brand-primary)}
.ettsp-num{width:78px;padding:4px 6px;border-radius:6px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:inherit;font:inherit;font-size:13px;box-sizing:border-box}
.ettsp-summary{padding:9px 12px;border-radius:8px;background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);font-size:13px;margin-bottom:6px}
.ettsp-actions{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0 10px;align-items:center}
.ettsp-notice{display:flex;align-items:center;gap:10px;padding:8px 12px;border-radius:8px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);font-size:13px;margin-bottom:12px}
.ettsp-notice .ettsp-btn{margin-left:auto}
.ettsp-notice.error{color:var(--dsw-alias-state-error-primary);border-color:var(--dsw-alias-state-error-primary)}
.ettsp-notice.success{color:var(--dsw-alias-state-success-primary)}
.ettsp-notice.warn{color:var(--dsw-alias-state-warn-primary)}
.ettsp-notice.info{color:var(--dsw-alias-label-secondary)}
.ettsp-note{font-size:11px;line-height:1.6;color:var(--dsw-alias-label-secondary);margin-top:4px}
.ettsp-audio-stale{color:var(--dsw-alias-state-warn-primary)}
.ettsp-audio-box{margin-top:12px;padding:12px;border-radius:10px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);display:flex;flex-direction:column;gap:8px}
.ettsp-audio{width:100%}
.ettsp-voice{position:relative}
.ettsp-voice-trigger{display:flex;align-items:center;justify-content:space-between;gap:8px;text-align:left;cursor:pointer}
.ettsp-voice-pop{position:absolute;z-index:20;top:calc(100% + 4px);left:0;right:0;background:var(--dsw-alias-bg-overlay);border:1px solid var(--dsw-alias-border-l2);border-radius:10px;box-shadow:0 12px 28px rgba(0,0,0,.22);display:flex;flex-direction:column;max-height:340px;overflow:hidden}
.ettsp-voice-search{padding:8px;border-bottom:1px solid var(--dsw-alias-border-l1)}
.ettsp-voice-list{overflow:auto}
.ettsp-voice-group{padding:6px 10px 2px;font-size:11px;font-weight:600;color:var(--dsw-alias-label-secondary);position:sticky;top:0;background:var(--dsw-alias-bg-overlay);z-index:1}
.ettsp-voice-option{display:flex;flex-direction:column;gap:2px;padding:6px 10px;cursor:pointer;border:0;background:transparent;text-align:left;width:100%;color:inherit;font:inherit}
.ettsp-voice-option.active{background:var(--dsw-alias-bg-layer-2)}
.ettsp-voice-option.selected{box-shadow:inset 2px 0 0 var(--dsw-alias-brand-primary)}
.ettsp-voice-friendly{font-size:13px}
.ettsp-voice-short{font-size:11px;color:var(--dsw-alias-label-secondary)}
.ettsp-overlay{position:fixed;inset:0;z-index:50;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.5);padding:20px}
.ettsp-dialog{width:min(440px,100%);background:var(--dsw-alias-bg-overlay);border:1px solid var(--dsw-alias-border-l2);border-radius:12px;padding:18px;box-shadow:0 18px 48px rgba(0,0,0,.35);display:flex;flex-direction:column;gap:12px}
.ettsp-dialog-title{font-size:15px;font-weight:600}
.ettsp-dialog-body{font-size:13px;color:var(--dsw-alias-label-secondary);line-height:1.6}
.ettsp-dialog-actions{display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap}
.ettsp-root :focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
@media (max-width:860px){
 .ettsp-body{flex-direction:column}
 .ettsp-presets{width:auto;flex:0 0 auto;max-height:40vh;border-right:none;border-bottom:1px solid var(--dsw-alias-border-l1)}
 .ettsp-editor{padding:14px}
 .ettsp-section{max-width:none}
 .ettsp-voice-pop{max-height:260px}
}
@container (max-width:860px){
 .ettsp-body{flex-direction:column}
 .ettsp-presets{width:auto;flex:0 0 auto;max-height:40vh;border-right:none;border-bottom:1px solid var(--dsw-alias-border-l1)}
 .ettsp-editor{padding:14px}
 .ettsp-section{max-width:none}
 .ettsp-voice-pop{max-height:260px}
}
`;
        /* ------------------------------------------------------------- plugin */
        return {
            inject: ['slots', 'locale'],
            apply(ctx) {
                ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'edge-tts: dictionaries');
                const t = ctx.locale.bind(NS);
                ctx.effect(() => ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
                    name: 'sidebar.panellist',
                    id: PANEL_ID,
                    order: 25,
                    locale: NS,
                    label: () => translate(t, 'panel', null),
                }, PanelIcon)), 'edge-tts: sidebar entry');
                ctx.effect(() => ctx.slots.inject('main', () => ctx.slots.register({
                    name: 'main',
                    key: PANEL_ID,
                    locale: NS,
                    inject: () => {
                        let active = '';
                        try {
                            active = ctx.locale.getLocale?.()?.active ?? '';
                        }
                        catch {
                            active = '';
                        }
                        return {
                            close: () => {
                                const layout = ctx.get('layout');
                                if (layout)
                                    layout.selectPanel(null);
                            },
                            voiceFilter: environmentVoiceFilter(active),
                            displayLocale: active,
                        };
                    },
                }, EdgeTtsPage)), 'edge-tts: page');
            },
        };
    },
});
