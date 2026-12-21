export type ParsedYouTube = {
  videoId: string;
  startSeconds?: number;
  watchUrl: string;
};

function parseTimestamp(raw: string | null): number | undefined {
  if (!raw) return undefined;
  if (/^\d+$/.test(raw)) return Number.parseInt(raw, 10);
  const match = raw.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/i);
  if (!match) return undefined;
  const h = Number.parseInt(match[1] || '0', 10);
  const m = Number.parseInt(match[2] || '0', 10);
  const s = Number.parseInt(match[3] || '0', 10);
  const total = h * 3600 + m * 60 + s;
  return total > 0 ? total : undefined;
}

export function parseYouTubeUrl(href?: string): ParsedYouTube | null {
  if (!href) return null;
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^www\./, '').toLowerCase();
  let videoId = '';
  if (host === 'youtu.be') {
    videoId = url.pathname.replace(/^\/+/, '').split('/')[0] ?? '';
  } else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
    if (url.pathname === '/watch') {
      videoId = url.searchParams.get('v') ?? '';
    } else if (url.pathname.startsWith('/embed/') || url.pathname.startsWith('/shorts/')) {
      videoId = url.pathname.split('/')[2] ?? '';
    }
  }
  if (!/^[A-Za-z0-9_-]{11}$/.test(videoId)) return null;
  const startSeconds = parseTimestamp(url.searchParams.get('t') ?? url.searchParams.get('start'));
  const watchUrl = startSeconds
    ? `https://www.youtube.com/watch?v=${videoId}&t=${startSeconds}s`
    : `https://www.youtube.com/watch?v=${videoId}`;
  return {videoId, startSeconds, watchUrl};
}

export type ParsedQuiz = {
  question: string;
  options: string[];
  answerIndex: number; // 0-based
  explanation?: string;
};

export function parseQuizBlock(raw: string): ParsedQuiz | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('{')) {
    try {
      const obj = JSON.parse(trimmed) as {
        question?: unknown;
        options?: unknown;
        answer?: unknown;
        explanation?: unknown;
      };
      if (
        typeof obj.question === 'string' &&
        Array.isArray(obj.options) &&
        obj.options.length >= 2 &&
        obj.options.every((o) => typeof o === 'string') &&
        typeof obj.answer === 'number'
      ) {
        const idx = obj.answer >= 1 && obj.answer <= obj.options.length ? obj.answer - 1 : obj.answer;
        if (idx >= 0 && idx < obj.options.length) {
          return {
            question: obj.question.trim(),
            options: obj.options.map((o) => o.trim()),
            answerIndex: idx,
            explanation: typeof obj.explanation === 'string' ? obj.explanation.trim() : undefined
          };
        }
      }
    } catch {
      return null;
    }
    return null;
  }

  let question = '';
  const options: string[] = [];
  let answerNum: number | null = null;
  let explanation = '';
  let section: 'none' | 'options' | 'explanation' = 'none';

  for (const line of trimmed.split('\n')) {
    const l = line.trim();
    if (!l) continue;
    const qMatch = l.match(/^(?:question|سؤال|سوال)\s*[:：]\s*(.+)$/i);
    if (qMatch) {
      question = qMatch[1].trim();
      section = 'none';
      continue;
    }
    if (/^(?:options|گزینه‌ها)\s*[:：]\s*$/i.test(l)) {
      section = 'options';
      continue;
    }
    const aMatch = l.match(/^(?:answer|پاسخ)\s*[:：]\s*([0-9۰-۹]+)$/i);
    if (aMatch) {
      const ascii = aMatch[1].replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
      answerNum = Number.parseInt(ascii, 10);
      section = 'none';
      continue;
    }
    const eMatch = l.match(/^(?:explanation|توضیح)\s*[:：]\s*(.+)$/i);
    if (eMatch) {
      explanation = eMatch[1].trim();
      section = 'explanation';
      continue;
    }
    if (section === 'options' && /^[-*•]\s+/.test(l)) {
      options.push(l.replace(/^[-*•]\s+/, '').trim());
      continue;
    }
    if (section === 'explanation') {
      explanation = explanation ? `${explanation} ${l}` : l;
    }
  }

  if (!question || options.length < 2 || answerNum === null) return null;
  const answerIndex = answerNum - 1;
  if (answerIndex < 0 || answerIndex >= options.length) return null;

  return {question, options, answerIndex, explanation: explanation || undefined};
}

export type ParsedReveal = {
  title: string;
  body: string;
};

export function parseRevealBlock(raw: string): ParsedReveal | null {
  const lines = raw.trim().split('\n');
  if (lines.length === 0) return null;
  let title = 'اول فکر کن، بعد پاسخ را ببین';
  let start = 0;
  const firstMatch = lines[0].trim().match(/^(?:title|عنوان)\s*[:：]\s*(.+)$/i);
  if (firstMatch) {
    title = firstMatch[1].trim();
    start = 1;
  }
  const body = lines.slice(start).join('\n').trim();
  if (!body) return null;
  return {title, body};
}

export type WalkthroughStep = {
  title: string;
  body: string;
};

export function parseStepsBlock(raw: string): WalkthroughStep[] | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const chunks = trimmed.split(/(?=^###\s+)/m).filter((c) => c.trim());
  const steps: WalkthroughStep[] = [];
  for (const chunk of chunks) {
    const lines = chunk.trim().split('\n');
    const heading = lines[0]?.trim().match(/^###\s+(.+)$/);
    if (!heading) continue;
    const body = lines.slice(1).join('\n').trim();
    if (!body) continue;
    steps.push({title: heading[1].trim(), body});
  }
  return steps.length >= 2 ? steps : null;
}

export type ChartType = 'bar' | 'line' | 'area';

export type ChartSeries = {
  name: string;
  values: number[];
  color?: string;
};

export type ParsedChart = {
  type: ChartType;
  title?: string;
  subtitle?: string;
  unit?: string;
  xLabel?: string;
  yLabel?: string;
  labels: string[];
  series: ChartSeries[];
};

const VALID_CHART_TYPES = new Set<ChartType>(['bar', 'line', 'area']);
const SAFE_COLOR_RE = /^(#[0-9a-fA-F]{3,8}|rgb\([\d\s.,%]+\)|hsl\([\d\s.,%]+\)|var\(--[a-zA-Z0-9-]+\))$/;

export function parseChartBlock(raw: string): ParsedChart | null {
  const trimmed = raw.trim();
  if (!trimmed.startsWith('{')) return null;
  try {
    const obj = JSON.parse(trimmed) as {
      type?: unknown;
      title?: unknown;
      subtitle?: unknown;
      unit?: unknown;
      xLabel?: unknown;
      yLabel?: unknown;
      labels?: unknown;
      series?: unknown;
    };
    const chartType = (typeof obj.type === 'string' ? obj.type.toLowerCase() : 'bar') as ChartType;
    if (!VALID_CHART_TYPES.has(chartType)) return null;
    if (!Array.isArray(obj.labels) || obj.labels.length < 2 || obj.labels.length > 40) return null;
    const labels = obj.labels.map((l) => String(l).trim());
    if (labels.some((l) => !l)) return null;
    if (!Array.isArray(obj.series) || obj.series.length < 1 || obj.series.length > 6) return null;

    const series: ChartSeries[] = [];
    for (const s of obj.series) {
      if (!s || typeof s !== 'object') return null;
      const rec = s as {name?: unknown; values?: unknown; color?: unknown};
      const name = typeof rec.name === 'string' ? rec.name.trim() : '';
      if (!name || !Array.isArray(rec.values) || rec.values.length !== labels.length) return null;
      const values: number[] = [];
      for (const v of rec.values) {
        if (typeof v !== 'number' || !Number.isFinite(v)) return null;
        values.push(v);
      }
      const color =
        typeof rec.color === 'string' && SAFE_COLOR_RE.test(rec.color.trim()) ? rec.color.trim() : undefined;
      series.push({name, values, color});
    }

    return {
      type: chartType,
      title: typeof obj.title === 'string' && obj.title.trim() ? obj.title.trim() : undefined,
      subtitle: typeof obj.subtitle === 'string' && obj.subtitle.trim() ? obj.subtitle.trim() : undefined,
      unit: typeof obj.unit === 'string' && obj.unit.trim() ? obj.unit.trim() : undefined,
      xLabel: typeof obj.xLabel === 'string' && obj.xLabel.trim() ? obj.xLabel.trim() : undefined,
      yLabel: typeof obj.yLabel === 'string' && obj.yLabel.trim() ? obj.yLabel.trim() : undefined,
      labels,
      series
    };
  } catch {
    return null;
  }
}
