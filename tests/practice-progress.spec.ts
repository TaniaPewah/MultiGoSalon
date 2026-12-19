import { expect, test } from '@playwright/test';
import { clickPoint } from './helpers.ts';

async function enter(page: import('@playwright/test').Page, name: string) {
  await page.goto('/');
  await page.getByTestId('name-input').fill(name);
  await page.getByTestId('character-sloth').click();
  await page.getByTestId('join-button').click();
  await expect(page.getByTestId('me-chip')).toContainText(name);
}

async function solveFirstCapture(page: import('@playwright/test').Page) {
  await page.getByTestId('practice-button').click();
  await page.getByTestId('problem-first-capture').click();
  await clickPoint(page, 4, 5, 9, false);
  await expect(page.getByTestId('problem-first-capture')).toHaveClass(/path__node--solved/);
}

/** After the reload the view may already be practice (auto-resume); open it if not. */
async function openPracticePathIfClosed(page: import('@playwright/test').Page) {
  await expect
    .poll(async () => (await page.locator('.path').count()) + (await page.getByTestId('practice-button').count()))
    .toBeGreaterThan(0);
  if ((await page.locator('.path').count()) === 0) {
    await page.getByTestId('practice-button').click();
  }
}

test('a solved node stays filled after a reload of the same player', async ({ page }) => {
  await enter(page, 'ProgressKeeper');
  await solveFirstCapture(page);

  await page.reload();
  await openPracticePathIfClosed(page);
  await expect(page.getByTestId('problem-first-capture')).toHaveClass(/path__node--solved/);
});

test('a different player id starts with an empty path', async ({ page }) => {
  const context = await page.context().browser()!.newContext();
  const other = await context.newPage();
  await enter(other, 'FreshVisitor');
  await other.getByTestId('practice-button').click();
  await expect(other.getByTestId('problem-first-capture')).not.toHaveClass(/path__node--solved/);
  await context.close();
});
