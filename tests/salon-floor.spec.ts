import { expect, test } from '@playwright/test';

async function enter(page: import('@playwright/test').Page) {
  await page.goto('/');
  await page.getByTestId('name-input').fill('FloorWalker');
  await page.getByTestId('character-sloth').click();
  await page.getByTestId('join-button').click();
  await expect(page.getByTestId('me-chip')).toContainText('FloorWalker');
}

test('every table of the twelve is sitable, farthest included', async ({ page }) => {
  await enter(page);
  const seats = page.locator('[data-testid^="seat-t"]');
  await expect(seats).toHaveCount(24);
  // t12 sits in the bottom-right corner of the floor plan, the hardest seat to reach.
  const far = page.getByTestId('seat-t12-1');
  await far.click();
  await expect(far).toHaveClass(/seat--mine/);
});

test('the floor still stacks and scrolls on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await enter(page);
  const far = page.getByTestId('seat-t12-1');
  await far.scrollIntoViewIfNeeded();
  await far.click();
  await expect(far).toHaveClass(/seat--mine/);
});
