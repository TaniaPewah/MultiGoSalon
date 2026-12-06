import { expect, test } from '@playwright/test';
import { clickPoint } from './helpers.ts';

/** Unique per test: a finished test's players linger in the disconnect grace and collide on equal names. */
const freshNames = () => {
  const tag = String(Date.now() % 1_000_000) + '-' + Math.floor(Math.random() * 1000);
  const tagA = Date.now() % 1_000_000;
  const tagB = 1_000 + (Date.now() % 100_000);
  return { a: `ChatA-${String(tagA % 1_000_000)}`, b: `ChatB-${tagB}`, quiet: `QuietFan-${String(new Date().getFullYear() % 100)}${String(Date.now() % 10_000)}` };
};

async function enter(page: import('@playwright/test').Page, name: string) {
  await page.goto('/');
  await page.getByTestId('name-input').fill(name);
  await page.getByTestId('character-sloth').click();
  await page.getByTestId('join-button').click();
  await expect(page.getByTestId('me-chip')).toContainText(name);
}

async function pairGame(a: import('@playwright/test').Page, b: import('@playwright/test').Page, nameA: string, nameB: string) {
  await enter(a, nameA);
  await enter(b, nameB);
  await expect(a.getByTestId(`sprite-${nameB}`)).toBeVisible();
  await a.getByTestId('find-game').click();
  await b.getByTestId('find-game').click();
  await expect(a.getByTestId('game-status')).toBeVisible();
}

test('a sent message reaches the opponent; empty input cannot send', async ({ page, browser }) => {
  const { a: nameA, b: nameB } = freshNames();
  const b = await (await browser.newContext()).newPage();
  await pairGame(page, b, nameA, nameB);

  // Empty text sends nothing: the input is trimmed, and no line appears.
  await page.getByTestId('chat-input').fill('   ');
  await page.getByTestId('chat-input').press('Enter');
  await expect(page.locator('.game__chatlog')).toContainText('No messages yet');

  await page.getByTestId('chat-input').fill('Good luck!');
  await page.getByTestId('chat-input').press('Enter');
  await expect(page.locator('.game__chatlog')).toContainText('Good luck!');
  await expect(b.locator('.game__chatlog')).toContainText('Good luck!');
  await expect(b.locator('.game__chatlog li.mine')).toHaveCount(0);
  await expect(page.locator('.game__chatlog li.mine')).toHaveCount(1);
  await b.close();
});

test('a spectator reads the chat and cannot write', async ({ page, browser }) => {
  const { a: nameA, b: nameB, quiet } = freshNames();
  const b = await (await browser.newContext()).newPage();
  const watcher = await (await browser.newContext()).newPage();
  await pairGame(page, b, nameA, nameB);

  // Walking to the table where our pair sits joins their live game as a spectator.
  await enter(watcher, quiet);
  // The occupied seat's name span carries table-id testids: find our seat, click its table.
  await expect(watcher.locator('.seat__name', { hasText: nameA }).first()).toBeVisible({ timeout: 20_000 });
  const seatNameTestId = (await watcher.locator('.seat__name', { hasText: nameA }).first().getAttribute('data-testid')) ?? '';
  const tableId = seatNameTestId.replace('seat-name-', '').replace(/-\d+$/, '');
  await watcher.getByTestId(`table-${tableId}`).click();
  await expect(watcher.locator('.game__chat')).toBeVisible({ timeout: 30_000 });
  await expect(watcher.getByTestId('chat-input')).toBeDisabled();
  await watcher.close();
  await b.close();
});
