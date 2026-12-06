import { expect, test } from '@playwright/test';

async function enter(page: import('@playwright/test').Page, name: string) {
  await page.goto('/');
  await page.getByTestId('name-input').fill(name);
  await page.getByTestId('character-sloth').click();
  await page.getByTestId('join-button').click();
  await expect(page.getByTestId('me-chip')).toContainText(name);
}

test('Find game offers a handicap and White answers first at komi 0.5', async ({ page, browser }) => {
  const b = await (await browser.newContext()).newPage();
  const tag = Date.now() % 100_000;
  await enter(page, `HandiA-${String(tag).slice(-5)}`);
  await enter(b, `HandiB-${String(tag).slice(-5)}`);
  for (const p of [page, b]) {
    await p.getByTestId('size-select').selectOption('9');
    await p.getByTestId('handicap-select').selectOption('2');
  }
  await page.getByTestId('find-game').click();
  await b.getByTestId('find-game').click();
  await expect(page.getByTestId('game-status')).toBeVisible();
  // The settings owner is Black and receives the two stones; White moves first.
  await expect(page.locator('.game__meta')).toContainText('komi 0.5');
  await expect(b.getByTestId('game-status')).toContainText('Your move');
  await expect(page.getByTestId('game-status')).not.toContainText('Your move');
  await page.screenshot({ path: 'docs/screenshots/handicap-game-start.png' });
  await page.screenshot({ path: 'docs/screenshots/handicap-find-game.png' });
});
