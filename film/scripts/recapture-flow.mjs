import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ui = join(root, 'assets', 'ui');
mkdirSync(ui, { recursive: true });
mkdirSync(join(root, '.hyperframes'), { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
const boxes = {};

async function box(name, locator) {
  const el = locator.first();
  await el.waitFor({ timeout: 25000 });
  boxes[name] = await el.boundingBox();
}

function pick(text, keys) {
  return Object.fromEntries(keys.map((k) => [k, text.includes(k)]));
}

const keys = [
  'INTERACTIVE SIMULATION',
  '$100',
  '$118',
  '$18',
  '$158',
  '$150',
  '$198',
  '$310',
  '$112',
  'Thursday',
  'Friday',
  'Approve $118',
  'Take the wheel',
  'Paperline total',
  'Potential savings',
  '$40.00',
  '50 units',
  'Reject fee',
];

await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' });
await page.evaluate(() => {
  localStorage.clear();
  sessionStorage.clear();
});
await page.reload({ waitUntil: 'networkidle' });
await page.getByRole('button', { name: 'Dispatch 3 agents' }).click();
await page.getByRole('button', { name: 'Take the wheel' }).first().waitFor({ timeout: 25000 });
await page.screenshot({ path: join(ui, '03-alert.png') });
await box('takeTheWheel', page.getByRole('button', { name: 'Take the wheel' }));
await box('approve118', page.getByRole('button', { name: 'Approve $118 shipping' }));
await box('rejectFee', page.getByRole('button', { name: 'Reject fee' }));
const alertText = await page.locator('body').innerText();

await page.getByRole('button', { name: 'Take the wheel' }).first().click();
await page.getByRole('button', { name: 'Hand back to AI', exact: true }).waitFor();
await page.screenshot({ path: join(ui, '04-takeover.png') });
await box('express', page.getByRole('button', { name: /Express Courier Air/i }));
await box('standard', page.getByRole('button', { name: /Standard Ground Freight/i }));
await box('handBack', page.getByRole('button', { name: 'Hand back to AI', exact: true }));
await box('confirmHandBack', page.getByRole('button', { name: /Confirm & hand back to AI/i }));
const takeoverText = await page.locator('body').innerText();

await page.getByRole('button', { name: /Standard Ground Freight/i }).click();
await page.waitForTimeout(400);
await page.screenshot({ path: join(ui, '04b-standard.png') });
const afterStandard = await page.locator('body').innerText();

await page.getByRole('button', { name: /Express Courier Air/i }).click();
await page.waitForTimeout(400);
await page.screenshot({ path: join(ui, '05-express.png') });
const afterExpress = await page.locator('body').innerText();

await page.getByRole('button', { name: 'Hand back to AI', exact: true }).click();
await page.getByText('$198').first().waitFor({ timeout: 25000 });
await page.waitForTimeout(1200);
await page.screenshot({ path: join(ui, '06-results-198.png') });
const results = await page.locator('body').innerText();

await page.getByRole('button', { name: 'History' }).click();
await page.waitForTimeout(500);
await page.screenshot({ path: join(ui, '07-history.png') });

await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'networkidle' });
await page.getByRole('button', { name: 'Dispatch 3 agents' }).click();
await page.getByRole('button', { name: 'Reject fee' }).waitFor({ timeout: 25000 });
await box('rejectFeeAgain', page.getByRole('button', { name: 'Reject fee' }));
await page.getByRole('button', { name: 'Reject fee' }).click();
await page.getByText('$310').first().waitFor({ timeout: 25000 });
await page.waitForTimeout(1200);
await page.screenshot({ path: join(ui, '09-results-310.png') });
const reject = await page.locator('body').innerText();

await page.getByRole('button', { name: 'Settings' }).click();
await page.waitForTimeout(400);
await page.screenshot({ path: join(ui, '10-settings.png') });
const settings = await page.locator('body').innerText();

const report = {
  boxes,
  alert: pick(alertText, keys),
  takeover: pick(takeoverText, keys),
  afterStandard: pick(afterStandard, keys),
  afterExpress: pick(afterExpress, keys),
  results: pick(results, keys),
  reject: pick(reject, keys),
  settings: pick(settings, keys),
};
writeFileSync(join(root, '.hyperframes', 'ui-text-check.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
await browser.close();
