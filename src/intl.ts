/**
 * Thin wrappers around Intl so server and browser output stays comparable:
 *  - Unicode spaces (U+202F before AM/PM, U+00A0 inside dates) become plain spaces by default.
 *  - Missing Intl APIs fall back to English instead of throwing (older engines, slim ICU builds).
 */

export const intlSettings = { normalizeSpaces: true }

const SPACES = /[\u00a0\u2007\u2009\u202f]/g

/** Apply the space setting to any Intl output. */
export function clean(s: string): string {
  return intlSettings.normalizeSpaces ? s.replace(SPACES, ' ') : s
}

type IntlWithExtras = typeof Intl & {
  ListFormat?: new (l: string, o: object) => { format(xs: string[]): string }
  RelativeTimeFormat?: typeof Intl.RelativeTimeFormat
}
const I = Intl as IntlWithExtras

const listCache = new Map<string, { format(xs: string[]): string }>()

export function formatList(items: string[], locale = 'en', type: 'conjunction' | 'disjunction' | 'unit' = 'conjunction', style: 'long' | 'short' | 'narrow' = 'long'): string {
  if (I.ListFormat) {
    const key = `${locale}|${type}|${style}`
    let lf = listCache.get(key)
    if (!lf) {
      lf = new I.ListFormat(locale, { type, style })
      listCache.set(key, lf)
    }
    return clean(lf.format(items))
  }
  if (items.length <= 1) return items.join('')
  if (type === 'unit') return items.join(', ')
  const word = type === 'disjunction' ? 'or' : 'and'
  return items.length === 2 ? `${items[0]} ${word} ${items[1]}` : `${items.slice(0, -1).join(', ')}, ${word} ${items.at(-1)}`
}

const unitCache = new Map<string, Intl.NumberFormat | null>()

/** "3 hours", "3 hr", "3h" — Intl.NumberFormat unit style, with an English fallback. */
export function formatUnit(value: number, unit: string, locale: string, display: 'long' | 'short' | 'narrow' = 'long'): string {
  const key = `${locale}|${unit}|${display}`
  let nf = unitCache.get(key)
  if (nf === undefined) {
    try {
      nf = new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: display })
    } catch {
      nf = null
    }
    unitCache.set(key, nf)
  }
  if (nf) return clean(nf.format(value))
  return `${value} ${unit}${Math.abs(value) === 1 ? '' : 's'}`
}

const rtfCache = new Map<string, Intl.RelativeTimeFormat>()

/** Intl.RelativeTimeFormat with an English fallback. */
export function formatRelativeTime(
  value: number,
  unit: Intl.RelativeTimeFormatUnit,
  locale: string,
  style: Intl.RelativeTimeFormatStyle,
  numeric: Intl.RelativeTimeFormatNumeric,
): string {
  if (I.RelativeTimeFormat) {
    const key = `${locale}|${style}|${numeric}`
    let rtf = rtfCache.get(key)
    if (!rtf) {
      rtf = new I.RelativeTimeFormat(locale, { style, numeric })
      rtfCache.set(key, rtf)
    }
    return clean(rtf.format(value, unit))
  }
  if (numeric === 'auto') {
    if (value === 0) return unit === 'day' ? 'today' : 'now'
    if (unit === 'day' && value === 1) return 'tomorrow'
    if (unit === 'day' && value === -1) return 'yesterday'
  }
  const abs = Math.abs(value)
  const text = `${abs} ${unit}${abs === 1 ? '' : 's'}`
  return value < 0 || Object.is(value, -0) ? `${text} ago` : `in ${text}`
}
