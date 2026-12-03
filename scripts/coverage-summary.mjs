/** Markdown table of line/branch/function coverage per file from an lcov file. */
import { readFileSync } from 'node:fs'

const lcov = readFileSync(process.argv[2] ?? 'coverage/lcov.info', 'utf8')
const rows = []
let cur
for (const line of lcov.split('\n')) {
  const [k, v] = [line.slice(0, line.indexOf(':')), line.slice(line.indexOf(':') + 1)]
  if (k === 'SF') cur = { file: v.replace(/^.*?(src\/)/, '$1'), lf: 0, lh: 0, brf: 0, brh: 0, fnf: 0, fnh: 0 }
  else if (cur && ['LF', 'LH', 'BRF', 'BRH', 'FNF', 'FNH'].includes(k)) cur[k.toLowerCase()] = Number(v)
  else if (line === 'end_of_record' && cur) rows.push(cur)
}
const pct = (h, f) => (f ? ((100 * h) / f).toFixed(1) + '%' : '–')
const total = rows.reduce((t, r) => { for (const k of ['lf', 'lh', 'brf', 'brh', 'fnf', 'fnh']) t[k] += r[k]; return t }, { lf: 0, lh: 0, brf: 0, brh: 0, fnf: 0, fnh: 0 })
console.log('## Coverage\n\n| File | Lines | Branches | Functions |\n|---|---|---|---|')
for (const r of rows.sort((a, b) => a.file.localeCompare(b.file))) console.log(`| ${r.file} | ${pct(r.lh, r.lf)} | ${pct(r.brh, r.brf)} | ${pct(r.fnh, r.fnf)} |`)
console.log(`| **Total** | **${pct(total.lh, total.lf)}** | **${pct(total.brh, total.brf)}** | **${pct(total.fnh, total.fnf)}** |`)
