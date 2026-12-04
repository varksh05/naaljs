/**
 * Source of the Web Worker that runs playground code. It is turned into a Blob URL, so it must be
 * plain JavaScript with no imports. Running in a worker keeps a slow or endless script from freezing
 * the page: the page terminates the worker after a timeout.
 */
export const workerSource = String.raw`
const MAX_ITEMS = 100

function isNeram(v) {
  return v && typeof v === 'object' && typeof v.toZonedISOString === 'function' && typeof v.isValid === 'function'
}
function isDuration(v) {
  return v && typeof v === 'object' && typeof v.asMilliseconds === 'function' && typeof v.humanize === 'function'
}

function inspect(v, depth, seen) {
  if (v === null) return 'null'
  if (v === undefined) return 'undefined'
  const t = typeof v
  if (t === 'string') return depth === 0 ? v : "'" + v.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n') + "'"
  if (t === 'number' || t === 'boolean' || t === 'bigint') return String(v)
  if (t === 'symbol') return v.toString()
  if (t === 'function') return '[Function ' + (v.name || 'anonymous') + ']'
  if (isNeram(v)) return v.isValid() ? 'neram(' + v.toZonedISOString() + ')' : 'neram(Invalid Date)'
  if (isDuration(v)) return 'duration(' + v.toISOString() + ')'
  if (v instanceof Date) return isNaN(v) ? 'Invalid Date' : 'Date(' + v.toISOString() + ')'
  if (v instanceof Error) return v.name + ': ' + v.message
  if (seen.has(v)) return '[Circular]'
  if (depth > 4) return Array.isArray(v) ? '[Array]' : '[Object]'
  seen.add(v)
  let out
  if (Array.isArray(v)) {
    const items = v.slice(0, MAX_ITEMS).map((x) => inspect(x, depth + 1, seen))
    if (v.length > MAX_ITEMS) items.push('… ' + (v.length - MAX_ITEMS) + ' more')
    out = '[' + items.join(', ') + ']'
    if (out.length > 90) out = '[\n' + items.map((s) => indent(s)).join(',\n') + '\n]'
  } else {
    const name = v.constructor && v.constructor !== Object && v.constructor.name ? v.constructor.name + ' ' : ''
    const keys = Object.keys(v)
    const items = keys.slice(0, MAX_ITEMS).map((k) => (/^[A-Za-z_$][\w$]*$/.test(k) ? k : "'" + k + "'") + ': ' + inspect(v[k], depth + 1, seen))
    out = items.length ? name + '{ ' + items.join(', ') + ' }' : name + '{}'
    if (out.length > 90) out = name + '{\n' + items.map((s) => indent(s)).join(',\n') + '\n}'
  }
  seen.delete(v)
  return out
}
function indent(s) {
  return s.split('\n').map((l) => '  ' + l).join('\n')
}

for (const level of ['log', 'info', 'warn', 'error', 'debug']) {
  console[level] = (...args) => {
    postMessage({ type: 'log', level, text: args.map((a) => inspect(a, 0, new Set())).join(' ') })
  }
}
console.table = (data) => console.log(data)
globalThis.print = (...args) => console.log(...args)

onmessage = async (e) => {
  const start = performance.now()
  try {
    await import(e.data.url)
    postMessage({ type: 'done', ms: performance.now() - start })
  } catch (err) {
    postMessage({ type: 'error', text: (err && err.name ? err.name + ': ' : '') + (err && err.message ? err.message : String(err)) })
  }
}
`;
