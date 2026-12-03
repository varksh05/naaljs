/** Print the CHANGELOG.md section for a version: node scripts/release-notes.mjs 0.2.0 */
import { readFileSync } from 'node:fs'

const version = process.argv[2]
if (!version) throw new Error('usage: node scripts/release-notes.mjs <version>')
const changelog = readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8')
const lines = changelog.split('\n')
const start = lines.findIndex((l) => new RegExp(`^## \\[?v?${version.replace(/\./g, '\\.')}\\]?(\\s|$)`).test(l))
if (start < 0) {
  console.error(`CHANGELOG.md has no "## ${version}" section; add one before tagging.`)
  process.exit(1)
}
const end = lines.findIndex((l, i) => i > start && /^## /.test(l))
console.log(lines.slice(start + 1, end < 0 ? undefined : end).join('\n').trim())
