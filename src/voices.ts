/**
 * Voice catalogue for the Edge Read Aloud service.
 *
 * The live list is cached for 24 hours in the plugin data directory. When the
 * network or the service fails, a built-in set of common voices keeps the page
 * usable (it is what the voice picker falls back to).
 */
import { readFile, mkdir, rename, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { VOICES_URL } from './engine.js'

export interface Voice {
  ShortName: string
  Gender: string
  Locale: string
  LocaleName: string
  FriendlyName: string
}

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0'

/** Common voices used when the live catalogue cannot be fetched. */
export const BUILTIN_VOICES: Voice[] = [
  { ShortName: 'zh-CN-XiaoxiaoNeural', Gender: 'Female', Locale: 'zh-CN', LocaleName: 'Chinese (Mandarin, Simplified)', FriendlyName: 'Microsoft Xiaoxiao Online (Natural) - Chinese (Mainland)' },
  { ShortName: 'zh-CN-XiaoyiNeural', Gender: 'Female', Locale: 'zh-CN', LocaleName: 'Chinese (Mandarin, Simplified)', FriendlyName: 'Microsoft Xiaoyi Online (Natural) - Chinese (Mainland)' },
  { ShortName: 'zh-CN-YunxiNeural', Gender: 'Male', Locale: 'zh-CN', LocaleName: 'Chinese (Mandarin, Simplified)', FriendlyName: 'Microsoft Yunxi Online (Natural) - Chinese (Mainland)' },
  { ShortName: 'zh-CN-YunjianNeural', Gender: 'Male', Locale: 'zh-CN', LocaleName: 'Chinese (Mandarin, Simplified)', FriendlyName: 'Microsoft Yunjian Online (Natural) - Chinese (Mainland)' },
  { ShortName: 'zh-CN-YunxiaNeural', Gender: 'Male', Locale: 'zh-CN', LocaleName: 'Chinese (Mandarin, Simplified)', FriendlyName: 'Microsoft Yunxia Online (Natural) - Chinese (Mainland)' },
  { ShortName: 'zh-CN-YunyangNeural', Gender: 'Male', Locale: 'zh-CN', LocaleName: 'Chinese (Mandarin, Simplified)', FriendlyName: 'Microsoft Yunyang Online (Natural) - Chinese (Mainland)' },
  { ShortName: 'zh-CN-liaoning-XiaobeiNeural', Gender: 'Female', Locale: 'zh-CN-liaoning', LocaleName: 'Chinese (Northeastern Mandarin, Simplified)', FriendlyName: 'Microsoft Xiaobei Online (Natural) - Chinese (Northeastern Mandarin)' },
  { ShortName: 'zh-CN-shaanxi-XiaoniNeural', Gender: 'Female', Locale: 'zh-CN-shaanxi', LocaleName: 'Chinese (Zhongyuan Mandarin Shaanxi, Simplified)', FriendlyName: 'Microsoft Xiaoni Online (Natural) - Chinese (Zhongyuan Mandarin Shaanxi)' },
  { ShortName: 'zh-TW-HsiaoChenNeural', Gender: 'Female', Locale: 'zh-TW', LocaleName: 'Chinese (Taiwanese Mandarin, Traditional)', FriendlyName: 'Microsoft HsiaoChen Online (Natural) - Chinese (Taiwan)' },
  { ShortName: 'zh-TW-YunJheNeural', Gender: 'Male', Locale: 'zh-TW', LocaleName: 'Chinese (Taiwanese Mandarin, Traditional)', FriendlyName: 'Microsoft YunJhe Online (Natural) - Chinese (Taiwan)' },
  { ShortName: 'zh-HK-HiuGaaiNeural', Gender: 'Female', Locale: 'zh-HK', LocaleName: 'Chinese (Cantonese, Traditional)', FriendlyName: 'Microsoft HiuGaai Online (Natural) - Chinese (Cantonese Traditional)' },
  { ShortName: 'zh-HK-HiuMaanNeural', Gender: 'Female', Locale: 'zh-HK', LocaleName: 'Chinese (Cantonese, Traditional)', FriendlyName: 'Microsoft HiuMaan Online (Natural) - Chinese (Hong Kong SAR)' },
  { ShortName: 'zh-HK-WanLungNeural', Gender: 'Male', Locale: 'zh-HK', LocaleName: 'Chinese (Cantonese, Traditional)', FriendlyName: 'Microsoft WanLung Online (Natural) - Chinese (Hong Kong SAR)' },
  { ShortName: 'en-US-AriaNeural', Gender: 'Female', Locale: 'en-US', LocaleName: 'English (United States)', FriendlyName: 'Microsoft Aria Online (Natural) - English (United States)' },
  { ShortName: 'en-US-GuyNeural', Gender: 'Male', Locale: 'en-US', LocaleName: 'English (United States)', FriendlyName: 'Microsoft Guy Online (Natural) - English (United States)' },
  { ShortName: 'en-US-JennyNeural', Gender: 'Female', Locale: 'en-US', LocaleName: 'English (United States)', FriendlyName: 'Microsoft Jenny Online (Natural) - English (United States)' },
  { ShortName: 'en-GB-SoniaNeural', Gender: 'Female', Locale: 'en-GB', LocaleName: 'English (United Kingdom)', FriendlyName: 'Microsoft Sonia Online (Natural) - English (United Kingdom)' },
  { ShortName: 'ja-JP-NanamiNeural', Gender: 'Female', Locale: 'ja-JP', LocaleName: 'Japanese (Japan)', FriendlyName: 'Microsoft Nanami Online (Natural) - Japanese (Japan)' },
  { ShortName: 'ko-KR-SunHiNeural', Gender: 'Female', Locale: 'ko-KR', LocaleName: 'Korean (Korea)', FriendlyName: 'Microsoft SunHi Online (Natural) - Korean (Korea)' },
  { ShortName: 'de-DE-KatjaNeural', Gender: 'Female', Locale: 'de-DE', LocaleName: 'German (Germany)', FriendlyName: 'Microsoft Katja Online (Natural) - German (Germany)' },
  { ShortName: 'fr-FR-DeniseNeural', Gender: 'Female', Locale: 'fr-FR', LocaleName: 'French (France)', FriendlyName: 'Microsoft Denise Online (Natural) - French (France)' },
]

export interface VoiceSnapshot {
  voices: Voice[]
  fetchedAt: number
  source: 'live' | 'cache' | 'builtin' | 'stale'
  error?: string
}

export interface VoiceFacets {
  languages: Array<{ code: string; count: number }>
  regions: Array<{ language: string; region: string; name: string; count: number }>
}

/** Primary language subtag of a voice locale (`zh-CN-liaoning` → `zh`). */
export function languageOfLocale(locale: string): string {
  return String(locale ?? '').split('-')[0].toLowerCase()
}

/** Region subtag of a voice locale (`zh-CN-liaoning` → `CN`); empty when absent. */
export function regionOfLocale(locale: string): string {
  const parts = String(locale ?? '').split('-')
  return parts.length > 1 && /^[A-Za-z]{2}$/u.test(parts[1]) ? parts[1].toUpperCase() : ''
}

/** Language and region counts over a full voice list, for the page's filter controls. */
export function voiceFacets(voices: Voice[]): VoiceFacets {
  const languages = new Map<string, number>()
  const regions = new Map<string, { language: string; region: string; name: string; count: number }>()
  for (const voice of voices) {
    const language = languageOfLocale(voice.Locale)
    const region = regionOfLocale(voice.Locale)
    if (!language) continue
    languages.set(language, (languages.get(language) ?? 0) + 1)
    if (region) {
      const key = `${language}-${region}`
      const entry = regions.get(key)
      if (entry) entry.count += 1
      else regions.set(key, { language, region, name: voice.LocaleName || voice.Locale, count: 1 })
    }
  }
  return {
    languages: Array.from(languages, ([code, count]) => ({ code, count })).sort((a, b) => a.code.localeCompare(b.code)),
    regions: Array.from(regions.values()).sort(
      (a, b) => a.language.localeCompare(b.language) || a.region.localeCompare(b.region),
    ),
  }
}

/** Keep voices matching a language code and/or region code; both are optional. */
export function filterVoices(voices: Voice[], language: string, region: string): Voice[] {
  const lang = language ? language.toLowerCase() : ''
  const reg = region ? region.toUpperCase() : ''
  return voices.filter((voice) => {
    if (lang && languageOfLocale(voice.Locale) !== lang) return false
    if (reg && regionOfLocale(voice.Locale) !== reg) return false
    return true
  })
}

const TTL_MS = 24 * 60 * 60 * 1000

function isVoice(value: unknown): value is Voice {
  if (typeof value !== 'object' || value === null) return false
  const voice = value as Record<string, unknown>
  return typeof voice.ShortName === 'string' && typeof voice.Locale === 'string' && typeof voice.FriendlyName === 'string'
}

function normalizeVoiceList(value: unknown): Voice[] {
  if (!Array.isArray(value)) return []
  return value.filter(isVoice).map((voice) => ({
    ShortName: voice.ShortName,
    Gender: typeof voice.Gender === 'string' ? voice.Gender : '',
    Locale: voice.Locale,
    LocaleName: typeof voice.LocaleName === 'string' ? voice.LocaleName : voice.Locale,
    FriendlyName: voice.FriendlyName,
  }))
}

export class VoiceCache {
  readonly file: string
  private snapshot: VoiceSnapshot | null = null
  private inflight: Promise<VoiceSnapshot> | null = null

  constructor(dataDir: string) {
    this.file = join(dataDir, 'voices.json')
  }

  async load(): Promise<void> {
    try {
      const parsed: unknown = JSON.parse(await readFile(this.file, 'utf8'))
      const record = parsed as { fetchedAt?: unknown; voices?: unknown }
      const voices = normalizeVoiceList(record?.voices)
      if (voices.length > 0 && typeof record.fetchedAt === 'number') {
        this.snapshot = { voices, fetchedAt: record.fetchedAt, source: 'cache' }
      }
    } catch {
      this.snapshot = null
    }
  }

  /** Cached list when it is still fresh; used for status and the first page load. */
  current(): VoiceSnapshot | null {
    return this.snapshot
  }

  async get(force: boolean, signal?: AbortSignal): Promise<VoiceSnapshot> {
    if (!force && this.snapshot && Date.now() - this.snapshot.fetchedAt < TTL_MS) {
      return { ...this.snapshot, source: this.snapshot.source === 'builtin' ? 'builtin' : 'cache' }
    }
    if (this.inflight) return this.inflight

    this.inflight = (async () => {
      try {
        const voices = await this.fetchLive(signal)
        const snapshot: VoiceSnapshot = { voices, fetchedAt: Date.now(), source: 'live' }
        this.snapshot = snapshot
        await this.persist(voices, snapshot.fetchedAt)
        return snapshot
      } catch (error) {
        const message = (error as Error)?.message ?? String(error)
        if (this.snapshot && this.snapshot.voices.length > 0) {
          return {
            voices: this.snapshot.voices,
            fetchedAt: this.snapshot.fetchedAt,
            source: 'stale',
            error: `音色列表刷新失败，正在使用 ${Math.round((Date.now() - this.snapshot.fetchedAt) / 3600000)} 小时前的缓存：${message}`,
          }
        }
        return {
          voices: BUILTIN_VOICES,
          fetchedAt: 0,
          source: 'builtin',
          error: `音色列表拉取失败，已回退到内置常用列表：${message}`,
        }
      } finally {
        this.inflight = null
      }
    })()

    return this.inflight
  }

  private async fetchLive(signal?: AbortSignal): Promise<Voice[]> {
    const timeout = AbortSignal.timeout(20000)
    const combined = signal ? AbortSignal.any([signal, timeout]) : timeout
    const response = await fetch(VOICES_URL, {
      headers: { 'User-Agent': UA, Origin: 'chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold' },
      signal: combined,
    })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const voices = normalizeVoiceList(await response.json())
    if (voices.length === 0) throw new Error('响应中没有音色数据')
    return voices
  }

  private async persist(voices: Voice[], fetchedAt: number): Promise<void> {
    try {
      await mkdir(dirname(this.file), { recursive: true })
      const temporary = `${this.file}.${process.pid}.${Date.now()}.tmp`
      await writeFile(temporary, JSON.stringify({ fetchedAt, voices }, null, 2), 'utf8')
      await rename(temporary, this.file)
    } catch {
      // A failed cache write must not fail the request; the live list is still returned.
    }
  }
}
