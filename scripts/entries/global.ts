// <script src="neram.global.js"> sets window.neram, the function itself, as Day.js does.
import { neram, Neram, Duration } from '../../src/index.ts'

Object.assign(neram, { Neram, Duration })
;(globalThis as Record<string, unknown>).neram = neram
