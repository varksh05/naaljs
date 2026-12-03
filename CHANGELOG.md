# Changelog

## 0.1.0 — unreleased

First release.

- Day.js-compatible, immutable API: parse, get/set, add/subtract, startOf/endOf, diff, comparisons.
- IANA time zones and fixed offsets with DST handling that follows Temporal's "compatible" rule.
- Every `Intl` locale for names, localized formats (`L`…`LLLL`), week start and weekend.
- Relative time (`from`, `fromNow`, `to`, `toNow`) and `calendar()`.
- `Duration`: ISO 8601 parse/format, arithmetic, `normalize`, `humanize`, `format`, `toLocaleString`.
- Custom-format parsing with strict mode; impossible dates are invalid.
- Business days with holidays and locale weekends.
- ISO and locale week numbers, quarters, day of year, `round`, `clamp`, `durationTo`.
- RFC 9557 strings (`…+05:30[Asia/Kolkata]`) and Temporal interop.
- Day.js-style plugins via `naal.extend`.
- Day.js-compatible `localeData`: `naal.localeData(locale?)` and `d.localeData()` with `months()`,
  `monthsShort()`, `weekdays()`, `weekdaysShort()`, `weekdaysMin()` (pass a date for that date's name),
  `firstDayOfWeek()`, `meridiem()`, `ordinal()` and `week()`.
- `naaljs/recur`: RFC 5545 recurrence rules (RRULE, RDATE, EXDATE, all-day events) and cron schedules
  (5/6 fields, Quartz `L`/`W`/`#`), evaluated in any IANA zone with DST-safe wall-clock times. Query with
  `between`, `after`, `before`, `take`, `instances` (start/end for calendar views), and choose the output
  format: ISO, zoned ISO, local, epoch, Date, Naal or a database-ready record. Rules serialise to RFC 5545
  text or JSON and load back unchanged.
- Same results on server and browser: week rules (first day, weekend, week numbers) come from a built-in
  CLDR 48 table instead of `Intl.Locale#getWeekInfo`; Unicode spaces in localized output are normalized to
  plain spaces (`naal.config({ normalizeSpaces })`); relative time, lists and durations fall back to English
  where Intl lacks them; `naal.environment()` reports ICU/CLDR/tz versions and Intl features.
- Zone names are always current IANA names: `Asia/Calcutta` (reported by V8 and ICU) becomes `Asia/Kolkata`,
  `Europe/Kiev` becomes `Europe/Kyiv`, and so on, when the runtime knows the new name.
