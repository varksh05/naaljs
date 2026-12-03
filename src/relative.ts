import { MS_DAY, MS_HOUR, MS_MINUTE, MS_MONTH, MS_SECOND } from './units.ts'

export interface RelativeTimeOptions {
  /** 'long' → "in 3 hours", 'short' → "in 3 hr.", 'narrow' → "in 3h" */
  style?: Intl.RelativeTimeFormatStyle
  /** 'auto' → "yesterday" / "now"; 'always' → "1 day ago" / "in 0 seconds". Default 'auto'. */
  numeric?: Intl.RelativeTimeFormatNumeric
  /** Override the instance locale. */
  locale?: string
  /** Leave out the "in" / "ago" — "3 hours". */
  withoutSuffix?: boolean
}

export type RelUnit = 'second' | 'minute' | 'hour' | 'day' | 'month' | 'year'

/** Day.js-style thresholds: pick the unit a human would say. */
export function pickUnit(ms: number, months?: number): { value: number; unit: RelUnit } {
  const abs = Math.abs(ms)
  const sign = ms < 0 ? -1 : 1
  const r = (n: number) => sign * Math.round(n)
  if (abs < 45 * MS_SECOND) return { value: r(abs / MS_SECOND), unit: 'second' }
  if (abs < 45 * MS_MINUTE) return { value: r(abs / MS_MINUTE), unit: 'minute' }
  if (abs < 22 * MS_HOUR) return { value: r(abs / MS_HOUR), unit: 'hour' }
  if (abs < 26 * MS_DAY) return { value: r(abs / MS_DAY), unit: 'day' }
  const m = months !== undefined ? Math.abs(months) : abs / MS_MONTH
  if (m < 10.5) return { value: r(Math.max(1, m)), unit: 'month' }
  return { value: r(Math.max(1, m / 12)), unit: 'year' }
}

const rtfCache = new Map<string, Intl.RelativeTimeFormat>()
const nfCache = new Map<string, Intl.NumberFormat>()

export function formatRelative(
  value: number,
  unit: RelUnit,
  locale: string,
  opts: RelativeTimeOptions = {},
): string {
  const style = opts.style ?? 'long'
  if (opts.withoutSuffix) {
    const key = `${locale}|${unit}|${style}`
    let nf = nfCache.get(key)
    if (!nf) {
      nf = new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: style })
      nfCache.set(key, nf)
    }
    return nf.format(Math.abs(value))
  }
  const numeric = opts.numeric ?? 'auto'
  const key = `${locale}|${style}|${numeric}`
  let rtf = rtfCache.get(key)
  if (!rtf) {
    rtf = new Intl.RelativeTimeFormat(locale, { style, numeric })
    rtfCache.set(key, rtf)
  }
  return rtf.format(value, unit)
}
