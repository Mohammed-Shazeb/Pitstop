import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'ui');
mkdirSync(root, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });

async function shot(name) {
  await page.screenshot({ path: join(root, `${name}.png`), fullPage: false });
}

await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' });
await page.evaluate(() => {
  localStorage.clear();
  sessionStorage.clear();
});
await page.reload({ waitUntil: 'networkidle' });
await page.getByRole('button', { name: 'Dispatch 3 agents' }).waitFor();
await shot('01-launcher');

await page.getByLabel('Delivery deadline').selectOption('Friday');
await shot('01b-deadline-friday');
await page.getByLabel('Delivery deadline').selectOption('Thursday');
await page.locator('#launcher-limit').fill('150');
await shot('01c-limit-150');
await page.locator('#launcher-limit').fill('100');

await page.getByRole('button', { name: 'Dispatch 3 agents' }).click();
await page.waitForTimeout(3500);
await shot('02-board-early');
await page.getByRole('button', { name: 'Take the wheel' }).first().waitFor({ timeout: 25000 });
await shot('03-alert');

await page.getByRole('button', { name: 'Take the wheel' }).first().click();
await page.getByRole('button', { name: 'Hand back to AI', exact: true }).waitFor();
await shot('04-takeover');
await page.getByRole('button', { name: /Express Courier Air/i }).click();
await shot('05-express');
await page.getByRole('button', { name: 'Hand back to AI', exact: true }).click();
await page.getByText('$198').first().waitFor({ timeout: 25000 });
await page.waitForTimeout(1500);
await shot('06-results-198');

await page.getByRole('button', { name: 'History' }).click();
await page.waitForTimeout(600);
await shot('07-history');
await page.getByRole('button', { name: /Replay/i }).first().click().catch(() => undefined);
await page.waitForTimeout(800);
await shot('08-replay');

await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'networkidle' });
await page.getByRole('button', { name: 'Dispatch 3 agents' }).click();
await page.getByRole('button', { name: 'Reject fee' }).waitFor({ timeout: 25000 });
await page.getByRole('button', { name: 'Reject fee' }).click();
await page.getByText('$310').first().waitFor({ timeout: 25000 });
await page.waitForTimeout(1500);
await shot('09-results-310');

await page.getByRole('button', { name: 'Settings' }).click();
await page.waitForTimeout(400);
await shot('10-settings');

await browser.close();
console.log('captured');
