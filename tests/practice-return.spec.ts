import { expect, test } from '@playwright/test';
import { clickPoint } from './helpers.ts';

async function enter(page: import('@playwright/test').Page) {
  await page.goto('/');
  await page.getByTestId('name-input').fill('PathWalker');
  await page.getByTestId('character-sloth').click();
  await page.getByTestId('join-button').click();
  await expect(page.getByTestId('me-chip')).toContainText('PathWalker');
  await page.getByTestId('practice-button').click();
  await page.getByTestId('problem-first-capture').click();
}

test('solving returns the player to the path, next node standing', async ({ page }) => {
  await enter(page);
  await clickPoint(page, 4, 5, 9, false);

  await expect(page.getByTestId('practice-solved-return')).toContainText('Correct!');
  // The board and its controls leave the screen entirely.
  await expect(page.getByTestId('go-board')).toHaveCount(0);
  await expect(page.getByTestId('practice-next')).toHaveCount(0);
  // The solved node is filled; the character stands on the next (active) node.
  await expect(page.getByTestId('problem-first-capture')).toHaveClass(/path__node--solved/);
  const standing = page.getByTestId('problem-capture-two');
  await expect(standing).toHaveClass(/problem--active/);
  await expect(standing).toBeVisible();
});

test('at 390 by 844 the return adds no horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await enter(page);
  await clickPoint(page, 4, 5, 9, false);
  await expect(page.getByTestId('practice-solved-return')).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
