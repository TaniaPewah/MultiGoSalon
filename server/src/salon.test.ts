import { describe, expect, it } from 'vitest';
import { STARTING_RATING, ratingToRank, TIME_CONTROL_PRESETS, type PlayerInfo } from '@multigo/shared';
import { SALON_HEIGHT, SALON_WIDTH, Salon, SPECTATE_RADIUS } from './salon.js';

function player(id: string, name: string): PlayerInfo {
  return { id, name, character: 'sloth', rating: STARTING_RATING, rank: ratingToRank(STARTING_RATING) };
}

describe('salon floor', () => {
  const salon = new Salon();

  it('places 12 tables with unique ids, unique positions, and full bounds inside the salon', () => {
    expect(salon.tables).toHaveLength(12);
    expect(new Set(salon.tables.map((t) => t.id)).size).toBe(12);
    expect(new Set(salon.tables.map((t) => `${t.x},${t.y}`)).size).toBe(12);
    for (const t of salon.tables) {
      expect(t.x).toBeGreaterThanOrEqual(24);
      expect(t.x).toBeLessThanOrEqual(SALON_WIDTH - 24);
      expect(t.y).toBeGreaterThanOrEqual(24);
      expect(t.y).toBeLessThanOrEqual(SALON_HEIGHT - 24);
    }
  });

  it('keeps every pair of tables farther apart than the spectate radius reaches', () => {
    for (let a = 0; a < salon.tables.length; a++) {
      for (let b = a + 1; b < salon.tables.length; b++) {
        const dx = salon.tables[a].x - salon.tables[b].x;
        const dy = salon.tables[a].y - salon.tables[b].y;
        expect(Math.hypot(dx, dy)).toBeGreaterThan(SPECTATE_RADIUS * 2);
      }
    }
  });

  it('covers every board size and time preset, and keeps the original four settings', () => {
    const settings = new Set(salon.tables.map((t) => `${t.settings.size}|${t.settings.timeControl.mainTimeMs}`));
    const sizes = [9, 13, 19];
    const clocks = TIME_CONTROL_PRESETS.map((p) => p.control.mainTimeMs);
    expect(settings.size).toBe(sizes.length * clocks.length);
    for (const size of sizes) {
      for (const clock of clocks) {
        expect(settings.has(`${size}|${clock}`)).toBe(true);
      }
    }
    const labels = new Set(salon.tables.map((t) => t.label));
    for (const label of ['9×9 · Blitz', '9×9 · Normal', '13×13 · Normal', '19×19 · Long']) {
      expect(labels.has(label)).toBe(true);
    }
  });
});

describe('salon spectate proximity', () => {
  it('finds a live table within the radius and ignores empty ones', () => {
    const salon = new Salon();
    const t1 = salon.tables[0];
    expect(salon.liveTableNear(t1.x, t1.y)).toBeNull();
    salon.bindGame(t1.id, 'g1');
    expect(salon.liveTableNear(t1.x, t1.y)?.id).toBe(t1.id);
    expect(salon.liveTableNear(t1.x + SPECTATE_RADIUS, t1.y)?.id).toBe(t1.id);
    expect(salon.liveTableNear(t1.x + SPECTATE_RADIUS + 1, t1.y)).toBeNull();
  });

  it('nudges a watcher south of the table, outside the radius', () => {
    const salon = new Salon();
    salon.join(player('a', 'Ada'));
    const t1 = salon.tables[0];
    salon.bindGame(t1.id, 'g1');
    const moved = salon.nudgeAway('a', t1);
    expect(moved).not.toBeNull();
    expect(salon.liveTableNear(moved!.x, moved!.y)).toBeNull();
    expect(moved!.y).toBeGreaterThan(t1.y);
  });
});
