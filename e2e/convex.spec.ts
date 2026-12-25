import { expect, test } from '@playwright/test';

test('launcher shows honest mode labels and judge scenarios', async ({ page }) => {
  const paid: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('anchorbrowser.io')) paid.push(request.url());
  });
  await page.goto('/');
  await expect(page.getByText('INTERACTIVE SIMULATION').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Thursday Rescue' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Strict CFO' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Friday Flexible' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Auto-Pass' })).toBeVisible();
  expect(paid).toEqual([]);
});

test('two tabs keep the launcher usable', async ({ browser }) => {
  const context = await browser.newContext();
  const tab1 = await context.newPage();
  const tab2 = await context.newPage();
  await tab1.goto('/');
  await tab2.goto('/');
  await tab1.getByRole('button', { name: 'Dispatch 3 agents' }).click();
  await expect(tab1.getByRole('button', { name: 'Take the wheel' }).first()).toBeVisible({ timeout: 20_000 });
  await tab1.getByRole('button', { name: 'Approve $118 shipping' }).click();
  await expect(tab1.getByText('$198').first()).toBeVisible({ timeout: 20_000 });
  await expect(tab2.getByRole('button', { name: 'Dispatch 3 agents' })).toBeVisible();
  const receipt = tab2.getByText(/Convex receipt synced/);
  if (await receipt.count()) {
    await expect(receipt.first()).toBeVisible();
  }
  await context.close();
});

test('keyboard approve works from the intervention state', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Dispatch 3 agents' }).click();
  await expect(page.getByRole('button', { name: 'Take the wheel' }).first()).toBeVisible({ timeout: 20_000 });
  await page.keyboard.press('a');
  await expect(page.getByText('$198').first()).toBeVisible({ timeout: 20_000 });
});

test('mobile launcher remains reachable', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Dispatch 3 agents' })).toBeVisible();
});
