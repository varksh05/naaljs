/**
 * Time-zone math. Every zone is handled the same way: find the UTC offset in force at an
 * instant, then read wall-clock fields from (instant + offset) with UTC getters.
 *
 * Zone ids:  'local'  — the runtime's zone
 *            'UTC'
 *            '+05:30' — a fixed offset
 *            any IANA name ('Asia/Kolkata', 'America/New_York', ...)
 */

export interface Wall {
  y: number
  M: number // 0-11
  D: number
  h: number
  m: number
  s: number
  ms: number
}

/** Epoch ms for a proleptic-Gregorian wall time read as UTC. Handles years 0-99 and overflow. */
export function utcFromParts(y: number, M: number, D: number, h = 0, m = 0, s = 0, ms = 0): number {
  const d = new Date(0)
  d.setUTCFullYear(y, M, D)
  d.setUTCHours(h, m, s, ms)
  return d.getTime()
}

export function wallToUtcMs(w: Wall): number {
  return utcFromParts(w.y, w.M, w.D, w.h, w.m, w.s, w.ms)
}

const FIXED_RE = /^([+-])(\d{2}):?(\d{2})$/

export function parseOffset(str: string): number | undefined {
  if (str === 'Z' || str === 'z') return 0
  const m = FIXED_RE.exec(str) ?? /^([+-])(\d{2})$/.exec(str)
  if (!m) return undefined
  const mins = Number(m[2]) * 60 + Number(m[3] ?? 0)
  return m[1] === '-' ? -mins : mins
}

export function formatOffset(mins: number, sep = ':'): string {
  const sign = mins < 0 ? '-' : '+'
  const abs = Math.abs(mins)
  return `${sign}${String(Math.floor(abs / 60)).padStart(2, '0')}${sep}${String(abs % 60).padStart(2, '0')}`
}

export function isFixedZone(zone: string): boolean {
  return FIXED_RE.test(zone)
}

/**
 * Old zone names some runtimes still report (V8 and ICU say "Asia/Calcutta", Firefox says "Asia/Kolkata").
 * naal always uses the current IANA name, so a server and a browser store the same string.
 */
// prettier-ignore
const MODERN: Record<string, string> = {
  'Asia/Calcutta': 'Asia/Kolkata', 'Asia/Saigon': 'Asia/Ho_Chi_Minh', 'Asia/Katmandu': 'Asia/Kathmandu',
  'Asia/Rangoon': 'Asia/Yangon', 'Europe/Kiev': 'Europe/Kyiv', 'Atlantic/Faeroe': 'Atlantic/Faroe',
  'America/Godthab': 'America/Nuuk', 'Pacific/Enderbury': 'Pacific/Kanton', 'Pacific/Truk': 'Pacific/Chuuk',
  'Pacific/Ponape': 'Pacific/Pohnpei', 'Africa/Asmera': 'Africa/Asmara',
  'America/Buenos_Aires': 'America/Argentina/Buenos_Aires', 'America/Catamarca': 'America/Argentina/Catamarca',
  'America/Cordoba': 'America/Argentina/Cordoba', 'America/Jujuy': 'America/Argentina/Jujuy',
  'America/Mendoza': 'America/Argentina/Mendoza', 'America/Indianapolis': 'America/Indiana/Indianapolis',
  'America/Louisville': 'America/Kentucky/Louisville',
}

function zoneExists(zone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone })
    return true
  } catch {
    return false
  }
}

/** The current IANA name for a zone, if this runtime knows it (older runtimes may not know "Europe/Kyiv"). */
export function modernZoneName(zone: string): string {
  const m = MODERN[zone]
  return m && zoneExists(m) ? m : zone
}

const validZones = new Map<string, string>()

/** Canonicalise a zone id, throwing RangeError for unknown zones. */
export function normalizeZone(zone: string | undefined | null): string {
  if (zone == null || zone === '' || zone === 'local') return 'local'
  const cached = validZones.get(zone)
  if (cached) return cached
  let out: string
  const upper = zone.toUpperCase()
  if (upper === 'UTC' || upper === 'Z' || upper === 'GMT' || upper === 'ETC/UTC' || upper === 'ETC/GMT') {
    out = 'UTC'
  } else {
    const off = parseOffset(zone)
    if (off !== undefined) {
      out = off === 0 ? 'UTC' : formatOffset(off)
    } else {
      try {
        // Validate, but keep the caller's spelling: V8 resolves "Asia/Kolkata" to the
        // legacy "Asia/Calcutta". Only fix casing ("asia/tokyo" → "Asia/Tokyo").
        const resolved = new Intl.DateTimeFormat('en-US', { timeZone: zone }).resolvedOptions().timeZone
        out = modernZoneName(resolved.toLowerCase() === zone.toLowerCase() ? resolved : zone)
      } catch {
        throw new RangeError(`naal: unknown time zone "${zone}"`)
      }
    }
  }
  validZones.set(zone, out)
  return out
}

const dtfCache = new Map<string, Intl.DateTimeFormat>()

function zoneFormatter(zone: string): Intl.DateTimeFormat {
  let f = dtfCache.get(zone)
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      hourCycle: 'h23',
      era: 'short',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    })
    dtfCache.set(zone, f)
  }
  return f
}

function ianaOffset(ms: number, zone: string): number {
  const parts = zoneFormatter(zone).formatToParts(new Date(ms))
  let y = 0, M = 0, D = 0, h = 0, m = 0, s = 0, bc = false
  for (const p of parts) {
    switch (p.type) {
      case 'year': y = Number(p.value); break
      case 'month': M = Number(p.value) - 1; break
      case 'day': D = Number(p.value); break
      case 'hour': h = Number(p.value) % 24; break
      case 'minute': m = Number(p.value); break
      case 'second': s = Number(p.value); break
      case 'era': bc = /^b/i.test(p.value); break
    }
  }
  if (bc) y = 1 - y
  const floored = ms - (((ms % 1000) + 1000) % 1000)
  return Math.round((utcFromParts(y, M, D, h, m, s) - floored) / 60000)
}

/** UTC offset in minutes in force in `zone` at instant `ms`. */
export function offsetAt(ms: number, zone: string): number {
  if (zone === 'UTC') return 0
  if (zone === 'local') return -new Date(ms).getTimezoneOffset() || 0
  const fixed = parseOffset(zone)
  if (fixed !== undefined) return fixed
  return ianaOffset(ms, zone)
}

/**
 * Convert a wall-clock time in `zone` to an instant.
 * Disambiguation follows Temporal's "compatible" rule:
 *   - repeated hour (DST ends)   → the earlier instant
 *   - skipped hour (DST starts)  → shifted forward by the gap length
 */
export function wallToEpoch(w: Wall, zone: string): number {
  const local = wallToUtcMs(w)
  if (zone === 'UTC') return local
  const fixed = parseOffset(zone)
  if (fixed !== undefined) return local - fixed * 60000

  const before = offsetAt(local - 86400000, zone)
  const after = offsetAt(local + 86400000, zone)
  const candidates = new Set([offsetAt(local, zone), before, after])
  const valid: number[] = []
  for (const off of candidates) {
    if (offsetAt(local - off * 60000, zone) === off) valid.push(off)
  }
  if (valid.length) return local - Math.max(...valid) * 60000
  return local - before * 60000
}

export function wallFromEpoch(ms: number, offset: number): Wall & { dow: number } {
  const d = new Date(ms + offset * 60000)
  return {
    y: d.getUTCFullYear(),
    M: d.getUTCMonth(),
    D: d.getUTCDate(),
    h: d.getUTCHours(),
    m: d.getUTCMinutes(),
    s: d.getUTCSeconds(),
    ms: d.getUTCMilliseconds(),
    dow: d.getUTCDay(),
  }
}

/** The runtime's IANA zone, e.g. "Asia/Kolkata". */
export function guessZone(): string {
  return modernZoneName(new Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC')
}
