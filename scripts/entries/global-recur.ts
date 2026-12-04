// <script src="neram.recur.global.js"> sets window.neram, with rrule and cron on neram.recur.
import { neram, Neram, Duration } from '../../src/index.ts'
import * as recur from '../../src/recur/index.ts'

Object.assign(neram, { Neram, Duration, recur: { ...recur } })
;(globalThis as Record<string, unknown>).neram = neram
