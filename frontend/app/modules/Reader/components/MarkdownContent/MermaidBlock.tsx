import {Code2, Network, X, ZoomIn} from 'lucide-react';
import {useEffect, useId, useState} from 'react';
import {cn} from 'tailwind-variants';

import {isDarkTheme} from '../../utils/themes';
import type {ThemeTokens} from './InteractiveBlocks';

let mermaidModulePromise: Promise<typeof import('mermaid')> | null = null;
let lastInitializedTheme: string | null = null;

function loadMermaid() {
  if (!mermaidModulePromise) {
    mermaidModulePromise = import('mermaid');
  }
  return mermaidModulePromise;
}

function detectDiagramLabel(code: string): string {
  const first = code.trimStart().split('\n', 1)[0]?.trim().toLowerCase() ?? '';
  if (first.startsWith('sequencediagram')) return 'دیاگرام توالی (Sequence)';
  if (first.startsWith('statediagram')) return 'ماشین حالت (State)';
  if (first.startsWith('erdiagram')) return 'نمودار رابطه‌ای داده (ER)';
  if (first.startsWith('classdiagram')) return 'دیاگرام کلاس';
  if (first.startsWith('xychart')) return 'نمودار داده (XY)';
  if (first.startsWith('pie')) return 'نمودار دایره‌ای';
  if (first.startsWith('flowchart') || first.startsWith('graph')) return 'فلوچارت و گراف معماری';
  return 'دیاگرام';
}

function useDocumentDarkMode(): boolean {
  const [dark, setDark] = useState(() =>
    typeof document !== 'undefined' ? isDarkTheme(document.documentElement.dataset.theme) : false
  );

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    const sync = () => setDark(isDarkTheme(root.dataset.theme));
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(root, {attributes: true, attributeFilter: ['data-theme']});
    return () => observer.disconnect();
  }, []);

  return dark;
}

/**
 * Lazy-loaded, theme-aware Mermaid diagram renderer for fenced ` ```mermaid ` blocks.
 * Runs with `securityLevel: 'strict'` (no scripts/XSS), supports fullscreen zoom, and
 * falls back gracefully to showing source code if syntax fails.
 */
export function MermaidBlock({code, tokens}: {code: string; tokens: ThemeTokens}) {
  const reactId = useId();
  const dark = useDocumentDarkMode();
  const [svg, setSvg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showSource, setShowSource] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);

  const label = detectDiagramLabel(code);

  useEffect(() => {
    let cancelled = false;
    const themeKey = dark ? 'dark' : 'default';
    const renderId = `hn-mermaid-${reactId.replace(/[^a-zA-Z0-9_-]/g, '')}-${themeKey}-${Date.now()}`;

    const run = async () => {
      try {
        const mod = await loadMermaid();
        const mermaid = mod.default;
        if (lastInitializedTheme !== themeKey) {
          mermaid.initialize({
            startOnLoad: false,
            securityLevel: 'strict',
            theme: dark ? 'dark' : 'neutral',
            fontFamily: "var(--reader-font, 'Vazirmatn Variable', ui-sans-serif, system-ui, sans-serif)",
            flowchart: {curve: 'basis', padding: 14},
            sequence: {useMaxWidth: true, wrap: true},
            themeVariables: dark
              ? {
                  background: 'transparent',
                  primaryColor: '#1e293b',
                  primaryBorderColor: '#475569',
                  primaryTextColor: '#e2e8f0',
                  lineColor: '#94a3b8',
                  secondaryColor: '#0f172a',
                  tertiaryColor: '#1e1b4b'
                }
              : {
                  background: 'transparent',
                  primaryColor: '#eef2ff',
                  primaryBorderColor: '#6366f1',
                  primaryTextColor: '#1e1b4b',
                  lineColor: '#475569',
                  secondaryColor: '#f0fdfa',
                  tertiaryColor: '#fff7ed'
                }
          });
          lastInitializedTheme = themeKey;
        }
        const {svg: rendered} = await mermaid.render(renderId, code.trim());
        if (!cancelled) {
          setSvg(rendered);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setSvg(null);
          setError(err instanceof Error ? err.message : 'خطا در رسم دیاگرام');
        }
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [code, dark, reactId]);

  useEffect(() => {
    if (!zoomOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoomOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoomOpen]);

  return (
    <>
      <figure
        dir="rtl"
        className={cn(
          'my-7 overflow-hidden rounded-2xl border shadow-xs',
          tokens.lineBorder,
          tokens.surfaceBg
        )}
      >
        <div
          className={cn(
            'flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5',
            tokens.lineBorder
          )}
        >
          <span className={cn('inline-flex items-center gap-1.5 text-xs font-bold', tokens.accentText)}>
            <Network className="h-3.5 w-3.5 shrink-0" />
            <span>{label}</span>
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowSource((v) => !v)}
              className={cn(
                'inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium transition hover:opacity-80',
                tokens.lineBorder,
                tokens.mutedColor
              )}
            >
              <Code2 className="h-3.5 w-3.5" />
              {showSource ? 'نمایش گراف' : 'کد دیاگرام'}
            </button>
            {svg && !showSource && (
              <button
                type="button"
                onClick={() => setZoomOpen(true)}
                aria-label="بزرگ‌نمایی دیاگرام"
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium transition hover:opacity-80',
                  tokens.lineBorder,
                  tokens.mutedColor
                )}
              >
                <ZoomIn className="h-3.5 w-3.5" />
                بزرگ‌نمایی
              </button>
            )}
          </div>
        </div>

        {showSource || error ? (
          <div className="p-4">
            {error && (
              <p className="mb-2 text-xs font-medium text-amber-700 dark:text-amber-300">
                رسم خودکار دیاگرام انجام نشد؛ متن خام نمایش داده می‌شود.
              </p>
            )}
            <pre
              dir="ltr"
              className={cn(
                'overflow-x-auto rounded-xl border p-3 text-left font-mono text-xs leading-relaxed',
                tokens.lineBorder,
                tokens.textColor
              )}
            >
              <code>{code.trim()}</code>
            </pre>
          </div>
        ) : !svg ? (
          <div className={cn('flex items-center justify-center p-8 text-xs', tokens.mutedColor)}>
            در حال رسم دیاگرام…
          </div>
        ) : (
          <div
            dir="ltr"
            onClick={() => setZoomOpen(true)}
            className="cursor-zoom-in overflow-x-auto p-4 sm:p-5 [&>svg]:mx-auto [&>svg]:h-auto [&>svg]:max-w-full"
            dangerouslySetInnerHTML={{__html: svg}}
          />
        )}
      </figure>

      {zoomOpen && svg && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={label}
          onClick={() => setZoomOpen(false)}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/85 p-4 backdrop-blur-xs sm:p-8"
        >
          <button
            type="button"
            onClick={() => setZoomOpen(false)}
            aria-label="بستن"
            className="absolute end-4 top-4 inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
          >
            <X className="h-5 w-5" />
          </button>
          <div
            dir="ltr"
            onClick={(e) => e.stopPropagation()}
            className={cn(
              'max-h-[85vh] max-w-[95vw] overflow-auto rounded-2xl p-6 shadow-2xl [&>svg]:mx-auto [&>svg]:h-auto [&>svg]:min-w-[60vw]',
              dark ? 'bg-slate-900' : 'bg-white'
            )}
            dangerouslySetInnerHTML={{__html: svg}}
          />
          <p dir="rtl" className="mt-3 text-center text-sm text-white/90">
            {label}
          </p>
        </div>
      )}
    </>
  );
}
