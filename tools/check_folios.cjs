// Exercise both layouts from an empty profile. Do not inject any discoveries or solutions.
'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const index = pathToFileURL(path.resolve(__dirname, '../index.html')).href;

async function play(browser, width, height) {
  const mobile = width < 640;
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: mobile, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('requestfailed', request => errors.push(request.url()));
  page.setDefaultTimeout(8500);
  const desk = page.locator('#folioDesk');
  const click = selector => page.locator(selector).click();
  const select = id => desk.locator('select').selectOption(id);
  const clearance = async expected => assert.equal(await page.textContent('#clearanceBadge'), expected);
  const clip = id => click('[data-folio-clip="' + id + '"]');
  const vote = id => click('[data-folio-vote="' + id + '"]');
  const shot = async name => {
    const overflow = await page.locator('#mailDesk, [data-desk-pane="slips"], .folio-paper, .folio-order')
      .evaluateAll(nodes => nodes.filter(n => n.clientWidth && n.scrollWidth > n.clientWidth + 1).map(n => n.className));
    assert.deepEqual(overflow, [], name + ' must fit the mailbox');
    if (process.env.SCREEN_DIR) await page.screenshot({ path: path.join(process.env.SCREEN_DIR, name + width + '.png') });
  };
  async function openDesk() {
    await click('#mailBtn');
    await click('#mailDesk [data-desk-tab="slips"]');
    await desk.waitFor();
  }
  async function collect(file, code, pos) {
    const paper = desk.locator('.folio-paper').nth(pos);
    const visit = paper.locator('[data-folio-visit="' + code + '"]');
    const marker = '#' + code + '.current [data-collect-paper="' + file + '"]';
    if (!(await visit.count())) {
      await paper.locator('summary').click();
      await paper.locator('[data-desk-search]').click();
      await click('[data-ws-hit="' + code + '"]');
      const lead = page.locator('#' + code + '.current [data-folio-guide]');
      await lead.waitFor();
      if (code === 'doc-009') {
        // Public editions have no clipping. The player can infer the missing page or use the fallback.
        assert.equal(await page.locator(marker).count(), 0);
        assert.match(await lead.innerText(), /少了一页/);
        if (mobile) {
          await openDesk();
          await select(file);
          await paper.locator('summary').click();
          await visit.click();
        } else {
          await lead.locator('.desk-action').click();
          const offset = page.locator('#doc-009 .manual-offset input');
          await offset.fill('2');
          await offset.press('Enter');
          await page.locator(marker).waitFor({state: 'attached'});
          await lead.locator('.desk-action').click();
        }
      } else {
        await lead.locator('.desk-action').click();
      }
    } else {
      if (!(await visit.isVisible())) await paper.locator('summary').click();
      await visit.click();
    }
    const located = await page.locator(marker).evaluate(el => {
      const rect = el.getBoundingClientRect();
      return rect.top > 45 && rect.bottom < innerHeight;
    });
    assert.ok(located, 'missed source ' + code);
    await click(marker);
    await desk.waitFor();
  }
  async function submit(ids, expected) {
    for (const id of ids) await clip(id);
    await click('[data-folio-check]');
    assert.match(await desk.innerText(), expected);
  }
  async function verifyArticle(query, work, evidence, offset = 0) {
    await click('#mailDesk [data-close-slips]');
    await click('#searchTrigger');
    await page.fill('#wsQuery', query);
    await click('#wsSubmit');
    await click('[data-ws-hit="' + work + '"]');
    if (offset) await click('#' + work + ' .offset-tab[data-offset-target="' + offset + '"]');
    const verify = page.locator('#' + work + ' [data-evidence="' + evidence + '"]:visible');
    await verify.waitFor();
    if (await verify.isEnabled()) await verify.click();
    await openDesk();
  }

  try {
    await page.goto(index);
    await page.evaluate(() => document.fonts.ready);
    await click('#start');
    await openDesk();
    assert.equal(await desk.locator('option').count(), 1);
    assert.doesNotMatch(await desk.innerText(), /门廊|灯站|宁|验收表/);
    await collect('cargo', 'leave', 0);
    await collect('cargo', 'empty', 1);
    await vote('five');
    await submit(['gate', 'ship', 'truck'], /八点船才离港/);
    await clearance('L1');
    await click('[data-folio-remove="1"]');
    await page.reload();
    await openDesk();
    assert.equal(await desk.locator('[data-folio-clip][aria-pressed="true"]').count(), 2);
    assert.equal(await desk.locator('[data-folio-vote="five"]').getAttribute('aria-pressed'), 'true');
    await shot('cargo');
    await submit(['match'], /你算到的是哪一道关/);
    await clearance('L1');
    await shot('ruling');
    await vote('none');
    await submit([], /第三百零一件/);
    await clearance('L2');
    await collect('cargo', 'scrap', 1);
    await submit(['sample', 'lining'], /扉页上的四个洞/);
    assert.match(await desk.innerText(), /0316 和 0317 都有效/);
    await shot('cargo-done');

    await select('name');
    await collect('name', 'will', 1);
    await collect('name', 'morning', 0);
    await submit(['withdraw', 'invite', 'reply'], /写下判断/);
    await vote('booked');
    await submit([], /私信发出时/);
    await vote('willing');
    await submit([], /要不要改回来/);
    await collect('name', 'clip', 1);
    await collect('name', 'fiftythird', 0);
    await submit(['front', 'notary', 'back'], /另一位也叫过这个名字/);
    await clip('notary');
    await submit(['chronology'], /复印两次/);
    await clearance('L2');
    await click('[data-folio-cases]');
    await page.locator('#evidenceWall').waitFor();
    await verifyArticle('TAP-HG-205604-K04', 'will', 'ev_109_outlier');
    await clearance('L3');

    await select('lamp');
    await collect('lamp', 'play', 0);
    await collect('lamp', 'leave', 1);
    await submit(['manual', 'thursday'], /前一天有人挂完灯/);
    await clip('thursday');
    await submit(['spark'], /被一栏吃掉的时间/);
    await collect('lamp', 'beacon', 1);
    await shot('lamp');
    await vote('child');
    await submit(['gap', 'off', 'call'], /话筒通了/);
    await clearance('L3');
    await clip('call');
    await submit(['on'], /空带/);
    await clearance('L4');

    await select('knot');
    await collect('knot', 'window', 0);
    await collect('knot', 'pocket', 1);
    await submit(['collar', 'inside'], /手写的一行/);
    await collect('knot', 'counter', 1);
    await collect('knot', 'doc-009', 0);
    await submit(['shift', 'delivery', 'tape'], /那时踏板有没有受力/);
    await clip('shift');
    await submit(['change'], /第三副筷子/);
    await shot('receipt');
    await click('[data-folio-sign="宁"]');
    await click('[data-folio-return]');
    assert.match(await desk.innerText(), /胶带下面/);
    await click('[data-folio-sign="宁"]');
    await click('[data-folio-return]');
    await click('[data-folio-mail]');
    assert.match(await page.innerText('#mailDetail'), /原样收了/);
    const save = await page.evaluate(() => EetoArchive.exportSave());
    const state = JSON.parse(save);
    assert.equal(state.endingReached, false, 'the folio must not answer the radio for the player');
    assert.equal(state.evidence.filter(key => key.startsWith('paper:')).length, 14);
    assert.equal(state.evidence.filter(key => key.startsWith('solved:')).length, 8);
    await page.goto(index + '?mode=read#leave');
    assert.equal(await page.locator('[data-collect-paper]').count(), 0);
    assert.equal(await desk.innerText(), '');
    await page.goto(index);
    await openDesk();
    assert.match(await desk.innerText(), /原件已归还/);
    await page.evaluate(() => EetoArchive.resetArgSave());
    assert.doesNotMatch(await desk.innerText(), /已归还|已收录|复印两次/);
    await page.evaluate(data => EetoArchive.importSave(data), save);
    assert.match(await desk.innerText(), /原件已归还/);
    await verifyArticle('EETO-012', 'doc-012', 'ev_radio_phase_3_2s', 1);
    await verifyArticle('EETO-011', 'doc-011', 'ev_phase_2056_backfill', 1);
    await click('#mailDesk [data-desk-tab="mail"]');
    await click('[data-mail-id="mail-l4-ready"]');
    await click('#mailDetail a[href="#doc-012"]');
    const dial = page.locator('#doc-012 .radio-slider:visible');
    await dial.press('End');
    for (let i = 0; i < 16; i++) await dial.press('ArrowLeft');
    await click('[data-climax-action="reserve"]:visible');
    await clearance('L0');
    await click('#doc-012 a[href="#unlisted-1081"]:visible');
    await click('[data-final-latch]');
    await click('[data-loop-action="send"]');
    assert.match(await page.innerText('.first-letter-loop'), /已寄回/);
    assert.deepEqual(errors, []);
    console.log(width + 'x' + height + ' 14 sources, 8 deductions, 3 judgments, receipt, quiet mode, save and L0 loop passed');
  } catch (error) {
    if (process.env.SCREEN_DIR) await page.screenshot({ path: path.join(process.env.SCREEN_DIR, 'failure' + width + '.png') });
    console.error(errors, await desk.innerText().catch(() => ''));
    throw error;
  } finally {
    await page.close();
  }
}

(async () => {
  const browser = await chromium.launch(process.env.CHROME_EXE
    ? { executablePath: process.env.CHROME_EXE } : { channel: 'chrome' });
  try {
    await play(browser, 1440, 900);
    await play(browser, 390, 844);
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
