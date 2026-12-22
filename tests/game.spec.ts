import { test, expect } from '@playwright/test';
test('Two Keys loads cleanly', async ({ page }) => {
  const errs: string[] = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto('/');
  await page.waitForFunction(() => (window as unknown as { __TWO_KEYS__?: { state: string } }).__TWO_KEYS__?.state === 'MENU', { timeout: 12_000 });
  const box = await page.locator('canvas').boundingBox();
  await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height * 0.58);
  await page.waitForFunction(() => (window as unknown as { __TWO_KEYS__?: { state: string } }).__TWO_KEYS__?.state === 'PLAYING');
  expect(errs).toEqual([]);
});
