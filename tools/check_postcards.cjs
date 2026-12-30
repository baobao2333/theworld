// Exercise the optional correspondence in Chrome. Start through the article route, without any solved folios.
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const index = pathToFileURL(path.resolve(process.argv[2] || path.join(__dirname, '../index.html'))).href;

async function play(browser, width, height) {
  const mobile = width < 640;
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: mobile, reducedMotion: 'reduce', offline: true });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('requestfailed', r => errors.push(r.url().slice(0, 96)));
  page.setDefaultTimeout(8500);
  const click = s => page.locator(s).click();
  const sheet = page.locator('#postcardsPane');
  const print = key => click('[data-bridge-print="' + key + '"]');
  const change = (key, value) => click('#bridgeBody input[name="' + key + '"][value="' + value + '"] + span');
  const fill = (i, value) => page.fill('#bridgeBody [data-entry="' + i + '"]', value);
  const save = () => page.evaluate(() => EetoArchive.exportSave());
  const restore = data => page.evaluate(s => EetoArchive.importSave(s), data);
  const verify = async expected => {
    await click('#bridgeBody button[type="submit"]');
    assert.match(await page.innerText('#bridgeBody'), expected);
  };
  async function shot(name) {
    const overflowing = await page.locator('#mailDesk, #postcardsPane, .bridge-row, .bridge-inscription, .pc-face-back')
      .evaluateAll(nodes => nodes.filter(n => n.clientWidth && n.scrollWidth > n.clientWidth + 1).map(n => n.id || n.className));
    assert.deepEqual(overflowing, [], name);
    if (process.env.SCREEN_DIR) await page.screenshot({ path: path.join(process.env.SCREEN_DIR, name + width + '.png') });
  }
  async function find(term, code) {
    if (!await page.isVisible('#wsQuery')) await click('#searchTrigger');
    await page.fill('#wsQuery', term);
    await click('#wsSubmit');
    await click('[data-ws-hit="' + code + '"]');
    await page.waitForSelector('#' + code + '.current');
  }
  async function reopen() {
    await click('#mailBtn');
    if (mobile && await page.isVisible('[data-mail-back]')) await click('[data-mail-back]');
    await click('[data-mail-id="mail-bridge"]');
    await click('#mailDetail [data-open-postcards]');
  }
  try {
    await page.goto(index);
    await page.evaluate(() => document.fonts.ready);
    const fresh = await save();
    await find('雾崖那碗凉面', 'postcard');
    await click('[data-flip="postcard"]');
    assert.equal(await page.locator('.pc-face-back del').count(), 3);
    assert.equal(await page.isVisible('#postcard [data-open-postcards]'), false);
    await click('.pc-corner summary');
    assert.match(await page.innerText('.pc-corner'), /剩了大半碗/);
    await shot('bridge-original');
    await click('[data-flip="postcard"]');
    assert.equal(await page.isVisible('.pc-face-back'), false);
    await find('空船', 'empty');
    await click('#empty [data-evidence="ev_cargo_contradiction"]');
    await find('雾崖那碗凉面', 'postcard');
    await click('#postcard [data-open-postcards]');
    await sheet.waitFor();
    await page.waitForFunction(() => [...document.querySelectorAll('.bridge-view img')].every(img => img.naturalWidth > 800));
    await shot('bridge-start');
    await print('fog');
    await print('night');
    await shot('bridge-backs');
    await verify(/还有字条/);
    const rows = ['night', 'fog', 'night', 'aside', 'fog', 'night'];
    for (const [i, place] of rows.entries()) await change('row' + i, place);
    await verify(/几个圈/);
    await shot('bridge-retry');
    await click('.bridge-top [data-bridge-search]');
    assert.match(await page.innerText('#wsBack'), /回明信片/);
    await find('雾崖江大桥', 'rain');
    await click('#mailBtn');
    assert.equal(await sheet.locator('input:checked').count(), 6);
    await change('row0', 'aside');
    await verify(/歪背带/);
    await print('night');
    await fill(1, '宁');
    await change('hand', 'right');
    await fill(2, '70000');
    await fill(3, '10');
    await verify(/什么面/);
    await print('fog');
    await verify(/膝头/);
    await click('#mailDesk [data-close-slips]');
    await click('#mailBtn');
    assert.ok(await sheet.isVisible());
    await fill(1, '艾朵');
    await change('hand', 'left');
    await verify(/画了窗/);
    await shot('bridge-date');
    await fill(2, '１５，００２');
    await page.reload();
    await reopen();
    assert.equal(await sheet.locator('[data-entry="2"]').inputValue(), '１５，００２');
    await verify(/三次门/);
    await click('.bridge-top [data-bridge-search]');
    await page.fill('#wsQuery', '粗布');
    await click('#wsSubmit');
    assert.ok(await page.isVisible('[data-ws-hit="pocket"]'));
    await click('#wsBack');
    await click('.bridge-help summary');
    await click('[data-bridge-search="收信人的口袋"]');
    assert.ok(await page.isVisible('[data-ws-hit="pocket"]'));
    await click('#wsBack');
    await click('[data-desk-tab="slips"]');
    await click('#folioDesk [data-open-postcards]');
    assert.equal(await sheet.locator('[data-entry="1"]').inputValue(), '艾朵');
    await fill(3, '二十');
    await verify(/原样的复印件/);
    await verify(/选一张便条/);
    await shot('bridge-response');
    const before = await save();
    let plain;
    for (const [key, token] of [['bowl', '趁热'], ['plain', '第三页'], ['call', '来得正好']]) {
      if (key !== 'bowl') {
        await restore(before);
        if (await sheet.isHidden()) await reopen();
      }
      await change('extra', 'plain');
      await change('extra', key);
      await click('#bridgeBody button[type="submit"]');
      assert.match(await page.innerText('#mailDetail'), new RegExp(token));
      assert.equal(await page.locator('[data-mail-id="mail-bridge-back"]').count(), 1);
      if (key === 'plain') plain = await save();
      await shot('bridge-' + key);
      await click('#mailDetail [data-open-postcards]');
      assert.equal(await sheet.locator('.bridge-enclosures').count(), 0);
      await click('#bridgeBody button[type="submit"]');
      assert.match(await page.innerText('#mailDetail'), new RegExp(token));
      await click('#mailDesk [data-close-slips]');
    }
    const finish = await save();
    assert.equal(await page.textContent('#clearanceBadge'), 'L2');
    await restore(fresh);
    await page.goto(index + '?mode=read#postcard');
    await click('[data-flip="postcard"]');
    assert.ok(await page.isHidden('#mailBtn'));
    assert.ok(await page.isHidden('#postcard [data-open-postcards]'));
    await page.goto(index);
    await restore(finish);
    await reopen();
    await shot('bridge-complete');
    assert.equal(await sheet.locator('[data-bridge-print][aria-pressed="true"]').count(), 2);
    const fog = sheet.locator('[data-bridge-print="fog"] img');
    const zoom = (await fog.boundingBox()).width;
    await print('fog');
    assert.ok(zoom > (await fog.boundingBox()).width * 2);
    await print('fog');
    assert.match(await sheet.innerText(), /已经寄出/);
    await page.evaluate(s => EetoArchive.importSave(s, { merge: true }), plain);
    assert.match(await sheet.innerText(), /已经寄出 · 「礼拜一/);
    await click('#bridgeBody button[type="submit"]');
    assert.match(await page.innerText('#mailDetail'), /来得正好/);
    await click('#mailDetail [data-open-postcards]');
    await restore(fresh);
    assert.ok(await sheet.isHidden());
    assert.equal(await page.locator('[data-mail-id="mail-bridge"]').count(), 0);
    assert.deepEqual(errors, []);
    console.log(width + 'px postcard, two lookups, correction, draft, dates, three replies, quiet mode and save passed');
  } finally {
    await page.close();
  }
}

(async () => {
  const browser = await chromium.launch(process.env.CHROME_EXE ? { executablePath: process.env.CHROME_EXE } : { channel: 'chrome' });
  try {
    await play(browser, 1440, 900);
    await play(browser, 390, 844);
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
