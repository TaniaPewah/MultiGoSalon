import { expect, test } from '@playwright/test';

async function enter(page: import('@playwright/test').Page) {
  await page.goto('/');
  await page.getByTestId('name-input').fill('TierWalker');
  await page.getByTestId('character-sloth').click();
  await page.getByTestId('join-button').click();
  await expect(page.getByTestId('me-chip')).toContainText('TierWalker');
  await page.getByTestId('practice-button').click();
}

test('the path announces each difficulty stretch', async ({ page }) => {
  await enter(page);
  const banners = page.locator('.path__tier');
  const count = await banners.count();
  expect(count).toBeGreaterThanOrEqual(2);
  // A banner opens the trail and a later stretch gets its own.
  await expect(banners.first()).toContainText('meadow');
  await expect(banners.nth(1)).not.toContainText('meadow');
});

test('the banners fit a 390 wide screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await enter(page);
  await page.locator('.path__tier').first().scrollIntoViewIfNeeded();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  const boxes = await page.locator('.path__tier').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().right));
  for (const right of boxes.slice(0, 5)) expect(right).toBeLessThanOrEqual(391);
});
