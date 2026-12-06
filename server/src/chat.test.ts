import { describe, expect, it } from 'vitest';
import { ChatLog } from './chat.js';

const sender = { playerId: 'p1', name: 'Aki' };

describe('ChatLog', () => {
  it('rejects empty and whitespace-only text', () => {
    const chat = new ChatLog();
    expect(chat.append('g1', sender, '   ')).toMatchObject({ ok: false, error: { code: 'chat-empty' } });
    expect(chat.log('g1')).toEqual([]);
  });

  it('rejects text beyond 200 characters after trimming', () => {
    const chat = new ChatLog();
    const ok = chat.append('g1', sender, '  ' + 'a'.repeat(200) + '  ');
    expect(ok).toMatchObject({ ok: true });
    const tooLong = chat.append('g1', sender, 'a'.repeat(201));
    expect(tooLong).toMatchObject({ ok: false, error: { code: 'chat-too-long' } });
  });

  it('keeps the last 50 lines and evicts the oldest', () => {
    const chat = new ChatLog();
    for (let i = 1; i <= 60; i++) {
      expect(chat.append('g1', sender, `m${i}`)).toMatchObject({ ok: true });
    }
    const log = chat.log('g1');
    expect(log).toHaveLength(50);
    expect(log[0].text).toBe('m11');
    expect(log[49].text).toBe('m60');
  });

  it('keeps logs per game and drops a game with the game itself', () => {
    const chat = new ChatLog();
    chat.append('g1', sender, 'hello');
    chat.append('g2', sender, 'other game');
    chat.drop('g1');
    expect(chat.log('g1')).toEqual([]);
    expect(chat.log('g2')).toHaveLength(1);
  });

  it('the stored log is a copy, not the live array', () => {
    const chat = new ChatLog();
    chat.append('g1', sender, 'hello');
    const log = chat.log('g1');
    log.push({ playerId: 'x', name: 'x', text: 'mutated', at: 0 });
    expect(chat.log('g1')).toHaveLength(1);
  });
});
