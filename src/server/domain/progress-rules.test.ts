import { describe, it, expect } from 'vitest';
import {
  compressAyat,
  describeEntry,
  describeSummary,
  formatRanges,
  summarizeProgress,
  type SummaryEntry,
} from './progress-rules';

const entry = (o: Partial<SummaryEntry> = {}): SummaryEntry => ({
  category: 'QURAN_READING',
  surahNumber: 2,
  ayahFrom: 1,
  ayahTo: 5,
  topic: null,
  status: 'COMPLETED',
  recordedAt: new Date('2026-11-04T14:00:00Z'),
  ...o,
});

const later = new Date('2026-11-11T14:00:00Z');

describe('ayah ranges', () => {
  it('compresses ayat into sorted, merged ranges', () => {
    expect(compressAyat([5, 1, 2, 3, 7, 6, 3])).toEqual([
      { from: 1, to: 3 },
      { from: 5, to: 7 },
    ]);
    expect(compressAyat([])).toEqual([]);
  });

  it('formats ranges', () => {
    expect(
      formatRanges([
        { from: 1, to: 7 },
        { from: 12, to: 12 },
      ]),
    ).toBe('1-7, 12');
    expect(formatRanges([])).toBe('');
  });
});

describe('summarizeProgress', () => {
  it('unions completed ranges recorded in different classes', () => {
    const s = summarizeProgress([
      entry({ ayahFrom: 1, ayahTo: 5 }),
      entry({ ayahFrom: 6, ayahTo: 10, recordedAt: later }),
    ]);
    expect(s.QURAN_READING.surahs).toEqual([
      { surahNumber: 2, name: 'Al-Baqarah', completed: [{ from: 1, to: 10 }], inProgress: [] },
    ]);
  });

  it('keeps in-progress ayat separate from completed ayat', () => {
    const s = summarizeProgress([
      entry({ ayahFrom: 1, ayahTo: 10, status: 'IN_PROGRESS' }),
      entry({ ayahFrom: 1, ayahTo: 5, status: 'COMPLETED', recordedAt: later }),
    ]);
    expect(s.QURAN_READING.surahs[0]).toMatchObject({
      completed: [{ from: 1, to: 5 }],
      inProgress: [{ from: 6, to: 10 }],
    });
  });

  it('lets the latest teacher decision win per ayah, in either direction', () => {
    const reopened = summarizeProgress([
      entry({ ayahFrom: 1, ayahTo: 7, status: 'COMPLETED' }),
      entry({ ayahFrom: 1, ayahTo: 3, status: 'IN_PROGRESS', recordedAt: later }),
    ]);
    expect(reopened.QURAN_READING.surahs[0]).toMatchObject({
      completed: [{ from: 4, to: 7 }],
      inProgress: [{ from: 1, to: 3 }],
    });
  });

  it('does not depend on the order entries are passed in', () => {
    const a = entry({ ayahFrom: 1, ayahTo: 7, status: 'COMPLETED' });
    const b = entry({ ayahFrom: 1, ayahTo: 3, status: 'IN_PROGRESS', recordedAt: later });
    expect(summarizeProgress([b, a])).toEqual(summarizeProgress([a, b]));
  });

  it('keeps categories independent', () => {
    const s = summarizeProgress([
      entry({ category: 'QURAN_READING', surahNumber: 1, ayahFrom: 1, ayahTo: 7 }),
      entry({
        category: 'DUA_SURAH',
        surahNumber: 1,
        ayahFrom: 1,
        ayahTo: 7,
        status: 'IN_PROGRESS',
      }),
    ]);
    expect(s.QURAN_READING.surahs[0]).toMatchObject({
      completed: [{ from: 1, to: 7 }],
      inProgress: [],
    });
    expect(s.DUA_SURAH.surahs[0]).toMatchObject({
      completed: [],
      inProgress: [{ from: 1, to: 7 }],
    });
  });

  it('tracks topics case- and whitespace-insensitively, latest decision wins', () => {
    const s = summarizeProgress([
      entry({
        category: 'TAJWEED',
        surahNumber: null,
        ayahFrom: null,
        ayahTo: null,
        topic: 'Ikhfa',
        status: 'IN_PROGRESS',
      }),
      entry({
        category: 'TAJWEED',
        surahNumber: null,
        ayahFrom: null,
        ayahTo: null,
        topic: '  ikhfa ',
        status: 'COMPLETED',
        recordedAt: later,
      }),
      entry({
        category: 'TAJWEED',
        surahNumber: null,
        ayahFrom: null,
        ayahTo: null,
        topic: 'Idgham',
        status: 'IN_PROGRESS',
      }),
    ]);
    expect(s.TAJWEED.topics).toHaveLength(2);
    expect(s.TAJWEED.topics.map((t) => [t.topic, t.status])).toEqual([
      ['Idgham', 'IN_PROGRESS'],
      ['ikhfa', 'COMPLETED'],
    ]);
  });

  it('is empty when nothing was recorded', () => {
    const s = summarizeProgress([]);
    expect(s.QURAN_READING).toEqual({ surahs: [], topics: [] });
    expect(describeSummary(s)).toEqual({ QURAN_READING: [], TAJWEED: [], DUA_SURAH: [] });
  });
});

describe('describeSummary and describeEntry', () => {
  it('writes factual lines per category', () => {
    const summary = summarizeProgress([
      entry({ ayahFrom: 1, ayahTo: 10, status: 'IN_PROGRESS' }),
      entry({ ayahFrom: 1, ayahTo: 5, status: 'COMPLETED', recordedAt: later }),
      entry({
        category: 'DUA_SURAH',
        surahNumber: null,
        ayahFrom: null,
        ayahTo: null,
        topic: 'Dua before eating',
        status: 'COMPLETED',
      }),
    ]);
    expect(describeSummary(summary)).toEqual({
      QURAN_READING: ['Al-Baqarah ayat 1-5: completed', 'Al-Baqarah ayat 6-10: in progress'],
      TAJWEED: [],
      DUA_SURAH: ['Dua before eating: completed'],
    });
  });

  it('describes a single entry', () => {
    expect(describeEntry({ surahNumber: 1, ayahFrom: 1, ayahTo: 7, topic: null })).toBe(
      'Al-Fatihah ayat 1-7',
    );
    expect(describeEntry({ surahNumber: 112, ayahFrom: 3, ayahTo: 3, topic: null })).toBe(
      'Al-Ikhlas ayat 3',
    );
    expect(describeEntry({ surahNumber: null, ayahFrom: null, ayahTo: null, topic: 'Ikhfa' })).toBe(
      'Ikhfa',
    );
  });
});
