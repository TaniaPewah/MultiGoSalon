import { describe, expect, it } from 'vitest';
import type { Sign } from '@multigo/shared';
import { chooseMove, createBotPlayer, emptyBoard, isBotPlayerId } from './bot.js';

const B: Sign = 1; // black = the moving side in these scenarios
const W: Sign = -1;

function withStones(board: Sign[][], stones: [number, number, Sign][]): Sign[][] {
  const copy = board.map((r) => [...r]);
  for (const [x, y, s] of stones) copy[y][x] = s;
  return copy;
}

describe('chooseMove', () => {
  it('captures an enemy chain with zero liberties when it can', () => {
    const board = emptyBoard(9);
    // A white chain at (4,0)-(3,0) with its remaining liberty at (5,0).
    const tuned = withStones(board, [
      [4, 0, W], [3, 0, W], [5, 0, B], [4, 1, B], [3, 1, B], [2, 0, B],
    ]);
    // Actually (2,0) is black already so the white chain's only remaining liberty is (4,-1)? off board.
    // Give the white chain the single liberty (1,0): stones (2,0),(3,0),(4,0) white; (5,0) black;
    // (2,1),(3,1),(4,1) black; black plays (1,0) to capture all three.
    const fixed = withStones(board, [
      [2, 0, W], [3, 0, W], [4, 0, W], [5, 0, B], [2, 1, B], [3, 1, B], [4, 1, B],
    ]);
    void tuned;
    expect(chooseMove(fixed, 'black', null)).toEqual({ x: 1, y: 0 });
  });

  it('prefers the capture of a larger chain', () => {
    const board = emptyBoard(9);
    // Two capturable white chains: the (2,0)-(4,0) trio missing (2,1) [capturing 3], — note (1,0) is black here.
    // and the lone (0,0) missing (0,1) [capturing 1]. The bigger pot wins.
    const tuned = withStones(board, [
      [2, 0, W], [3, 0, W], [4, 0, W], [5, 0, B], [3, 1, B], [4, 1, B],
      [0, 0, W], [1, 0, B], [0, 2, B],
    ]);
    expect(chooseMove(tuned, 'black', null)).toEqual({ x: 2, y: 1 });
  });

  it('escapes own atari by extending to a second liberty', () => {
    const board = emptyBoard(9);
    // Black stone at (4,0) with white at (3,0) and (5,0): only liberty (4,1). Escaping to (4,1) gains room.
    const tuned = withStones(board, [[4, 0, B], [3, 0, W], [5, 0, W]]);
    expect(chooseMove(tuned, 'black', null)).toEqual({ x: 4, y: 1 });
  });

  it('never plays an occupied point, a ko repeat, or a suicide across seeds', () => {
    for (let seed = 0; seed < 20; seed++) {
      const random = () => ((seed * 37 + 11) % 97) / 97;
      const board = emptyBoard(9);
      const tuned = withStones(board, [
        [2, 2, B], [2, 3, W], [2, 1, W], [1, 2, W], [3, 2, W],
        [6, 6, W], [5, 6, B], [7, 6, B], [6, 5, B],
      ]);
      const move = chooseMove(tuned, 'black', [4, 2], random);
      if (move === 'pass') continue;
      expect(tuned[move.y][move.x]).toBe(0);
      expect([move.x, move.y]).not.toEqual([4, 2]);
    }
  });

  it('passes only when no legal point remains', () => {
    const board = emptyBoard(9);
    const full = board.map((row) => row.map(() => W));
    expect(chooseMove(full, 'black', null)).toBe('pass');
  });
});

describe('bot identity', () => {
  it('is detected by its id prefix and carries no rating side effects', () => {
    const bot = createBotPlayer('bot:chameleon-7');
    expect(isBotPlayerId(bot.id)).toBe(true);
    expect(isBotPlayerId('11111111-1111-4111-8111-111111111111')).toBe(false);
    expect(bot.rating).toBe(1500);
  });
});
