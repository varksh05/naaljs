/**
 * Bundles neramjs from this repository (../src, or NERAM_DIR) into public/playground/lib so the
 * playground can import it in the browser. Both entry points share one chunk of core code, so values
 * from `neramjs/recur` are the same Neram class as values from `neramjs`.
 *
 * The output is generated on every dev and build run, so it is not committed.
 */
import { build } from 'esbuild'
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const neramDir = resolve(process.env.NERAM_DIR ?? join(root, '..'))
const outdir = join(root, 'public', 'playground', 'lib')

if (!existsSync(join(neramDir, 'src', 'index.ts'))) {
  console.error(`playground: no neramjs source at ${neramDir} (set NERAM_DIR)`)
  process.exit(1)
}

rmSync(outdir, { recursive: true, force: true })
await build({
  entryPoints: { neramjs: join(neramDir, 'src', 'index.ts'), recur: join(neramDir, 'src', 'recur', 'index.ts') },
  bundle: true,
  splitting: true,
  format: 'esm',
  minify: true,
  target: 'es2022',
  outdir,
  chunkNames: 'chunk-[hash]',
  logLevel: 'warning',
})
const { version } = JSON.parse(readFileSync(join(neramDir, 'package.json'), 'utf8'))
writeFileSync(join(outdir, 'version.json'), JSON.stringify({ version }) + '\n')
console.log(`playground: bundled neramjs ${version} into public/playground/lib`)
