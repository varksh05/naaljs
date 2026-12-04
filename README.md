<p align="center">
  <a href="https://varksh05.github.io/neramjs/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/varksh05/neramjs/main/assets/logo-dark.svg">
      <img src="https://raw.githubusercontent.com/varksh05/neramjs/main/assets/logo-light.svg" alt="neramjs logo: the Tamil letter நே with an orange dot" height="96">
    </picture>
  </a>
</p>

<p align="center">Dates, time zones and recurring events for JavaScript. <b>One import.</b></p>

<p align="center">
  <a href="https://github.com/varksh05/neramjs/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/varksh05/neramjs/ci.yml?branch=main&style=flat-square&label=tests" alt="Tests"></a>
  <a href="https://varksh05.github.io/neramjs/"><img src="https://img.shields.io/badge/docs-varksh05.github.io%2Fneramjs-FF6A13?style=flat-square" alt="Docs"></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-brightgreen.svg?style=flat-square" alt="License"></a>
</p>

> neramjs is a date library for JavaScript and TypeScript with the Day.js API, real time zones, every language,
> and calendar repeat rules that give the same answer on the server and in the browser.
> If you use Day.js, you already know how to use neramjs. *neram (நேரம்) means "time" in Tamil.*

```js
import { neram } from 'neramjs'

neram('2026-12-04T09:00:00Z').tz('Asia/Kolkata').format('dddd, D MMM YYYY h:mm A') // → 'Friday, 4 Dec 2026 2:30 PM'
```

- 🕒 **The Day.js API**, immutable and chainable
- 🌍 **Real time zones**: every IANA zone, daylight saving handled the way Temporal does it
- 🌐 **Every language** the runtime knows, with no locale files to import
- 🔁 **Recurring events and cron**: RFC 5545 repeat rules (as in Google Calendar) and cron, in any zone
- 🤝 **Same answer on server and browser**, so what you store never depends on the runtime
- 📦 **Zero dependencies**, about 13 KB gzipped; ESM, CommonJS and a script tag, with TypeScript types

---

## Getting started

### Documentation

Guides, the full API and a playground to run code in your browser are at
**[varksh05.github.io/neramjs](https://varksh05.github.io/neramjs/)**.
For AI agents, the docs are also available as plain text:
[llms.txt](https://varksh05.github.io/neramjs/llms.txt) and [llms-full.txt](https://varksh05.github.io/neramjs/llms-full.txt).

### Installation

```bash
npm i neramjs
```

```cjs
const neram = require('neramjs') // CommonJS works too: the function itself, like require('dayjs')
```

```html
<script src="https://unpkg.com/neramjs"></script> <!-- window.neram -->
```

📚 [Installation guide](https://varksh05.github.io/neramjs/docs/installation/)

### API

Parse, show, change and compare dates as with Day.js. Plugins such as utc, timezone and relativeTime are built in.

```js
import { neram } from 'neramjs'

const d = neram.utc('2026-12-04 14:30')

d.add(1, 'month').startOf('month').format('YYYY-MM-DD') // → '2027-01-01'
d.isBefore('2027-01-01')                                // → true
d.subtract(3, 'hour').from(d)                           // → '3 hours ago'
d.locale('ta').format('dddd, D MMMM YYYY')              // → 'வெள்ளி, 4 டிசம்பர் 2026'
```

📚 [API reference](https://varksh05.github.io/neramjs/docs/api/)

### Time zones

Show a stored time in the user's zone, and save a time they picked in theirs.

```js
import { neram } from 'neramjs'

neram('2026-12-04T09:00:00.000Z').tz('America/New_York').format('ddd, MMM D [at] h:mm A z') // → 'Fri, Dec 4 at 4:00 AM EST'
neram.tz('2026-12-04 18:30', 'Asia/Kolkata').toISOString()                                // → '2026-12-04T13:00:00.000Z'
```

📚 [Time zones](https://varksh05.github.io/neramjs/docs/time-zones/)

### Recurring events and cron

```js
import { rrule, cron } from 'neramjs/recur'

const standup = rrule({ freq: 'weekly', byDay: ['MO', 'WE', 'FR'], dtstart: '2026-12-07 09:00', tz: 'Asia/Kolkata' })
standup.take(2, { from: '2026-12-01', as: 'local' }) // → ['2026-12-07T09:00:00', '2026-12-09T09:00:00']

cron('0 9 * * MON-FRI', { tz: 'Asia/Kolkata' }).after('2026-12-04 10:00', { as: 'iso' }) // → '2026-12-07T03:30:00.000Z'
```

📚 [Recurring events](https://varksh05.github.io/neramjs/docs/recurrence/) ·
[Cron](https://varksh05.github.io/neramjs/docs/cron/) ·
[Storing rules in a database](https://varksh05.github.io/neramjs/docs/storing-rules/)

### Coming from Day.js

Change the import and remove the plugin imports and `dayjs.extend(...)` calls. A few behaviours differ on purpose:
impossible dates such as `'2026-02-30'` are invalid instead of rolling over.

📚 [Migrating from Day.js](https://varksh05.github.io/neramjs/docs/migrating-from-dayjs/) ·
[Compared with other libraries](https://varksh05.github.io/neramjs/docs/comparison/) ·
[Performance](https://varksh05.github.io/neramjs/docs/performance/)

## Playground

Try neramjs without installing it: **[open the playground](https://varksh05.github.io/neramjs/playground/)**.

## Contributing

Bug reports and pull requests are welcome. See [CONTRIBUTING.md](./CONTRIBUTING.md) for running the tests and the docs site.

## License

neramjs is licensed under the [MIT License](./LICENSE).
