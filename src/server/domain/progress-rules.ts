import { surahByNumber } from '@/shared/config/surahs';

export const PROGRESS_CATEGORIES = ['QURAN_READING', 'TAJWEED', 'DUA_SURAH'] as const;
export const PROGRESS_STATUSES = ['IN_PROGRESS', 'COMPLETED'] as const;
export type ProgressCategory = (typeof PROGRESS_CATEGORIES)[number];
export type ProgressStatus = (typeof PROGRESS_STATUSES)[number];

export type AyahRange = { from: number; to: number };

export type SummaryEntry = {
  category: ProgressCategory;
  surahNumber: number | null;
  ayahFrom: number | null;
  ayahTo: number | null;
  topic: string | null;
  status: ProgressStatus;
  recordedAt: Date;
};

export type SurahCoverage = {
  surahNumber: number;
  name: string;
  completed: AyahRange[];
  inProgress: AyahRange[];
};
export type TopicStatus = { topic: string; status: ProgressStatus; lastRecordedAt: Date };
export type CategorySummary = { surahs: SurahCoverage[]; topics: TopicStatus[] };
export type ProgressSummary = Record<ProgressCategory, CategorySummary>;

export function compressAyat(ayat: Iterable<number>): AyahRange[] {
  const sorted = [...new Set(ayat)].sort((a, b) => a - b);
  const ranges: AyahRange[] = [];
  for (const a of sorted) {
    const last = ranges[ranges.length - 1];
    if (last && a === last.to + 1) last.to = a;
    else ranges.push({ from: a, to: a });
  }
  return ranges;
}

export function formatRanges(ranges: readonly AyahRange[]): string {
  return ranges.map((r) => (r.from === r.to ? String(r.from) : `${r.from}-${r.to}`)).join(', ');
}

const normalizeTopic = (t: string) => t.trim().replace(/\s+/g, ' ');
const surahName = (n: number) => surahByNumber(n)?.name ?? `Surah ${n}`;

/**
 * Facts only: for each ayah (or topic) the most recent teacher decision wins.
 * Nothing here judges mastery; it just reflects what the teacher recorded.
 */
export function summarizeProgress(entries: readonly SummaryEntry[]): ProgressSummary {
  const ordered = [...entries].sort((a, b) => a.recordedAt.getTime() - b.recordedAt.getTime());
  const summary = {} as ProgressSummary;

  for (const category of PROGRESS_CATEGORIES) {
    const bySurah = new Map<number, Map<number, ProgressStatus>>();
    const byTopic = new Map<string, TopicStatus>();

    for (const e of ordered) {
      if (e.category !== category) continue;
      if (e.surahNumber !== null && e.ayahFrom !== null && e.ayahTo !== null) {
        const ayat = bySurah.get(e.surahNumber) ?? new Map<number, ProgressStatus>();
        for (let a = e.ayahFrom; a <= e.ayahTo; a++) ayat.set(a, e.status);
        bySurah.set(e.surahNumber, ayat);
      }
      if (e.topic !== null) {
        const topic = normalizeTopic(e.topic);
        byTopic.set(topic.toLowerCase(), { topic, status: e.status, lastRecordedAt: e.recordedAt });
      }
    }

    const surahs = [...bySurah.entries()]
      .sort(([a], [b]) => a - b)
      .map(([surahNumber, ayat]) => ({
        surahNumber,
        name: surahName(surahNumber),
        completed: compressAyat([...ayat].filter(([, s]) => s === 'COMPLETED').map(([a]) => a)),
        inProgress: compressAyat([...ayat].filter(([, s]) => s === 'IN_PROGRESS').map(([a]) => a)),
      }));
    const topics = [...byTopic.values()].sort((a, b) => a.topic.localeCompare(b.topic));
    summary[category] = { surahs, topics };
  }
  return summary;
}

export function describeSummary(summary: ProgressSummary): Record<ProgressCategory, string[]> {
  const lines = {} as Record<ProgressCategory, string[]>;
  for (const category of PROGRESS_CATEGORIES) {
    const out: string[] = [];
    for (const s of summary[category].surahs) {
      if (s.completed.length > 0)
        out.push(`${s.name} ayat ${formatRanges(s.completed)}: completed`);
      if (s.inProgress.length > 0)
        out.push(`${s.name} ayat ${formatRanges(s.inProgress)}: in progress`);
    }
    for (const t of summary[category].topics) {
      out.push(`${t.topic}: ${t.status === 'COMPLETED' ? 'completed' : 'in progress'}`);
    }
    lines[category] = out;
  }
  return lines;
}

export function describeEntry(e: {
  surahNumber: number | null;
  ayahFrom: number | null;
  ayahTo: number | null;
  topic: string | null;
}): string {
  if (e.surahNumber !== null && e.ayahFrom !== null && e.ayahTo !== null) {
    return `${surahName(e.surahNumber)} ayat ${formatRanges([{ from: e.ayahFrom, to: e.ayahTo }])}`;
  }
  return e.topic ?? '';
}
