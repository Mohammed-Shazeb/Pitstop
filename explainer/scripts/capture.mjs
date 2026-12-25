import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'public', 'captures');
mkdirSync(out, { recursive: true });

const base = process.env.PITSTOP_URL || 'http://localhost:4173/';
const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1920, height: 1080 },
  deviceScaleFactor: 2,
});

const boxes = {};

async function settle() {
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await page.waitForTimeout(500);
}

async function shot(name) {
  await settle();
  await page.screenshot({ path: join(out, `${name}.png`) });
}

async function box(name, locator) {
  const el = locator.first();
  await el.waitFor({ timeout: 30000 });
  const b = await el.boundingBox();
  boxes[name] = b;
}

function present(text, keys) {
  return Object.fromEntries(keys.map((k) => [k, text.includes(k)]));
}

const keys = [
  'INTERACTIVE SIMULATION',
  '$100',
  '$118',
  '$18',
  '$142',
  '$158',
  '$198',
  '$310',
  '$112',
  'Thursday',
  'Friday',
  'Take the wheel',
  'Approve $118',
  'Reject fee',
  'Hand back to AI',
  'Potential savings',
];

await page.goto(base, { waitUntil: 'networkidle' });
await page.evaluate(() => {
  localStorage.clear();
  sessionStorage.clear();
});
await page.reload({ waitUntil: 'networkidle' });
await settle();
await shot('01-launcher');

await page.getByRole('button', { name: 'Dispatch 3 agents' }).click();
await page.getByText('Northstar').first().waitFor({ timeout: 30000 });
await page.waitForTimeout(1800);
await shot('02-board');

await page.getByRole('button', { name: 'Take the wheel' }).first().waitFor({ timeout: 30000 });
await shot('03-approval');
await box('takeTheWheel', page.getByRole('button', { name: 'Take the wheel' }));
await box('approve118', page.getByRole('button', { name: 'Approve $118 shipping' }));
await box('rejectFee', page.getByRole('button', { name: 'Reject fee' }));
const approvalText = await page.locator('body').innerText();

await page.getByRole('button', { name: 'Take the wheel' }).first().click();
await page.getByRole('button', { name: 'Hand back to AI', exact: true }).waitFor();
await shot('04-takeover');
await box('express', page.getByRole('button', { name: /Express Courier Air/i }));
await box('standard', page.getByRole('button', { name: /Standard Ground Freight/i }));
await box('handBack', page.getByRole('button', { name: 'Hand back to AI', exact: true }));
await box('confirmHandBack', page.getByRole('button', { name: /Confirm & hand back to AI/i }));

await page.getByRole('button', { name: /Standard Ground Freight/i }).click();
await page.waitForTimeout(450);
await shot('05-standard');

await page.getByRole('button', { name: /Express Courier Air/i }).click();
await page.waitForTimeout(450);
await shot('06-express');
const expressText = await page.locator('body').innerText();

await page.getByRole('button', { name: /Confirm & hand back to AI/i }).click();
await page.getByText('$198').first().waitFor({ timeout: 30000 });
await page.waitForTimeout(900);
await shot('07-result-198');
const resultText = await page.locator('body').innerText();

await page.goto(base, { waitUntil: 'networkidle' });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'networkidle' });
await page.getByRole('button', { name: 'Dispatch 3 agents' }).click();
await page.getByRole('button', { name: 'Reject fee' }).waitFor({ timeout: 30000 });
await page.getByRole('button', { name: 'Reject fee' }).click();
await page.getByText('Potential savings').first().waitFor({ timeout: 30000 });
await page.waitForTimeout(900);
await shot('08-reject-310');
const rejectText = await page.locator('body').innerText();

await page.getByRole('button', { name: 'Settings' }).click();
await page.getByText('Shipping fee approval threshold').waitFor({ timeout: 15000 });
await shot('09-settings');
const settingsText = await page.locator('body').innerText();

const report = {
  base,
  boxes,
  approval: present(approvalText, keys),
  express: present(expressText, keys),
  result: present(resultText, keys),
  reject: present(rejectText, keys),
  settings: present(settingsText, keys),
};
writeFileSync(join(root, 'public', 'captures', 'report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
await browser.close();
