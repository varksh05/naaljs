# naaljs.io

*naal (நாள்) means “day” in Tamil.*

```bash
npm i naaljs
```


**Dates, done right.** A small, immutable, timezone-aware date library with a Day.js-compatible API.
Time zones, every locale, relative time, durations, custom parsing and business days are built in:
no plugins, no locale files, zero dependencies. About 10 KB min+gzip with everything included.

```js
import { naal } from 'naaljs'

naal('2026-12-04T09:00Z').tz('Asia/Kolkata').format('dddd HH:mm z') // "Friday 14:30 GMT+5:30"
naal().locale('ta').format('dddd, D MMMM')                          // "வெள்ளி, 4 டிசம்பர்"
naal().subtract(3, 'hour').fromNow()                                // "3 hours ago"
naal('2026-12-04').addBusinessDays(3, { holidays: ['2026-12-08'] }) // Thu 10 Dec
naal.duration('PT1H30M').asMinutes()                                // 90
```

## What it adds over Day.js

| | Day.js | naal |
|---|---|---|
| IANA time zones, DST-correct | `utc` + `timezone` plugins | built in; skipped/repeated hours follow Temporal's rules |
| Locales | one import per locale | every locale the runtime's `Intl` knows |
| Relative time | plugin | built in, any language, `long`/`short`/`narrow` |
| Durations | plugin | ISO 8601 in/out, `normalize()`, `toLocaleString()` |
| Custom parse formats | plugin; `31/02` overflows | built in; impossible dates are invalid |
| Business days & holidays | — | `addBusinessDays`, `businessDaysUntil`, locale weekends |
| ISO week, quarter, day of year | 3 plugins | built in |
| RFC 9557 / Temporal strings | — | parse and `toZonedISOString()` → `…+05:30[Asia/Kolkata]` |
| Calendar-precise difference | — | `a.durationTo(b)` → `P2Y9M5DT10H` |

## API at a glance

**Create:** `naal(input?, format?, strict?)`, `naal.utc()`, `naal.tz(input, zone)`, `naal.unix(s)`.
Input can be a string, `Date`, epoch ms, `[y, M, D, …]`, `{ year, month, date, … }`, another `naal`,
or anything with `epochMilliseconds` (Temporal objects).

**Get / set:** `year() month() date() day() hour() minute() second() millisecond()`,
`quarter() dayOfYear() week() isoWeek() isoWeekday() weekday()`, `get(unit)`, `set(unit, v)` / `set({ … })`.
Months are 0-11, as in Day.js.

**Manipulate:** `add(n, unit)`, `add({ months: 1, hours: 2 })`, `add('P1DT12H')`, `subtract`, `startOf`,
`endOf`, `round(unit)`, `clamp(min, max)`. Units of a day or longer keep the wall-clock time across DST;
hours and shorter add elapsed time.

**Zones:** `tz(zone, keepLocalTime?)`, `utc()`, `local()`, `utcOffset()`, `timezone()`, `isDST()`,
`naal.guess()`, `naal.zones()`.

**Display:** `format(tokens)`, `toLocaleString(intlOptions, locale?)`, `from / fromNow / to / toNow`,
`calendar()`, `toISOString()`, `toZonedISOString()`, `toTemporal()`, `toJSON()`, `toObject()`, `toArray()`.

**Query:** `diff(other, unit, float?)`, `durationTo(other)`, `isBefore / isAfter / isSame / isSameOrBefore /
isSameOrAfter / isBetween` (all with unit granularity), `isToday / isTomorrow / isYesterday / isPast / isFuture`,
`isLeapYear()`, `daysInMonth()`, `isValid()`.

**Business days:** `isWeekend()`, `isBusinessDay({ holidays })`, `addBusinessDays(n, { holidays, weekend })`,
`subtractBusinessDays`, `businessDaysUntil(other)`.

**Collections:** `naal.min`, `naal.max`, `naal.sort`, `naal.range(start, end, { unit, step })`.

**Durations:** `naal.duration(5, 'minutes' | { … } | 'P1Y2M')` → `as(unit)`, `asHours()`…, `add`, `subtract`,
`negate`, `abs`, `normalize`, `humanize(withSuffix)`, `format('HH:mm:ss')`, `toLocaleString(locale)`,
`toISOString()`.

**Config & plugins:** `naal.config({ locale, zone, weekStart })`, `naal.locale('ta')`,
`naal.extend((option, NaalClass, naal) => { … })`.

### Format tokens

All Day.js tokens, plus `W WW` (ISO week), `GGGG` (ISO week-year), `E` (ISO weekday), `Qo`,
`DDD DDDD` (day of year), `z zzz` (zone name), `S…SSSSSSSSS`, and the localized `L LL LLL LLLL LT LTS l ll lll llll`.
Wrap literal text in `[brackets]`.

## Using naaljs on the backend and the frontend

The same code runs on Node and in the browser. Dates, arithmetic, time-zone conversion, recurrence and
numeric formats like `YYYY-MM-DD HH:mm` come out identical on both, because naaljs computes them itself.
So do week rules (first day of the week, weekend, week numbers), which come from a built-in CLDR 48 table
rather than the runtime, and zone names: old names some runtimes report, like `Asia/Calcutta`, become the
current IANA name (`Asia/Kolkata`) everywhere.

Two things come from the runtime and can differ between a server and a browser:

- **Localized wording**: month names in other languages, `LL`/`LLLL`, `fromNow()`, `calendar()`. These come
  from the runtime's Unicode data (ICU/CLDR), which changes between browser and Node versions. naaljs swaps
  the special Unicode spaces Intl inserts (as in `2:30 PM`) for normal spaces, so strings compare equal;
  turn that off with `naal.config({ normalizeSpaces: false })`.
- **Time-zone rules**: when a country changes its DST rules, an outdated runtime gets future local times wrong.
  Every library that uses the runtime's zone data shares this, Day.js and Temporal included.

### Rules that keep both sides in agreement

1. **Store and send machine formats only:** `toISOString()`, epoch ms, `toZonedISOString()` (keeps the zone),
   or `as: 'record'` from recurrence queries. Never store a localized string.
2. **Always name the time zone.** A server's "local" zone is usually UTC, a browser's is the user's.
   Save each user's zone (`naal.guess()` in the browser), then pass it explicitly:
   `naal(x).tz(user.tz)`, `rrule({ …, tz: event.tz })`, `cron(expr, { tz })`.
   On the server, `naal.config({ zone: 'UTC' })` makes any place you forgot behave the same on every machine.
3. **Expand recurrence on the server, display in the browser.** The occurrences are the same either way;
   the server is where they go into the database.
4. **Make localized text in the browser**, in the user's language. If you render on the server too, pass the
   same `locale` and `tz` on both sides. If the text can still differ (relative times like "3 minutes ago" change
   as time passes), render it only on the client.
5. **Keep Node updated** to get current time-zone data. Browsers update their own.
6. **Compare runtimes** when something looks off: `naal.environment()` reports the ICU, CLDR and
   time-zone data versions (on Node), the zone and locale, and which Intl features are present. Log it on both sides.

Runtimes missing newer Intl APIs (some React Native engines, slim ICU builds) still work: relative time,
lists and durations fall back to English instead of throwing, and week rules are unaffected.

## Recurring events and cron: `naaljs/recur`

Repeating calendar events (RFC 5545 RRULE, the format Google Calendar, Outlook and Apple Calendar use)
and cron schedules, both computed in a named time zone so "9:00 every Monday" stays 9:00 across DST.
A separate entry point: apps that only import `naaljs` don't pay for it.

```js
import { rrule, cron } from 'naaljs/recur'

const standup = rrule({
  freq: 'weekly',
  byDay: ['MO', 'WE', 'FR'],
  dtstart: '2026-12-07 09:00', // wall time in tz
  tz: 'Asia/Kolkata',
  until: '2027-06-30',
  exdate: ['2026-12-25 09:00'], // cancelled occurrence
})

standup.between('2026-12-01', '2026-12-31', { as: 'iso' })
standup.after()                       // next occurrence from now
standup.take(5, { as: 'zoned' })      // next 5
standup.toText()                      // "every week on Monday, Wednesday, and Friday at 9:00 AM until June 30, 2027"

cron('0 9 * * MON-FRI', { tz: 'America/New_York' }).take(3, { as: 'iso' })
cron('0 18 L * *', { tz: 'Europe/London' }).after()   // 6 PM on the last day of each month
```

### Rules

- **Frequencies:** `yearly`, `monthly`, `weekly`, `daily`, `hourly`, `minutely`, `secondly`, with `interval`,
  `count` and `until`.
- **Filters:** `byMonth` (1-12, as in RFC 5545), `byWeekNo`, `byYearDay`, `byMonthDay` (negative counts from the end),
  `byDay` (`'MO'`, `'1FR'` first Friday, `'-1FR'` last Friday), `byHour`, `byMinute`, `bySecond`, `bySetPos`, `wkst`.
- **Exceptions:** `exdate` removes occurrences and `rdate` adds one-offs. `count` counts the rule before `exdate`
  is applied, as RFC 5545 says.
- **All-day events:** `allDay: true` makes occurrences calendar dates (`'2026-12-25'`).
- **Impossible dates are skipped, not shifted:** monthly on the 31st skips short months, and Feb 29 occurs only in leap years.
- **DST:** a time that doesn't exist (02:30 when clocks jump forward) runs at the shifted time (03:30).
  A repeated time runs once, at the first of the two.

### Cron

- Takes 5 fields, or 6 with seconds first. Supports `*`, `,`, `-`, `/`, names (`JAN`, `MON`), `7` = Sunday,
  wrap-around ranges (`FRI-MON`) and macros (`@daily`, `@hourly`, `@weekly`, `@monthly`, `@yearly`).
- Quartz extras: `L` (last day), `L-2`, `15W` (nearest weekday), `LW`, `5L` (last Friday), `5#3` (third Friday).
- When both day-of-month and day-of-week are set, either can match, as in standard cron.
- Options: `tz`, `start`, `end`. DST works the same way as for rules.

### Queries (both rules and cron)

| Method | Returns |
|---|---|
| `between(from, to, { inclusive })` | occurrences in a range (inclusive by default) |
| `after(date?)` / `before(date?)` | the next / previous occurrence (default: now) |
| `take(n, { from })` | the next `n` occurrences |
| `all({ limit })` | every occurrence (schedules that never end need `limit`) |
| `instances(from, to, { duration })` | `{ start, end }` for events overlapping a range, including ones already running: what a calendar view needs |
| `includes(date)` | whether a date is exactly an occurrence |
| `for (const d of rule)` | iterate lazily |

Date strings without an offset are read in the schedule's time zone. Every query takes `as` to choose the output:

| `as` | Example |
|---|---|
| `'naal'` (default) | a `Naal` in the schedule's zone |
| `'iso'` | `"2026-12-07T03:30:00.000Z"` |
| `'zoned'` | `"2026-12-07T09:00:00+05:30[Asia/Kolkata]"` |
| `'local'` | `"2026-12-07T09:00:00"` (all-day: `"2026-12-07"`) |
| `'epoch'` / `'unix'` | `1796614200000` / `1796614200` |
| `'date'` | a JS `Date` |
| `'record'` | `{ utc, local, tz, epoch, allDay }`, ready to insert as a row |
| `(d) => …` | anything you return |

### Storing in a database

Store the **rule**, not every occurrence. Expand it when you need dates.

```js
// save: one text column (RFC 5545, readable by other calendar software)
const text = standup.toString()
// DTSTART;TZID=Asia/Kolkata:20261207T090000
// RRULE:FREQ=WEEKLY;UNTIL=20270630T182959Z;BYDAY=MO,WE,FR
// EXDATE;TZID=Asia/Kolkata:20261225T090000

// or a JSON column
const json = standup.toJSON() // { freq: 'weekly', dtstart: '2026-12-07T09:00:00+05:30[Asia/Kolkata]', … }

// load
const again = rrule(text) // or rrule(json)

// cancel one occurrence, or end the series
const edited = again.with({ exdate: [...(json.exdate ?? []), '2027-01-01 09:00'] })
const ended = again.with({ until: '2027-03-31' })
```

To query "what's on between X and Y" across many events in SQL, also keep `series_start` and `series_end`
columns (`null` for a series that never ends), filter on them, then expand the matching rules with `between()`.
For reminders and notification jobs, materialise only the next few occurrences
(`take(n, { as: 'record' })`) into a table and top it up as they pass.

## Development

```bash
npm install
npm test         # node:test, runs the TypeScript sources directly (Node 22.6+)
npm run build    # dist/ (ESM + .d.ts), dist/naal.min.js and dist/recur.min.js
npm run test:dist  # build, then run the suite against dist/
```

## Install & compatibility

```bash
npm i naaljs
```

- ESM only, with TypeScript types. Node 20.19+ can also `require()` it.
- Works in every modern browser. Single-file builds for CDNs: `naaljs/min` (about 10 KB gzipped) and `naaljs/recur/min` (core and recurrence together, about 17 KB).
- Zone, locale and week data come from the runtime's `Intl`, so results follow the runtime's ICU data.
