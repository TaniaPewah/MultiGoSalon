import { mkdtempSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import express from 'express';
import { Server } from 'socket.io';
import { io as ioc, type Socket as ClientSocket } from 'socket.io-client';
import { afterEach, describe, expect, it } from 'vitest';
import type { ClientToServerEvents, ServerToClientEvents } from '@multigo/shared';
import { openStore } from './persist.js';
import { registerSockets } from './sockets.js';

type Client = ClientSocket<ServerToClientEvents, ClientToServerEvents>;

let closers: Array<() => Promise<void>> = [];
const clients: Client[] = [];

function boot() {
  const app = express();
  const httpServer = createServer(app);
  const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer);
  const store = openStore(path.join(mkdtempSync(path.join(tmpdir(), 'multigo-handi-')), 'salon.json'));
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

afterEach(async () => {
  for (const c of clients) c.close();
  clients.length = 0;
  for (const close of closers) await close();
  closers = [];
});

describe('queue handicap games', () => {
  it('starts White with the report stones on the board and komi 0.5', async () => {
    const port = await boot();
    const a = connect(port);
    const b = connect(port);
    await join(a, 'Aki', '11111111-1111-4111-8111-111111111111');
    await join(b, 'Yuki', '22222222-2222-4222-8222-222222222222');

    const settings = { size: 9, timeControl: { mainTimeMs: 60_000, incrementMs: 5_000 }, handicap: 2 };
    a.emit('queue:join', settings);
    b.emit('queue:join', settings);
    const game = await onceEvent(a, 'game:start');
    expect(game.komi).toBe(0.5);
    expect(game.turn).toBe('white');
    const board = game.board;
    expect(board.flat().filter((s) => s === 1)).toHaveLength(2);
    expect(board[2][6]).toBe(1);
    expect(board[6][2]).toBe(1);
  });

  it('sanitizes an invalid handicap to an even game', async () => {
    const port = await boot();
    const a = connect(port);
    const b = connect(port);
    await join(a, 'Aki', '11111111-1111-4111-8111-111111111111');
    await join(b, 'Yuki', '22222222-2222-4222-8222-222222222222');
    // The queue game uses the first player's settings: a smuggled handicap 1 must sanitize to even.
    a.emit('queue:join', { size: 9, timeControl: { mainTimeMs: 60_000, incrementMs: 5_000 }, handicap: 1 });
    const game = (async () => {
      const promised = onceEvent(a, 'game:start');
      b.emit('queue:join', { size: 9, timeControl: { mainTimeMs: 60_000, incrementMs: 5_000 }, handicap: 2 });
      return promised;
    })();
    expect((await game).komi).toBe(7.5);
    expect(((await game).board.flat().filter((v) => v !== 0)).length).toBe(0);
  });
});
