import { expect, test } from '@playwright/test';
import { clickPoint } from './helpers.ts';

async function enter(page: import('@playwright/test').Page, name: string) {
  await page.goto('/');
  await page.getByTestId('name-input').fill(name);
  await page.getByTestId('character-sloth').click();
  await page.getByTestId('join-button').click();
  await expect(page.getByTestId('me-chip')).toContainText(name);
}

test('Play the bot starts instantly and the bot answers every move', async ({ page }) => {
  await enter(page, `SoloBot-${String(Date.now() % 100_000)}`);
  await page.getByTestId('bot-start').click();
  await expect(page.getByTestId('game-status')).toBeVisible();
  await expect(page.locator('.game__meta')).toContainText('komi 7.5');

  await clickPoint(page, 4, 4, 9, false);
  await expect.poll(
    async () => (await page.locator('.stone, svg circle').count()) || 0,
    { timeout: 5_000 },
  ).toBeGreaterThanOrEqual(2);
  await page.screenshot({ path: 'docs/screenshots/bot-game.png' });
});
