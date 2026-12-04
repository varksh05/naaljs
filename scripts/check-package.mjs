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
for (const bad of ['src/', 'test/', 'bench/', 'scripts/', '.github/', 'website/', 'assets/', 'tsconfig.json', 'node_modules/']) {
  assert.ok(!files.some((f) => f.startsWith(bad)), `tarball must not contain ${bad}`)
}
const targets = new Set()
const collect = (entry) => (typeof entry === 'string' ? targets.add(entry) : Object.values(entry).forEach(collect))
collect(pkg.exports)
for (const t of [...targets, pkg.main, pkg.types, pkg.unpkg]) {
  assert.ok(files.includes(t.replace(/^\.\//, '')), `export target ${t} is missing from the tarball`)
}
ok(`tarball: ${files.length} files, ${(packed.size / 1024).toFixed(1)} KB packed, every export target present, no sources or tests`)

// 2. Install into an empty project ------------------------------------------------------------------
const dir = mkdtempSync(join(tmpdir(), 'neramjs-consumer-'))
const tarball = join(tmpdir(), packed.filename)
try {
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'consumer', private: true, type: 'module' }))
  run(npm, ['install', '--no-audit', '--no-fund', '--ignore-scripts', tarball], dir)
  ok('installs into an empty project with no other dependencies')

  // 3. ESM, every import path
  writeFileSync(
    join(dir, 'esm.mjs'),
    `import neramDefault, { neram, duration, Neram } from 'neramjs'
import { rrule, cron, parseRRule } from 'neramjs/recur'
import { neram as neramMin } from 'neramjs/min'
import { rrule as rruleMin } from 'neramjs/recur/min'
import pkg from 'neramjs/package.json' with { type: 'json' }
const out = [
  neram('2026-12-04T09:00:00Z').tz('Asia/Kolkata').format('YYYY-MM-DD HH:mm'),
  neramDefault === neram, neram() instanceof Neram, duration('PT90M').asMinutes(),
  rrule({ freq: 'daily', count: 2, dtstart: '2026-12-01', tz: 'UTC' }).all({ as: 'local' }).join(),
  neram.isNeram(rrule({ freq: 'daily', count: 1, dtstart: '2026-12-01', tz: 'UTC' }).all()[0]),
  cron('0 9 * * MON', { tz: 'UTC' }).after('2026-12-01', { as: 'iso' }),
  parseRRule('RRULE:FREQ=DAILY', { dtstart: '2026-01-01' }).freq,
  neramMin.utc('2026-01-01').add(1, 'month').format('YYYY-MM-DD'),
  rruleMin({ freq: 'weekly', count: 1, dtstart: '2026-12-07', tz: 'UTC' }).all({ as: 'local' })[0],
  pkg.name,
]
console.log(JSON.stringify(out))
`,
  )
  assert.deepEqual(JSON.parse(run(process.execPath, ['esm.mjs'], dir)), [
    '2026-12-04 14:30', true, true, 90,
    '2026-12-01T00:00:00,2026-12-02T00:00:00', true, '2026-12-07T09:00:00.000Z', 'daily',
    '2026-02-01', '2026-12-07T00:00:00', 'neramjs',
  ])
  ok("ESM: 'neramjs', 'neramjs/recur', 'neramjs/min', 'neramjs/recur/min', 'neramjs/package.json'")

  // 4. CommonJS, Day.js style: require() returns the function itself
  writeFileSync(
    join(dir, 'cjs.cjs'),
    `const neram = require('neramjs')
const { neram: named, duration, Neram } = require('neramjs')
const { rrule, cron } = require('neramjs/recur')
const first = rrule({ freq: 'daily', count: 1, dtstart: '2026-12-01', tz: 'UTC' }).all()[0]
console.log(JSON.stringify([
  typeof neram, named === neram, neram.default === neram, neram() instanceof Neram,
  neram.utc('2026-12-04').add(1, 'day').format('YYYY-MM-DD'), duration('PT1H').asMinutes(),
  neram.isNeram(first), first instanceof Neram,
  cron('0 9 * * MON', { tz: 'UTC' }).after('2026-12-01', { as: 'iso' }),
]))
`,
  )
  assert.deepEqual(JSON.parse(run(process.execPath, ['cjs.cjs'], dir)), [
    'function', true, true, true, '2026-12-05', 60, true, true, '2026-12-07T09:00:00.000Z',
  ])
  ok("CommonJS: require('neramjs') is the neram function; require('neramjs/recur') shares the same copy")

  // 4b. Script tag: window.neram
  for (const [file, withRecur] of [['neram.global.js', false], ['neram.recur.global.js', true]]) {
    const code = readFileSync(join(dir, 'node_modules', 'neramjs', 'dist', file), 'utf8')
    const sandbox = { Intl, Date, Math }
    sandbox.globalThis = sandbox
    const { runInNewContext } = await import('node:vm')
    runInNewContext(code, sandbox)
    assert.equal(typeof sandbox.neram, 'function', `${file} sets window.neram`)
    assert.equal(sandbox.neram.utc('2026-12-04').format('YYYY-MM-DD'), '2026-12-04')
    assert.equal(typeof sandbox.neram.recur?.rrule, withRecur ? 'function' : 'undefined')
  }
  ok('script tag: neram.global.js and neram.recur.global.js set window.neram')

  // 5. TypeScript consumers: Node16/NodeNext and bundler resolution, strict
  const tsc = join(root, 'node_modules', 'typescript', 'bin', 'tsc')
  writeFileSync(
    join(dir, 'consumer.mts'),
    `import { neram, type Neram, type NeramInput, type Duration, type NeramLocaleData } from 'neramjs'
import { rrule, cron, type RRule, type RRuleOptions, type RRuleJSON, type RRuleOverride, type Cron } from 'neramjs/recur'

const d: Neram = neram.tz('2026-12-04 09:00', 'Asia/Kolkata')
const input: NeramInput = '2026-12-04'
const iso: string = d.add(1, 'day').toISOString()
const n: number = d.diff(input, 'day')
const dur: Duration = neram.duration({ hours: 1 })
const ld: NeramLocaleData = d.localeData()
const months: string[] = ld.months()
const one: string = ld.months(d)
const opts: RRuleOptions = { freq: 'weekly', byDay: ['MO'], dtstart: '2026-12-07 09:00', tz: 'UTC' }
const r: RRule = rrule(opts)
const json: RRuleJSON = r.toJSON()
const moved: RRuleOverride = { original: '2026-12-07 09:00', start: '2026-12-08 09:00', duration: { hours: 1 } }
const withMove: RRule = rrule({ ...opts, overrides: [moved] })
const movedFrom: string | undefined = withMove.all({ limit: 2, as: 'record' })[1].original
const isoList: string[] = r.take(2, { from: '2026-12-01', as: 'iso' })
const epochs: number[] = r.take(2, { from: '2026-12-01', as: 'epoch' })
const next: Neram | null = r.after('2026-12-01')
const c: Cron = cron('0 9 * * *', { tz: 'UTC' })
const rec = c.take(1, { from: '2026-12-01', as: 'record' })[0]
const tzName: string = rec.tz
const strictBooking: Neram = neram.tz('2026-03-08 02:30', 'America/New_York', { disambiguation: 'reject' })
// @ts-expect-error not a disambiguation
neram.tz('2026-03-08 02:30', 'America/New_York', { disambiguation: 'nearest' })
// @ts-expect-error months are numbers
neram().month('December')
// @ts-expect-error unknown unit
neram().add(1, 'fortnight')
// @ts-expect-error freq is required
rrule({ dtstart: '2026-01-01' })
export { iso, n, dur, months, one, json, isoList, epochs, next, tzName, strictBooking }
`,
  )
  for (const [module, resolution] of [['nodenext', 'nodenext'], ['esnext', 'bundler'], ['node16', 'node16']]) {
    run(process.execPath, [tsc, '--noEmit', '--strict', '--skipLibCheck', 'false', '--module', module, '--moduleResolution', resolution, '--target', 'es2022', 'consumer.mts'], dir)
  }
  writeFileSync(
    join(dir, 'consumer.cts'),
    `import neram = require('neramjs')
import recur = require('neramjs/recur')

const d: neram.Neram = neram.tz('2026-12-04 09:00', 'Asia/Kolkata')
const input: neram.NeramInput = '2026-12-04'
const n: number = d.diff(input, 'day')
const same: typeof neram = neram.neram
const dur: neram.Duration = neram.duration({ hours: 1 })
const mode: neram.Disambiguation = 'later'
const later: neram.Neram = neram.tz('2026-11-01 01:30', 'America/New_York', { disambiguation: mode })
const r: recur.RRule = recur.rrule({ freq: 'weekly', byDay: ['MO'], dtstart: '2026-12-07 09:00', tz: 'UTC' })
const iso: string[] = r.take(2, { from: '2026-12-01', as: 'iso' })
const opts: recur.RRuleJSON = r.toJSON()
const override: recur.RRuleOverrideJSON | undefined = opts.overrides?.[0]
// @ts-expect-error unknown unit
neram().add(1, 'fortnight')
export { n, same, dur, iso, opts, later }
`,
  )
  for (const [module, resolution] of [['nodenext', 'nodenext'], ['node16', 'node16']]) {
    run(process.execPath, [tsc, '--noEmit', '--strict', '--module', module, '--moduleResolution', resolution, '--target', 'es2022', 'consumer.cts'], dir)
  }
  ok('TypeScript: types resolve and check under nodenext, node16 and bundler resolution (strict), for import and require')

  // 6. Bundler: browser bundle runs, recur stays out of core bundles, unused code is dropped
  const { build } = await import('esbuild')
  const bundle = async (code) => {
    const r = await build({
      stdin: { contents: code, resolveDir: dir, loader: 'js' },
      bundle: true, minify: true, format: 'esm', platform: 'browser', write: false, logLevel: 'silent',
    })
    return r.outputFiles[0].text
  }
  const core = await bundle(`import { neram } from 'neramjs'; console.log(neram.utc('2026-12-04').format('YYYY-MM-DD'))`)
  const withRecur = await bundle(`import { rrule } from 'neramjs/recur'; console.log(rrule({ freq: 'daily', count: 1, dtstart: '2026-12-01', tz: 'UTC' }).all({ as: 'local' })[0])`)
  const nothing = await bundle(`import { neram } from 'neramjs'`)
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
