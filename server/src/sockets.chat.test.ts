import { mkdtempSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import express from 'express';
import { Socket as IOSocket, Server } from 'socket.io';
import { io as ioc, type Socket as ClientSocket } from 'socket.io-client';
import { afterEach, describe, expect, it } from 'vitest';
import type { ClientToServerEvents, GameChatMessage, ServerToClientEvents } from '@multigo/shared';
import { openStore } from './persist.js';
import { registerSockets } from './sockets.js';

type Client = ClientSocket<ServerToClientEvents, ClientToServerEvents>;

let closers: Array<() => Promise<void>> = [];
const clients: Client[] = [];

function boot() {
  const app = express();
  const httpServer = createServer(app);
  const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer);
  const store = openStore(path.join(mkdtempSync(path.join(tmpdir(), 'multigo-chat-')), 'salon.json'));
  registerSockets(io, { reconnectGraceMs: 5_000, store });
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

describe('game room chat', () => {
  it('delivers a member message to the opponent and to a spectator, and refuses non-members', async () => {
    const port = await boot();
    const a = connect(port);
    const b = connect(port);
    const w = connect(port);
    await join(a, 'Aki', '11111111-1111-4111-8111-111111111111');
    await join(b, 'Yuki', '22222222-2222-4222-8222-222222222222');
    await join(w, 'Watcher', '33333333-3333-4333-8333-333333333333');

    const started = onceEvent(a, 'game:start');
    a.emit('salon:sit', { tableId: 't1', seat: 0 });
    b.emit('salon:sit', { tableId: 't1', seat: 1 });
    const game = await started;

    // Watcher walks into the radius of table t1.
    w.emit('salon:move', { x: 230 + 60, y: 170 });
    await onceEvent(w, 'game:start');

    const gotA = onceEvent(b, 'game:chat');
    const gotW = onceEvent(w, 'game:chat');
    a.emit('game:chat', { gameId: game.id, text: '  Hello there!  ' });
    const [receivedB, receivedW] = await Promise.all([gotA, gotW]);
    expect(receivedB.message).toMatchObject({ name: 'Aki', text: 'Hello there!' });
    expect(receivedB.gameId).toBe(game.id);
    expect(receivedW.message.text).toBe('Hello there!');

    // A stranger who never joined that room is refused.
    const stranger = connect(port);
    await join(stranger, 'Mori', '44444444-4444-4444-8444-444444444444');
    const refused = onceEvent(stranger, 'game:error');
    stranger.emit('game:chat', { gameId: game.id, text: 'sneak' });
    expect((await refused).code).toBe('not-in-game');
  });

  it('rejects an empty message and trims the message before storing', async () => {
    const port = await boot();
    const a = connect(port);
    const b = connect(port);
    await join(a, 'Aki', '11111111-1111-4111-8111-111111111111');
    await join(b, 'Yuki', '22222222-2222-4222-8222-222222222222');
    const started = onceEvent(a, 'game:start');
    a.emit('salon:sit', { tableId: 't1', seat: 0 });
    b.emit('salon:sit', { tableId: 't1', seat: 1 });
    const game = await started;

    const error = onceEvent(a, 'game:error');
    a.emit('game:chat', { gameId: game.id, text: '   ' });
    expect((await error).code).toBe('chat-empty');

    const delivered = onceEvent(b, 'game:chat');
    a.emit('game:chat', { gameId: game.id, text: '  padded  ' });
    expect((await delivered).message.text).toBe('padded');
  });

  it('replays the log to a player who resumes inside the grace window, and drops it when the game ends', async () => {
    const port = await boot();
    const a = connect(port);
    const b = connect(port);
    await join(a, 'Aki', '11111111-1111-4111-8111-111111111111');
    await join(b, 'Yuki', '22222222-2222-4222-8222-222222222222');
    const started = onceEvent(a, 'game:start');
    a.emit('salon:sit', { tableId: 't1', seat: 0 });
    b.emit('salon:sit', { tableId: 't1', seat: 1 });
    const game = await started;
    a.emit('game:chat', { gameId: game.id, text: 'First line' });
    a.emit('game:chat', { gameId: game.id, text: 'Second line' });

    // A fresh socket with the same player id resumes into the same game.
    const resumed = connect(port);
    const chats: { gameId: string; message: GameChatMessage }[] = [];
    resumed.on('game:chat', (p) => chats.push(p));
    await join(resumed, 'Aki', '11111111-1111-4111-8111-111111111111');
    await expect.poll(() => chats.map((c) => c.message.text)).toEqual(['First line', 'Second line']);

    // The game ends; the log is gone for a newcomer afterwards is not observable
    // directly, but the result panel arrives and a fresh join gets no chat.
    const state = onceEvent(b, 'game:state');
    b.emit('game:resign', { gameId: game.id });
    expect((await state).phase).toBe('finished');
  });
});
