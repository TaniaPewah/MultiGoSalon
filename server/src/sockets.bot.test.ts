import { mkdtempSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import express from 'express';
import { Server } from 'socket.io';
import { io as ioc, type Socket as ClientSocket } from 'socket.io-client';
import { afterEach, describe, expect, it } from 'vitest';
import type { ClientToServerEvents, GameState, ServerToClientEvents } from '@multigo/shared';
import { openStore } from './persist.js';
import { registerSockets } from './sockets.js';

type Client = ClientSocket<ServerToClientEvents, ClientToServerEvents>;

let closers: Array<() => Promise<void>> = [];
const clients: Client[] = [];

function boot() {
  const app = express();
  const httpServer = createServer(app);
  const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer);
  const store = openStore(path.join(mkdtempSync(path.join(tmpdir(), 'multigo-bot-')), 'salon.json'));
  app.get('/records', (_req, res) => {
    res.json(store.records());
  });
  registerSockets(io, { reconnectGraceMs: 60_000, store });
  const ready = new Promise<number>((resolve) => {
    httpServer.listen(0, '127.0.0.1', () => {
      const addr = httpServer.address();
      if (!addr || typeof addr === 'string') throw new Error('no port');
      resolve(addr.port);
    });
  });
  closers.push(
    () =>
      new Promise((resolve) => {
        io.close();
        httpServer.close(() => resolve());
      }),
  );
  return ready;
}

function connect(port: number): Client {
  const c = ioc(`http://127.0.0.1:${port}`, { transports: ['websocket'], forceNew: true, reconnection: false }) as Client;
  clients.push(c);
  return c;
}

async function join(c: Client, name: string, playerId: string) {
  await new Promise<void>((resolve) => {
    if (c.connected) resolve();
    else c.once('connect', () => resolve());
  });
  const ready = onceEvent(c, 'session:ready');
  c.emit('session:join', { name, character: 'sloth', playerId });
  return ready;
}

function onceEvent<E extends keyof ServerToClientEvents>(socket: Client, event: E) {
  return new Promise<Parameters<ServerToClientEvents[E]>[0]>((resolve) => {
    socket.once(event, (...args: unknown[]) => resolve(args[0] as Parameters<ServerToClientEvents[E]>[0]));
  });
}

const humanId = '11111111-1111-4111-8111-111111111111';

afterEach(async () => {
  for (const c of clients) c.close();
  clients.length = 0;
  for (const close of closers) await close();
  closers = [];
});

describe('a solo game against the bot', () => {
  it('answers every move instantly, keeps the board legal, and stays unrated', async () => {
    const port = await boot();
    const human = connect(port);
    await join(human, 'Solo', humanId);

    const started = onceEvent(human, 'game:start');
    human.emit('bot:start', { settings: { size: 9, timeControl: { mainTimeMs: 60_000, incrementMs: 5_000 } } });
    const game = (await started) as GameState;
    expect(game.players.white.name).toBe('Chameleon');
    expect(game.players.black.id).toBe(humanId);
    expect(game.turn).toBe('black');

    // One continuous listener from before the first stone: every human move is
    // followed by the bot's instant reply inside the same tick.
    const states: GameState[] = [];
    const errors: { code: string; message: string }[] = [];
    human.on('game:state', (state) => states.push(state));
    human.on('game:error', (err) => errors.push(err));

    human.emit('game:place', { gameId: game.id, x: 4, y: 4 });
    await expect
      .poll(() => states.at(-1)?.board.flat().filter((v) => v !== 0).length ?? 0)
      .toBeGreaterThanOrEqual(2); // the human's stone plus the bot's instant reply

    human.emit('game:place', { gameId: game.id, x: 2, y: 6 });
    await expect
      .poll(() => states.at(-1)?.board.flat().filter((v) => v !== 0).length ?? 0)
      .toBeGreaterThanOrEqual(4); // human x2, bot x2
    expect(errors).toEqual([]);

    // Resign ends the game; the bot side wins.
    const finish = onceEvent(human, 'game:state');
    human.emit('game:resign', { gameId: game.id });
    const final = (await finish) as GameState;
    expect(final.phase).toBe('finished');
    expect(final.result?.winner).toBe('white');

    // Unrated: no finished record is stored and the human's rating never moved.
    const records = (await fetch(`http://127.0.0.1:${port}/records`).then((r) => r.json())) as GameState[];
    expect(records).toEqual([]);
    const rejoin = await join(human, 'Solo', humanId);
    expect(rejoin.player.rating).toBe(1500);
  });

  it('evicts a queued player before their bot game, so matchmaking cannot pair the phantom', async () => {
    const port = await boot();
    const human = connect(port);
    const second = connect(port);
    await join(human, 'Solo', humanId);
    await join(second, 'Striker', '22222222-2222-4222-8222-222222222222');

    // The human queues, then switches to the bot.
    human.emit('queue:join', { size: 9, timeControl: { mainTimeMs: 60_000, incrementMs: 5_000 } });
    const started = onceEvent(human, 'game:start');
    human.emit('bot:start', { settings: { size: 9, timeControl: { mainTimeMs: 60_000, incrementMs: 5_000 } } });
    const game = (await started) as GameState;

    // The second arrival now queues: the human is gone from matchmaking, so no pairing game starts.
    await second.emit('queue:join', { size: 9, timeControl: { mainTimeMs: 60_000, incrementMs: 5_000 } });
    const queueStatus = await onceEvent(second, 'queue:status');
    expect(queueStatus).toMatchObject({ queued: true, waiting: 1 });
    // The human's bot game is the live one: moves work, nothing re-paired.
    const afterMove = onceEvent(human, 'game:state');
    human.emit('game:place', { gameId: game.id, x: 4, y: 4 });
    expect(((await afterMove) as GameState).turn).toBe('white');
  });

  it('binds the bot game to a free table and marks it live', async () => {
    const port = await boot();
    const human = connect(port);
    await join(human, 'Solo', humanId);
    const salon = onceEvent(human, 'salon:state');
    human.emit('bot:start', { settings: { size: 9, timeControl: { mainTimeMs: 60_000, incrementMs: 5_000 } } });
    expect((await salon).tables.some((t) => t.gameId)).toBe(true);
  });
});
