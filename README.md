<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/varksh05/neramjs/main/assets/logo-dark.svg">
    <img src="https://raw.githubusercontent.com/varksh05/neramjs/main/assets/logo-light.svg" alt="neramjs logo: the Tamil letter நே with an orange dot" height="96">
  </picture>
</p>

# neramjs.io

A date library for JavaScript and TypeScript with real time zones, every language, and recurring events.
It uses the same API as Day.js. *neram (நேரம்) means "time" in Tamil.*

```bash
npm i neramjs
```

```js
import { neram } from 'neramjs'

neram('2026-12-04T09:00:00Z').tz('Asia/Kolkata').format('dddd, D MMM YYYY h:mm A') // → 'Friday, 4 Dec 2026 2:30 PM'
```

CommonJS works the way Day.js does, and so does a script tag:

```cjs
const neram = require('neramjs')             // the function itself, like require('dayjs')
const { rrule, cron } = require('neramjs/recur')
```

```html
<script src="https://unpkg.com/neramjs"></script>  <!-- window.neram; neram.recur.global.js adds neram.recur -->
```

- **One import:** time zones, all languages, relative time ("3 hours ago"), durations, strict parsing and
  business days are built in. No plugins, no locale files, no dependencies.
- **Recurring events and cron:** `neramjs/recur` expands calendar repeat rules (RFC 5545, as used by Google
  Calendar and Outlook) and cron expressions in any time zone.
- **Same answer on server and browser:** what you store and calculate never depends on the runtime.
- **Fast:** faster than Day.js on every common operation measured, and hundreds of times faster for time zones.
- **Size:** about 13 KB gzipped, or 20 KB with `neramjs/recur`. ESM and CommonJS, with TypeScript types.

**Contents:** [Rules to know](#rules-to-know) · [Common tasks](#common-tasks) ·
[Recurring events and cron](#recurring-events-and-cron) · [Backend and frontend](#backend-and-frontend) ·
[API reference](#api-reference) · [Errors](#errors-and-invalid-input) · [Coming from Day.js](#coming-from-dayjs) ·
[Conventions](#conventions-and-limitations) · [Comparison](#compared-with-other-libraries) · [Performance](#performance) ·
[Compatibility](#compatibility)

---

## Rules to know

Read these before writing code with neramjs, whether you are a developer or a coding agent.
Most date bugs come from one of them.

1. **Every value is immutable.** Methods return a new value: write `d = d.add(1, 'day')`, not `d.add(1, 'day')`.
2. **Months are 0–11 in neramjs** (`month()`, `set('month', …)`, `{ month: 11 }`), as in Day.js and `Date`.
   **Months are 1–12 in recurrence rules and cron** (`byMonth: 12`, `0 0 1 12 *`), as in their standards.
3. **Weekdays:** `day()` is 0 (Sunday) to 6 (Saturday). `isoWeekday()` is 1 (Monday) to 7 (Sunday).
   Recurrence rules use `'MO'`…`'SU'`.
4. **A string without an offset is a wall-clock time** in the zone you pass, or in the default zone if you
   pass none. `neram('2026-12-04')` is midnight local time, not UTC (unlike `new Date('2026-12-04')`).
   A string with `Z` or `+05:30` is an exact instant.
5. **Always name the time zone** in server code and anywhere that runs on more than one machine.
   "Local" means UTC on most servers and the user's zone in a browser.
6. **Store machine formats only:** `toISOString()`, `valueOf()` (epoch ms), or `toZonedISOString()` when the zone
   matters. Never store text from `format('LL')`, `fromNow()` or other human-readable output.
7. **Days and hours behave differently across daylight-saving changes.** `add(1, 'day')` keeps the clock time
   (9:00 → 9:00 tomorrow). `add(24, 'hour')` adds exactly 24 hours of elapsed time.
8. **Bad dates don't throw; bad settings do.** Unparseable or impossible dates (`'2026-02-30'`) give an
   invalid value: check `isValid()`. Unknown zones, units or locales throw `RangeError`.
9. **`diff()` truncates toward zero.** Pass `true` as the third argument for a fractional result.
10. **Range boundaries:** `between()` includes both ends. `after()`, `before()` and `take()` exclude the date you
    pass. `isBetween()` excludes both ends unless you pass `'[]'`.

---

## Common tasks

Every example below is checked by the test suite (`npm test`), so the outputs shown are real.

### Show a stored time to a user in their time zone

```js
import { neram } from 'neramjs'

const stored = '2026-12-04T09:00:00.000Z' // from your database
const userTz = 'America/New_York'         // saved per user, from neram.guess() in their browser

neram(stored).tz(userTz).format('ddd, MMM D [at] h:mm A z') // → 'Fri, Dec 4 at 4:00 AM EST'
neram(stored).tz(userTz).format('LLLL')                    // → 'Friday, December 4, 2026 at 4:00 AM'
```

### Save a time the user entered in their zone

```js
import { neram } from 'neramjs'

const picked = neram.tz('2026-12-04 18:30', 'Asia/Kolkata') // wall time in that zone

picked.toISOString()      // → '2026-12-04T13:00:00.000Z'
picked.valueOf()          // → 1796389200000
picked.toZonedISOString() // → '2026-12-04T18:30:00+05:30[Asia/Kolkata]'

// Reading it back restores the instant, and the zone too when you saved the zoned string.
neram('2026-12-04T18:30:00+05:30[Asia/Kolkata]').timezone() // → 'Asia/Kolkata'
```

### Convert between time zones

```js
import { neram } from 'neramjs'

const meeting = neram.tz('2026-12-04 10:00', 'Europe/London')

meeting.tz('Asia/Tokyo').format('YYYY-MM-DD HH:mm')        // → '2026-12-04 19:00'
meeting.tz('America/Los_Angeles').format('YYYY-MM-DD HH:mm') // → '2026-12-04 02:00'
meeting.utcOffset()                                        // → 0
meeting.tz('Asia/Kathmandu').utcOffset()                   // → 345

// Same wall time in another zone (a different instant): keepLocalTime = true
meeting.tz('Asia/Tokyo', true).format('HH:mm Z')           // → '10:00 +09:00'
```

### Do date math

```js
import { neram } from 'neramjs'

const d = neram.utc('2026-01-31 10:00')

d.add(1, 'month').format('YYYY-MM-DD')                    // → '2026-02-28'
d.add({ days: 2, hours: 3 }).format('YYYY-MM-DD HH:mm')   // → '2026-02-02 13:00'
d.add('P1W').format('YYYY-MM-DD')                         // → '2026-02-07'
d.subtract(1, 'year').format('YYYY-MM-DD')                // → '2025-01-31'
d.startOf('month').format('YYYY-MM-DD HH:mm')             // → '2026-01-01 00:00'
d.endOf('day').format('HH:mm:ss.SSS')                     // → '23:59:59.999'
d.startOf('isoWeek').format('ddd YYYY-MM-DD')             // → 'Mon 2026-01-26'
```

### Compare and measure

```js
import { neram } from 'neramjs'

const a = neram.utc('2026-12-04 10:00')

a.isBefore('2026-12-05')                          // → true
a.isSame('2026-12-04 23:59', 'day')               // → true
a.isBetween('2026-12-01', '2026-12-31')           // → true
a.diff('2026-12-01', 'day')                       // → 3
a.diff('2026-12-01', 'day', true)                 // → 3.4166666666666665
a.diff('2025-12-04', 'month')                     // → 12
a.durationTo('2027-03-01').toISOString()          // → 'P2M24DT14H'
neram.max('2026-01-01', '2026-06-01').format('MMM') // → 'Jun'
```

### Show relative time ("3 hours ago")

```js
import { neram } from 'neramjs'

const now = neram.utc('2026-12-04 12:00')

now.subtract(3, 'hour').from(now)                       // → '3 hours ago'
now.add(1, 'day').from(now)                             // → 'tomorrow'
now.subtract(2, 'month').from(now, { style: 'short' })  // → '2 mo. ago'
now.subtract(3, 'hour').from(now, { locale: 'de' })     // → 'vor 3 Stunden'
now.add(1, 'day').hour(9).calendar(now)                 // → 'Tomorrow at 9:00 AM'

// In an app, compare with the current time instead:
// someDate.fromNow()
```

### Show dates in another language

No locale files to load: any language the runtime supports works.

```js
import { neram } from 'neramjs'

const d = neram.utc('2026-12-04 14:30')

d.locale('ta').format('dddd, D MMMM YYYY') // → 'வெள்ளி, 4 டிசம்பர் 2026'
d.locale('de').format('LLLL')              // → 'Freitag, 4. Dezember 2026 um 14:30'
d.locale('ja').format('LL')                // → '2026年12月4日'
d.locale('en-GB').format('L')              // → '04/12/2026'
d.locale('en-GB').startOf('week').format('dddd') // → 'Monday'

neram.locale('fr') // set the default for new values
neram.locale('en')
```

Month and weekday names, as in Day.js's `localeData`. Call a list method with no argument for every name,
or pass a date for that date's name:

```js
import { neram } from 'neramjs'

const ld = neram.localeData()          // the default locale; or neram.localeData('de')
ld.firstDayOfWeek()                   // → 0
ld.months().slice(0, 3)               // → ['January', 'February', 'March']
ld.weekdaysMin()                      // → ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']

const d = neram.utc('2026-12-04').locale('fr')
d.localeData().firstDayOfWeek()       // → 1
d.localeData().months(d)              // → 'décembre'
d.localeData().weekdaysShort(d)       // → 'ven'
neram.localeData('ar-SA').week()       // → { firstDay: 0, minimalDays: 1, weekend: [5, 6] }
```

### Parse a custom format

```js
import { neram } from 'neramjs'

neram('04/12/2026 3:15 PM', 'DD/MM/YYYY h:mm A').format('YYYY-MM-DD HH:mm')  // → '2026-12-04 15:15'
neram('4 décembre 2026', 'D MMMM YYYY', 'fr').month()                        // → 11
neram('2026/12/04', ['DD-MM-YYYY', 'YYYY/MM/DD']).format('YYYY-MM-DD')     // → '2026-12-04'

neram('31/02/2026', 'DD/MM/YYYY').isValid()        // → false
neram('4/12/2026', 'DD/MM/YYYY', true).isValid()   // → false
```

The third argument `true` turns on strict mode: the input must match the format exactly.

### Count business days

The weekend follows the locale: Saturday–Sunday by default, Friday–Saturday for `ar-SA`, Sunday only for `hi-IN`.

```js
import { neram } from 'neramjs'

const friday = neram.utc('2026-12-04')

friday.addBusinessDays(1).format('ddd D MMM')                                // → 'Mon 7 Dec'
friday.addBusinessDays(3, { holidays: ['2026-12-08'] }).format('ddd D MMM')  // → 'Thu 10 Dec'
friday.businessDaysUntil('2026-12-31', { holidays: ['2026-12-25'] })         // → 18
friday.locale('ar-SA').isWeekend()                                           // → true
```

### Work with durations

```js
import { neram } from 'neramjs'

neram.duration('PT1H30M').asMinutes()                  // → 90
neram.duration(5025000).format('H[h] mm[m]')           // → '1h 23m'
neram.duration(90, 'minutes').normalize().toISOString() // → 'PT1H30M'
neram.duration({ hours: 2 }).humanize(true)            // → 'in 2 hours'
neram.duration({ hours: 1, minutes: 30 }).toLocaleString('en') // → '1 hour, 30 minutes'
```

---

## Recurring events and cron

```js
import { rrule, cron } from 'neramjs/recur'
```

`neramjs/recur` is a separate import, so apps that don't use it don't download it.

### Create a repeating event and list its dates

```js
import { rrule } from 'neramjs/recur'

const standup = rrule({
  freq: 'weekly',
  byDay: ['MO', 'WE', 'FR'],
  dtstart: '2026-12-07 09:00',    // first occurrence, a wall time in tz
  tz: 'Asia/Kolkata',             // the event's zone: 9:00 stays 9:00 there
  until: '2027-06-30',            // optional end (inclusive); or count: 20
  exdate: ['2026-12-25 09:00'],   // optional cancelled occurrences
})

standup.between('2026-12-21', '2026-12-31', { as: 'local' })
// → ['2026-12-21T09:00:00', '2026-12-23T09:00:00', '2026-12-28T09:00:00', '2026-12-30T09:00:00']

standup.after('2026-12-07 09:00', { as: 'iso' }) // → '2026-12-09T03:30:00.000Z'
standup.toText() // → 'every week on Monday, Wednesday, and Friday at 9:00 AM until June 30, 2027'
```

More rule shapes:

```js
import { rrule } from 'neramjs/recur'

const tz = 'UTC'
const first = (r) => r.all({ limit: 3, as: (d) => d.format('ddd YYYY-MM-DD') })

first(rrule({ freq: 'monthly', byDay: '1MO', dtstart: '2027-01-01 10:00', tz }))   // → ['Mon 2027-01-04', 'Mon 2027-02-01', 'Mon 2027-03-01']
first(rrule({ freq: 'monthly', byDay: '-1FR', dtstart: '2027-01-01 10:00', tz }))  // → ['Fri 2027-01-29', 'Fri 2027-02-26', 'Fri 2027-03-26']
first(rrule({ freq: 'monthly', byMonthDay: -1, dtstart: '2027-01-01 10:00', tz })) // → ['Sun 2027-01-31', 'Sun 2027-02-28', 'Wed 2027-03-31']
first(rrule({ freq: 'monthly', byDay: ['MO', 'TU', 'WE', 'TH', 'FR'], bySetPos: -1, dtstart: '2027-01-01 10:00', tz })) // → ['Fri 2027-01-29', 'Fri 2027-02-26', 'Wed 2027-03-31']
first(rrule({ freq: 'weekly', interval: 2, byDay: 'TU', dtstart: '2027-01-05 10:00', tz }))  // → ['Tue 2027-01-05', 'Tue 2027-01-19', 'Tue 2027-02-02']
first(rrule({ freq: 'yearly', byMonth: 11, byDay: '4TH', dtstart: '2026-01-01 10:00', tz }))  // → ['Thu 2026-11-26', 'Thu 2027-11-25', 'Thu 2028-11-23']
first(rrule({ freq: 'daily', byDay: ['MO', 'TU', 'WE', 'TH', 'FR'], count: 3, dtstart: '2026-12-04 10:00', tz })) // → ['Fri 2026-12-04', 'Mon 2026-12-07', 'Tue 2026-12-08']
first(rrule({ freq: 'yearly', dtstart: '2026-12-25', allDay: true, tz }))         // → ['Fri 2026-12-25', 'Sat 2027-12-25', 'Mon 2028-12-25']
```

### Store a repeating event in a database

Store the **rule**, not every occurrence, then expand it when you need dates.

```js
import { rrule } from 'neramjs/recur'

const event = rrule({ freq: 'weekly', byDay: ['MO', 'WE'], dtstart: '2026-12-07 09:00', tz: 'Asia/Kolkata', exdate: ['2026-12-09 09:00'] })

// Option 1: one text column in RFC 5545 format (other calendar software can read it)
const text = event.toString()
text // → 'DTSTART;TZID=Asia/Kolkata:20261207T090000\nRRULE:FREQ=WEEKLY;BYDAY=MO,WE\nEXDATE;TZID=Asia/Kolkata:20261209T090000'

// Option 2: a JSON column
const json = event.toJSON()
json.dtstart // → '2026-12-07T09:00:00+05:30[Asia/Kolkata]'

// Load either form back: the occurrences are identical
rrule(text).take(2, { from: '2026-12-01', as: 'local' }) // → ['2026-12-07T09:00:00', '2026-12-14T09:00:00']
rrule(json).take(2, { from: '2026-12-01', as: 'local' }) // → ['2026-12-07T09:00:00', '2026-12-14T09:00:00']

// Edit: cancel one more occurrence, or end the series. with() returns a new rule.
event.with({ exdate: [...json.exdate, '2026-12-14 09:00'] }).take(2, { from: '2026-12-01', as: 'local' }) // → ['2026-12-07T09:00:00', '2026-12-16T09:00:00']
event.with({ until: '2026-12-31' }).isInfinite() // → false
```

To find "events between X and Y" in SQL, store `series_start` and `series_end` columns next to the rule
(`series_end` is `null` when the event never ends), filter rows on them, then call `between()` on each match.
For reminders, save only the next few occurrences (`take(5, { as: 'record' })`) and add more as they pass.

### Build a calendar view

`instances()` returns start and end times for every occurrence that overlaps a range. That includes one that
started before the range and is still running.

```js
import { rrule } from 'neramjs/recur'

const nightShift = rrule({ freq: 'daily', dtstart: '2026-12-01 23:00', tz: 'UTC' })

nightShift.instances('2026-12-03', '2026-12-04', { duration: { hours: 8 }, as: 'local' })
// → [{ start: '2026-12-02T23:00:00', end: '2026-12-03T07:00:00' }, { start: '2026-12-03T23:00:00', end: '2026-12-04T07:00:00' }]
```

### Schedule jobs with cron

A cron expression is five fields: `minute hour day-of-month month day-of-week`.

```js
import { cron } from 'neramjs/recur'

const job = cron('0 9 * * MON-FRI', { tz: 'Asia/Kolkata' }) // weekdays at 9:00 in India

job.take(3, { from: '2026-12-04 10:00', as: 'iso' })
// → ['2026-12-07T03:30:00.000Z', '2026-12-08T03:30:00.000Z', '2026-12-09T03:30:00.000Z']

cron('0 18 L * *', { tz: 'UTC' }).after('2027-02-01', { as: 'local' })  // → '2027-02-28T18:00:00'
cron('0 10 * * FRI#3', { tz: 'UTC' }).after('2026-12-01', { as: 'local' }) // → '2026-12-18T10:00:00'
```

| Expression | Runs |
|---|---|
| `*/15 * * * *` | every 15 minutes |
| `0 9 * * MON-FRI` | 9:00 on weekdays |
| `30 18 * * FRI` | 18:30 on Fridays |
| `0 0 1 * *` or `@monthly` | midnight on the 1st |
| `0 18 L * *` | 18:00 on the last day of the month |
| `0 10 * * 5#3` | 10:00 on the third Friday |
| `0 9 15W * *` | 9:00 on the weekday nearest the 15th |
| `*/10 * * * * *` | every 10 seconds (6 fields: seconds first) |

**Use a repeat rule for calendar events.** It has a start date, an end, occurrence counts, cancelled dates and all-day events.
**Use cron for background jobs**, such as sending a digest every morning.

### Choosing the output format

Every query takes `as`:

| `as` | You get | Use it for |
|---|---|---|
| *(omitted)* | a neramjs value in the schedule's zone | more date math |
| `'iso'` | `'2026-12-07T03:30:00.000Z'` | storing, APIs |
| `'epoch'` / `'unix'` | `1796614200000` / `1796614200` | storing, sorting |
| `'zoned'` | `'2026-12-07T09:00:00+05:30[Asia/Kolkata]'` | storing with the zone |
| `'local'` | `'2026-12-07T09:00:00'` (all-day: `'2026-12-07'`) | display, grouping by day |
| `'record'` | `{ utc, local, tz, epoch, allDay }` | inserting database rows |
| `'date'` | a JavaScript `Date` | other libraries |
| `(d) => …` | whatever the function returns | custom formats |

### How repeat rules handle tricky dates

- **Impossible dates are skipped:** "monthly on the 31st" skips short months; Feb 29 occurs only in leap years.
- **Daylight saving:** the clock time stays fixed in the event's zone. A time that doesn't exist that day
  (02:30 when clocks jump forward) moves forward to 03:30. A time that happens twice runs once.
- **The start date** counts as an occurrence only when it matches the rule. Set `dtstart` to the first real
  occurrence. With `interval`, the cycle counts from the week (or month) containing `dtstart`: "every 2 weeks on
  Tuesday" starting on Friday 1 Jan 2027 first occurs on Tue 12 Jan, because the Tuesday of the starting week has
  already passed.
- **`count`** counts occurrences before cancelled dates (`exdate`) are removed, as the standard requires.

---

## Backend and frontend

neramjs runs unchanged on Node and in browsers. These are identical everywhere because neramjs computes them itself:

- instants, ISO strings and epoch values, date math, time-zone conversion
- numeric formats such as `YYYY-MM-DD HH:mm`
- recurrence and cron results
- week rules (first day of week, weekend, week numbers), from a built-in Unicode CLDR 48 table
- zone names: old names some runtimes report, like `Asia/Calcutta`, become `Asia/Kolkata`

Two things come from the runtime and can differ:

- **Wording of localized text** (`LL`, month names in other languages, `fromNow()`), which changes slightly
  between browser and Node versions. neramjs replaces the invisible Unicode spaces that `Intl` inserts with
  normal spaces so strings compare equal. Turn this off with `neram.config({ normalizeSpaces: false })`.
- **Time-zone rules**: when a country changes its daylight-saving rules, an outdated runtime gets future times
  wrong. Day.js and Temporal share this. Keep Node updated; browsers update themselves.

**Recommended setup:**

```js
// server
import { neram } from 'neramjs'
neram.config({ zone: 'UTC' }) // code that forgets a zone behaves the same on every machine

// browser: detect the user's zone once and save it on their profile
const userTz = neram.guess() // e.g. 'Asia/Kolkata'
```

Then pass `user.tz` or `event.tz` explicitly everywhere. Expand recurring events on the server and
generate human-readable text in the browser. If something differs between the two, log
`neram.environment()` on both: it reports the Unicode and time-zone data versions, the zone and locale, and
which `Intl` features exist. Runtimes without newer `Intl` features (some React Native engines) still work, with
English fallbacks for relative time and durations.

---

## API reference

`d` is a neramjs value. Methods that change a date return a new value.

### Create

| Call | Result |
|---|---|
| `neram()` | now |
| `neram('2026-12-04')` | midnight in the default zone |
| `neram('2026-12-04T10:30:00Z')`, `neram('…+05:30')` | that exact instant |
| `neram('2026-12-04T10:30[Asia/Tokyo]')` | wall time in that zone (RFC 9557) |
| `neram(input, { zone: 'Asia/Tokyo' })` | read `input` in that zone |
| `neram.tz('2026-12-04 10:30', 'Asia/Tokyo')` | same as above |
| `neram.utc('2026-12-04 10:30')` | read as UTC |
| `neram('04/12/2026', 'DD/MM/YYYY')` | custom format; add `true` for strict |
| `neram(1796389200000)` / `neram.unix(1796389200)` | from epoch ms / seconds |
| `neram(new Date())`, `neram(otherNeram)` | from another date |
| `neram({ year: 2026, month: 11, date: 4, hour: 9 })` | from fields (month 0–11) |
| `neram([2026, 11, 4, 9, 30])` | from an array (month 0–11) |
| `neram(Temporal.Now.zonedDateTimeISO())` | from a Temporal value |

Options object: `{ format, strict, locale, zone, utc, weekStart }`.

### Read and change parts

| Method | Notes |
|---|---|
| `year()` `month()` `date()` `day()` `hour()` `minute()` `second()` `millisecond()` | no argument reads, one argument returns a changed copy |
| `quarter()` `dayOfYear()` `isoWeekday()` `weekday()` | read or set |
| `week()` `weekYear()` | locale week number |
| `isoWeek()` `isoWeekYear()` `isoWeeksInYear()` | ISO 8601 weeks |
| `get(unit)` / `set(unit, value)` / `set({ year, month, … })` | generic forms |
| `daysInMonth()` `isLeapYear()` | |

Setting a month or year keeps the day inside the month: Mar 31 with `month(1)` gives Feb 28.

### Calculate

| Method | Notes |
|---|---|
| `add(n, unit)`, `subtract(n, unit)` | units: `year quarter month week day hour minute second millisecond` (plural and short forms like `'days'`, `'d'`, `'h'` work) |
| `add({ months: 1, hours: 2 })`, `add('P1DT2H')`, `add(duration)` | several units at once |
| `startOf(unit)`, `endOf(unit)` | also `'isoWeek'`; `'week'` follows the locale |
| `round(unit)` | nearest boundary |
| `clamp(min, max)` | keep within a range |

### Compare

| Method | Notes |
|---|---|
| `isBefore(x, unit?)` `isAfter(x, unit?)` `isSame(x, unit?)` | optional granularity: `isSame(x, 'day')` |
| `isSameOrBefore` `isSameOrAfter` | |
| `isBetween(a, b, unit?, '()')` | `'[]'`, `'[)'`, `'(]'` for inclusive ends |
| `isToday()` `isTomorrow()` `isYesterday()` `isPast()` `isFuture()` | relative to now |
| `diff(x, unit?, float?)` | truncated unless `float` is true |
| `durationTo(x)` | exact calendar difference as a Duration |
| `neram.min(...)` `neram.max(...)` `neram.sort([...])` | invalid dates are ignored |
| `neram.range(start, end, { unit, step, exclusive })` | list of dates |

### Time zones

| Method | Notes |
|---|---|
| `tz(zone, keepLocalTime?)` | same instant in another zone, or same wall time if `keepLocalTime` |
| `utc()` `local()` | shortcuts |
| `timezone()` | zone name, e.g. `'Asia/Kolkata'` |
| `utcOffset()` / `utcOffset('+05:30')` | minutes from UTC / switch to a fixed offset |
| `isDST()` `isUTC()` `isLocal()` | |
| `neram.guess()` | the runtime's zone |
| `neram.zones()` | every zone the runtime knows |

Zones can be IANA names (`'Europe/Paris'`), `'UTC'`, or fixed offsets (`'+05:30'`).

### Output

| Method | Example result |
|---|---|
| `format()` | `'2026-12-04T14:30:00+05:30'` |
| `format('YYYY-MM-DD HH:mm')` | `'2026-12-04 14:30'` |
| `toISOString()` | `'2026-12-04T09:00:00.000Z'` |
| `toZonedISOString()` | `'2026-12-04T14:30:00+05:30[Asia/Kolkata]'` |
| `valueOf()` / `unix()` | epoch ms / seconds |
| `toDate()` | `Date` |
| `toObject()` / `toArray()` | `{ year, month, date, … }` / `[2026, 11, 4, …]` |
| `toLocaleString(intlOptions?, locale?)` | any `Intl.DateTimeFormat` options |
| `from(x)` `to(x)` `fromNow()` `toNow()` | relative time; options `{ style, numeric, locale, withoutSuffix }` |
| `calendar(reference?)` | `'Tomorrow at 9:00 AM'` |
| `toTemporal()` | `Temporal.ZonedDateTime`, where available |
| `JSON.stringify(d)` | ISO string, or `null` when invalid |

### Format tokens

| Token | Output | Token | Output |
|---|---|---|---|
| `YYYY` `YY` | `2026` `26` | `H` `HH` | `9` `09` (24-hour) |
| `M` `MM` | `12` `12` | `h` `hh` | `9` `09` (12-hour) |
| `MMM` `MMMM` | `Dec` `December` | `k` `kk` | `9` `09` (1–24) |
| `D` `DD` `Do` | `4` `04` `4th` | `m` `mm` | `5` `05` |
| `d` `dd` `ddd` `dddd` | `5` `Fr` `Fri` `Friday` | `s` `ss` | `3` `03` |
| `E` | `5` (ISO weekday) | `SSS` | `007` (up to 9 `S`) |
| `DDD` `DDDD` | `338` (day of year) | `A` `a` | `AM` `am` |
| `Q` `Qo` | `4` `4th` | `Z` `ZZ` | `+05:30` `+0530` |
| `W` `WW` `GGGG` | ISO week `49` `49`, year `2026` | `z` `zzz` | `GMT+5:30`, `India Standard Time` |
| `w` `ww` `gggg` | locale week and year | `X` `x` | epoch seconds, ms |
| `LT` `LTS` | `9:05 AM` `9:05:03 AM` | `L` `LL` | `12/04/2026` `December 4, 2026` |
| `LLL` `LLLL` | with time, with weekday | `l` `ll` `lll` `llll` | shorter forms |

Text in `[brackets]` is printed as is: `format('[Today is] dddd')`.

### Business days

`isWeekend()`, `isBusinessDay({ holidays })`, `addBusinessDays(n, { holidays, weekend })`,
`subtractBusinessDays(n, …)`, `businessDaysUntil(x, …)`. `holidays` is a list of dates.
`weekend` overrides the locale's weekend, as weekday numbers (0 = Sunday).

### Durations

`neram.duration(90, 'minutes')`, `neram.duration({ hours: 1, minutes: 30 })`, `neram.duration('PT1H30M')`.

| Method | Notes |
|---|---|
| `as(unit)`, `asMinutes()`, `asHours()`, `asDays()`… | total in one unit |
| `hours`, `minutes`, … | each part |
| `add()` `subtract()` `negate()` `abs()` | arithmetic |
| `normalize()` | 90 min → 1 h 30 min |
| `humanize(withSuffix?)` | `'2 hours'`, `'in 2 hours'` |
| `format('HH:mm:ss')` | tokens `Y M D H HH m mm s ss SSS` |
| `toISOString()` / `toLocaleString(locale, style?)` | `'PT1H30M'` / `'1 hour, 30 minutes'` |

### Recurrence: `rrule(options | text | json, defaults?)`

| Option | Meaning |
|---|---|
| `freq` (required) | `'yearly'` `'monthly'` `'weekly'` `'daily'` `'hourly'` `'minutely'` `'secondly'` |
| `dtstart` (required) | first occurrence; a string without offset is a wall time in `tz` |
| `tz` | zone the event repeats in |
| `interval` | every n periods (default 1) |
| `count` / `until` | stop after n occurrences / after this date (inclusive) |
| `byDay` | `'MO'`, `['MO', 'WE']`, `'1FR'` (first Friday), `'-1FR'` (last Friday) |
| `byMonthDay` | `15`, `-1` (last day) |
| `byMonth` | **1–12** |
| `byYearDay`, `byWeekNo`, `byHour`, `byMinute`, `bySecond`, `bySetPos`, `wkst` | RFC 5545 parts |
| `allDay` | occurrences are dates |
| `exdate` / `rdate` | cancelled dates / extra dates |

Rule methods: `toString()`, `toJSON()`, `toText(locale?)`, `with(changes)`, `isInfinite()`, plus the queries below.
`parseRRule(text)` returns the options without creating a rule.

### Cron: `cron(expression, { tz, start, end })`

5 or 6 fields. Supports `*` `,` `-` `/`, names (`JAN`, `MON`), `7` as Sunday, ranges that wrap (`FRI-MON`),
`@yearly` `@monthly` `@weekly` `@daily` `@hourly`, and `L` `L-2` `15W` `LW` `5L` `5#3`.
When both day fields are set, either may match, as in standard cron.

### Queries (repeat rules and cron)

| Method | Returns |
|---|---|
| `between(from, to, { as, inclusive, limit })` | occurrences in the range, including both ends by default |
| `after(date?, { as, inclusive })` | next occurrence after `date` (default now), or `null` |
| `before(date?, { as, inclusive })` | previous occurrence, or `null` |
| `take(n, { from, as })` | next `n` after `from` (default now) |
| `all({ limit, as })` | every occurrence; endless schedules need `limit` |
| `instances(from, to, { duration, as })` | `{ start, end }` overlapping the range |
| `includes(date)` | `true` if `date` is exactly an occurrence |
| `for (const d of schedule)` | iterate lazily |

Date strings without an offset are read in the schedule's zone.

### Settings

| Call | Effect |
|---|---|
| `neram.config({ locale, zone, weekStart, normalizeSpaces })` | defaults for new values |
| `neram.locale('ta')` | set the default locale |
| `neram.localeData('ta')`, `d.localeData()` | `months()` `monthsShort()` `weekdays()` `weekdaysShort()` `weekdaysMin()` (pass a date for one name), `firstDayOfWeek()`, `meridiem(h)`, `ordinal(n)`, `week()` |
| `neram.environment()` | runtime data versions and features |
| `neram.extend(plugin)` | Day.js-style plugin: `(option, NeramClass, neram) => void` |
| `neram.isNeram(x)` `neram.isDuration(x)` | type checks |

---

## Errors and invalid input

| Situation | What happens |
|---|---|
| Unparseable or impossible date (`'hello'`, `'2026-02-30'`, `null`) | invalid value: `isValid()` is `false`, `format()` gives `'Invalid Date'`, `toJSON()` gives `null`, math stays invalid |
| Unknown zone, unit or locale | `RangeError` |
| Invalid duration string, rule option or cron expression | `RangeError` with the reason |
| `all()` on a schedule that never ends, without `limit` | `RangeError` |
| A schedule that can never match (Feb 30) | queries return nothing instead of running forever |

```js
import { neram } from 'neramjs'

neram('2026-02-30').isValid() // → false
neram('nope').format()        // → 'Invalid Date'
```

---

## Coming from Day.js

Replace `import dayjs from 'dayjs'` with `import { neram } from 'neramjs'` and remove the plugin imports and
`dayjs.extend(...)` calls: those features are built in. Differences to check:

| | Day.js | neramjs |
|---|---|---|
| Impossible dates (`'2026-02-30'`) | roll over to March 2 | invalid |
| Time zones | `.tz()` with the utc and timezone plugins | `.tz()` built in |
| Locales | import each locale file | pass any locale name |
| Relative time | "a few seconds ago" | "10 seconds ago", "now" |
| Setting the year on Feb 29 | rolls to Mar 1 | stays in Feb (28th) |
| `weekStart` | from the locale file | from the locale's region, or `neram.config({ weekStart })` |
| Module format | CommonJS, ESM, script tag | CommonJS, ESM, script tag (same `require('…')` shape) |

---

## Conventions and limitations

**Conventions** (tested in `test/edge-cases.test.ts`):

- **Month ends clamp:** Jan 31 + 1 month is Feb 28 (Feb 29 in leap years); Feb 29 + 1 year is Feb 28.
  Adding months one at a time can differ from adding them at once (Jan 31 → Feb 28 → Mar 28, but Jan 31 + 2 months → Mar 31).
- **Fractional amounts:** calendar units (day, week, month, quarter, year) round half away from zero, so
  `add(1.5, 'month')` is +2 and `subtract(1.5, 'month')` is −2. Hour, minute, second and millisecond amounts are exact.
- **Setters roll over** like `Date` (`month(13)` is February next year), but **parsing never does**:
  `'2026-02-30'`, `{ year: 2026, month: 12 }` and `[2026, 1, 31]` are invalid.
- **Invalid values:** math stays invalid, `format()` gives `'Invalid Date'`, `toJSON()` gives `null`,
  `diff()` gives `NaN`, and `toISOString()` throws `RangeError` (like `Date`), so an invalid date is never stored as text.
  Durations work the same way: `neram.duration(NaN).isValid()` is `false`.
- **Validated settings** throw `RangeError`: unknown zones or units, offsets beyond ±23:59, `range()` steps that are
  zero, negative, not a number or fractional for calendar units, business-day counts that are not whole numbers,
  weekends outside 0–6, invalid holidays, misspelled rule options, `count` with `until`, and query counts or limits
  that are not whole numbers.
- `neram.range()` returns at most 100,000 dates; past that it throws instead of cutting the list short (raise it with `{ limit }`).

**Limitations:**

- Gregorian calendar only, millisecond precision (extra fractional digits are dropped), leap seconds read as :59.
- Time-zone rules and localized wording come from the runtime's `Intl` (see [Backend and frontend](#backend-and-frontend)).
- `require()` and `import` load separate copies (as with Day.js), so a plugin added through `neram.extend` in one
  is not seen by the other. Use one module system per app.
- `neramjs/min` and `neramjs/recur/min` are separate single-file builds that each contain their own copy of the core:
  load one, not both. The normal imports share one copy.
- One RRULE per rule (no EXRULE or RSCALE). Cron has no `@reboot`, year field or Jenkins `H`.

---

## Compared with other libraries

Measured with esbuild (minified, gzipped) using Day.js 1.11, Luxon 3.7 and date-fns 4.4.

| | neramjs | Day.js | Luxon | date-fns |
|---|---|---|---|---|
| Style | chainable, immutable | chainable, immutable | chainable, immutable | functions on `Date` |
| Time zones | built in | utc + timezone plugins | built in | `@date-fns/tz` |
| Languages | any `Intl` locale | import locale files | any `Intl` locale | import locale objects |
| `'2026-02-30'` | invalid | rolls over to Mar 2 | invalid | invalid (`parseISO`) |
| Recurring events and cron | built in (`neramjs/recur`) | – | – | – |
| Business days | built in, locale weekends | – | – | Sat–Sun only |
| Size | 13.5 KB; 20.9 KB with recur | 3.3 KB core; 8.8 KB with 7 common plugins | 21.5 KB | 11.6 KB for 5 functions + tz; grows with use |

Day.js has the smallest core and the largest plugin ecosystem; date-fns tree-shakes per function; Luxon is a
mature time-zone-first library. neramjs is new (0.x), while those three have years of production use.

---

## Performance

Operations per second, measured with `npm i --no-save dayjs && npm run bench` on an Apple M4 with Node 24
(Day.js 1.11 with its utc and timezone plugins; Day.js is not a dependency, and the benchmark skips its column
when it is not installed). Higher is better; your numbers will vary, but the ratios hold.

| Operation | neramjs | Day.js | |
|---|---|---|---|
| parse an ISO string | 19.0M | 6.3M | 3× |
| `format('YYYY-MM-DD HH:mm:ss')` | 4.3M | 0.9M | 4.5× |
| `add(1, 'day')` | 16.3M | 2.2M | 7.5× |
| `startOf('month')` | 9.5M | 5.9M | 1.6× |
| `diff(x, 'day')` (including parsing `x`) | 3.1M | 2.8M | 1.1× |
| convert to a time zone | 13.5M | 0.04M | 365× |
| parse a wall time in a time zone | 4.6M | 0.14M | 33× |
| in a time zone: `add(1, 'day')` and format | 2.1M | 0.6M | 3.4× |
| in a time zone: `startOf('day')` | 4.4M | 0.03M | 138× |

Recurrence: a month view of a weekly event takes about 9 µs, a year of daily occurrences about 0.2 ms,
and the next 20 runs of a cron job about 0.17 ms.

Where the speed comes from: time-zone offsets are cached per day (and computed exactly on days when the clocks
change), common ISO strings use a hand-written parser, format strings are compiled once, and calendar maths
uses integer formulas instead of creating `Date` objects.

---

## Compatibility

- **Node** 20.19 or newer (CI tests 20.19, 22 and 24 on Linux, macOS and Windows). **Browsers:** current Chrome, Edge, Firefox and Safari.
- ESM and CommonJS, with TypeScript types for both. `require('neramjs')` returns the `neram` function, as
  `require('dayjs')` does; `require('neramjs/recur')` returns `{ rrule, cron, parseRRule, … }`.
- Single-file builds: `neramjs/min` and `neramjs/recur/min` (ESM), and `neramjs/global` and `neramjs/recur/global`
  for a `<script>` tag (`window.neram`; the recur build adds `neram.recur`).
- Zero dependencies. Names and localized formats come from the runtime's `Intl`.

## Development

```bash
npm install
npm test          # runs the TypeScript sources directly, including every README example
npm run build     # dist/ with .js, .d.ts and minified builds
npm run test:dist # build, then run the tests against dist/
npm run bench     # speed benchmarks (npm i --no-save dayjs first to compare with Day.js)
npm run test:package  # pack, install in an empty project, check ESM, CommonJS, script tags, TypeScript and a bundler
npm run test:coverage # coverage report in coverage/lcov.info
```

MIT licensed.
