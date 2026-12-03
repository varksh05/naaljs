import { utcFromParts } from './zone.ts'

export function isLeapYear(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0
}

export function daysInMonth(y: number, M: number): number {
  return [31, isLeapYear(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][M]
}

export function daysInYear(y: number): number {
  return isLeapYear(y) ? 366 : 365
}

/** 1-based day of the year. */
export function dayOfYear(y: number, M: number, D: number): number {
  return Math.round((utcFromParts(y, M, D) - utcFromParts(y, 0, 1)) / 86400000) + 1
}

export function weekdayOf(y: number, M: number, D: number): number {
  return new Date(utcFromParts(y, M, D)).getUTCDay()
}

/**
 * Week number and week-year for any week rule.
 * ISO 8601 is { firstDay: 1, minimalDays: 4 }; US is { firstDay: 0, minimalDays: 1 }.
 */
export function weekOfYear(
  y: number,
  M: number,
  D: number,
  firstDay: number,
  minimalDays: number,
): { week: number; year: number } {
  const doy = dayOfYear(y, M, D)
  const idx = (weekdayOf(y, M, D) - firstDay + 7) % 7
  const weekStart = doy - idx
  const jan1Idx = (weekdayOf(y, 0, 1) - firstDay + 7) % 7
  const week1Start = 7 - jan1Idx >= minimalDays ? 1 - jan1Idx : 8 - jan1Idx

  if (weekStart < week1Start) return weekOfYear(y - 1, 11, 31, firstDay, minimalDays)

  const daysInNextYear = weekStart + 6 - daysInYear(y)
  if (daysInNextYear >= minimalDays) return { week: 1, year: y + 1 }

  return { week: Math.floor((weekStart - week1Start) / 7) + 1, year: y }
}

export function weeksInYear(y: number, firstDay: number, minimalDays: number): number {
  // The last week of the year is the week containing the last day that still belongs to it.
  for (let d = 31; d > 24; d--) {
    const w = weekOfYear(y, 11, d, firstDay, minimalDays)
    if (w.year === y) return w.week
  }
  return 52
}
