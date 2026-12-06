import type { BoardSize, HandicapCount, Vertex } from '@multigo/shared';

/** The fixed komi White receives in a handicapped game (area scoring needs a tiebreak). */
export const HANDICAP_KOMI = 0.5;

/** The report's stone tables: a handicap of 2 to 9, per board size. 1 is not offered. */
const TABLES: Record<9 | 13 | 19, Partial<Record<2 | 3 | 4 | 5 | 6 | 7 | 8 | 9, Vertex[]>>> = {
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

/** Black's stones for a handicap game, in placement order; a copy, never the table. */
export function stones(size: BoardSize, handicap: Exclude<HandicapCount, 0>): Vertex[] {
  const table = TABLES[size]?.[handicap];
  if (!table) throw new Error(`No handicap table for ${size}x${size} handicap ${handicap}.`);
  return table.map(([x, y]) => [x, y]);
}

/** Even games keep the salon komi; a handicap gives White 0.5. */
export function komiFor(handicap: HandicapCount): number {
  return handicap >= 2 ? HANDICAP_KOMI : 7.5;
}
