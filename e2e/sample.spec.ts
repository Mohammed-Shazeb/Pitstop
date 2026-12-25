import { expect, test } from '@playwright/test';

test('sample launcher is labeled and settings open', async ({ page }) => {
  const paid: string[] = [];
  const consoleErrors: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('anchorbrowser.io')) paid.push(request.url());
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  await page.goto('/');
  await expect(page.getByText('INTERACTIVE SIMULATION').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Dispatch 3 agents' })).toBeVisible();
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByText('Shipping fee approval threshold')).toBeVisible();
  await page.keyboard.press('Escape').catch(() => undefined);
  expect(paid).toEqual([]);
  expect(consoleErrors).toEqual([]);
});

test('approval path reaches $198', async ({ page }) => {
  const paid: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('anchorbrowser.io')) paid.push(request.url());
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Dispatch 3 agents' }).click();
  await expect(page.getByRole('button', { name: 'Take the wheel' }).first()).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Take the wheel' }).first().click();
  await page.getByRole('button', { name: /Express Courier Air/i }).click();
  await page.getByRole('button', { name: 'Hand back to AI', exact: true }).click();
  await expect(page.getByText('$198').first()).toBeVisible({ timeout: 20_000 });
  expect(paid).toEqual([]);
});

test('rejection path reaches $310', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Dispatch 3 agents' }).click();
  await expect(page.getByRole('button', { name: 'Take the wheel' }).first()).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Reject fee' }).click();
  await expect(page.getByText('$310').first()).toBeVisible({ timeout: 20_000 });
});

test('dev harness stays available in local development', async ({ page }) => {
  await page.goto('/dev/handoff');
  await expect(page.getByText('PitStop development handoff harness')).toBeVisible();
  await expect(page.getByRole('button', { name: /Start live test|Retry live test/ })).toBeVisible();
});

test('changing fee limit and deadline is available before dispatch', async ({ page }) => {
  await page.goto('/');
  await page.locator('#launcher-limit').fill('150');
  await expect(page.getByText(/Auto-approves \$118 express/)).toBeVisible();
  await page.getByLabel('Delivery deadline').selectOption('Friday');
  await expect(page.getByLabel('Delivery deadline')).toHaveValue('Friday');
});
