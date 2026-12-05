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

const click = (x: number, y: number) => ({ x, y });

function onceEvent<E extends keyof ServerToClientEvents>(
  socket: Client,
  event: E,
): Promise<Parameters<ServerToClientEvents[E]>[0]> {
  return new Promise((resolve) => {
    socket.once(event, (...args: unknown[]) => resolve(args[0] as Parameters<ServerToClientEvents[E]>[0]));
  });
}

let closers: Array<() => Promise<void>> = [];

function boot(file: string) {
  const app = express();
  const httpServer = createServer(app);
  const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer);
  const store = openStore(file);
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
  const c = ioc(`http://127.0.0.1:${port}`, {
    transports: ['websocket'],
    forceNew: true,
    reconnection: false,
  }) as Client;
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

afterEach(async () => {
  for (const close of closers) await close();
  closers = [];
});

describe('practice path progress persists per player', () => {
  it('survives a server restart for the same player id, and stays private to it', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'multigo-progress-'));
    const file = path.join(dir, 'salon.json');
    const walkerId = '55555555-5555-4555-8555-555555555555';
    const otherId = '66666666-6666-4666-8666-666666666666';

    // First visit: solve the first capture problem.
    const port = await boot(file);
    const walker = connect(port);
    await join(walker, 'Walker', walkerId);
    walker.emit('practice:start', { problemId: 'first-capture' });
    await onceEvent(walker, 'practice:state');
    walker.emit('practice:move', click(4, 5));
    const solved = await onceEvent(walker, 'practice:state');
    expect(solved.status).toBe('solved');

    // Restart the whole server, then ask for the path with the same id.
    const restarted = await boot(file);
    const again = connect(restarted);
    await join(again, 'Walker', walkerId);
    const list = onceEvent(again, 'practice:list');
    again.emit('practice:list');
    expect((await list).solvedProblemIds).toEqual(['first-capture']);

    // A different id never sees it.
    const other = connect(restarted);
    await join(other, 'Other', otherId);
    const otherList = onceEvent(other, 'practice:list');
    other.emit('practice:list');
    expect((await otherList).solvedProblemIds).toEqual([]);
  });

  it('unions solved ids without duplicates', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'multigo-merge-'));
    const store = openStore(path.join(dir, 'salon.json'));
    store.mergeProgress('p1', ['a', 'b']);
    const merged = store.mergeProgress('p1', ['b', 'c']);
    expect(merged).toEqual(['a', 'b', 'c']);
    // A fresh handle reads the merged set back.
    const reopened = openStore(path.join(dir, 'salon.json'));
    expect(reopened.progressFor('p1')).toEqual(['a', 'b', 'c']);
    expect(store.progressFor('p2')).toEqual([]);
  });
});
