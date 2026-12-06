import { STARTING_RATING, ratingToRank, type Color, type PlayerInfo, type Sign, type Vertex } from '@multigo/shared';

/** Bot players live under this id prefix so rating paths can skip them. */
export const BOT_ID_PREFIX = 'bot:';

export function isBotPlayerId(id: string): boolean {
  return id.startsWith(BOT_ID_PREFIX);
}

export function createBotPlayer(id: string): PlayerInfo {
  return { id, name: 'Chameleon', character: 'jellyfish', rating: STARTING_RATING, rank: ratingToRank(STARTING_RATING) };
}

export function emptyBoard(size: number): Sign[][] {
  return Array.from({ length: size }, () => Array.from({ length: size }, () => 0 as Sign));
}

type Point = { x: number; y: number };
type Move = Point | 'pass';

const opponentSign = (sign: Sign): Sign => (sign === 1 ? -1 : 1);

/** The chain of same-sign stones through (x,y) and the set of its liberties. */
function chainAt(board: Sign[][], x: number, y: number, sign: Sign): { stones: Point[]; liberties: Set<string> } {
  const size = board.length;
  const stones: Point[] = [];
  const liberties = new Set<string>();
  const seen = new Set<string>([`${x},${y}`]);
  const stack: Point[] = [{ x, y }];
  while (stack.length) {
    const p = stack.pop()!;
    stones.push(p);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = p.x + dx;
      const ny = p.y + dy;
      if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
      const cell = board[ny][nx];
      if (cell === 0) liberties.add(`${nx},${ny}`);
      else if (cell === sign && !seen.has(`${nx},${ny}`)) {
        seen.add(`${nx},${ny}`);
        stack.push({ x: nx, y: ny });
      }
    }
  }
  return { stones, liberties };
}

interface Legality {
  legal: boolean;
  captures: Point[];
}

/** Placing own at (x,y): occupied, ko, and suicide are rejected; captures are reported. */
function placeOn(board: Sign[][], x: number, y: number, own: Sign, koPoint: Vertex | null): Legality {
  const size = board.length;
  if (x < 0 || y < 0 || x >= size || y >= size) return { legal: false, captures: [] };
  if (board[y][x] !== 0) return { legal: false, captures: [] };
  if (koPoint && koPoint[0] === x && koPoint[1] === y) return { legal: false, captures: [] };
  const trial = board.map((row) => [...row]);
  trial[y][x] = own;
  const opp = opponentSign(own);
  const captures: Point[] = [];
  const seen = new Set<string>();
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    const nx = x + dx;
    const ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
    if (trial[ny][nx] !== opp || seen.has(`${nx},${ny}`)) continue;
    const chain = chainAt(trial, nx, ny, opp);
    for (const stone of chain.stones) seen.add(`${stone.x},${stone.y}`);
    if (chain.liberties.size === 0) captures.push(...chain.stones);
  }
  if (captures.length === 0) {
    const ownChain = chainAt(trial, x, y, own);
    if (ownChain.liberties.size === 0) return { legal: false, captures: [] };
  }
  return { legal: true, captures };
}

function starPoints(size: number): Point[] {
  if (size === 9) return [[2, 2], [6, 2], [4, 4], [2, 6], [6, 6]].map(([x, y]) => ({ x, y }));
  if (size === 13) return [[3, 3], [7, 3], [9, 3], [3, 7], [9, 7], [3, 9], [9, 9], [6, 6]].map(([x, y]) => ({ x, y }));
  if (size === 19) return [3, 9, 15].flatMap((y) => [3, 9, 15].map((x) => ({ x, y })));
  return [];
}

function pick<T>(list: T[], random: () => number): T {
  return list[Math.floor(random() * list.length)];
}

/**
 * The bot's whole strategy: capture when possible, else escape an own atari, else a
 * light move near the action (half near a stone, half near a star point), else pass.
 * Deterministic under an injected `random`.
 */
export function chooseMove(board: Sign[][], color: Color, koPoint: Vertex | null, random: () => number = Math.random): Move {
  const size = board.length;
  const own: Sign = color === 'black' ? 1 : -1;
  const opp = opponentSign(own);

  let bestCapture: { move: Point; count: number } | null = null;
  const escapes: Point[] = [];
  const nearStones: Point[] = [];
  const empties: Point[] = [];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (board[y][x] !== 0) continue;
      const point = { x, y };
      empties.push(point);
      const res = placeOn(board, x, y, own, koPoint);
      if (!res.legal) continue;
      if (res.captures.length > 0 && (!bestCapture || res.captures.length > bestCapture.count)) {
        bestCapture = { move: point, count: res.captures.length };
      }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
        if (board[ny][nx] === opp) {
          nearStones.push(point);
          break;
        }
      }
    }
  }

  if (bestCapture) return bestCapture.move;

  // Own chains in atari: the chain's last liberty that buys a second liberty is an escape.
  const visited = new Set<string>();
  for (const point of empties) {
    // empties are walked later; chains are found from stones instead.
    void point;
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (board[y][x] !== own || visited.has(`${x},${y}`)) continue;
      const chain = chainAt(board, x, y, own);
      for (const s of chain.stones) visited.add(`${s.x},${s.y}`);
      if (chain.liberties.size !== 1) continue;
      const [lx, ly] = [...chain.liberties][0].split(',').map(Number);
      const res = placeOn(board, lx, ly, own, koPoint);
      if (res.legal) {
        const trial = board.map((row) => [...row]);
        trial[ly][lx] = own;
        if (chainAt(trial, lx, ly, own).liberties.size >= 2) escapes.push({ x: lx, y: ly });
      }
    }
  }
  if (escapes.length > 0) return pick(escapes, random);

  const nearAction = nearStones.filter((p) => placeOn(board, p.x, p.y, own, koPoint).legal);
  if (nearAction.length > 0 && random() < 0.5) return pick(nearAction, random);
  const stars = starPoints(size).filter((p) => placeOn(board, p.x, p.y, own, koPoint).legal);
  if (stars.length > 0 && random() >= 0.5) return pick(stars, random);
  const anywhere = empties.filter((p) => placeOn(board, p.x, p.y, own, koPoint).legal);
  if (anywhere.length > 0) return pick(anywhere, random);
  return 'pass';
}
