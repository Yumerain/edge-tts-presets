/**
 * Sec-MS-GEC **v2** token for the Edge Read Aloud endpoint.
 *
 * Since 2026-10 Microsoft rejects v1 tokens; the token is
 * `<CS64 checksum>-<SHA-256>`, both upper-case hex, over
 * `EDGE_COPYRIGHT + windowsTicks + TrustedClientToken`.
 *
 * CS64 is a Microsoft-modified checksum: standard SHA-256 constants must NOT be
 * used to derive it. The implementation below is copied from the verified
 * upstream implementation in `msedge-tts@2.1.1` (`dist/SecMsGec.js`), itself
 * worked out from rany2/edge-tts PR #492. Keep the constants and the order of
 * operations unchanged.
 */
import { createHash } from 'node:crypto'

/** Microsoft Edge copyright line that prefixes the token input. */
const EDGE_COPYRIGHT = 'Copyright (C) Microsoft Corporation. All rights reserved.'

const SWAP_FIRST_WORD = { swappedWord: 0xef0569fb, swappedSum: 0x76f50f34, swappedProduct: 0xc3efea97 }
const SWAP_SECOND_WORD = { swappedWord: 0xc31713db, swappedSum: 0x1881ce3c, swappedProduct: 0x35bd1ec9 }
const MIX_FIRST_WORD = [0xcf98b111, 0x87085b9f, 0x12ceb96d, 0x257e1d83]
const MIX_SECOND_WORD = [0xa27416f5, 0xd38396ff, 0x7c932b89, 0xbfa49f69]

interface WordPairMultipliers {
  swappedWord: number
  swappedSum: number
  swappedProduct: number
}

function swapHalves(value: number): number {
  return ((value << 16) | (value >>> 16)) >>> 0
}

function swapTerm(word: number, key: number, multipliers: WordPairMultipliers): number {
  const sum = Math.imul(word, key) + Math.imul(swapHalves(word), multipliers.swappedWord)
  const product = Math.imul(swapHalves(sum), multipliers.swappedSum) >>> 0
  return (Math.imul(swapHalves(product), multipliers.swappedProduct) + product) >>> 0
}

function swapAndMultiply(value: number, multipliers: readonly number[]): number {
  let result = value
  for (const multiplier of multipliers) {
    result = Math.imul(swapHalves(result), multiplier) >>> 0
  }
  return result
}

/** CS64 checksum over the UTF-8 message using the first 8 bytes of its SHA-256. */
function cs64(message: Buffer, digest: Buffer): Buffer {
  const firstKey = (digest.readUInt32LE(0) | 1) >>> 0
  const secondKey = (digest.readUInt32LE(4) | 1) >>> 0

  // The message is read as little-endian 32-bit word pairs, zero-padded to a
  // whole pair.
  const padded = Buffer.alloc(Math.ceil(message.length / 8) * 8)
  message.copy(padded)

  let swapSum = 0
  let lastSwap = 0
  let mix = 0
  let mixSum = 0
  for (let offset = 0; offset < padded.length; offset += 8) {
    const firstWord = padded.readUInt32LE(offset)
    const secondWord = padded.readUInt32LE(offset + 4)

    const firstSwap = swapTerm(firstWord, firstKey, SWAP_FIRST_WORD)
    lastSwap = swapTerm(secondWord, secondKey, SWAP_SECOND_WORD)
    swapSum = (swapSum + firstSwap + lastSwap) >>> 0

    mix = swapAndMultiply(Math.imul(mix + firstWord, firstKey), MIX_FIRST_WORD)
    mixSum = (mixSum + mix) >>> 0

    mix = swapAndMultiply(Math.imul(mix + secondWord, secondKey), MIX_SECOND_WORD)
    mixSum = (mixSum + mix) >>> 0
  }

  const checksum = Buffer.alloc(8)
  checksum.writeUInt32LE((lastSwap ^ mix) >>> 0, 0)
  checksum.writeUInt32LE((swapSum ^ mixSum) >>> 0, 4)
  return checksum
}

function upperHex(bytes: Buffer): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('').toUpperCase()
}

/** Windows file-time ticks rounded down to the 300-second window. */
export function edgeTicks(now: number, clockOffsetMs: number): number {
  const roundedUnixSeconds = Math.floor((now + clockOffsetMs) / 1000) + 11644473600
  return roundedUnixSeconds - (roundedUnixSeconds % 300)
}

/** Build the value of the `Sec-MS-GEC` query parameter. */
export function secMsGec(trustedClientToken: string, now = Date.now(), clockOffsetMs = 0): string {
  const windowsTicks = edgeTicks(now, clockOffsetMs) * 10000000
  const input = Buffer.from(`${EDGE_COPYRIGHT}${windowsTicks}${trustedClientToken}`, 'utf8')
  const digest = createHash('sha256').update(input).digest()
  return `${upperHex(cs64(input, digest))}-${upperHex(digest)}`
}

/**
 * Clock skew shared by every synthesis. A non-zero value means the host clock
 * differs from Microsoft's, learned from the `Date` header of a 403 handshake.
 */
let clockOffsetMs = 0

export function getClockOffsetMs(): number {
  return clockOffsetMs
}

/** Store the offset implied by a server `Date` header; returns false for an unusable value. */
export function calibrateClock(serverDate: string | string[] | undefined, now = Date.now()): boolean {
  const raw = Array.isArray(serverDate) ? serverDate[0] : serverDate
  if (typeof raw !== 'string') return false
  const parsed = Date.parse(raw)
  if (!Number.isFinite(parsed)) return false
  clockOffsetMs = parsed - now
  return true
}
