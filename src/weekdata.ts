/**
 * Week rules per region, from Unicode CLDR 48 (supplemental weekData).
 *
 * Shipped as data rather than read from Intl.Locale#getWeekInfo, because that API is missing in
 * some runtimes. With the table, a server and a browser always agree on the first day of the
 * week, the weekend, and week numbers. Regions not listed use the CLDR defaults:
 * week starts Monday, weekend Saturday–Sunday, first week needs 1 day.
 */

// prettier-ignore
const FIRST_DAY: Record<string, number> = {
  ...regions(5, 'MV'),
  ...regions(6, 'AF BH DJ DZ EG IQ IR JO KW LY OM QA SD SY'),
  ...regions(0, 'AG AS BD BR BS BT BW BZ CA CO DM DO ET GT GU HK HN ID IL IN IS JM JP KE KH KR LA MH MM MO MT MX MZ NI NP PA PE PH PK PR PT PY SA SG SV TH TT TW UM US VE VI WS YE ZA ZW'),
}

// prettier-ignore
const WEEKEND: Record<string, number[]> = {
  ...regions([5], 'IR'),
  ...regions([0], 'IN UG'),
  ...regions([4, 5], 'AF'),
  ...regions([5, 6], 'BH DZ EG IL IQ JO KW LY OM QA SA SD SY YE'),
}

/** Regions where week 1 is the first week with at least 4 days (ISO-style). */
// prettier-ignore
const MIN_DAYS_4 = new Set(
  'AD AN AT AX BE BG CH CZ DE DK EE ES FI FJ FO FR GB GF GG GI GP GR HU IE IM IS IT JE LI LT LU MC MQ NL NO PL RE RU SE SJ SK SM VA'.split(' '),
)

const DAY_CODES = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']

function regions<T>(value: T, list: string): Record<string, T> {
  return Object.fromEntries(list.split(' ').map((r) => [r, value]))
}

export interface WeekRules {
  /** 0 = Sunday … 6 = Saturday */
  firstDay: number
  minimalDays: number
  /** Weekend weekday numbers (0-6) */
  weekend: number[]
}

/** The region a locale implies: "en" → "US", "ta" → "IN", "de-AT" → "AT". */
export function regionOf(locale: string): string | undefined {
  try {
    const l = new Intl.Locale(locale)
    return l.region ?? (typeof l.maximize === 'function' ? l.maximize().region : undefined)
  } catch {
    const m = /^[a-z]{2,3}[-_]([A-Z]{2})\b/i.exec(locale)
    return m?.[1].toUpperCase()
  }
}

/**
 * Week rules for a locale, identical on every runtime.
 * Honors the Unicode "-u-fw-" extension, e.g. "en-US-u-fw-mon".
 */
export function weekRules(locale: string): WeekRules {
  const region = regionOf(locale) ?? '001'
  let firstDay = FIRST_DAY[region] ?? 1
  const fw = /-u(?:-[a-z0-9]{2,8})*?-fw-([a-z]{3})\b/i.exec(locale)
  if (fw) {
    const i = DAY_CODES.indexOf(fw[1].toLowerCase())
    if (i >= 0) firstDay = i
  }
  return {
    firstDay,
    minimalDays: MIN_DAYS_4.has(region) ? 4 : 1,
    weekend: WEEKEND[region] ?? [6, 0],
  }
}
