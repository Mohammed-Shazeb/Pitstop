import { expect, test, type Page } from '@playwright/test';

async function collectErrors(page: Page) {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (error) => pageErrors.push(error.message));
  return { consoleErrors, pageErrors };
}

async function backToLauncher(page: Page) {
  const dispatch = page.getByRole('button', { name: 'Dispatch 3 agents' });
  if (await dispatch.isVisible().catch(() => false)) return;

  const startNew = page.getByRole('button', { name: 'Start new mission' });
  if (await startNew.isVisible().catch(() => false)) {
    await startNew.click();
  } else {
    await page.getByRole('button', { name: 'Mission options' }).click();
    await page.getByRole('button', { name: 'Back to launcher' }).click();
  }
  await expect(dispatch).toBeVisible();
}

async function resetLauncher(page: Page) {
  await page.goto('/');
  await backToLauncher(page);
}

test('production launcher is clean and labeled honestly', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Dispatch 3 agents' })).toBeVisible();
  await expect(page.getByText('LOCAL FALLBACK').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Judge inspector' })).toBeVisible();
  expect(errors.consoleErrors).toEqual([]);
  expect(errors.pageErrors).toEqual([]);
});

test('production /dev/handoff serves the dashboard', async ({ page }) => {
  await page.goto('/dev/handoff');
  await expect(page.getByRole('button', { name: 'Dispatch 3 agents' })).toBeVisible();
  await expect(page.getByText('PitStop development handoff harness')).toHaveCount(0);
});

test('Thursday Rescue take-wheel path reaches $198', async ({ page }) => {
  await resetLauncher(page);
  await page.getByRole('button', { name: 'Thursday Rescue' }).click();
  await expect(page.getByText('NEEDS HUMAN').first()).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('NORTHSTAR INDUSTRIAL').first()).toBeVisible();
  await expect(page.getByText('WHOLESALE LIVE').first()).toBeVisible();
  await expect(page.getByText('Paperline').first()).toBeVisible();
  await page.getByRole('button', { name: 'Take the wheel' }).first().click();
  await expect(page.getByRole('button', { name: /Standard Ground Freight/i })).toBeEnabled();
  await page.getByRole('button', { name: /Standard Ground Freight/i }).click();
  await expect(page.getByText(/\$0\.00/).first()).toBeVisible();
  await page.getByRole('button', { name: /Express Courier Air/i }).click();
  await expect(page.getByText(/\$118\.00/).first()).toBeVisible();
  await page.getByRole('button', { name: 'Hand back to AI', exact: true }).click();
  await expect(page.getByText('$198').first()).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/\$112/).first()).toBeVisible();
  await expect(page.getByText(/36\.1%/).first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Copy decision JSON' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Copy decision Markdown' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Print PO review' })).toBeVisible();
});

test('reject fee path reaches $310 fallback', async ({ page }) => {
  await resetLauncher(page);
  await page.getByRole('button', { name: 'Dispatch 3 agents' }).click();
  await expect(page.getByRole('button', { name: 'Reject fee' })).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Reject fee' }).click();
  await expect(page.getByText('$310').first()).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('FALLBACK_SINGLE').first()).toBeVisible();
  await expect(page.getByText(/Potential savings: \$0\.00/).first()).toBeVisible();
});

test('judge scenarios Strict CFO, Friday Flexible, and Auto-Pass', async ({ page }) => {
  await resetLauncher(page);
  await page.getByRole('button', { name: 'Strict CFO' }).click();
  await expect(page.getByText('$50 shipping limit').first()).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('button', { name: 'Take the wheel' }).first()).toBeVisible({ timeout: 20_000 });

  await backToLauncher(page);
  await page.getByRole('button', { name: 'Friday Flexible' }).click();
  await expect(page.getByText('PLAN PREPARED · READY FOR REVIEW')).toBeVisible({ timeout: 25_000 });
  await expect(page.getByText('$142.00').first()).toBeVisible();
  await expect(page.getByText('Northstar').locator('visible=true').first()).toBeVisible();

  await backToLauncher(page);
  await page.getByRole('button', { name: 'Auto-Pass' }).click();
  await expect(page.getByText('$150 shipping limit').first()).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('PLAN PREPARED · READY FOR REVIEW')).toBeVisible({ timeout: 25_000 });
  await expect(page.getByText('$198').first()).toBeVisible();
  await expect(page.getByText('NEEDS HUMAN')).toHaveCount(0);
});

test('utilities: activity, history, replay, settings, inspector, keyboard', async ({ page }) => {
  await resetLauncher(page);
  await page.getByRole('button', { name: 'Judge inspector' }).click();
  await expect(page.getByText(/inspector/i).first()).toBeVisible();
  await page.getByRole('button', { name: 'Hide inspector' }).click();

  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByText('Shipping fee approval threshold')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByText('Shipping fee approval threshold')).toHaveCount(0);

  await page.getByRole('button', { name: 'Dispatch 3 agents' }).click();
  await page.keyboard.press('Space');
  await expect(page.getByRole('button', { name: 'Take the wheel' }).first()).toBeVisible({ timeout: 20_000 });
  await page.keyboard.press('t');
  await expect(page.getByRole('button', { name: 'Hand back to AI', exact: true })).toBeVisible();
  await page.getByRole('button', { name: /Express Courier Air/i }).click();
  await page.getByRole('button', { name: 'Hand back to AI', exact: true }).click();
  await expect(page.getByText('$198').first()).toBeVisible({ timeout: 20_000 });

  await page.getByRole('button', { name: 'Copy decision JSON' }).click();
  await page.getByRole('button', { name: 'Copy decision Markdown' }).click();

  await page.getByRole('button', { name: 'Activity' }).click();
  await expect(page.getByText(/Dispatched 3 browser agents|Human approval requested|express/i).first()).toBeVisible();
  await page.getByRole('button', { name: 'History' }).click();
  await expect(page.getByText('Mission History')).toBeVisible();
  await page.getByRole('button', { name: 'Replay' }).first().click();
  await expect(page.getByText(/FRAME 01/)).toBeVisible();
  await expect(page.getByText(/\/ 07|\/ 08|\/ 09|\/ 1/)).toBeVisible();
});

test('keyboard A and R resolve the intervention', async ({ page }) => {
  await resetLauncher(page);
  await page.getByRole('button', { name: 'Dispatch 3 agents' }).click();
  await expect(page.getByRole('button', { name: 'Take the wheel' }).first()).toBeVisible({ timeout: 20_000 });
  await page.keyboard.press('r');
  await expect(page.getByText('$310').first()).toBeVisible({ timeout: 20_000 });

  await page.getByRole('button', { name: 'Start new mission' }).click();
  await page.getByRole('button', { name: 'Dispatch 3 agents' }).click();
  await expect(page.getByRole('button', { name: 'Take the wheel' }).first()).toBeVisible({ timeout: 20_000 });
  await page.keyboard.press('a');
  await expect(page.getByText('$198').first()).toBeVisible({ timeout: 20_000 });
});

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
]) {
  test(`production launcher fits ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    const dispatch = page.getByRole('button', { name: 'Dispatch 3 agents' });
    await expect(dispatch).toBeVisible();
    await expect(page.getByText('LOCAL FALLBACK').locator('visible=true')).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    const box = await dispatch.boundingBox();
    expect(box).toBeTruthy();
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(viewport.width + 1);
    const settings = page.getByRole('button', { name: 'Settings' });
    const settingsBox = await settings.boundingBox();
    expect(settingsBox).toBeTruthy();
    expect((settingsBox?.x ?? 0) + (settingsBox?.width ?? 0)).toBeLessThanOrEqual(viewport.width + 1);
  });
}
