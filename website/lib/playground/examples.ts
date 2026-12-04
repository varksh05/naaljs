export interface Example {
  id: string;
  title: string;
  code: string;
}

export const examples: Example[] = [
  {
    id: 'time-zones',
    title: 'Time zones',
    code: `import { neram } from 'neramjs'

// A time stored in your database (UTC)
const stored = '2026-12-04T09:00:00.000Z'

// Show it to users in their own zones
for (const tz of ['Asia/Kolkata', 'America/New_York', 'Europe/London', 'Asia/Tokyo']) {
  console.log(tz.padEnd(18), neram(stored).tz(tz).format('ddd D MMM, h:mm A z'))
}

// Save a time a user picked in their zone
const picked = neram.tz('2026-12-04 18:30', 'Asia/Kolkata')
console.log(picked.toISOString())
console.log(picked.toZonedISOString())

// Your own zone, detected by the browser
console.log('You are in', neram.guess())
`,
  },
  {
    id: 'date-math',
    title: 'Date math',
    code: `import { neram } from 'neramjs'

const d = neram.utc('2026-01-31 10:00')

console.log(d.add(1, 'month').format('YYYY-MM-DD'))       // Feb 28: stays in the month
console.log(d.add({ days: 2, hours: 3 }).format('YYYY-MM-DD HH:mm'))
console.log(d.startOf('isoWeek').format('dddd YYYY-MM-DD'))
console.log(d.endOf('month').format('YYYY-MM-DD HH:mm:ss'))

// Daylight saving: days keep the clock time, hours are elapsed time
const ny = neram.tz('2026-03-07 09:00', 'America/New_York')
console.log(ny.add(1, 'day').format('YYYY-MM-DD HH:mm z'))
console.log(ny.add(24, 'hour').format('YYYY-MM-DD HH:mm z'))

// Compare and measure
const a = neram.utc('2026-12-04 10:00')
console.log(a.diff('2026-12-01', 'day'), a.diff('2026-12-01', 'day', true))
console.log(a.isBetween('2026-12-01', '2026-12-31'))
console.log(a.durationTo('2027-03-01').toISOString())
`,
  },
  {
    id: 'locales',
    title: 'Languages',
    code: `import { neram } from 'neramjs'

const d = neram.utc('2026-12-04 14:30')

for (const locale of ['en', 'ta', 'hi', 'de', 'fr', 'ja', 'ar']) {
  console.log(locale.padEnd(3), d.locale(locale).format('LLLL'))
}

// Relative time in any language
const now = neram.utc('2026-12-04 12:00')
console.log(now.subtract(3, 'hour').from(now, { locale: 'ta' }))
console.log(now.add(1, 'day').from(now, { locale: 'es' }))

// Month and weekday names
const ld = neram.localeData('ta')
console.log(ld.months())
console.log(ld.weekdaysShort(d), 'first day of week:', ld.firstDayOfWeek())
`,
  },
  {
    id: 'recurring',
    title: 'Recurring events',
    code: `import { rrule } from 'neramjs/recur'

const standup = rrule({
  freq: 'weekly',
  byDay: ['MO', 'WE', 'FR'],
  dtstart: '2026-12-07 09:00',
  tz: 'Asia/Kolkata',
  until: '2027-06-30',
  exdate: ['2026-12-25 09:00'],
})

console.log(standup.toText())
console.log(standup.between('2026-12-21', '2026-12-31', { as: 'local' }))

// Store the rule, not every date
console.log(standup.toString())

// Last weekday of every month
const payday = rrule({
  freq: 'monthly',
  byDay: ['MO', 'TU', 'WE', 'TH', 'FR'],
  bySetPos: -1,
  dtstart: '2027-01-01 10:00',
  tz: 'UTC',
})
console.log(payday.all({ limit: 4, as: (d) => d.format('ddd D MMM YYYY') }))
`,
  },
  {
    id: 'cron',
    title: 'Cron',
    code: `import { cron } from 'neramjs/recur'

const job = cron('0 9 * * MON-FRI', { tz: 'Asia/Kolkata' })

console.log(job.take(3, { from: '2026-12-04 10:00', as: 'iso' }))
console.log(job.take(3, { from: '2026-12-04 10:00', as: 'zoned' }))

// Last day of the month, third Friday, nearest weekday to the 15th
console.log(cron('0 18 L * *', { tz: 'UTC' }).after('2027-02-01', { as: 'local' }))
console.log(cron('0 10 * * FRI#3', { tz: 'UTC' }).after('2026-12-01', { as: 'local' }))
console.log(cron('0 9 15W * *', { tz: 'UTC' }).take(3, { from: '2027-01-01', as: 'local' }))

// Rows ready to insert into a database
console.log(job.take(2, { from: '2026-12-04', as: 'record' }))
`,
  },
  {
    id: 'durations',
    title: 'Durations',
    code: `import { neram } from 'neramjs'

console.log(neram.duration('PT1H30M').asMinutes())
console.log(neram.duration(5025000).format('H[h] mm[m]'))
console.log(neram.duration(90, 'minutes').normalize().toISOString())
console.log(neram.duration({ hours: 2 }).humanize(true))
console.log(neram.duration({ hours: 1, minutes: 30 }).toLocaleString('en'))
console.log(neram.duration({ hours: 1, minutes: 30 }).toLocaleString('de'))
`,
  },
  {
    id: 'business-days',
    title: 'Business days',
    code: `import { neram } from 'neramjs'

const friday = neram.utc('2026-12-04')

console.log(friday.addBusinessDays(1).format('ddd D MMM'))
console.log(friday.addBusinessDays(3, { holidays: ['2026-12-08'] }).format('ddd D MMM'))
console.log(friday.businessDaysUntil('2026-12-31', { holidays: ['2026-12-25'] }))

// The weekend follows the locale: Friday and Saturday in Saudi Arabia
console.log(friday.locale('ar-SA').isWeekend(), friday.locale('en').isWeekend())
`,
  },
  {
    id: 'parsing',
    title: 'Parsing',
    code: `import { neram } from 'neramjs'

console.log(neram('04/12/2026 3:15 PM', 'DD/MM/YYYY h:mm A').format('YYYY-MM-DD HH:mm'))
console.log(neram('4 décembre 2026', 'D MMMM YYYY', 'fr').format('YYYY-MM-DD'))
console.log(neram('2026-12-04T10:30[Asia/Tokyo]').format('YYYY-MM-DD HH:mm z'))

// Bad dates don't throw: check isValid()
console.log(neram('2026-02-30').isValid())
console.log(neram('nope').format())

// Bad settings do throw
try {
  neram().tz('Mars/Olympus_Mons')
} catch (e) {
  console.error(e.message)
}
`,
  },
];

export const defaultExample = examples[0];
