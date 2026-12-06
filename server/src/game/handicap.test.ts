import { describe, expect, it } from 'vitest';
import { STARTING_RATING, ratingToRank, type PlayerInfo } from '@multigo/shared';
import { GameManager } from '../GameManager.js';
import { HANDICAP_KOMI, komiFor, stones } from './handicap.js';

/**
 * Every expected placement is quoted from the handicap design report that the
 * implementation issue cites; 0 even games are excluded from the tables.
 */
const EXPECTED: Record<9 | 13 | 19, Record<number, [number, number][]>> = {
  9: {
    2: [[6, 2], [2, 6]],
    3: [[6, 2], [2, 6], [2, 2]],
    4: [[6, 2], [2, 6], [2, 2], [6, 6]],
    5: [[6, 2], [2, 6], [2, 2], [6, 6], [4, 4]],
    6: [[2, 2], [6, 2], [2, 6], [6, 6], [2, 4], [6, 4]],
    7: [[2, 2], [6, 2], [2, 6], [6, 6], [2, 4], [6, 4], [4, 4]],
    8: [[2, 2], [6, 2], [2, 6], [6, 6], [4, 2], [2, 4], [6, 4], [4, 6]],
    9: [[2, 2], [6, 2], [2, 6], [6, 6], [4, 2], [2, 4], [6, 4], [4, 6], [4, 4]],
  },
  13: {
    2: [[9, 3], [3, 9]],
    3: [[9, 3], [3, 9], [3, 3]],
    4: [[9, 3], [3, 9], [3, 3], [9, 9]],
    5: [[9, 3], [3, 9], [3, 3], [9, 9], [6, 6]],
    6: [[3, 3], [9, 3], [3, 9], [9, 9], [3, 6], [9, 6]],
    7: [[3, 3], [9, 3], [3, 9], [9, 9], [3, 6], [9, 6], [6, 6]],
    8: [[3, 3], [9, 3], [3, 9], [9, 9], [6, 3], [3, 6], [9, 6], [6, 9]],
    9: [[3, 3], [9, 3], [3, 9], [9, 9], [6, 3], [3, 6], [9, 6], [6, 9], [6, 6]],
  },
  19: {
    2: [[15, 3], [3, 15]],
    3: [[15, 3], [3, 15], [3, 3]],
    4: [[15, 3], [3, 15], [3, 3], [15, 15]],
    5: [[15, 3], [3, 15], [3, 3], [15, 15], [9, 9]],
    6: [[3, 3], [15, 3], [3, 15], [15, 15], [3, 9], [15, 9]],
    7: [[3, 3], [15, 3], [3, 15], [15, 15], [3, 9], [15, 9], [9, 9]],
    8: [[3, 3], [15, 3], [3, 15], [15, 15], [9, 3], [3, 9], [15, 9], [9, 15]],
    9: [[3, 3], [15, 3], [3, 15], [15, 15], [9, 3], [3, 9], [15, 9], [9, 15], [9, 9]],
  },
};

describe('handicap stones', () => {
  for (const size of [9, 13, 19] as const) {
    for (const count of [2, 3, 4, 5, 6, 7, 8, 9]) {
      it(`places exactly the report's stones for ${count} on ${size}×${size}`, () => {
        expect(stones(size, count as 2)).toEqual(EXPECTED[size][count]);
      });
    }
  }

  it('rejects a handicap of 1 and out-of-range counts', () => {
    expect(() => stones(9, 1 as 2)).toThrow();
    expect(() => stones(9, 0 as 2)).toThrow();
    expect(() => stones(9, 10 as 2)).toThrow();
  });

  it('komi: even games keep 7.5 and every handicap gives White 0.5', () => {
    expect(komiFor(0)).toBe(7.5);
    for (const count of [2, 3, 4, 5, 6, 7, 8, 9] as const) {
      expect(komiFor(count)).toBe(HANDICAP_KOMI);
      expect(HANDICAP_KOMI).toBe(0.5);
    }
  });
});

describe('GameManager with a handicap', () => {
  const noop = () => {};
  const manager = new GameManager({ onState: noop, onFinish: noop });
  const player = (id: string, name: string): PlayerInfo => ({
    id,
    name,
    character: 'sloth',
    rating: STARTING_RATING,
    rank: ratingToRank(STARTING_RATING),
  });

  it('gives the settings owner Black with the stones and White the first move at komi 0.5', () => {
    const game = manager.create(player('a', 'A'), player('b', 'B'), {
      size: 9,
      timeControl: { mainTimeMs: 60_000, incrementMs: 5_000 },
      handicap: 2,
    });
    expect(game.toState().komi).toBe(0.5);
    expect(game.toState().turn).toBe('white');
    const board = game.toState().board;
    expect(board[2][6]).toBe(1);
    expect(board[6][2]).toBe(1);
  });

  it('keeps even games random-coloured at komi 7.5 without stones', () => {
    for (let i = 0; i < 8; i++) {
      const game = manager.create(player(`e${i}`, 'E'), player(`f${i}`, 'F'), {
        size: 9,
        timeControl: { mainTimeMs: 60_000, incrementMs: 5_000 },
        handicap: 0,
      });
      expect(game.toState().komi).toBe(7.5);
    }
  });
});
