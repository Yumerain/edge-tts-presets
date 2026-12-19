/** Parameter contracts shared by presets, the HTTP preview, and the agent tools. */

export interface ProsodyParams {
  rate: string
  volume: string
  pitch: string
}

export interface ParamError {
  code: string
  message: string
}

export const DEFAULT_VOICE = 'zh-CN-XiaoxiaoNeural'
export const DEFAULT_TEXT = '你好，欢迎使用 Edge TTS 语音预设。这是一段中文试听文本，可以在这里输入任意内容。'
export const MAX_TEXT_CHARS = 5000
export const PARAM_MIN = -50
export const PARAM_MAX = 50

const PERCENT_PATTERN = /^([+-])?(\d{1,3}%?)$/u
const HERTZ_PATTERN = /^([+-])?(\d{1,3}(?:Hz|hz)?)$/u
const VOICE_PATTERN = /^[A-Za-z]{2,3}(?:-[A-Za-z0-9]+)+$/u

function signedNumber(raw: string, pattern: RegExp, unit: 'percent' | 'hertz'): { sign: string; value: number } | undefined {
  const match = pattern.exec(raw.trim())
  if (!match) return undefined
  const digits = match[2].replace(unit === 'percent' ? '%' : /(?:Hz|hz)$/u, '')
  const value = Number.parseInt(digits, 10)
  if (!Number.isInteger(value)) return undefined
  const sign = match[1] === '-' ? '-' : '+'
  return { sign, value }
}

export function normalizePercent(raw: unknown, label: string): string | ParamError {
  if (typeof raw === 'number') raw = `${raw}%`
  if (typeof raw !== 'string') return { code: 'bad-param', message: `${label}需要一个字符串，例如 "+10%"` }
  const parsed = signedNumber(raw, PERCENT_PATTERN, 'percent')
  if (!parsed) return { code: 'bad-param', message: `${label}格式无效："${raw}"，应为 -50% ~ +50%，例如 "+10%"` }
  if (parsed.value > PARAM_MAX) {
    return { code: 'param-out-of-range', message: `${label}需要在 -${PARAM_MAX}% ~ +${PARAM_MAX}% 之间，收到 "${raw}"` }
  }
  return `${parsed.sign}${parsed.value}%`
}

export function normalizeHertz(raw: unknown, label: string): string | ParamError {
  if (typeof raw === 'number') raw = `${raw}Hz`
  if (typeof raw !== 'string') return { code: 'bad-param', message: `${label}需要一个字符串，例如 "+10Hz"` }
  const parsed = signedNumber(raw, HERTZ_PATTERN, 'hertz')
  if (!parsed) return { code: 'bad-param', message: `${label}格式无效："${raw}"，应为 -50Hz ~ +50Hz，例如 "+10Hz"` }
  if (parsed.value > PARAM_MAX) {
    return { code: 'param-out-of-range', message: `${label}需要在 -${PARAM_MAX}Hz ~ +${PARAM_MAX}Hz 之间，收到 "${raw}"` }
  }
  return `${parsed.sign}${parsed.value}Hz`
}

export function normalizeVoice(raw: unknown, label = '音色'): string | ParamError {
  if (typeof raw !== 'string' || raw.trim() === '') {
    return { code: 'bad-param', message: `${label}需要一个音色 ShortName，例如 "${DEFAULT_VOICE}"` }
  }
  const voice = raw.trim()
  if (!VOICE_PATTERN.test(voice)) {
    return { code: 'bad-param', message: `${label} "${voice}" 不像一个有效的音色 ShortName，例如 "${DEFAULT_VOICE}"` }
  }
  return voice
}

export interface ResolvedParams extends ProsodyParams {
  voice: string
}

/** Validate one explicit parameter set; returns a readable error instead of throwing. */
export function resolveParams(input: { voice?: unknown; rate?: unknown; volume?: unknown; pitch?: unknown }): ResolvedParams | ParamError {
  const voice = input.voice === undefined ? DEFAULT_VOICE : normalizeVoice(input.voice)
  if (typeof voice !== 'string') return voice

  const rate = input.rate === undefined ? '+0%' : normalizePercent(input.rate, '语速')
  if (typeof rate !== 'string') return rate

  const volume = input.volume === undefined ? '+0%' : normalizePercent(input.volume, '音量')
  if (typeof volume !== 'string') return volume

  const pitch = input.pitch === undefined ? '+0Hz' : normalizeHertz(input.pitch, '音调')
  if (typeof pitch !== 'string') return pitch

  return { voice, rate, volume, pitch }
}

export function isParamError(value: unknown): value is ParamError {
  return typeof value === 'object' && value !== null && typeof (value as ParamError).message === 'string'
}

/** Count user-visible characters (code points, so emoji count once). */
export function countChars(text: string): number {
  return Array.from(text).length
}

export function normalizeText(raw: unknown): string | ParamError {
  if (typeof raw !== 'string') return { code: 'bad-text', message: '文本需要一个字符串' }
  const text = raw.trim()
  if (text.length === 0) return { code: 'empty-text', message: '文本为空，请输入要合成的文字' }
  if (countChars(text) > MAX_TEXT_CHARS) {
    return {
      code: 'text-too-long',
      message: `文本超长：${countChars(text)} 字符，单次上限 ${MAX_TEXT_CHARS} 字符。请拆分后分批合成。`,
    }
  }
  return text
}

export function escapeXml(text: string): string {
  return text
    .replace(/&/gu, '&amp;')
    .replace(/</gu, '&lt;')
    .replace(/>/gu, '&gt;')
    .replace(/"/gu, '&quot;')
    .replace(/'/gu, '&apos;')
}

/** Characters after which a byte-boundary chunk may end without cutting a sentence. */
const BREAK_CHARS = new Set(['。', '！', '？', '；', '.', '!', '?', ';', '，', ',', '\n'])

/**
 * Split text into chunks whose UTF-8 encoding stays under `maxBytes`, preferring
 * sentence and clause boundaries. Code-point iteration keeps surrogate pairs (and
 * therefore emoji) intact, and no chunk can split one UTF-8 sequence.
 */
export function chunkText(text: string, maxBytes: number): string[] {
  if (Buffer.byteLength(text, 'utf8') <= maxBytes) return [text]

  const chunks: string[] = []
  let current = ''
  let currentBytes = 0
  let lastBreak = -1

  const flush = (): void => {
    const trimmed = current.trim()
    if (trimmed.length > 0) chunks.push(trimmed)
    current = ''
    currentBytes = 0
    lastBreak = -1
  }

  for (const char of Array.from(text)) {
    const bytes = Buffer.byteLength(char, 'utf8')
    if (currentBytes + bytes > maxBytes && current.length > 0) {
      if (lastBreak > 0 && lastBreak < current.length) {
        const head = current.slice(0, lastBreak)
        const tail = current.slice(lastBreak)
        const trimmedHead = head.trim()
        if (trimmedHead.length > 0) chunks.push(trimmedHead)
        current = tail
        currentBytes = Buffer.byteLength(tail, 'utf8')
        lastBreak = -1
      } else {
        flush()
      }
    }
    current += char
    currentBytes += bytes
    if (BREAK_CHARS.has(char)) lastBreak = current.length
  }
  flush()
  return chunks
}
