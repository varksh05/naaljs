import { dayOfYear, weekOfYear } from './calendar.ts'
import { localeData, ordinal } from './locale.ts'
import { formatOffset, type Wall } from './zone.ts'

export interface FormatContext {
  wall: Wall & { dow: number }
  ms: number
  offset: number
  locale: string
  weekStart: number
  /** Format with Intl in this instant's zone. */
  intl: (opts: Intl.DateTimeFormatOptions) => string
}

const TOKEN =
  /\[([^\]]*)\]|LTS|LT|LLLL|LLL|LL|L|llll|lll|ll|l|YYYY|YY|GGGG|gggg|MMMM|MMM|MM|M|Qo|Q|DDDD|DDD|Do|DD|D|dddd|ddd|dd|d|E|HH|H|hh|h|kk|k|mm|m|ss|s|S{1,9}|A|a|ZZ|Z|X|x|WW|W|ww|w|zzz|z/g

const pad = (n: number, len = 2) => {
  const s = String(Math.abs(n)).padStart(len, '0')
  return n < 0 ? `-${s}` : s
}

const LOCALIZED: Record<string, Intl.DateTimeFormatOptions> = {
  LT: { timeStyle: 'short' },
  LTS: { timeStyle: 'medium' },
  L: { year: 'numeric', month: '2-digit', day: '2-digit' },
  LL: { dateStyle: 'long' },
  LLL: { dateStyle: 'long', timeStyle: 'short' },
  LLLL: { dateStyle: 'full', timeStyle: 'short' },
  l: { year: 'numeric', month: 'numeric', day: 'numeric' },
  ll: { dateStyle: 'medium' },
  lll: { dateStyle: 'medium', timeStyle: 'short' },
  llll: { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' },
}

export function formatDate(ctx: FormatContext, fmt: string): string {
  const { wall: w, locale } = ctx
  let ld: ReturnType<typeof localeData> | undefined
  const names = () => (ld ??= localeData(locale))
  const iso = () => weekOfYear(w.y, w.M, w.D, 1, 4)
  const loc = () => weekOfYear(w.y, w.M, w.D, ctx.weekStart, names().week.minimalDays)
  const h12 = w.h % 12 || 12

  return fmt.replace(TOKEN, (tok, escaped: string | undefined) => {
    if (escaped !== undefined) return escaped
    if (LOCALIZED[tok]) return ctx.intl(LOCALIZED[tok])
    switch (tok) {
      case 'YYYY': return w.y >= 0 && w.y <= 9999 ? pad(w.y, 4) : (w.y < 0 ? '-' : '+') + pad(Math.abs(w.y), 6)
      case 'YY': return pad(((w.y % 100) + 100) % 100)
      case 'GGGG': return pad(iso().year, 4)
      case 'gggg': return pad(loc().year, 4)
      case 'M': return String(w.M + 1)
      case 'MM': return pad(w.M + 1)
      case 'MMM': return names().monthsShort[w.M]
      case 'MMMM': return names().months[w.M]
      case 'Q': return String(Math.floor(w.M / 3) + 1)
      case 'Qo': return ordinal(Math.floor(w.M / 3) + 1, locale)
      case 'D': return String(w.D)
      case 'DD': return pad(w.D)
      case 'Do': return ordinal(w.D, locale)
      case 'DDD': return String(dayOfYear(w.y, w.M, w.D))
      case 'DDDD': return pad(dayOfYear(w.y, w.M, w.D), 3)
      case 'd': return String(w.dow)
      case 'E': return String(w.dow || 7)
      case 'dd': return names().weekdaysMin[w.dow]
      case 'ddd': return names().weekdaysShort[w.dow]
      case 'dddd': return names().weekdays[w.dow]
      case 'H': return String(w.h)
      case 'HH': return pad(w.h)
      case 'h': return String(h12)
      case 'hh': return pad(h12)
      case 'k': return String(w.h || 24)
      case 'kk': return pad(w.h || 24)
      case 'm': return String(w.m)
      case 'mm': return pad(w.m)
      case 's': return String(w.s)
      case 'ss': return pad(w.s)
      case 'A': return names().meridiem[w.h < 12 ? 0 : 1]
      case 'a': return names().meridiem[w.h < 12 ? 0 : 1].toLowerCase()
      case 'Z': return formatOffset(ctx.offset)
      case 'ZZ': return formatOffset(ctx.offset, '')
      case 'X': return String(Math.floor(ctx.ms / 1000))
      case 'x': return String(ctx.ms)
      case 'W': return String(iso().week)
      case 'WW': return pad(iso().week)
      case 'w': return String(loc().week)
      case 'ww': return pad(loc().week)
      case 'z': return ctx.intl({ timeZoneName: 'short' }).split(/,?\s/).pop() ?? ''
      case 'zzz': return zoneLongName(ctx)
      default: // S… fractional seconds
        return pad(w.ms, 3).padEnd(tok.length, '0').slice(0, tok.length)
    }
  })
}

function zoneLongName(ctx: FormatContext): string {
  const full = ctx.intl({ year: 'numeric', timeZoneName: 'long' })
  const year = ctx.intl({ year: 'numeric' })
  return full.replace(year, '').replace(/^[\s,]+|[\s,]+$/g, '')
}
