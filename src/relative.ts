import { formatRelativeTime, formatUnit } from './intl.ts'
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

export function formatRelative(
  value: number,
  unit: RelUnit,
  locale: string,
  opts: RelativeTimeOptions = {},
): string {
  const style = opts.style ?? 'long'
  if (opts.withoutSuffix) return formatUnit(Math.abs(value), unit, locale, style)
  return formatRelativeTime(value, unit, locale, style, opts.numeric ?? 'auto')
}
