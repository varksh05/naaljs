/** Locale data comes from Intl, so every BCP 47 locale works without shipping locale files. */

export interface WeekInfo {
  /** 0 = Sunday … 6 = Saturday */
  firstDay: number
  minimalDays: number
  /** weekday numbers (0-6) that are weekend days */
  weekend: number[]
}

export interface LocaleData {
  months: string[]
  monthsShort: string[]
  weekdays: string[]
  weekdaysShort: string[]
  weekdaysMin: string[]
  meridiem: [string, string]
  week: WeekInfo
}

const cache = new Map<string, LocaleData>()

export function canonicalLocale(locale: string): string {
  try {
    return Intl.getCanonicalLocales(locale)[0] ?? 'en'
  } catch {
    throw new RangeError(`naal: invalid locale "${locale}"`)
  }
}

function weekInfo(locale: string): WeekInfo {
  try {
    const l = new Intl.Locale(locale) as Intl.Locale & {
      getWeekInfo?: () => { firstDay: number; minimalDays: number; weekend: number[] }
      weekInfo?: { firstDay: number; minimalDays: number; weekend: number[] }
    }
    const wi = l.getWeekInfo?.() ?? l.weekInfo
    if (wi) {
      const firstDay = wi.firstDay % 7
      return {
        firstDay,
        // Recent engines dropped minimalDays from the proposal. CLDR uses 4 (ISO-style) for
        // almost every Monday-start region and 1 elsewhere.
        minimalDays: wi.minimalDays ?? (firstDay === 1 ? 4 : 1),
        weekend: wi.weekend.map((d) => d % 7),
      }
    }
  } catch {
    /* fall through */
  }
  return { firstDay: 0, minimalDays: 1, weekend: [0, 6] }
}

export function localeData(locale: string): LocaleData {
  let data = cache.get(locale)
  if (data) return data

  const fmt = (opts: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { ...opts, timeZone: 'UTC' })

  const mLong = fmt({ month: 'long' })
  const mShort = fmt({ month: 'short' })
  // Standalone vs. format month names differ in some languages; the "day + month" form
  // is what appears in formatted dates, so take it from there when it differs.
  const mLongInDate = fmt({ month: 'long', day: 'numeric' })
  const months: string[] = []
  const monthsShort: string[] = []
  for (let i = 0; i < 12; i++) {
    const t = Date.UTC(2021, i, 15)
    const inDate = mLongInDate.formatToParts(t).find((p) => p.type === 'month')?.value
    months.push(inDate ?? mLong.format(t))
    monthsShort.push(mShort.format(t).replace(/\.$/, ''))
  }

  const wLong = fmt({ weekday: 'long' })
  const wShort = fmt({ weekday: 'short' })
  const wNarrow = fmt({ weekday: 'narrow' })
  const isEnglish = locale.toLowerCase().startsWith('en')
  const weekdays: string[] = []
  const weekdaysShort: string[] = []
  const weekdaysMin: string[] = []
  for (let i = 0; i < 7; i++) {
    const t = Date.UTC(2021, 0, 3 + i) // 2021-01-03 was a Sunday
    weekdays.push(wLong.format(t))
    const short = wShort.format(t).replace(/\.$/, '')
    weekdaysShort.push(short)
    weekdaysMin.push(isEnglish ? short.slice(0, 2) : wNarrow.format(t))
  }

  const hour12 = fmt({ hour: 'numeric', hour12: true })
  const dp = (t: number) => hour12.formatToParts(t).find((p) => p.type === 'dayPeriod')?.value
  const meridiem: [string, string] = [
    dp(Date.UTC(2021, 0, 1, 9)) ?? 'AM',
    dp(Date.UTC(2021, 0, 1, 15)) ?? 'PM',
  ]

  data = { months, monthsShort, weekdays, weekdaysShort, weekdaysMin, meridiem, week: weekInfo(locale) }
  cache.set(locale, data)
  return data
}

const ordinalRules = new Map<string, Intl.PluralRules>()
const EN_SUFFIX: Record<string, string> = { one: 'st', two: 'nd', few: 'rd', other: 'th' }

export function ordinal(n: number, locale: string): string {
  if (!locale.toLowerCase().startsWith('en')) return `${n}.`
  let pr = ordinalRules.get(locale)
  if (!pr) {
    pr = new Intl.PluralRules(locale, { type: 'ordinal' })
    ordinalRules.set(locale, pr)
  }
  return `${n}${EN_SUFFIX[pr.select(n)] ?? 'th'}`
}
