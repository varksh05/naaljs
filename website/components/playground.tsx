'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { javascript } from '@codemirror/lang-javascript';
import { keymap } from '@codemirror/view';
import { Prec } from '@codemirror/state';
import { useTheme } from 'next-themes';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  Delete02Icon,
  Link01Icon,
  PlayIcon,
  RefreshIcon,
  StopIcon,
  Tick02Icon,
} from '@hugeicons/core-free-icons';
import { decodeCode, encodeCode, runCode, type OutputLine } from '@/lib/playground/run';
import { defaultExample, examples } from '@/lib/playground/examples';
import { cn } from '@/lib/cn';
import { basePath } from '@/lib/shared';

type Status = 'idle' | 'running';

/** Code from a share link (#code=…) or an example link (#example=cron). */
function codeFromHash(): { code: string; exampleId?: string } | undefined {
  const hash = new URLSearchParams(window.location.hash.slice(1));
  const shared = hash.get('code');
  if (shared) {
    const code = decodeCode(shared);
    if (code !== undefined) return { code };
  }
  const ex = examples.find((e) => e.id === hash.get('example'));
  if (ex) return { code: ex.code, exampleId: ex.id };
}

export function Playground() {
  const [code, setCode] = useState(defaultExample.code);
  const [exampleId, setExampleId] = useState<string | undefined>(defaultExample.id);
  const [lines, setLines] = useState<OutputLine[]>([]);
  const [status, setStatus] = useState<Status>('idle');
  const [copied, setCopied] = useState(false);
  const [version, setVersion] = useState<string>();
  const stopRef = useRef<(() => void) | undefined>(undefined);
  const codeRef = useRef(code);
  codeRef.current = code;
  const { resolvedTheme } = useTheme();
  // The theme is only known in the browser; render light on the server and switch after mounting.
  const [mounted, setMounted] = useState(false);

  const run = useCallback(() => {
    stopRef.current?.();
    setLines([]);
    setStatus('running');
    stopRef.current = runCode(codeRef.current, (line) => {
      setLines((prev) => [...prev, line]);
      if (line.type !== 'log') {
        setStatus('idle');
        stopRef.current = undefined;
      }
    });
  }, []);

  // Load a shared link or example, then run once so the page never opens empty.
  useEffect(() => {
    setMounted(true);
    const fromHash = codeFromHash();
    if (fromHash) {
      setCode(fromHash.code);
      codeRef.current = fromHash.code;
      setExampleId(fromHash.exampleId);
    }
    run();
    fetch(`${basePath}/playground/lib/version.json`)
      .then((r) => r.json())
      .then((v: { version: string }) => setVersion(v.version))
      .catch(() => undefined);
    return () => stopRef.current?.();
  }, [run]);

  const extensions = useMemo(
    () => [
      javascript(),
      Prec.highest(
        keymap.of([
          {
            key: 'Mod-Enter',
            run: () => {
              run();
              return true;
            },
          },
        ]),
      ),
    ],
    [run],
  );

  const pickExample = (id: string) => {
    const ex = examples.find((e) => e.id === id);
    if (!ex) return;
    setCode(ex.code);
    codeRef.current = ex.code;
    setExampleId(ex.id);
    history.replaceState(null, '', `#example=${ex.id}`);
    run();
  };

  const share = async () => {
    const url = `${window.location.origin}${window.location.pathname}#code=${encodeCode(code)}`;
    history.replaceState(null, '', url);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard can be blocked; the link is still in the address bar.
    }
  };

  const reset = () => {
    const ex = examples.find((e) => e.id === exampleId) ?? defaultExample;
    setCode(ex.code);
    codeRef.current = ex.code;
  };

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor="example">
          Example
        </label>
        <select
          id="example"
          value={exampleId ?? ''}
          onChange={(e) => pickExample(e.target.value)}
          className="h-9 rounded-lg border bg-fd-card px-3 text-sm"
        >
          {exampleId === undefined && <option value="">Your code</option>}
          {examples.map((ex) => (
            <option key={ex.id} value={ex.id}>
              {ex.title}
            </option>
          ))}
        </select>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          <ToolbarButton onClick={reset} icon={RefreshIcon} label="Reset" disabled={exampleId === undefined} />
          <ToolbarButton onClick={share} icon={copied ? Tick02Icon : Link01Icon} label={copied ? 'Link copied' : 'Share'} />
          {status === 'running' ? (
            <button
              type="button"
              onClick={() => stopRef.current?.()}
              className="inline-flex h-9 items-center gap-2 rounded-lg border bg-fd-card px-4 text-sm font-medium"
            >
              <HugeiconsIcon icon={StopIcon} size={16} />
              Stop
            </button>
          ) : (
            <button
              type="button"
              onClick={run}
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-fd-primary px-4 text-sm font-medium text-fd-primary-foreground hover:opacity-90"
              title="Run (Ctrl/⌘ + Enter)"
            >
              <HugeiconsIcon icon={PlayIcon} size={16} />
              Run
              <kbd className="hidden rounded bg-black/10 px-1.5 text-xs sm:inline">⌘↵</kbd>
            </button>
          )}
        </div>
      </div>

      <div className="grid min-h-[560px] flex-1 gap-4 lg:grid-cols-2">
        <div className="overflow-hidden rounded-xl border bg-fd-card text-sm">
          <CodeMirror
            value={code}
            onChange={(v) => {
              setCode(v);
              if (exampleId !== undefined && v !== examples.find((e) => e.id === exampleId)?.code) setExampleId(undefined);
            }}
            extensions={extensions}
            theme={mounted && resolvedTheme === 'dark' ? 'dark' : 'light'}
            height="100%"
            className="h-full [&_.cm-editor]:h-full [&_.cm-editor]:bg-transparent [&_.cm-gutters]:bg-transparent"
            basicSetup={{ foldGutter: false, highlightActiveLine: false }}
            aria-label="Code editor"
          />
        </div>

        <div className="flex min-h-[240px] flex-col overflow-hidden rounded-xl border bg-fd-card">
          <div className="flex items-center justify-between border-b px-4 py-2 text-sm text-fd-muted-foreground">
            <span>Output</span>
            <span className="flex items-center gap-3">
              {version && <span>neramjs {version}</span>}
              <button
                type="button"
                onClick={() => setLines([])}
                className="inline-flex items-center gap-1 hover:text-fd-foreground"
                aria-label="Clear output"
              >
                <HugeiconsIcon icon={Delete02Icon} size={14} />
                Clear
              </button>
            </span>
          </div>
          <div
            className="flex-1 overflow-auto p-4 font-mono text-[13px] leading-relaxed"
            role="log"
            aria-live="polite"
          >
            {status === 'running' && lines.length === 0 && <p className="text-fd-muted-foreground">Running…</p>}
            {lines.map((line, i) => (
              <OutputRow key={i} line={line} />
            ))}
          </div>
        </div>
      </div>

      <p className="text-sm text-fd-muted-foreground">
        Import from <code>&apos;neramjs&apos;</code> and <code>&apos;neramjs/recur&apos;</code> as in your app, and print
        with <code>console.log()</code>. Code runs in your browser, in your own time zone, and stops after 5 seconds.
      </p>
    </div>
  );
}

function OutputRow({ line }: { line: OutputLine }) {
  if (line.type === 'log') {
    return (
      <pre
        className={cn(
          'whitespace-pre-wrap break-words border-b border-fd-border/50 py-1',
          line.level === 'error' && 'text-red-500',
          line.level === 'warn' && 'text-amber-500',
        )}
      >
        {line.text}
      </pre>
    );
  }
  if (line.type === 'error') return <pre className="whitespace-pre-wrap py-1 text-red-500">{line.text}</pre>;
  if (line.type === 'timeout')
    return (
      <p className="py-1 text-amber-500">
        Stopped after {line.seconds} seconds. Check for a loop that never ends.
      </p>
    );
  return <p className="pt-2 text-xs text-fd-muted-foreground">Finished in {line.ms.toFixed(1)} ms</p>;
}

function ToolbarButton({
  onClick,
  icon,
  label,
  disabled,
}: {
  onClick: () => void;
  icon: typeof PlayIcon;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex h-9 items-center gap-2 rounded-lg border bg-fd-card px-3 text-sm transition-colors hover:bg-fd-accent disabled:opacity-50"
    >
      <HugeiconsIcon icon={icon} size={16} />
      {label}
    </button>
  );
}
