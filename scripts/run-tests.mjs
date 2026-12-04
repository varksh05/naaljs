/**
 * Cross-platform test runner (Windows has no `TZ=UTC cmd` syntax).
 *
 *   node scripts/run-tests.mjs                 run test/*.test.ts against src/
 *   node scripts/run-tests.mjs --dist          run them against dist/ (build first)
 *   node scripts/run-tests.mjs --dist --compile
 *       for Node versions that cannot run TypeScript: transpile the tests to JavaScript first
 *   node scripts/run-tests.mjs --coverage      add Node's built-in coverage report
 *
 * TZ defaults to UTC so "local" results are the same everywhere; set TZ to run in another zone.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, readdirSync, rmSync, writeFileSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const args = new Set(process.argv.slice(2))
const dist = args.has('--dist')
const compile = args.has('--compile') || !process.features?.typescript
const testDir = join(root, 'test')
let files = readdirSync(testDir).filter((f) => f.endsWith('.test.ts')).sort().map((f) => join(testDir, f))

if (compile) {
  if (!dist) {
    console.error('This Node version cannot run TypeScript; use --dist to test the compiled package.')
    process.exit(1)
  }
  const { transformSync } = await import('esbuild')
  // Same depth as test/, so '../dist/…' and '../README.md' still resolve.
  const out = join(root, '.test-js')
  rmSync(out, { recursive: true, force: true })
  mkdirSync(out)
  files = files.map((f) => {
    const { code } = transformSync(readFileSync(f, 'utf8'), { loader: 'ts', format: 'esm', target: 'node20' })
    const target = join(out, f.slice(testDir.length + 1).replace(/\.ts$/, '.mjs'))
    writeFileSync(target, code)
    return target
  })
}

const nodeArgs = ['--test']
if (args.has('--coverage')) {
  mkdirSync(join(root, 'coverage'), { recursive: true })
  nodeArgs.push(
    '--experimental-test-coverage',
    '--test-coverage-include=src/**',
    '--test-reporter=spec',
    '--test-reporter-destination=stdout',
    '--test-reporter=lcov',
    `--test-reporter-destination=${join(root, 'coverage', 'lcov.info')}`,
  )
}
const env = { ...process.env, TZ: process.env.TZ || 'UTC' }
if (dist) env.NERAM_DIST = '1'
const r = spawnSync(process.execPath, [...nodeArgs, ...files], { stdio: 'inherit', env, cwd: root })
process.exit(r.status ?? 1)
