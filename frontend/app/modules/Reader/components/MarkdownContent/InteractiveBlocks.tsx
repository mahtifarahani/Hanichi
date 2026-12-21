import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  HelpCircle,
  Info,
  Lightbulb,
  Play,
  RotateCcw,
  Sparkles,
  X,
  XCircle,
  ZoomIn
} from 'lucide-react';
import {type ReactNode, useEffect, useState} from 'react';
import {cn} from 'tailwind-variants';

import {toFaNumber} from '@utils/number';

import type {ParsedQuiz, ParsedReveal, ParsedYouTube, WalkthroughStep} from './interactiveParsers';

export type ThemeTokens = {
  readerMode: boolean;
  textColor: string;
  mutedColor: string;
  surfaceBg: string;
  lineBorder: string;
  accentText: string;
  accentBorder: string;
};

/* -------------------------------------------------------------------------- */
/*  Zoomable Figure (Images + Caption + Lightbox)                             */
/* -------------------------------------------------------------------------- */

export function LessonFigure({
  src,
  alt,
  title,
  tokens
}: {
  src?: string;
  alt?: string;
  title?: string;
  tokens: ThemeTokens;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (!src) return null;
  const caption = (title || alt || '').trim();

  return (
    <>
      <figure
        className={cn(
          'group my-7 overflow-hidden rounded-2xl border shadow-xs transition',
          tokens.lineBorder,
          tokens.surfaceBg
        )}
      >
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="relative block w-full cursor-zoom-in overflow-hidden bg-black/[0.02] focus:outline-none dark:bg-white/[0.02]"
          aria-label={caption ? `بزرگ‌نمایی تصویر: ${caption}` : 'بزرگ‌نمایی تصویر'}
        >
          <img
            src={src}
            alt={alt ?? ''}
            loading="lazy"
            className="mx-auto max-h-[460px] w-full object-contain transition duration-200 group-hover:scale-[1.01]"
          />
          <span className="pointer-events-none absolute end-3 bottom-3 inline-flex items-center gap-1.5 rounded-full bg-black/65 px-2.5 py-1 text-xs font-medium text-white opacity-0 backdrop-blur-xs transition group-hover:opacity-100">
            <ZoomIn className="h-3.5 w-3.5" />
            بزرگ‌نمایی
          </span>
        </button>
        {caption && (
          <figcaption
            dir="rtl"
            className={cn(
              'border-t px-4 py-2.5 text-center text-sm leading-relaxed',
              tokens.lineBorder,
              tokens.mutedColor
            )}
          >
            {caption}
          </figcaption>
        )}
      </figure>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={caption || 'پیش‌نمایش تصویر'}
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/85 p-4 backdrop-blur-xs sm:p-8"
        >
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="بستن"
            className="absolute end-4 top-4 inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={src}
            alt={alt ?? ''}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[82vh] max-w-[94vw] rounded-2xl bg-white/95 object-contain shadow-2xl"
          />
          {caption && (
            <p
              dir="rtl"
              onClick={(e) => e.stopPropagation()}
              className="mt-3 max-w-2xl text-center text-sm text-white/90"
            >
              {caption}
            </p>
          )}
        </div>
      )}
    </>
  );
}

/* -------------------------------------------------------------------------- */
/*  YouTube Embed & Reference Card                                            */
/* -------------------------------------------------------------------------- */

export function YouTubeEmbed({
  parsed,
  label,
  tokens
}: {
  parsed: ParsedYouTube;
  label?: string;
  tokens: ThemeTokens;
}) {
  const [playing, setPlaying] = useState(false);
  const embedSrc = `https://www.youtube-nocookie.com/embed/${parsed.videoId}?autoplay=1&rel=0${
    parsed.startSeconds ? `&start=${parsed.startSeconds}` : ''
  }`;
  const thumbSrc = `https://i.ytimg.com/vi/${parsed.videoId}/hqdefault.jpg`;
  const cleanLabel = label && !label.startsWith('http') ? label : 'ویدیوی آموزشی در یوتیوب';

  return (
    <div
      dir="rtl"
      className={cn('my-7 overflow-hidden rounded-2xl border shadow-xs', tokens.lineBorder, tokens.surfaceBg)}
    >
      <div className="relative aspect-video w-full bg-black">
        {playing ? (
          <iframe
            src={embedSrc}
            title={cleanLabel}
            className="h-full w-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        ) : (
          <button
            type="button"
            onClick={() => setPlaying(true)}
            className="group relative flex h-full w-full items-center justify-center overflow-hidden focus:outline-none"
            aria-label={`پخش ویدیو: ${cleanLabel}`}
          >
            <img
              src={thumbSrc}
              alt={cleanLabel}
              loading="lazy"
              className="h-full w-full object-cover opacity-85 transition duration-300 group-hover:scale-[1.02] group-hover:opacity-95"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
            <span className="relative z-10 flex h-16 w-16 items-center justify-center rounded-full bg-red-600 text-white shadow-xl transition duration-200 group-hover:scale-110 group-hover:bg-red-500">
              <Play className="ms-0.5 h-7 w-7 fill-current" />
            </span>
          </button>
        )}
      </div>
      <div
        className={cn(
          'flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3',
          tokens.lineBorder
        )}
      >
        <div className="flex min-w-0 items-center gap-2">
          <span className="inline-flex shrink-0 items-center rounded-md bg-red-500/12 px-2 py-0.5 text-xs font-bold text-red-600 dark:text-red-400">
            YouTube
          </span>
          <span className={cn('truncate text-sm font-semibold', tokens.textColor)}>{cleanLabel}</span>
        </div>
        <a
          href={parsed.watchUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            'inline-flex shrink-0 items-center gap-1 text-xs font-medium transition hover:opacity-80',
            tokens.accentText
          )}
        >
          باز کردن در یوتیوب
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
    </div>
  );
}

export function ReferenceCard({
  href,
  label,
  description,
  tokens
}: {
  href: string;
  label: string;
  description?: string;
  tokens: ThemeTokens;
}) {
  let hostname = '';
  try {
    hostname = new URL(href).hostname.replace(/^www\./, '');
  } catch {
    hostname = href;
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      dir="rtl"
      className={cn(
        'group my-5 flex items-start justify-between gap-3 rounded-2xl border p-4 no-underline transition hover:shadow-sm',
        tokens.lineBorder,
        tokens.surfaceBg
      )}
    >
      <div className="flex min-w-0 items-start gap-3">
        <span
          className={cn(
            'mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border',
            tokens.lineBorder,
            tokens.accentText
          )}
        >
          <Globe className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <div className={cn('text-sm font-bold leading-snug group-hover:underline', tokens.textColor)}>
            {label}
          </div>
          {description && (
            <p className={cn('mt-1 text-xs leading-relaxed', tokens.mutedColor)}>{description}</p>
          )}
          <div
            dir="ltr"
            className={cn('mt-1.5 inline-block text-xs font-mono opacity-75', tokens.mutedColor)}
          >
            {hostname}
          </div>
        </div>
      </div>
      <ExternalLink
        className={cn(
          'mt-1 h-4 w-4 shrink-0 opacity-60 transition group-hover:opacity-100',
          tokens.accentText
        )}
      />
    </a>
  );
}

/* -------------------------------------------------------------------------- */
/*  Callout Alerts (> [!TIP], > [!WARNING], > [!NOTE], > [!IMPORTANT], etc.)  */
/* -------------------------------------------------------------------------- */

export type CalloutKind = 'TIP' | 'WARNING' | 'NOTE' | 'IMPORTANT' | 'EXAMPLE';

const CALLOUT_META: Record<
  CalloutKind,
  {label: string; border: string; bg: string; title: string; icon: typeof Info}
> = {
  TIP: {
    label: 'نکتهٔ کاربردی',
    border: 'border-emerald-500/50',
    bg: 'bg-emerald-500/[0.06]',
    title: 'text-emerald-700 dark:text-emerald-300',
    icon: Lightbulb
  },
  WARNING: {
    label: 'هشدار و دام رایج',
    border: 'border-amber-500/50',
    bg: 'bg-amber-500/[0.07]',
    title: 'text-amber-700 dark:text-amber-300',
    icon: AlertTriangle
  },
  NOTE: {
    label: 'توضیح تکمیلی',
    border: 'border-sky-500/50',
    bg: 'bg-sky-500/[0.06]',
    title: 'text-sky-700 dark:text-sky-300',
    icon: Info
  },
  IMPORTANT: {
    label: 'نکتهٔ کلیدی',
    border: 'border-violet-500/50',
    bg: 'bg-violet-500/[0.07]',
    title: 'text-violet-700 dark:text-violet-300',
    icon: Sparkles
  },
  EXAMPLE: {
    label: 'مثال واقعی',
    border: 'border-teal-500/50',
    bg: 'bg-teal-500/[0.06]',
    title: 'text-teal-700 dark:text-teal-300',
    icon: BookOpen
  }
};

export function CalloutBox({
  kind,
  children,
  tokens
}: {
  kind: CalloutKind;
  children: ReactNode;
  tokens: ThemeTokens;
}) {
  const meta = CALLOUT_META[kind];
  const Icon = meta.icon;
  return (
    <aside
      dir="rtl"
      className={cn(
        'my-6 rounded-2xl border border-s-4 px-4 py-3.5 [&>p]:my-2 [&>p:last-child]:mb-0',
        tokens.lineBorder,
        meta.border,
        meta.bg
      )}
    >
      <div className={cn('mb-1.5 flex items-center gap-2 text-sm font-bold', meta.title)}>
        <Icon className="h-4 w-4 shrink-0" />
        <span>{meta.label}</span>
      </div>
      <div className={cn('text-[0.96em]', tokens.textColor)}>{children}</div>
    </aside>
  );
}

/* -------------------------------------------------------------------------- */
/*  Interactive Inline Quiz Block (```quiz / ```check)                        */
/* -------------------------------------------------------------------------- */

export function InteractiveQuizBlock({quiz, tokens}: {quiz: ParsedQuiz; tokens: ThemeTokens}) {
  const [selected, setSelected] = useState<number | null>(null);
  const answered = selected !== null;
  const isCorrect = selected === quiz.answerIndex;

  return (
    <div
      dir="rtl"
      className={cn('my-7 rounded-2xl border p-4 shadow-xs sm:p-5', tokens.lineBorder, tokens.surfaceBg)}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className={cn('flex items-center gap-2 text-xs font-bold', tokens.accentText)}>
          <HelpCircle className="h-4 w-4" />
          <span>سنجش سریع درک مطلب</span>
        </div>
        {answered && (
          <button
            type="button"
            onClick={() => setSelected(null)}
            className={cn(
              'inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium transition hover:opacity-80',
              tokens.mutedColor
            )}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            تلاش دوباره
          </button>
        )}
      </div>

      <p className={cn('mb-4 text-base font-bold leading-relaxed', tokens.textColor)}>{quiz.question}</p>

      <div className="flex flex-col gap-2.5">
        {quiz.options.map((opt, idx) => {
          const picked = selected === idx;
          const rightOption = idx === quiz.answerIndex;
          let stateClass = cn(tokens.lineBorder, 'hover:border-current/30');
          if (answered) {
            if (rightOption) {
              stateClass = 'border-emerald-500 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200';
            } else if (picked) {
              stateClass = 'border-rose-500 bg-rose-500/10 text-rose-800 dark:text-rose-200';
            } else {
              stateClass = cn(tokens.lineBorder, 'opacity-60');
            }
          }
          return (
            <button
              key={idx}
              type="button"
              disabled={answered}
              onClick={() => setSelected(idx)}
              className={cn(
                'flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-start text-sm leading-relaxed transition',
                !answered && 'cursor-pointer',
                tokens.textColor,
                stateClass
              )}
            >
              <span className="flex items-center gap-2.5">
                <span
                  className={cn(
                    'flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold',
                    tokens.lineBorder
                  )}
                >
                  {toFaNumber(idx + 1)}
                </span>
                <span>{opt}</span>
              </span>
              {answered && rightOption && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />}
              {answered && picked && !rightOption && <XCircle className="h-4 w-4 shrink-0 text-rose-500" />}
            </button>
          );
        })}
      </div>

      {answered && (
        <div
          className={cn(
            'mt-4 rounded-xl border px-3.5 py-3 text-sm leading-relaxed',
            isCorrect
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-900 dark:text-emerald-100'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-900 dark:text-rose-100'
          )}
        >
          <div className="mb-1 font-bold">
            {isCorrect ? 'دقیقاً درست بود!' : 'نزدیک بود؛ پاسخ درست مشخص شد:'}
          </div>
          {quiz.explanation && <p className="opacity-90">{quiz.explanation}</p>}
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Interactive Click-to-Reveal Block (```reveal)                             */
/* -------------------------------------------------------------------------- */

export function InteractiveRevealBlock({reveal, tokens}: {reveal: ParsedReveal; tokens: ThemeTokens}) {
  const [open, setOpen] = useState(false);

  return (
    <div
      dir="rtl"
      className={cn('my-6 overflow-hidden rounded-2xl border', tokens.lineBorder, tokens.surfaceBg)}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-start transition hover:bg-black/[0.02] dark:hover:bg-white/[0.03]"
      >
        <span className={cn('flex items-center gap-2 text-sm font-bold', tokens.accentText)}>
          {open ? <EyeOff className="h-4 w-4 shrink-0" /> : <Eye className="h-4 w-4 shrink-0" />}
          <span>{reveal.title}</span>
        </span>
        <ChevronDown
          className={cn(
            'h-4 w-4 shrink-0 transition-transform duration-200',
            tokens.mutedColor,
            open && 'rotate-180'
          )}
        />
      </button>
      {open && (
        <div
          className={cn(
            'border-t px-4 py-3.5 text-sm leading-[1.9] whitespace-pre-line',
            tokens.lineBorder,
            tokens.textColor
          )}
        >
          {reveal.body}
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Interactive Step-by-Step Walkthrough (```steps)                           */
/* -------------------------------------------------------------------------- */

export function InteractiveStepsBlock({steps, tokens}: {steps: WalkthroughStep[]; tokens: ThemeTokens}) {
  const [active, setActive] = useState(0);
  const current = steps[active] ?? steps[0];
  const progress = Math.round(((active + 1) / steps.length) * 100);

  return (
    <div
      dir="rtl"
      className={cn('my-7 overflow-hidden rounded-2xl border shadow-xs', tokens.lineBorder, tokens.surfaceBg)}
    >
      <div
        className={cn(
          'flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3',
          tokens.lineBorder
        )}
      >
        <span className={cn('text-xs font-bold', tokens.accentText)}>
          مرور گام‌به‌گام ({toFaNumber(active + 1)} از {toFaNumber(steps.length)})
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          {steps.map((s, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setActive(idx)}
              title={s.title}
              className={cn(
                'flex h-7 min-w-7 cursor-pointer items-center justify-center rounded-full border px-2 text-xs font-bold transition',
                idx === active
                  ? cn(tokens.accentBorder, tokens.accentText, 'bg-current/10')
                  : cn(tokens.lineBorder, tokens.mutedColor, 'hover:opacity-80')
              )}
            >
              {toFaNumber(idx + 1)}
            </button>
          ))}
        </div>
      </div>

      <div className="h-1 w-full bg-black/5 dark:bg-white/10">
        <div
          className="h-full bg-[var(--reader-accent,var(--color-accent,#2563eb))] transition-all duration-300"
          style={{width: `${progress}%`}}
        />
      </div>

      <div className="p-4 sm:p-5">
        <h4 className={cn('mb-2 text-base font-bold', tokens.textColor)}>{current.title}</h4>
        <p className={cn('text-sm leading-[1.9] whitespace-pre-line', tokens.textColor)}>{current.body}</p>
      </div>

      <div className={cn('flex items-center justify-between border-t px-4 py-2.5', tokens.lineBorder)}>
        <button
          type="button"
          disabled={active === 0}
          onClick={() => setActive((i) => Math.max(0, i - 1))}
          className={cn(
            'inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition',
            active === 0
              ? 'cursor-not-allowed opacity-40'
              : 'cursor-pointer hover:bg-black/5 dark:hover:bg-white/5',
            tokens.textColor
          )}
        >
          <ChevronRight className="h-4 w-4" />
          مرحلهٔ قبل
        </button>
        <button
          type="button"
          disabled={active === steps.length - 1}
          onClick={() => setActive((i) => Math.min(steps.length - 1, i + 1))}
          className={cn(
            'inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition',
            active === steps.length - 1
              ? 'cursor-not-allowed opacity-40'
              : 'cursor-pointer hover:bg-black/5 dark:hover:bg-white/5',
            tokens.accentText
          )}
        >
          مرحلهٔ بعد
          <ChevronLeft className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
