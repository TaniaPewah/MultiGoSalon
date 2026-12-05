import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { Character, GameState, PlayerInfo } from '@multigo/shared';

/** Persisted per-player record: profile plus practice path progress. */
export interface PlayerRecord {
  name: string;
  character: Character;
  solvedProblemIds: string[];
}

export interface StoredRating {
  rating: number;
  rank: string;
}

export interface SalonStore {
  rating(playerId: string): StoredRating | undefined;
  /** Upserts the profile part of the player record, keeping existing progress. */
  recordPlayer(playerId: string, name: string, character: Character): void;
  progressFor(playerId: string): string[];
  mergeProgress(playerId: string, solvedProblemIds: string[]): string[];
  /** Writes a finished game and the players' new ratings. Ignores anything still in progress. */
  finish(state: GameState, updated: { black: PlayerInfo; white: PlayerInfo }): void;
  records(): GameState[];
}

interface FileShape {
  ratings: Record<string, StoredRating>;
  finished: GameState[];
  players: Record<string, PlayerRecord>;
}

export function openStore(file: string): SalonStore {
  const data = load(file);

  const save = () => {
    mkdirSync(path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    writeFileSync(tmp, JSON.stringify(data));
    renameSync(tmp, file);
  };

  return {
    rating(playerId) {
      return data.ratings[playerId];
    },
    recordPlayer(playerId, name, character) {
      const existing = data.players[playerId];
      data.players[playerId] = { name, character, solvedProblemIds: existing?.solvedProblemIds ?? [] };
      save();
    },
    progressFor(playerId) {
      return [...(data.players[playerId]?.solvedProblemIds ?? [])];
    },
    /** Unions the given ids into the record and returns the merged set. */
    mergeProgress(playerId, solvedProblemIds) {
      const record = data.players[playerId] ?? { name: '', character: 'sloth' as Character, solvedProblemIds: [] };
      const merged = [...new Set([...record.solvedProblemIds, ...solvedProblemIds])];
      data.players[playerId] = { ...record, solvedProblemIds: merged };
      save();
      return merged;
    },
    finish(state, updated) {
      if (state.phase !== 'finished') return;
      const record: GameState = {
        ...state,
        players: { black: updated.black, white: updated.white },
      };
      const existing = data.finished.findIndex((game) => game.id === record.id);
      if (existing >= 0) data.finished[existing] = record;
      else data.finished.push(record);
      data.ratings[updated.black.id] = { rating: updated.black.rating, rank: updated.black.rank };
      data.ratings[updated.white.id] = { rating: updated.white.rating, rank: updated.white.rank };
      save();
    },
    records() {
      return data.finished.map((game) => structuredClone(game));
    },
  };
}

function load(file: string): FileShape {
  try {
    const raw = JSON.parse(readFileSync(file, 'utf8')) as Partial<FileShape>;
    return {
      ratings: raw.ratings && typeof raw.ratings === 'object' ? raw.ratings : {},
      finished: Array.isArray(raw.finished) ? raw.finished : [],
      players: raw.players && typeof raw.players === 'object' ? raw.players : {},
    };
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return { ratings: {}, finished: [], players: {} };
    throw err;
  }
}
