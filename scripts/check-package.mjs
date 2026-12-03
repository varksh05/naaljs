/**
 * Checks the package the way users get it: pack the tarball, install it into an empty project, then use
 * every documented import path from ESM, CommonJS, TypeScript and a bundler.
 *
 *   npm run test:package      (builds first)
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import assert from 'node:assert/strict'

const root = resolve(import.meta.dirname, '..')
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm'
const run = (cmd, args, cwd) => execFileSync(cmd, args, { cwd, encoding: 'utf8', shell: process.platform === 'win32' })
const ok = (msg) => console.log(`✔ ${msg}`)

// 1. Tarball contents -------------------------------------------------------------------------------
const [packed] = JSON.parse(run(npm, ['pack', '--json', '--pack-destination', tmpdir()], root))
const files = packed.files.map((f) => f.path.replaceAll('\\', '/'))
for (const bad of ['src/', 'test/', 'bench/', 'scripts/', '.github/', 'tsconfig.json', 'node_modules/']) {
  assert.ok(!files.some((f) => f.startsWith(bad)), `tarball must not contain ${bad}`)
}
const targets = new Set()
for (const [sub, entry] of Object.entries(pkg.exports)) {
  if (typeof entry === 'string') targets.add(entry)
  else for (const t of Object.values(entry)) targets.add(t)
  void sub
}
for (const t of [...targets, pkg.main, pkg.types, pkg.unpkg]) {
  assert.ok(files.includes(t.replace(/^\.\//, '')), `export target ${t} is missing from the tarball`)
}
ok(`tarball: ${files.length} files, ${(packed.size / 1024).toFixed(1)} KB packed, every export target present, no sources or tests`)

// 2. Install into an empty project ------------------------------------------------------------------
const dir = mkdtempSync(join(tmpdir(), 'naaljs-consumer-'))
const tarball = join(tmpdir(), packed.filename)
try {
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'consumer', private: true, type: 'module' }))
  run(npm, ['install', '--no-audit', '--no-fund', '--ignore-scripts', tarball], dir)
  ok('installs into an empty project with no other dependencies')

  // 3. ESM, every import path
  writeFileSync(
    join(dir, 'esm.mjs'),
    `import naalDefault, { naal, duration, Naal } from 'naaljs'
import { rrule, cron, parseRRule } from 'naaljs/recur'
import { naal as naalMin } from 'naaljs/min'
import { rrule as rruleMin } from 'naaljs/recur/min'
import pkg from 'naaljs/package.json' with { type: 'json' }
const out = [
  naal('2026-12-04T09:00:00Z').tz('Asia/Kolkata').format('YYYY-MM-DD HH:mm'),
  naalDefault === naal, naal() instanceof Naal, duration('PT90M').asMinutes(),
  rrule({ freq: 'daily', count: 2, dtstart: '2026-12-01', tz: 'UTC' }).all({ as: 'local' }).join(),
  naal.isNaal(rrule({ freq: 'daily', count: 1, dtstart: '2026-12-01', tz: 'UTC' }).all()[0]),
  cron('0 9 * * MON', { tz: 'UTC' }).after('2026-12-01', { as: 'iso' }),
  parseRRule('RRULE:FREQ=DAILY', { dtstart: '2026-01-01' }).freq,
  naalMin.utc('2026-01-01').add(1, 'month').format('YYYY-MM-DD'),
  rruleMin({ freq: 'weekly', count: 1, dtstart: '2026-12-07', tz: 'UTC' }).all({ as: 'local' })[0],
  pkg.name,
]
console.log(JSON.stringify(out))
`,
  )
  assert.deepEqual(JSON.parse(run(process.execPath, ['esm.mjs'], dir)), [
    '2026-12-04 14:30', true, true, 90,
    '2026-12-01T00:00:00,2026-12-02T00:00:00', true, '2026-12-07T09:00:00.000Z', 'daily',
    '2026-02-01', '2026-12-07T00:00:00', 'naaljs',
  ])
  ok("ESM: 'naaljs', 'naaljs/recur', 'naaljs/min', 'naaljs/recur/min', 'naaljs/package.json'")

  // 4. CommonJS via require(esm) (Node 20.19+, 22.12+)
  writeFileSync(
    join(dir, 'cjs.cjs'),
    `const { naal } = require('naaljs')
const { rrule } = require('naaljs/recur')
console.log(JSON.stringify([naal.utc('2026-12-04').add(1, 'day').format('YYYY-MM-DD'), rrule({ freq: 'daily', count: 1, dtstart: '2026-12-01', tz: 'UTC' }).all({ as: 'local' })[0]]))
`,
  )
  assert.deepEqual(JSON.parse(run(process.execPath, ['cjs.cjs'], dir)), ['2026-12-05', '2026-12-01T00:00:00'])
  ok('CommonJS: require() works through Node require(esm)')

  // 5. TypeScript consumers: Node16/NodeNext and bundler resolution, strict
  const tsc = join(root, 'node_modules', 'typescript', 'bin', 'tsc')
  writeFileSync(
    join(dir, 'consumer.mts'),
    `import { naal, type Naal, type NaalInput, type Duration, type NaalLocaleData } from 'naaljs'
import { rrule, cron, type RRule, type RRuleOptions, type RRuleJSON, type Cron } from 'naaljs/recur'

const d: Naal = naal.tz('2026-12-04 09:00', 'Asia/Kolkata')
const input: NaalInput = '2026-12-04'
const iso: string = d.add(1, 'day').toISOString()
const n: number = d.diff(input, 'day')
const dur: Duration = naal.duration({ hours: 1 })
const ld: NaalLocaleData = d.localeData()
const months: string[] = ld.months()
const one: string = ld.months(d)
const opts: RRuleOptions = { freq: 'weekly', byDay: ['MO'], dtstart: '2026-12-07 09:00', tz: 'UTC' }
const r: RRule = rrule(opts)
const json: RRuleJSON = r.toJSON()
const isoList: string[] = r.take(2, { from: '2026-12-01', as: 'iso' })
const epochs: number[] = r.take(2, { from: '2026-12-01', as: 'epoch' })
const next: Naal | null = r.after('2026-12-01')
const c: Cron = cron('0 9 * * *', { tz: 'UTC' })
const rec = c.take(1, { from: '2026-12-01', as: 'record' })[0]
const tzName: string = rec.tz
// @ts-expect-error months are numbers
naal().month('December')
// @ts-expect-error unknown unit
naal().add(1, 'fortnight')
// @ts-expect-error freq is required
rrule({ dtstart: '2026-01-01' })
export { iso, n, dur, months, one, json, isoList, epochs, next, tzName }
`,
  )
  for (const [module, resolution] of [['nodenext', 'nodenext'], ['esnext', 'bundler'], ['node16', 'node16']]) {
    run(process.execPath, [tsc, '--noEmit', '--strict', '--skipLibCheck', 'false', '--module', module, '--moduleResolution', resolution, '--target', 'es2022', 'consumer.mts'], dir)
  }
  ok('TypeScript: types resolve and check under nodenext, node16 and bundler resolution (strict)')

  // 6. Bundler: browser bundle runs, recur stays out of core bundles, unused code is dropped
  const { build } = await import('esbuild')
  const bundle = async (code) => {
    const r = await build({
      stdin: { contents: code, resolveDir: dir, loader: 'js' },
      bundle: true, minify: true, format: 'esm', platform: 'browser', write: false, logLevel: 'silent',
    })
    return r.outputFiles[0].text
  }
  const core = await bundle(`import { naal } from 'naaljs'; console.log(naal.utc('2026-12-04').format('YYYY-MM-DD'))`)
  const withRecur = await bundle(`import { rrule } from 'naaljs/recur'; console.log(rrule({ freq: 'daily', count: 1, dtstart: '2026-12-01', tz: 'UTC' }).all({ as: 'local' })[0])`)
  const nothing = await bundle(`import { naal } from 'naaljs'`)
  assert.ok(!core.includes('BYSETPOS'), 'core bundle must not contain recurrence code')
  assert.ok(withRecur.includes('BYSETPOS'))
  assert.ok(nothing.length < 200, `an unused import should bundle to almost nothing, got ${nothing.length} bytes`)
  writeFileSync(join(dir, 'bundle.mjs'), core)
  assert.equal(run(process.execPath, ['bundle.mjs'], dir).trim(), '2026-12-04')
  ok(`bundler (esbuild, browser): core ${(core.length / 1024).toFixed(1)} KB, with recur ${(withRecur.length / 1024).toFixed(1)} KB minified; unused imports tree-shake away`)

  // 7. engines field matches what CI tests
  assert.equal(pkg.engines.node, '>=20.19')
  assert.ok(existsSync(join(root, 'dist', 'index.d.ts')))
  console.log(`\nPackage OK on Node ${process.version}`)
} finally {
  rmSync(dir, { recursive: true, force: true })
  rmSync(tarball, { force: true })
}
