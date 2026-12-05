import { describe, expect, it } from 'vitest';
import { tierStops } from '@multigo/shared';

describe('tierStops', () => {
  it('returns no stops for an empty path', () => {
    expect(tierStops([])).toEqual([]);
  });

  it('announces the tier of the first problem', () => {
    expect(tierStops([{ difficulty: 'intro' }])).toEqual([{ index: 0, tier: 'intro' }]);
  });

  it('keeps one stop per stretch of same-tier problems', () => {
    const stops = tierStops([
      { difficulty: 'intro' },
      { difficulty: 'intro' },
      { difficulty: 'easy' },
      { difficulty: 'easy' },
      { difficulty: 'hard' },
    ]);
    expect(stops).toEqual([
      { index: 0, tier: 'intro' },
      { index: 2, tier: 'easy' },
      { index: 4, tier: 'hard' },
    ]);
  });

  it('handles a tier change back to an earlier tier', () => {
    const stops = tierStops([{ difficulty: 'easy' }, { difficulty: 'intro' }]);
    expect(stops).toEqual([
      { index: 0, tier: 'easy' },
      { index: 1, tier: 'intro' },
    ]);
  });
});
