import type { GameChatMessage } from '@multigo/shared';

/** Chat belongs to the live game room; the log dies with the game. */
export interface ChatSender {
  playerId: string;
  name: string;
}

export type ChatResult =
  | { ok: true; message: GameChatMessage }
  | { ok: false; error: { code: 'chat-empty' | 'chat-too-long'; message: string } };

const MAX_TEXT_CHARS = 200;
const MAX_LOG_LINES = 50;

/**
 * Keeps the last messages per live game. The server owns names: a sender's
 * display name always comes from its session, never from the client payload.
 */
export class ChatLog {
  private logs = new Map<string, GameChatMessage[]>();

  append(gameId: string, sender: ChatSender, rawText: string): ChatResult {
    const text = rawText.trim();
    if (!text) {
      return { ok: false, error: { code: 'chat-empty', message: 'Say something before sending.' } };
    }
    if (text.length > MAX_TEXT_CHARS) {
      return { ok: false, error: { code: 'chat-too-long', message: `Messages stay under ${MAX_TEXT_CHARS} characters.` } };
    }
    const log = this.logs.get(gameId) ?? [];
    const message: GameChatMessage = {
      playerId: sender.playerId,
      name: sender.name,
      text,
      at: Date.now(),
    };
    log.push(message);
    while (log.length > MAX_LOG_LINES) log.shift();
    this.logs.set(gameId, log);
    return { ok: true, message };
  }

  log(gameId: string): GameChatMessage[] {
    return [...(this.logs.get(gameId) ?? [])];
  }

  drop(gameId: string): void {
    this.logs.delete(gameId);
  }
}
