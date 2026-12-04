import { basePath } from '@/lib/shared';
import { workerSource } from './worker-source';

export type OutputLine =
  | { type: 'log'; level: 'log' | 'info' | 'warn' | 'error' | 'debug'; text: string }
  | { type: 'error'; text: string }
  | { type: 'done'; ms: number }
  | { type: 'timeout'; seconds: number };

const TIMEOUT_MS = 5000;

/** Point `neramjs` and `neramjs/recur` imports at the bundles in public/playground/lib. */
export function rewriteImports(code: string, origin: string): string {
  const lib = `${origin}${basePath}/playground/lib`;
  return code
    .replace(/(from\s*|import\s*\(\s*|import\s+)(['"])neramjs\/recur\2/g, `$1$2${lib}/recur.js$2`)
    .replace(/(from\s*|import\s*\(\s*|import\s+)(['"])neramjs\2/g, `$1$2${lib}/neramjs.js$2`);
}

/**
 * Run code as an ES module in a fresh Web Worker. Calls `onLine` for each console line and once at the end
 * (done, error or timeout). Returns a function that stops the run.
 */
export function runCode(code: string, onLine: (line: OutputLine) => void): () => void {
  const moduleUrl = URL.createObjectURL(
    new Blob([rewriteImports(code, window.location.origin)], { type: 'text/javascript' }),
  );
  const workerUrl = URL.createObjectURL(new Blob([workerSource], { type: 'text/javascript' }));
  const worker = new Worker(workerUrl, { type: 'module' });
  let finished = false;

  const finish = (line: OutputLine) => {
    if (finished) return;
    finished = true;
    clearTimeout(timer);
    worker.terminate();
    URL.revokeObjectURL(moduleUrl);
    URL.revokeObjectURL(workerUrl);
    onLine(line);
  };

  const timer = setTimeout(() => finish({ type: 'timeout', seconds: TIMEOUT_MS / 1000 }), TIMEOUT_MS);
  worker.onmessage = (e: MessageEvent<OutputLine>) => {
    if (finished) return;
    if (e.data.type === 'log') onLine(e.data);
    else finish(e.data);
  };
  worker.onerror = (e) => {
    e.preventDefault();
    finish({ type: 'error', text: e.message || 'The script could not be loaded. Check for a syntax error.' });
  };
  worker.postMessage({ url: moduleUrl });

  return () => finish({ type: 'error', text: 'Stopped.' });
}

/** Encode code for a share link (UTF-8, base64url). */
export function encodeCode(code: string): string {
  const bytes = new TextEncoder().encode(code);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeCode(encoded: string): string | undefined {
  try {
    const bin = atob(encoded.replace(/-/g, '+').replace(/_/g, '/'));
    return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
  } catch {
    return undefined;
  }
}
