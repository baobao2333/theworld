// Run with Node, Playwright and Chrome. Only the temporary browser context is modified.
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const index = pathToFileURL(path.resolve(__dirname, '../index.html')).href;

async function checkReader(browser, width, height) {
  const page = await browser.newPage({
    viewport: { width, height },
    hasTouch: width < 600,
    reducedMotion: 'reduce',
  });
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  page.on('requestfailed', req => errors.push(req.url()));
  page.setDefaultTimeout(8000);

  async function openFromSearch(query, code) {
    await page.click('#searchTrigger');
    await page.fill('#wsQuery', query);
    await page.click('#wsSubmit');
    await page.click('[data-ws-hit="' + code + '"]');
    await page.waitForSelector('#' + code + '.current');
  }

  async function leaveAt(y) {
    await page.evaluate(async top => {
      await document.fonts.ready;
      window.scrollTo({ top, behavior: 'instant' });
    }, y);
    await page.waitForFunction(target => Math.abs(window.scrollY - target) < 2, y);
    await page.click('#homeAnchor');
    await page.waitForSelector('#hub.current');
  }

  async function resume(hash, y) {
    await page.reload();
    assert.equal(await page.getAttribute('#start', 'href'), hash);
    await page.click('#start');
    await page.waitForFunction(([target, top]) =>
      location.hash === target && Math.abs(window.scrollY - top) < 2, [hash, y]);
    const [code, offset = '0'] = hash.slice(1).split('/offset/');
    assert.equal(await page.getAttribute('#' + code + '.current', 'data-active-offset'), offset);
  }

  await page.goto(index);
  const initial = await page.evaluate(() => EetoArchive.exportSave());
  await openFromSearch('空船', 'empty');
  await page.click('#empty [data-evidence="ev_cargo_contradiction"]');
  await openFromSearch('TAP-HG-205604-K04', 'will');
  await page.click('#will [data-evidence="ev_109_outlier"]');
  await openFromSearch('EETO-006', 'doc-006');
  await page.click('#doc-006 [data-aido-mode="raw"] .aido-try-btn');
  await page.click('#doc-006 .aido-withdraw-btn');
  await page.click('#doc-006 .offset-tab[data-offset-target="1"]');
  await leaveAt(1467);
  await resume('#doc-006/offset/1', 1467);

  await page.goto(index + '?mode=read#doc-004/offset/3');
  await leaveAt(380);
  await resume('#doc-004/offset/3', 380);
  await page.goto(index + '#hub');
  await resume('#doc-006/offset/1', 1467);

  // A lower-clearance import must neither expose the old revision nor reuse its scroll position.
  await page.click('#homeAnchor');
  await page.evaluate(save => EetoArchive.importSave(save), initial);
  await resume('#doc-006', 0);
  assert.deepEqual(errors, []);
  await page.close();
  console.log(width + 'x' + height + ' reader checks passed');
}

(async () => {
  const browser = await chromium.launch(process.env.CHROME_EXE
    ? { executablePath: process.env.CHROME_EXE } : { channel: 'chrome' });
  try {
    await checkReader(browser, 1440, 900);
    await checkReader(browser, 390, 844);
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
