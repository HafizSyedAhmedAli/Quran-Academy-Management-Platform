import { describe, it, expect } from 'vitest';
import { SURAHS, surahByNumber } from './surahs';

describe('surah reference data', () => {
  it('has 114 surahs numbered 1..114 with positive ayah counts', () => {
    expect(SURAHS).toHaveLength(114);
    SURAHS.forEach((s, i) => {
      expect(s.number).toBe(i + 1);
      expect(s.ayahCount).toBeGreaterThan(0);
      expect(s.name.length).toBeGreaterThan(0);
    });
  });

  it('totals 6,236 ayat (standard Hafs numbering), which catches any typo in the counts', () => {
    expect(SURAHS.reduce((sum, s) => sum + s.ayahCount, 0)).toBe(6236);
  });

  it('matches well-known surahs', () => {
    expect(surahByNumber(1)).toMatchObject({ name: 'Al-Fatihah', ayahCount: 7 });
    expect(surahByNumber(2)).toMatchObject({ name: 'Al-Baqarah', ayahCount: 286 });
    expect(surahByNumber(36)).toMatchObject({ name: 'Ya-Sin', ayahCount: 83 });
    expect(surahByNumber(112)).toMatchObject({ name: 'Al-Ikhlas', ayahCount: 4 });
    expect(surahByNumber(114)).toMatchObject({ name: 'An-Nas', ayahCount: 6 });
  });

  it('returns undefined for unknown numbers', () => {
    expect(surahByNumber(0)).toBeUndefined();
    expect(surahByNumber(115)).toBeUndefined();
  });
});
