import { daysInMonth, dayOfYear, isLeapYear, weekOfYear, weeksInYear } from './calendar.ts'
import { Duration, type DurationInput, duration, isDuration } from './duration.ts'
import { formatDate } from './format.ts'
import { clean, intlSettings } from './intl.ts'
import { canonicalLocale, localeData, publicLocaleData, type NaalLocaleData } from './locale.ts'
import { parseFormat, parseString, type Parsed } from './parse.ts'
import { formatRelative, pickUnit, type RelativeTimeOptions } from './relative.ts'
import { FIXED_MS, MS_DAY, MS_WEEK, normalizeUnit, type Unit, type UnitInput } from './units.ts'
import {
  formatOffset,
  guessZone,
  isFixedZone,
  normalizeZone,
  offsetAt,
  wallFromEpoch,
  wallToEpoch,
  wallToUtcMs,
  type Wall,
} from './zone.ts'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** A date given as fields. `month` is 0-11, as everywhere else in the API. */
export interface DateObject {
  year?: number
  month?: number
  date?: number
  day?: number
  hour?: number
  minute?: number
  second?: number
  millisecond?: number
}

/** Anything with epochMilliseconds: Temporal.Instant, Temporal.ZonedDateTime. */
export interface EpochLike {
  epochMilliseconds: number
  timeZoneId?: string
}

export type NaalInput = Naal | Date | number | string | DateObject | EpochLike | number[] | null | undefined

export interface ParseOptions {
  /** Custom format(s) to parse with, tried in order. */
  format?: string | string[]
  /** Reject input that does not round-trip through the format exactly. */
  strict?: boolean
  /** BCP 47 locale for names and formatting, e.g. "ta", "de-CH". */
  locale?: string
  /** Time zone: "local", "UTC", "+05:30" or an IANA name. */
  zone?: string
  /** Shorthand for zone: "UTC". */
  utc?: boolean
  /** Override the locale's first day of the week (0 = Sunday … 6 = Saturday). */
  weekStart?: number
}

export interface NaalConfig {
  locale: string
  zone: string
  weekStart?: number
  /**
   * Replace the Unicode spaces Intl puts in localized text (U+202F before "PM", U+00A0) with
   * plain spaces, so server and browser strings compare equal. Default true.
   */
  normalizeSpaces: boolean
}

/** What this runtime is using, for comparing a server with a browser. */
export interface NaalEnvironment {
  /** The runtime's own zone */
  zone: string
  /** naal's default zone (naal.config) */
  defaultZone: string
  /** naal's default locale */
  locale: string
  /** The runtime's default locale */
  runtimeLocale: string
  /** ICU / CLDR / tz database versions. Node exposes these; browsers do not (undefined). */
  icu?: string
  cldr?: string
  tzdata?: string
  /** Intl APIs naal uses where present, with fallbacks where not. */
  features: {
    relativeTimeFormat: boolean
    listFormat: boolean
    durationFormat: boolean
    supportedValuesOf: boolean
    unitFormat: boolean
  }
}

export interface CalendarOptions {
  /** Shown for dates more than a week away. Default "L". */
  sameElse?: string
}

export interface BusinessDayOptions {
  /** Dates that are not business days. Compared by calendar day in this instance's zone. */
  holidays?: NaalInput[]
  /** Weekday numbers (0-6) to treat as weekend. Default: the locale's weekend. */
  weekend?: number[]
}

type Inclusivity = '()' | '[]' | '[)' | '(]'

const config: NaalConfig = { locale: 'en', zone: 'local', normalizeSpaces: true }

const intlCache = new Map<string, Intl.DateTimeFormat>()

// ---------------------------------------------------------------------------
// Naal
// ---------------------------------------------------------------------------

export class Naal {
  readonly #ms: number
  readonly #zone: string
  readonly #locale: string
  readonly #weekStart: number | undefined
  #wallCache: (Wall & { dow: number }) | undefined
  #offCache: number | undefined

  /** @internal Use `naal()` instead. */
  constructor(ms: number, zone: string, locale: string, weekStart?: number) {
    this.#ms = Number.isFinite(ms) && Math.abs(ms) <= 8.64e15 ? ms : NaN
    this.#zone = zone
    this.#locale = locale
    this.#weekStart = weekStart
  }

  #make(ms: number, zone = this.#zone, locale = this.#locale, weekStart = this.#weekStart): Naal {
    return new Naal(ms, zone, locale, weekStart)
  }

  #offset(): number {
    return (this.#offCache ??= this.isValid() ? offsetAt(this.#ms, this.#zone) : NaN)
  }

  #wall(): Wall & { dow: number } {
    if (!this.#wallCache) {
      this.#wallCache = this.isValid()
        ? wallFromEpoch(this.#ms, this.#offset())
        : { y: NaN, M: NaN, D: NaN, h: NaN, m: NaN, s: NaN, ms: NaN, dow: NaN }
    }
    return this.#wallCache
  }

  #fromWall(w: Wall): Naal {
    return this.#make(wallToEpoch(w, this.#zone))
  }

  #weekStartDay(): number {
    return this.#weekStart ?? config.weekStart ?? localeData(this.#locale).week.firstDay
  }

  #addMonths(n: number): Naal {
    const w = this.#wall()
    const total = w.y * 12 + w.M + roundCalendar(n)
    const y = Math.floor(total / 12)
    const M = total - y * 12
    return this.#fromWall({ ...w, y, M, D: Math.min(w.D, daysInMonth(y, M)) })
  }

  #addDays(n: number): Naal {
    const w = this.#wall()
    return this.#fromWall({ ...w, D: w.D + roundCalendar(n) })
  }

  #intl(opts: Intl.DateTimeFormatOptions, locale = this.#locale): string {
    if (!this.isValid()) return 'Invalid Date'
    const fixed = isFixedZone(this.#zone)
    const timeZone = this.#zone === 'local' ? undefined : fixed ? 'UTC' : this.#zone
    const key = `${locale}|${timeZone}|${JSON.stringify(opts)}`
    let f = intlCache.get(key)
    if (!f) {
      f = new Intl.DateTimeFormat(locale, { ...opts, timeZone })
      intlCache.set(key, f)
    }
    const out = clean(f.format(fixed ? this.#ms + this.#offset() * 60000 : this.#ms))
    return fixed && opts.timeZoneName ? out.replace(/UTC|GMT/, `GMT${formatOffset(this.#offset())}`) : out
  }

  // -- validity & identity ---------------------------------------------------

  isValid(): boolean {
    return !Number.isNaN(this.#ms)
  }

  clone(): Naal {
    return this
  }

  // -- getters / setters -----------------------------------------------------

  get(unit: UnitInput): number {
    const w = this.#wall()
    switch (normalizeUnit(unit)) {
      case 'year': return w.y
      case 'quarter': return Math.floor(w.M / 3) + 1
      case 'month': return w.M
      case 'week': return this.week()
      case 'isoWeek': return this.isoWeek()
      case 'date': return w.D
      case 'day': return w.dow
      case 'hour': return w.h
      case 'minute': return w.m
      case 'second': return w.s
      default: return w.ms
    }
  }

  set(unit: UnitInput, value: number): Naal
  set(values: DateObject): Naal
  set(unitOrValues: UnitInput | DateObject, value?: number): Naal {
    if (!this.isValid()) return this
    if (typeof unitOrValues === 'object') {
      let r: Naal = this
      const order: (keyof DateObject)[] = ['year', 'month', 'date', 'day', 'hour', 'minute', 'second', 'millisecond']
      for (const k of order) {
        const v = unitOrValues[k]
        if (v !== undefined) r = r.set(k, v)
      }
      return r
    }
    const v = value as number
    const w = { ...this.#wall() }
    switch (normalizeUnit(unitOrValues)) {
      case 'year':
        return this.#fromWall({ ...w, y: v, D: Math.min(w.D, daysInMonth(v, w.M)) })
      case 'quarter':
        return this.#addMonths((v - (Math.floor(w.M / 3) + 1)) * 3)
      case 'month': {
        const y = w.y + Math.floor(v / 12)
        const M = ((v % 12) + 12) % 12
        return this.#fromWall({ ...w, y, M, D: Math.min(w.D, daysInMonth(y, M)) })
      }
      case 'week': return this.#addDays((v - this.week()) * 7)
      case 'isoWeek': return this.#addDays((v - this.isoWeek()) * 7)
      case 'date': return this.#fromWall({ ...w, D: v })
      case 'day': return this.#addDays(v - w.dow)
      case 'hour': return this.#fromWall({ ...w, h: v })
      case 'minute': return this.#fromWall({ ...w, m: v })
      case 'second': return this.#fromWall({ ...w, s: v })
      default: return this.#fromWall({ ...w, ms: v })
    }
  }

  year(): number
  year(v: number): Naal
  year(v?: number): number | Naal { return v === undefined ? this.get('year') : this.set('year', v) }

  /** 0-11 */
  month(): number
  month(v: number): Naal
  month(v?: number): number | Naal { return v === undefined ? this.get('month') : this.set('month', v) }

  /** Day of the month, 1-31. */
  date(): number
  date(v: number): Naal
  date(v?: number): number | Naal { return v === undefined ? this.get('date') : this.set('date', v) }

  /** Day of the week, 0 (Sunday) - 6 (Saturday). */
  day(): number
  day(v: number): Naal
  day(v?: number): number | Naal { return v === undefined ? this.get('day') : this.set('day', v) }

  hour(): number
  hour(v: number): Naal
  hour(v?: number): number | Naal { return v === undefined ? this.get('hour') : this.set('hour', v) }

  minute(): number
  minute(v: number): Naal
  minute(v?: number): number | Naal { return v === undefined ? this.get('minute') : this.set('minute', v) }

  second(): number
  second(v: number): Naal
  second(v?: number): number | Naal { return v === undefined ? this.get('second') : this.set('second', v) }

  millisecond(): number
  millisecond(v: number): Naal
  millisecond(v?: number): number | Naal { return v === undefined ? this.get('millisecond') : this.set('millisecond', v) }

  /** 1-4 */
  quarter(): number
  quarter(v: number): Naal
  quarter(v?: number): number | Naal { return v === undefined ? this.get('quarter') : this.set('quarter', v) }

  /** 1-366 */
  dayOfYear(): number
  dayOfYear(v: number): Naal
  dayOfYear(v?: number): number | Naal {
    const w = this.#wall()
    const doy = dayOfYear(w.y, w.M, w.D)
    return v === undefined ? doy : this.#addDays(v - doy)
  }

  /** Day of the week with Monday = 1 … Sunday = 7. */
  isoWeekday(): number
  isoWeekday(v: number): Naal
  isoWeekday(v?: number): number | Naal {
    const iso = this.#wall().dow || 7
    return v === undefined ? iso : this.#addDays(v - iso)
  }

  /** Locale-aware weekday: 0 is the locale's first day of the week. */
  weekday(): number
  weekday(v: number): Naal
  weekday(v?: number): number | Naal {
    const wd = (this.#wall().dow - this.#weekStartDay() + 7) % 7
    return v === undefined ? wd : this.#addDays(v - wd)
  }

  /** Locale week of the year (uses the locale's first day and minimal-days rule). */
  week(): number {
    const w = this.#wall()
    return weekOfYear(w.y, w.M, w.D, this.#weekStartDay(), localeData(this.#locale).week.minimalDays).week
  }

  weekYear(): number {
    const w = this.#wall()
    return weekOfYear(w.y, w.M, w.D, this.#weekStartDay(), localeData(this.#locale).week.minimalDays).year
  }

  /** ISO 8601 week number, 1-53. */
  isoWeek(): number {
    const w = this.#wall()
    return weekOfYear(w.y, w.M, w.D, 1, 4).week
  }

  isoWeekYear(): number {
    const w = this.#wall()
    return weekOfYear(w.y, w.M, w.D, 1, 4).year
  }

  isoWeeksInYear(): number {
    return weeksInYear(this.year(), 1, 4)
  }

  daysInMonth(): number {
    const w = this.#wall()
    return daysInMonth(w.y, w.M)
  }

  isLeapYear(): boolean {
    return isLeapYear(this.year())
  }

  // -- manipulation ----------------------------------------------------------

  /**
   * Add time. Calendar units (day and up) keep the wall-clock time across DST changes;
   * exact units (hour and down) add elapsed time.
   *   naal().add(3, 'day')
   *   naal().add({ months: 1, hours: 2 })
   *   naal().add('P1DT12H')
   */
  add(amount: number, unit?: UnitInput): Naal
  add(amount: DurationInput): Naal
  add(amount: number | DurationInput, unit?: UnitInput): Naal {
    if (!this.isValid()) return this
    if (typeof amount !== 'number') {
      const dur = isDuration(amount) ? amount : duration(amount as DurationInput)
      if (!dur.isValid()) return this.#make(NaN)
      const o = dur.toObject()
      let r: Naal = this
      if (o.years || o.months) r = r.#addMonths(o.years * 12 + o.months)
      if (o.weeks || o.days) r = r.#addDays(o.weeks * 7 + o.days)
      const exact = o.hours * 3600000 + o.minutes * 60000 + o.seconds * 1000 + o.milliseconds
      return exact ? r.#make(r.#ms + exact) : r
    }
    const u = normalizeUnit(unit ?? 'millisecond') as Unit
    switch (u) {
      case 'year': return this.#addMonths(amount * 12)
      case 'quarter': return this.#addMonths(amount * 3)
      case 'month': return this.#addMonths(amount)
      case 'week':
      case 'isoWeek': return this.#addDays(amount * 7)
      case 'day':
      case 'date': return this.#addDays(amount)
      default: return this.#make(this.#ms + amount * (FIXED_MS[u] ?? 1))
    }
  }

  subtract(amount: number, unit?: UnitInput): Naal
  subtract(amount: DurationInput): Naal
  subtract(amount: number | DurationInput, unit?: UnitInput): Naal {
    if (typeof amount === 'number') return this.add(-amount, unit)
    return this.add((isDuration(amount) ? amount : duration(amount)).negate())
  }

  startOf(unit: UnitInput): Naal {
    if (!this.isValid()) return this
    const u = normalizeUnit(unit) as Unit
    const w = { ...this.#wall() }
    const midnight = { h: 0, m: 0, s: 0, ms: 0 }
    switch (u) {
      case 'year': return this.#fromWall({ ...w, ...midnight, M: 0, D: 1 })
      case 'quarter': return this.#fromWall({ ...w, ...midnight, M: Math.floor(w.M / 3) * 3, D: 1 })
      case 'month': return this.#fromWall({ ...w, ...midnight, D: 1 })
      case 'week': return this.#fromWall({ ...w, ...midnight, D: w.D - ((w.dow - this.#weekStartDay() + 7) % 7) })
      case 'isoWeek': return this.#fromWall({ ...w, ...midnight, D: w.D - ((w.dow + 6) % 7) })
      case 'day':
      case 'date': return this.#fromWall({ ...w, ...midnight })
      // Sub-day units: trim elapsed time so repeated DST hours stay on the right side.
      case 'hour': return this.#make(this.#ms - (w.m * 60000 + w.s * 1000 + w.ms))
      case 'minute': return this.#make(this.#ms - (w.s * 1000 + w.ms))
      case 'second': return this.#make(this.#ms - w.ms)
      default: return this
    }
  }

  endOf(unit: UnitInput): Naal {
    const u = normalizeUnit(unit) as Unit
    if (u === 'millisecond') return this
    return this.startOf(u).add(1, u === 'date' ? 'day' : u).subtract(1, 'millisecond')
  }

  /** Round to the nearest unit boundary: naal('10:40').round('hour') → 11:00. */
  round(unit: UnitInput): Naal {
    if (!this.isValid()) return this
    const u = normalizeUnit(unit) as Unit
    const start = this.startOf(u)
    const next = start.add(1, u === 'date' ? 'day' : u)
    return this.#ms - start.#ms < next.#ms - this.#ms ? start : next
  }

  /** Keep the date inside [min, max]. */
  clamp(min: NaalInput, max: NaalInput): Naal {
    const lo = this.#coerce(min)
    const hi = this.#coerce(max)
    if (this.#ms < lo.#ms) return lo.tz(this.#zone)
    if (this.#ms > hi.#ms) return hi.tz(this.#zone)
    return this
  }

  // -- zones -----------------------------------------------------------------

  /**
   * The same instant in another zone, or (keepLocalTime) the same wall time in another zone.
   *   naal('2026-12-04T09:00Z').tz('Asia/Kolkata').format('HH:mm') → "14:30"
   */
  tz(zone: string, keepLocalTime = false): Naal {
    const z = normalizeZone(zone)
    if (!this.isValid()) return this.#make(NaN, z)
    if (keepLocalTime) return this.#make(wallToEpoch(this.#wall(), z), z)
    return this.#make(this.#ms, z)
  }

  utc(keepLocalTime = false): Naal {
    return this.tz('UTC', keepLocalTime)
  }

  local(keepLocalTime = false): Naal {
    return this.tz('local', keepLocalTime)
  }

  /** The IANA name (or "UTC" / "+05:30") of this instance's zone. */
  timezone(): string {
    return this.#zone === 'local' ? guessZone() : this.#zone
  }

  isUTC(): boolean {
    return this.#zone === 'UTC'
  }

  isLocal(): boolean {
    return this.#zone === 'local'
  }

  /** Offset from UTC in minutes; with an argument, switch to that fixed offset. */
  utcOffset(): number
  utcOffset(offset: number | string, keepLocalTime?: boolean): Naal
  utcOffset(offset?: number | string, keepLocalTime = false): number | Naal {
    if (offset === undefined) return this.#offset()
    let mins: number
    if (typeof offset === 'string') {
      mins = normalizeZone(offset) === 'UTC' ? 0 : Number.NaN
      const m = /^([+-])(\d{2}):?(\d{2})$/.exec(offset)
      if (m) mins = (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3]))
    } else {
      mins = Math.abs(offset) < 16 ? offset * 60 : offset
    }
    if (Number.isNaN(mins)) throw new RangeError(`naal: invalid offset "${offset}"`)
    return this.tz(mins === 0 ? 'UTC' : formatOffset(mins), keepLocalTime)
  }

  /** True when daylight-saving time is in effect in this instance's zone. */
  isDST(): boolean {
    if (!this.isValid()) return false
    const y = this.year()
    const jan = offsetAt(Date.UTC(y, 0, 1), this.#zone)
    const jul = offsetAt(Date.UTC(y, 6, 1), this.#zone)
    return jan !== jul && this.#offset() === Math.max(jan, jul)
  }

  // -- locale ----------------------------------------------------------------

  /** Month and weekday names and week rules for this value's locale. Day.js-compatible. */
  localeData(): NaalLocaleData {
    return publicLocaleData(this.#locale)
  }

  locale(): string
  locale(locale: string): Naal
  locale(locale?: string): string | Naal {
    if (locale === undefined) return this.#locale
    return this.#make(this.#ms, this.#zone, canonicalLocale(locale))
  }

  /** Override the locale's first day of the week (0 = Sunday … 6 = Saturday). */
  weekStart(): number
  weekStart(day: number): Naal
  weekStart(day?: number): number | Naal {
    if (day === undefined) return this.#weekStartDay()
    return this.#make(this.#ms, this.#zone, this.#locale, day)
  }

  // -- display ---------------------------------------------------------------

  /**
   * Format with Day.js tokens, plus:
   *   W/WW ISO week · GGGG ISO week-year · E ISO weekday · Qo ordinal quarter
   *   z/zzz zone name · S…SSSSSSSSS fraction · L LL LLL LLLL LT LTS (via Intl)
   */
  format(fmt = 'YYYY-MM-DDTHH:mm:ssZ'): string {
    if (!this.isValid()) return 'Invalid Date'
    return formatDate(
      {
        wall: this.#wall(),
        ms: this.#ms,
        offset: this.#offset(),
        locale: this.#locale,
        weekStart: this.#weekStartDay(),
        intl: (o) => this.#intl(o),
      },
      fmt,
    )
  }

  /** Format with Intl options: naal().toLocaleString({ dateStyle: 'full' }, 'ta') */
  toLocaleString(opts: Intl.DateTimeFormatOptions = { dateStyle: 'medium', timeStyle: 'medium' }, locale?: string): string {
    return this.#intl(opts, locale ? canonicalLocale(locale) : this.#locale)
  }

  /** "in 3 hours", "yesterday", "2 months ago" — relative to another date. */
  from(other: NaalInput, opts: RelativeTimeOptions = {}): string {
    if (!this.isValid()) return 'Invalid Date'
    const that = this.#coerce(other)
    if (!that.isValid()) return 'Invalid Date'
    const ms = this.#ms - that.#ms
    const { value, unit } = pickUnit(ms, this.diff(that, 'month', true))
    return formatRelative(value, unit, opts.locale ?? this.#locale, opts)
  }

  fromNow(opts: RelativeTimeOptions = {}): string {
    return this.from(this.#make(Date.now()), opts)
  }

  to(other: NaalInput, opts: RelativeTimeOptions = {}): string {
    if (!this.isValid()) return 'Invalid Date'
    return this.#coerce(other).locale(this.#locale).from(this, opts)
  }

  toNow(opts: RelativeTimeOptions = {}): string {
    return this.to(this.#make(Date.now()), opts)
  }

  /** "Today at 3:00 PM", "Tomorrow at 9:00 AM", "Last Friday at …", or a date. */
  calendar(reference?: NaalInput, opts: CalendarOptions = {}): string {
    if (!this.isValid()) return 'Invalid Date'
    const ref = (reference === undefined ? this.#make(Date.now()) : this.#coerce(reference)).tz(this.#zone)
    const days = this.startOf('day').diff(ref.startOf('day'), 'day')
    const en = this.#locale.toLowerCase().startsWith('en')
    const at = en ? ' at ' : ' '
    const time = this.format('LT')
    const cap = (s: string) => s.charAt(0).toLocaleUpperCase(this.#locale) + s.slice(1)
    if (Math.abs(days) <= 1) return cap(formatRelative(days, 'day', this.#locale)) + at + time
    const wd = localeData(this.#locale).weekdays[this.day()]
    if (days > 1 && days < 7) return cap(wd) + at + time
    if (days < -1 && days > -7) return (en ? `Last ${wd}` : cap(wd)) + at + time
    return this.format(opts.sameElse ?? 'L')
  }

  // -- comparison ------------------------------------------------------------

  #coerce(input: NaalInput): Naal {
    return input instanceof Naal ? input : naal(input, { zone: this.#zone, locale: this.#locale })
  }

  /**
   * Difference in a unit, truncated toward zero unless `float`.
   * Months and years are calendar-aware; days and weeks count local calendar days (DST-safe).
   */
  diff(other: NaalInput, unit: UnitInput = 'millisecond', float = false): number {
    const that = this.#coerce(other)
    if (!this.isValid() || !that.isValid()) return NaN
    const u = normalizeUnit(unit) as Unit
    const wallDelta = this.#ms + this.#offset() * 60000 - (that.#ms + that.#offset() * 60000)
    let r: number
    switch (u) {
      case 'year': r = monthDiff(this, that) / 12; break
      case 'quarter': r = monthDiff(this, that) / 3; break
      case 'month': r = monthDiff(this, that); break
      case 'week':
      case 'isoWeek': r = wallDelta / MS_WEEK; break
      case 'day':
      case 'date': r = wallDelta / MS_DAY; break
      default: r = (this.#ms - that.#ms) / (FIXED_MS[u] ?? 1)
    }
    return float ? r : Math.trunc(r) || 0
  }

  /** Whole Duration between two dates, calendar-correct: 1 year 2 months 3 days … */
  durationTo(other: NaalInput): Duration {
    const that = this.#coerce(other)
    if (!this.isValid() || !that.isValid()) return duration(NaN)
    const sign = that.#ms < this.#ms ? -1 : 1
    let [a, b] = sign > 0 ? [this, that] : [that, this]
    const months = Math.trunc(monthDiff(b, a))
    a = a.add(months, 'month')
    const days = Math.trunc(b.diff(a, 'day'))
    a = a.add(days, 'day')
    const rest = b.#ms - a.#ms
    return duration({ months: sign * months, days: sign * days, milliseconds: sign * rest }).normalize()
  }

  isBefore(other: NaalInput, unit?: UnitInput): boolean {
    const that = this.#coerce(other)
    return unit ? this.endOf(unit).#ms < that.#ms : this.#ms < that.#ms
  }

  isAfter(other: NaalInput, unit?: UnitInput): boolean {
    const that = this.#coerce(other)
    return unit ? this.startOf(unit).#ms > that.#ms : this.#ms > that.#ms
  }

  isSame(other: NaalInput, unit?: UnitInput): boolean {
    const that = this.#coerce(other)
    if (!unit) return this.#ms === that.#ms
    return this.startOf(unit).#ms <= that.#ms && that.#ms <= this.endOf(unit).#ms
  }

  isSameOrBefore(other: NaalInput, unit?: UnitInput): boolean {
    return this.isSame(other, unit) || this.isBefore(other, unit)
  }

  isSameOrAfter(other: NaalInput, unit?: UnitInput): boolean {
    return this.isSame(other, unit) || this.isAfter(other, unit)
  }

  isBetween(a: NaalInput, b: NaalInput, unit?: UnitInput, inclusivity: Inclusivity = '()'): boolean {
    const [lo, hi] = [this.#coerce(a), this.#coerce(b)].sort((x, y) => x.#ms - y.#ms)
    const left = inclusivity[0] === '[' ? this.isSameOrAfter(lo, unit) : this.isAfter(lo, unit)
    const right = inclusivity[1] === ']' ? this.isSameOrBefore(hi, unit) : this.isBefore(hi, unit)
    return left && right
  }

  isToday(): boolean {
    return this.isSame(this.#make(Date.now()), 'day')
  }

  isTomorrow(): boolean {
    return this.isSame(this.#make(Date.now()).add(1, 'day'), 'day')
  }

  isYesterday(): boolean {
    return this.isSame(this.#make(Date.now()).subtract(1, 'day'), 'day')
  }

  isPast(): boolean {
    return this.#ms < Date.now()
  }

  isFuture(): boolean {
    return this.#ms > Date.now()
  }

  // -- business days ---------------------------------------------------------

  isWeekend(weekend?: number[]): boolean {
    return (weekend === undefined ? localeData(this.#locale).week.weekend : checkWeekend(weekend)).includes(this.day())
  }

  isBusinessDay(opts: BusinessDayOptions = {}): boolean {
    if (this.isWeekend(opts.weekend)) return false
    if (!opts.holidays?.length) return true
    return !this.#holidaySet(opts).has(this.format('YYYY-MM-DD'))
  }

  /** Step over weekends and holidays. Negative n goes backwards. */
  addBusinessDays(n: number, opts: BusinessDayOptions = {}): Naal {
    if (!Number.isInteger(n)) throw new RangeError(`naal: business days must be a whole number, got ${n}`)
    if (opts.weekend !== undefined) checkWeekend(opts.weekend)
    const set = this.#holidaySet(opts)
    if (!this.isValid()) return this
    const step = n < 0 ? -1 : 1
    let left = Math.abs(n)
    let r: Naal = this
    while (left > 0) {
      r = r.#addDays(step)
      if (!r.isWeekend(opts.weekend) && !set.has(r.format('YYYY-MM-DD'))) left--
    }
    return r
  }

  subtractBusinessDays(n: number, opts: BusinessDayOptions = {}): Naal {
    return this.addBusinessDays(-n, opts)
  }

  /** Business days from this date (exclusive) to `other` (inclusive); negative if earlier. */
  businessDaysUntil(other: NaalInput, opts: BusinessDayOptions = {}): number {
    if (opts.weekend !== undefined) checkWeekend(opts.weekend)
    const target = this.#coerce(other)
    if (!this.isValid() || !target.isValid()) return NaN
    const that = target.tz(this.#zone).startOf('day')
    let cur = this.startOf('day')
    const step = that.#ms < cur.#ms ? -1 : 1
    const set = this.#holidaySet(opts)
    let count = 0
    while (step > 0 ? cur.#ms < that.#ms : cur.#ms > that.#ms) {
      cur = cur.#addDays(step)
      if (!cur.isWeekend(opts.weekend) && !set.has(cur.format('YYYY-MM-DD'))) count += step
    }
    return count
  }

  #holidaySet(opts: BusinessDayOptions): Set<string> {
    return new Set(
      (opts.holidays ?? []).map((h) => {
        const d = this.#coerce(h)
        if (!d.isValid()) throw new RangeError(`naal: invalid holiday ${JSON.stringify(h)}`)
        return d.tz(this.#zone).format('YYYY-MM-DD')
      }),
    )
  }

  // -- conversion ------------------------------------------------------------

  valueOf(): number {
    return this.#ms
  }

  /** Seconds since the epoch. */
  unix(): number {
    return Math.floor(this.#ms / 1000)
  }

  toDate(): Date {
    return new Date(this.#ms)
  }

  toISOString(): string {
    return new Date(this.#ms).toISOString()
  }

  /**
   * RFC 9557 / Temporal string with the zone kept:
   * "2026-12-04T14:30:00+05:30[Asia/Kolkata]"
   */
  toZonedISOString(): string {
    if (!this.isValid()) return 'Invalid Date'
    const frac = this.#wall().ms ? '.SSS' : ''
    return `${this.format(`YYYY-MM-DDTHH:mm:ss${frac}Z`)}[${this.timezone()}]`
  }

  /** A Temporal.ZonedDateTime, where the runtime has Temporal. */
  toTemporal(): unknown {
    const T = (globalThis as { Temporal?: { ZonedDateTime: { from(s: string): unknown } } }).Temporal
    if (!T) throw new Error('naal: Temporal is not available in this runtime')
    return T.ZonedDateTime.from(this.toZonedISOString())
  }

  toJSON(): string | null {
    return this.isValid() ? this.toISOString() : null
  }

  toString(): string {
    return this.isValid() ? new Date(this.#ms).toUTCString() : 'Invalid Date'
  }

  toObject(): Required<Omit<DateObject, 'day'>> {
    const w = this.#wall()
    return { year: w.y, month: w.M, date: w.D, hour: w.h, minute: w.m, second: w.s, millisecond: w.ms }
  }

  toArray(): number[] {
    const w = this.#wall()
    return [w.y, w.M, w.D, w.h, w.m, w.s, w.ms]
  }

  [Symbol.toPrimitive](hint: string): string | number {
    return hint === 'number' ? this.#ms : this.toString()
  }

  get [Symbol.toStringTag](): string {
    return 'Naal'
  }
}

function monthDiff(a: Naal, b: Naal): number {
  // Day.js algorithm: whole months, then the fraction of the month in progress.
  if (a.date() < b.date()) return -monthDiff(b, a)
  const whole = (b.year() - a.year()) * 12 + (b.month() - a.month())
  const anchor = a.add(whole, 'month').valueOf()
  const behind = b.valueOf() - anchor < 0
  const anchor2 = a.add(whole + (behind ? -1 : 1), 'month').valueOf()
  return -(whole + (b.valueOf() - anchor) / (behind ? anchor - anchor2 : anchor2 - anchor)) || 0
}

// ---------------------------------------------------------------------------
// Factory
// ---------------------------------------------------------------------------

function resolve(parsed: Parsed, zone: string, zoneGiven: boolean): { ms: number; zone: string } {
  if (parsed.kind === 'epoch') return { ms: parsed.ms, zone }
  let z = zone
  if (parsed.zone && !zoneGiven) z = normalizeZone(parsed.zone)
  if (parsed.offset !== undefined) return { ms: wallToUtcMs(parsed.wall) - parsed.offset * 60000, zone: z }
  return { ms: wallToEpoch(parsed.wall, z), zone: z }
}

function isEpochLike(x: unknown): x is EpochLike {
  return typeof x === 'object' && x !== null && typeof (x as EpochLike).epochMilliseconds === 'number'
}

/**
 * Create a date.
 *   naal()                                   now
 *   naal('2026-12-04')                       local midnight
 *   naal('2026-12-04T10:00+05:30')           exact instant
 *   naal('2026-12-04T10:00[Asia/Tokyo]')     RFC 9557 — wall time in that zone
 *   naal('04/12/2026', 'DD/MM/YYYY')         custom format
 *   naal('04/12/2026', 'DD/MM/YYYY', true)   strict
 *   naal({ year: 2026, month: 11, date: 4 }) fields
 *   naal(Temporal.Now.instant())             Temporal interop
 */
function create(
  input?: NaalInput,
  formatOrOpts?: string | string[] | ParseOptions,
  localeOrStrict?: string | boolean,
  strict?: boolean,
): Naal {
  let opts: ParseOptions = {}
  if (typeof formatOrOpts === 'string' || Array.isArray(formatOrOpts)) opts.format = formatOrOpts
  else if (formatOrOpts) opts = { ...formatOrOpts }
  if (typeof localeOrStrict === 'boolean') opts.strict = localeOrStrict
  else if (typeof localeOrStrict === 'string') opts.locale = localeOrStrict
  if (typeof strict === 'boolean') opts.strict = strict

  const locale = opts.locale ? canonicalLocale(opts.locale) : config.locale
  const zoneGiven = opts.utc === true || opts.zone !== undefined
  let zone = normalizeZone(opts.utc ? 'UTC' : (opts.zone ?? config.zone))
  const ws = opts.weekStart

  if (input instanceof Naal) {
    let r = input
    if (zoneGiven) r = r.tz(zone)
    if (opts.locale) r = r.locale(locale)
    if (ws !== undefined) r = r.weekStart(ws)
    return r
  }

  let ms: number
  if (input === undefined) ms = Date.now()
  else if (input === null) ms = NaN
  else if (input instanceof Date) ms = input.getTime()
  else if (typeof input === 'number') ms = input
  else if (typeof input === 'string') {
    const formats = opts.format === undefined ? undefined : Array.isArray(opts.format) ? opts.format : [opts.format]
    if (!formats) {
      ;({ ms, zone } = resolve(parseString(input), zone, zoneGiven))
    } else {
      ms = NaN
      for (const f of formats) {
        const r = resolve(parseFormat(input, f, locale), zone, zoneGiven)
        if (Number.isNaN(r.ms)) continue
        if (opts.strict && new Naal(r.ms, r.zone, locale, ws).format(f) !== input.trim()) continue
        ;({ ms, zone } = r)
        break
      }
    }
  } else if (Array.isArray(input)) {
    const [y = new Date().getFullYear(), M = 0, D = 1, h = 0, m = 0, s = 0, mss = 0] = input
    const w = { y, M, D, h, m, s, ms: mss }
    ms = input.length >= 1 && input.length <= 7 && isValidWall(w) ? wallToEpoch(w, zone) : NaN
  } else if (isEpochLike(input)) {
    ms = input.epochMilliseconds
    if (input.timeZoneId && !zoneGiven) zone = normalizeZone(input.timeZoneId)
  } else if (typeof input === 'object') {
    const o = objectFields(input as Record<string, unknown>)
    const w = o && {
      y: o.year ?? new Date().getFullYear(),
      M: o.month ?? 0,
      D: o.date ?? 1,
      h: o.hour ?? 0,
      m: o.minute ?? 0,
      s: o.second ?? 0,
      ms: o.millisecond ?? 0,
    }
    ms = w && isValidWall(w) ? wallToEpoch(w, zone) : NaN
  } else {
    ms = NaN
  }
  return new Naal(ms, zone, locale, ws)
}


/** Round half away from zero, so add(1.5, 'month') and subtract(1.5, 'month') mirror each other. */
function roundCalendar(n: number): number {
  return n < 0 ? -Math.round(-n) : Math.round(n)
}

function checkWeekend(weekend: number[]): number[] {
  if (!Array.isArray(weekend) || weekend.some((d) => !Number.isInteger(d) || d < 0 || d > 6)) {
    throw new RangeError(`naal: weekend must list weekday numbers 0-6 (0 = Sunday), got ${JSON.stringify(weekend)}`)
  }
  if (new Set(weekend).size === 7) throw new RangeError('naal: weekend cannot include every day of the week')
  return weekend
}

const OBJECT_KEYS: Record<string, keyof DateObject> = {
  year: 'year', years: 'year', y: 'year',
  month: 'month', months: 'month', M: 'month',
  date: 'date', dates: 'date', D: 'date', d: 'date', day: 'date', days: 'date',
  hour: 'hour', hours: 'hour', h: 'hour',
  minute: 'minute', minutes: 'minute', m: 'minute',
  second: 'second', seconds: 'second', s: 'second',
  millisecond: 'millisecond', milliseconds: 'millisecond', ms: 'millisecond',
}

/** Fields of a date object, or undefined when it has no known field, an unknown field or a non-number. */
function objectFields(input: Record<string, unknown>): DateObject | undefined {
  const out: DateObject = {}
  let any = false
  for (const [k, v] of Object.entries(input)) {
    if (v === undefined) continue
    const key = OBJECT_KEYS[k]
    if (!key || typeof v !== 'number' || out[key] !== undefined) return undefined
    out[key] = v
    any = true
  }
  return any ? out : undefined
}

/** True when every field is a whole number inside its range (no rolling Feb 30 into March). */
function isValidWall(w: Wall): boolean {
  const ints = [w.y, w.M, w.D, w.h, w.m, w.s, w.ms]
  if (!ints.every(Number.isInteger)) return false
  return (
    w.M >= 0 && w.M <= 11 && w.D >= 1 && w.D <= daysInMonth(w.y, w.M) &&
    w.h >= 0 && w.h <= 23 && w.m >= 0 && w.m <= 59 && w.s >= 0 && w.s <= 59 && w.ms >= 0 && w.ms <= 999
  )
}

// ---------------------------------------------------------------------------
// Statics
// ---------------------------------------------------------------------------

export type Plugin<O = unknown> = (option: O, cls: typeof Naal, factory: typeof naal) => void
const installed = new Set<Plugin<never>>()

function toNaals(args: (NaalInput | NaalInput[])[]): Naal[] {
  return (args.length === 1 && Array.isArray(args[0]) && !(typeof args[0][0] === 'number') ? (args[0] as NaalInput[]) : (args as NaalInput[]))
    .map((a) => create(a))
    .filter((d) => d.isValid())
}

export const naal = Object.assign(create, {
  /** Parse in UTC: naal.utc('2026-12-04 10:00') */
  utc(input?: NaalInput, format?: string | string[], strict?: boolean): Naal {
    return create(input, { format, strict, utc: true })
  },

  /** Parse a wall time in a zone, or convert an instant to it: naal.tz('2026-03-08 02:30', 'America/New_York') */
  tz(input: NaalInput, zone: string, format?: string | string[]): Naal {
    return create(input, { format, zone })
  },

  /** From seconds since the epoch. */
  unix(seconds: number): Naal {
    return create(seconds * 1000)
  },

  now(): Naal {
    return create()
  },

  duration,
  isDuration,
  Duration,
  Naal,

  isNaal(x: unknown): x is Naal {
    return x instanceof Naal
  },

  min(...dates: (NaalInput | NaalInput[])[]): Naal | null {
    const list = toNaals(dates)
    return list.length ? list.reduce((a, b) => (b.valueOf() < a.valueOf() ? b : a)) : null
  },

  max(...dates: (NaalInput | NaalInput[])[]): Naal | null {
    const list = toNaals(dates)
    return list.length ? list.reduce((a, b) => (b.valueOf() > a.valueOf() ? b : a)) : null
  },

  /** Sorted copy, earliest first. */
  sort(dates: NaalInput[]): Naal[] {
    return dates.map((d) => create(d)).sort((a, b) => a.valueOf() - b.valueOf())
  },

  /**
   * Every date from start to end (inclusive) in steps:
   * naal.range('2026-12-01', '2026-12-07')           — 7 days
   * naal.range(start, end, { unit: 'week', step: 2 })
   */
  range(
    start: NaalInput,
    end: NaalInput,
    opts: { unit?: UnitInput; step?: number; exclusive?: boolean; limit?: number } = {},
  ): Naal[] {
    const unit = normalizeUnit(opts.unit ?? 'day') as Unit
    const size = opts.step ?? 1
    if (typeof size !== 'number' || !Number.isFinite(size) || size <= 0) {
      throw new RangeError(`naal: range step must be a positive number, got ${String(size)}`)
    }
    if (!(unit in FIXED_MS) && !Number.isInteger(size)) {
      throw new RangeError(`naal: range step must be a whole number of ${unit}s, got ${size}`)
    }
    const limit = opts.limit ?? 100000
    if (!Number.isInteger(limit) || limit < 0) throw new RangeError(`naal: range limit must be a whole number, got ${limit}`)
    const a = create(start)
    const b = create(end)
    if (!a.isValid() || !b.isValid()) return []
    const step = size * (b.valueOf() < a.valueOf() ? -1 : 1)
    const out: Naal[] = []
    for (let i = 0; ; i++) {
      const cur = a.add(step * i, unit)
      const past = step > 0 ? cur.valueOf() > b.valueOf() : cur.valueOf() < b.valueOf()
      if (past || (opts.exclusive && cur.valueOf() === b.valueOf())) break
      if (out.length === limit) {
        throw new RangeError(`naal: range has more than ${limit} dates; use a larger step or pass { limit }`)
      }
      out.push(cur)
    }
    return out
  },

  /** Get or set the default locale for new instances. */
  locale(locale?: string): string {
    if (locale !== undefined) config.locale = canonicalLocale(locale)
    return config.locale
  },

  /** Month and weekday names and week rules for a locale (the default locale if omitted). Day.js-compatible. */
  localeData(locale?: string): NaalLocaleData {
    return publicLocaleData(locale ? canonicalLocale(locale) : config.locale)
  },

  /**
   * Versions and features of this runtime's date data. Log it on the server and in the browser:
   * if icu/cldr/tzdata or the zone differ, localized text or future DST changes may differ too.
   */
  environment(): NaalEnvironment {
    const v = (globalThis as { process?: { versions?: Record<string, string> } }).process?.versions ?? {}
    const I = Intl as unknown as Record<string, unknown>
    let unitFormat = true
    try {
      new Intl.NumberFormat('en', { style: 'unit', unit: 'hour' })
    } catch {
      unitFormat = false
    }
    return {
      zone: guessZone(),
      defaultZone: config.zone === 'local' ? guessZone() : config.zone,
      locale: config.locale,
      runtimeLocale: new Intl.DateTimeFormat().resolvedOptions().locale,
      icu: v.icu,
      cldr: v.cldr,
      tzdata: v.tz,
      features: {
        relativeTimeFormat: typeof I.RelativeTimeFormat === 'function',
        listFormat: typeof I.ListFormat === 'function',
        durationFormat: typeof I.DurationFormat === 'function',
        supportedValuesOf: typeof I.supportedValuesOf === 'function',
        unitFormat,
      },
    }
  },

  /** The runtime's IANA time zone. */
  guess(): string {
    return guessZone()
  },

  /** Every IANA zone the runtime knows (where Intl.supportedValuesOf exists). */
  zones(): string[] {
    const sv = (Intl as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf
    return sv ? sv('timeZone') : []
  },

  /** Set defaults: naal.config({ locale: 'ta', zone: 'Asia/Kolkata', weekStart: 1 }) */
  config(next: Partial<NaalConfig> = {}): Readonly<NaalConfig> {
    if (next.locale !== undefined) config.locale = canonicalLocale(next.locale)
    if (next.zone !== undefined) config.zone = normalizeZone(next.zone)
    if ('weekStart' in next) config.weekStart = next.weekStart
    if (next.normalizeSpaces !== undefined) intlSettings.normalizeSpaces = config.normalizeSpaces = next.normalizeSpaces
    return { ...config }
  },

  /** Day.js-style plugins: (option, NaalClass, naal) => void. Installed once. */
  extend<O>(plugin: Plugin<O>, option?: O): typeof naal {
    if (!installed.has(plugin as Plugin<never>)) {
      plugin(option as O, Naal, naal)
      installed.add(plugin as Plugin<never>)
    }
    return naal
  },
})
