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
- `naaljs/recur`: RFC 5545 recurrence rules (RRULE, RDATE, EXDATE, all-day events) and cron schedules
  (5/6 fields, Quartz `L`/`W`/`#`), evaluated in any IANA zone with DST-safe wall-clock times. Query with
  `between`, `after`, `before`, `take`, `instances` (start/end for calendar views), and choose the output
  format: ISO, zoned ISO, local, epoch, Date, Naal or a database-ready record. Rules serialise to RFC 5545
  text or JSON and load back unchanged.
