import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const BASE = process.env.PITSTOP_BASE_URL || 'http://localhost:5173';
const OUT = path.resolve('baseline-screenshots');
const VIEWPORTS = [
  { name: '1440x900', width: 1440, height: 900 },
  { name: '1280x720', width: 1280, height: 720 },
  { name: '390x844', width: 390, height: 844 },
];

fs.mkdirSync(OUT, { recursive: true });

async function settle(page) {
  await page.waitForTimeout(700);
  await page.evaluate(() => document.fonts.ready);
}

async function shot(page, viewport, state) {
  const file = path.join(OUT, `${viewport.name}-${state}.png`);
  await page.screenshot({ path: file, fullPage: false });
  return file;
}

async function captureViewport(browser, viewport) {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    deviceScaleFactor: 1,
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  await page.addInitScript(() => {
    const fixed = new Date('2026-12-23T12:00:00.000Z').valueOf();
    Date.now = () => fixed;
  });
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await settle(page);
  await shot(page, viewport, 'launcher');

  await page.getByRole('button', { name: 'Settings & Approval Rules' }).click();
  await settle(page);
  await shot(page, viewport, 'settings');
  await page.locator('div.fixed.inset-0.z-50 button').first().click();
  await page.getByRole('heading', { name: 'Settings & Approval Rules' }).waitFor({ state: 'hidden' });

  await page.getByRole('button', { name: 'History' }).click();
  await settle(page);
  await shot(page, viewport, 'history');

  const replayBtn = page.getByRole('button', { name: /Replay/i }).first();
  if (await replayBtn.count()) {
    await replayBtn.click();
    await settle(page);
    await shot(page, viewport, 'replay');
  }

  await page.getByRole('button', { name: 'Missions' }).click();
  await page.getByRole('button', { name: 'Dispatch 3 agents' }).click();
  await page.getByText('Paperline').first().waitFor({ timeout: 15000 });
  await settle(page);
  await shot(page, viewport, 'three-browsers');

  await page.getByText('Shipping exceeds your approval limit.').waitFor({ timeout: 30000 });
  await settle(page);
  await shot(page, viewport, 'alert');

  await page.getByRole('button', { name: 'Take the wheel' }).first().click();
  await page.getByText('YOU ARE IN CONTROL').waitFor({ timeout: 10000 });
  await settle(page);
  await shot(page, viewport, 'takeover');

  await page.getByRole('button', { name: 'Hand back to AI', exact: true }).click();
  await settle(page);
  await shot(page, viewport, 'handback');

  await page.getByText(/Recommended split-order|split-order plan|\$198/i).first().waitFor({ timeout: 30000 });
  await settle(page);
  await shot(page, viewport, 'recommendation');

  await context.close();
}

const browser = await chromium.launch();
try {
  for (const viewport of VIEWPORTS) {
    await captureViewport(browser, viewport);
    console.log(`captured ${viewport.name}`);
  }
} finally {
  await browser.close();
}
