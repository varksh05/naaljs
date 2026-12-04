export type Unit =
  | 'millisecond'
  | 'second'
  | 'minute'
  | 'hour'
  | 'day'
  | 'date'
  | 'week'
  | 'isoWeek'
  | 'month'
  | 'quarter'
  | 'year'

/** Every spelling accepted wherever a unit is expected (Day.js compatible). */
export type UnitInput =
  | Unit
  | `${Exclude<Unit, 'isoWeek'>}s`
  | 'ms' | 's' | 'm' | 'h' | 'd' | 'D' | 'w' | 'W' | 'M' | 'Q' | 'y'

const SHORT: Record<string, Unit> = {
  ms: 'millisecond',
  s: 'second',
  m: 'minute',
  h: 'hour',
  d: 'day',
  D: 'date',
  w: 'week',
  W: 'isoWeek',
  M: 'month',
  Q: 'quarter',
  y: 'year',
}

const LONG = new Set<string>([
  'millisecond', 'second', 'minute', 'hour', 'day', 'date', 'week', 'isoWeek', 'month', 'quarter', 'year',
])

export function normalizeUnit(u: string | undefined): Unit | undefined {
  if (u == null) return undefined
  if (SHORT[u]) return SHORT[u]
  if (LONG.has(u)) return u as Unit
  const lower = u.toLowerCase().replace(/s$/, '')
  if (lower === 'isoweek') return 'isoWeek'
  if (LONG.has(lower)) return lower as Unit
  throw new RangeError(`neram: unknown unit "${u}"`)
}

export const MS_SECOND = 1000
export const MS_MINUTE = 60 * MS_SECOND
export const MS_HOUR = 60 * MS_MINUTE
export const MS_DAY = 24 * MS_HOUR
export const MS_WEEK = 7 * MS_DAY
/** Average Gregorian year (365.2425 days) and month — used only for approximate conversions. */
export const MS_YEAR = 365.2425 * MS_DAY
export const MS_MONTH = MS_YEAR / 12

export const FIXED_MS: Partial<Record<Unit, number>> = {
  millisecond: 1,
  second: MS_SECOND,
  minute: MS_MINUTE,
  hour: MS_HOUR,
}
