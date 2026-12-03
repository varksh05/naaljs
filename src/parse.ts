import { daysInMonth } from './calendar.ts'
import { localeData } from './locale.ts'
import { parseOffset, type Wall } from './zone.ts'

/** What a string parses into, before a time zone turns it into an instant. */
export type Parsed =
  | { kind: 'epoch'; ms: number }
  | { kind: 'wall'; wall: Wall; offset?: number; zone?: string }

const INVALID: Parsed = { kind: 'epoch', ms: NaN }

// ISO 8601 / RFC 3339 / RFC 9557 (Temporal): 2026-12-04T10:30:00.123+05:30[Asia/Kolkata]
const ISO_RE =
  /^([+-]\d{6}|\d{4})(?:-?(\d{2})(?:-?(\d{2}))?)?(?:[T\s](\d{2})(?::?(\d{2})(?::?(\d{2})(?:[.,](\d{1,9}))?)?)?)?\s*(Z|[+-]\d{2}(?::?\d{2})?)?(?:\[!?([^\]=]+)\])?(?:\[[^\]]*\])*$/i

function validWall(w: Wall): boolean {
  return (
    w.M >= 0 && w.M <= 11 &&
    w.D >= 1 && w.D <= daysInMonth(w.y, w.M) &&
    w.h >= 0 && (w.h < 24 || (w.h === 24 && w.m === 0 && w.s === 0 && w.ms === 0)) &&
    w.m >= 0 && w.m < 60 &&
    w.s >= 0 && w.s < 61 &&
    w.ms >= 0 && w.ms < 1000
  )
}

export function parseISO(str: string): Parsed | undefined {
  const m = ISO_RE.exec(str.trim())
  if (!m) return undefined
  const wall: Wall = {
    y: Number(m[1]),
    M: m[2] ? Number(m[2]) - 1 : 0,
    D: m[3] ? Number(m[3]) : 1,
    h: m[4] ? Number(m[4]) : 0,
    m: m[5] ? Number(m[5]) : 0,
    s: m[6] ? Number(m[6]) : 0,
    ms: m[7] ? Math.floor(Number(`0.${m[7]}`) * 1000) : 0,
  }
  if (!validWall(wall)) return INVALID
  if (wall.s === 60) wall.s = 59 // leap second: clamp
  const offset = m[8] ? parseOffset(m[8].replace(/^([+-]\d{2})$/, '$1:00')) : undefined
  return { kind: 'wall', wall, offset, zone: m[9] }
}

export function parseString(str: string): Parsed {
  const iso = parseISO(str)
  if (iso) return iso
  const native = Date.parse(str)
  return Number.isNaN(native) ? INVALID : { kind: 'epoch', ms: native }
}

// ---------------------------------------------------------------------------
// Custom formats: naal('04/12/2026 3:15 PM', 'DD/MM/YYYY h:mm A')
// ---------------------------------------------------------------------------

const PARSE_TOKEN =
  /\[([^\]]*)\]|YYYY|YY|MMMM|MMM|MM|M|Do|DD|D|dddd|ddd|dd|HH|H|hh|h|kk|k|mm|m|ss|s|S{1,3}|A|a|ZZ|Z|X|x/g

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function namesRe(names: string[]): string {
  return `(${[...names].sort((a, b) => b.length - a.length).map(escapeRe).join('|')})`
}

interface Acc {
  y?: number
  M?: number
  D?: number
  h?: number
  m?: number
  s?: number
  ms?: number
  pm?: boolean
  offset?: number
  epoch?: number
}

type Setter = (v: string, acc: Acc) => void

const num = (k: keyof Acc): Setter => (v, a) => {
  ;(a as Record<string, number>)[k] = Number(v)
}

export function parseFormat(input: string, format: string, locale: string): Parsed {
  const ld = localeData(locale)
  const setters: Setter[] = []
  let pattern = ''
  let last = 0

  for (const match of format.matchAll(PARSE_TOKEN)) {
    pattern += escapeRe(format.slice(last, match.index)).replace(/\s+/g, '\\s+')
    last = match.index! + match[0].length
    const tok = match[0]
    if (match[1] !== undefined) {
      pattern += escapeRe(match[1])
      continue
    }
    switch (tok) {
      case 'YYYY':
        pattern += '([+-]?\\d{4,6})'
        setters.push(num('y'))
        break
      case 'YY':
        pattern += '(\\d{2})'
        setters.push((v, a) => {
          const n = Number(v)
          a.y = n + (n > 68 ? 1900 : 2000)
        })
        break
      case 'MMMM':
      case 'MMM': {
        pattern += namesRe([...ld.months, ...ld.monthsShort])
        setters.push((v, a) => {
          const lv = v.toLowerCase()
          let i = ld.months.findIndex((n) => n.toLowerCase() === lv)
          if (i < 0) i = ld.monthsShort.findIndex((n) => n.toLowerCase() === lv)
          a.M = i + 1
        })
        break
      }
      case 'MM':
      case 'M':
        pattern += tok === 'MM' ? '(\\d{2})' : '(\\d{1,2})'
        setters.push(num('M'))
        break
      case 'Do':
        pattern += '(\\d{1,2})(?:st|nd|rd|th|\\.)?'
        setters.push(num('D'))
        break
      case 'DD':
      case 'D':
        pattern += tok === 'DD' ? '(\\d{2})' : '(\\d{1,2})'
        setters.push(num('D'))
        break
      case 'dddd':
      case 'ddd':
      case 'dd':
        pattern += namesRe([...ld.weekdays, ...ld.weekdaysShort, ...ld.weekdaysMin])
        setters.push(() => {})
        break
      case 'HH':
      case 'H':
      case 'hh':
      case 'h':
      case 'kk':
      case 'k':
        pattern += tok.length === 2 ? '(\\d{2})' : '(\\d{1,2})'
        setters.push(tok[0] === 'k' ? (v, a) => { a.h = Number(v) % 24 } : num('h'))
        break
      case 'mm':
      case 'm':
        pattern += tok === 'mm' ? '(\\d{2})' : '(\\d{1,2})'
        setters.push(num('m'))
        break
      case 'ss':
      case 's':
        pattern += tok === 'ss' ? '(\\d{2})' : '(\\d{1,2})'
        setters.push(num('s'))
        break
      case 'A':
      case 'a':
        pattern += `(${escapeRe(ld.meridiem[0])}|${escapeRe(ld.meridiem[1])}|am|pm|a\\.m\\.|p\\.m\\.)`
        setters.push((v, a) => {
          const lv = v.toLowerCase()
          a.pm = lv === ld.meridiem[1].toLowerCase() || lv.startsWith('p')
        })
        break
      case 'ZZ':
      case 'Z':
        pattern += '(Z|[+-]\\d{2}:?\\d{2})'
        setters.push((v, a) => { a.offset = parseOffset(v) })
        break
      case 'X':
        pattern += '(-?\\d+(?:\\.\\d+)?)'
        setters.push((v, a) => { a.epoch = Number(v) * 1000 })
        break
      case 'x':
        pattern += '(-?\\d+)'
        setters.push((v, a) => { a.epoch = Number(v) })
        break
      default:
        // S, SS, SSS — fractional seconds
        pattern += `(\\d{1,${tok.length}})`
        setters.push((v, a) => { a.ms = Math.round(Number(`0.${v}`) * 1000) })
    }
  }
  pattern += escapeRe(format.slice(last)).replace(/\s+/g, '\\s+')

  const m = new RegExp(`^\\s*${pattern}\\s*$`, 'i').exec(input)
  if (!m) return INVALID

  const acc: Acc = {}
  setters.forEach((set, i) => set(m[i + 1], acc))
  if (acc.epoch !== undefined) return { kind: 'epoch', ms: acc.epoch }

  let h = acc.h ?? 0
  if (acc.pm !== undefined) {
    if (h < 1 || h > 12) return INVALID
    if (acc.pm && h < 12) h += 12
    if (!acc.pm && h === 12) h = 0
  }

  const now = new Date()
  const wall: Wall = {
    y: acc.y ?? now.getFullYear(),
    M: acc.M !== undefined ? acc.M - 1 : acc.y !== undefined ? 0 : now.getMonth(),
    D: acc.D ?? 1,
    h,
    m: acc.m ?? 0,
    s: acc.s ?? 0,
    ms: acc.ms ?? 0,
  }
  if (!validWall(wall)) return INVALID
  return { kind: 'wall', wall, offset: acc.offset }
}
