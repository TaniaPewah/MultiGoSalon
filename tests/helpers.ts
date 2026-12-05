import type { Page } from '@playwright/test';

/** Turns a board intersection into a click position on the rendered board. */
export async function clickPoint(page: Page, x: number, y: number, size: number, flipped: boolean) {
  const board = page.getByTestId('go-board');
  const box = await board.boundingBox();
  if (!box) throw new Error('board has no box');
  const margin = 0.7;
  const extent = size - 1 + margin * 2;
  const dx = flipped ? size - 1 - x : x;
  const dy = flipped ? size - 1 - y : y;
  await board.click({
    position: {
      x: ((dx + margin) / extent) * box.width,
      y: ((dy + margin) / extent) * box.height,
    },
  });
}
