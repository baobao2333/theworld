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
  async function clip(id) {
    const rows = desk.locator('.folio-clip, [data-folio-vote]');
    const geometry = () => rows.evaluateAll(els => els.map(el => [el.offsetTop, el.offsetHeight]));
    const before = await geometry();
    await click('[data-folio-clip="' + id + '"]');
    assert.deepEqual(await geometry(), before, 'selecting ' + id + ' moved a different line');
  }
  const vote = id => click('[data-folio-vote="' + id + '"]');
  const shot = async name => {
    const overflow = await page.locator('#mailDesk, #mailDetail, .keycard, [data-desk-pane="slips"], .folio-paper, .folio-ruling p, .folio-order')
      .evaluateAll(nodes => nodes.filter(n => n.clientWidth && n.scrollWidth > n.clientWidth + 1)
        .map(n => [n.id || n.className || n.dataset.deskPane || n.parentElement.className, n.scrollWidth, n.clientWidth]));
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
    const lookups = {
      morning: ['2056.04', '验收', '代订权', '会议室'],
      fiftythird: ['站台', '底稿'],
      beacon: ['33418', '灯站', '近港', '短波'],
      pocket: ['我还想听'],
      counter: ['40353.03', '柜台', '铅笔', 'EVD-001R-NOTE'],
      'doc-009': ['门廊', '未决调查', '盲区', '领结', '脚印', '足压', '赤足', '光脚']
    };
    if (!(await visit.count())) {
      if (code === 'scrap') {
        await paper.locator('[data-folio-find]:visible').click();
        await page.fill('#wsQuery', '临时货运箱');
        await page.press('#wsQuery', 'Enter');
        await page.waitForSelector('#wsArchiveFeedback summary');
        await click('#wsBack');
        await click('#mailDesk [data-close-slips]');
        await click('#searchTrigger');
        assert.ok(await page.isVisible('#wsRandom'), 'a closed investigation must not take over ordinary search');
        await click('button[data-close-ws]');
        await openDesk();
        await paper.locator('[data-folio-find]:visible').click();
        await page.fill('#wsQuery', '样裙');
        await page.press('#wsQuery', 'Enter');
      } else if (lookups[code]) {
        await paper.locator('[data-folio-find]:visible').click();
        for (const term of lookups[code]) {
          await page.fill('#wsQuery', term);
          await page.waitForSelector('#wsArchiveFeedback [data-search-more]');
          assert.doesNotMatch(await page.innerText('#wsCount'), /点亮 0/);
          if (term === '33418') await shot('lookup');
        }
        if (code === 'morning' && mobile) {
          await page.fill('#wsQuery', '2056');
          await page.press('#wsQuery', 'Enter');
          const complete = '#wsArchiveFeedback [data-desk-search="2056.04 验收记录"]';
          await page.waitForSelector(complete);
          assert.equal(await page.locator('[data-ws-hit="morning"]').count(), 0);
          await shot('lookup-year');
          await click(complete);
        } else await page.press('#wsQuery', 'Enter');
      } else {
        await paper.locator('summary').click();
        await paper.locator('[data-desk-search]').click();
      }
      if (code === 'doc-009') await shot('lookup-long');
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
    if (code === 'morning' || code === 'will') {
      const context = await page.locator(marker).evaluate(el => el.previousElementSibling.textContent);
      assert.match(context, code === 'morning' ? /手指离开屏幕才三秒/ : /距退订/);
    }
    if (code === 'clip' && mobile) {
      const visits = page.locator('#clip .prose table').filter({ hasText: '到馆次序与时间' });
      const dates = visits.locator('tbody td:first-child');
      assert.equal(await dates.count(), 6);
      assert.deepEqual(await page.locator('#clip .prose table').evaluateAll(els =>
        els.map(el => getComputedStyle(el).display)), ['block', 'block', 'table', 'table']);
      assert.ok(await dates.evaluateAll(els => els.every(el =>
        el.clientHeight < parseFloat(getComputedStyle(el).lineHeight) * 1.5 && el.scrollWidth <= el.clientWidth + 1)));
      await dates.nth(1).evaluate(el => el.scrollIntoView({block: 'center', behavior: 'instant'}));
      await shot('clip-log');
    }
    if (code === 'beacon') {
      const time = page.locator('#beacon td code').filter({hasText: '23:59:43'}).first();
      assert.equal(await time.evaluate(el => el.getClientRects().length), 1, 'keep time on one line');
      const fax = page.locator('#beacon .artifact-pre').first();
      assert.ok(await fax.evaluate(el => el.scrollWidth <= el.clientWidth + 1), 'clipped fax');
      await shot('beacon-table');
      await fax.evaluate(el => el.scrollIntoView({block: 'center', behavior:'instant'}));
      await shot('fax');
      assert.ok(await page.isVisible('#beacon .th-bg'), 'keep the station illustration');
      assert.equal(await page.locator('#beacon .lb-trigger[data-full*="harbor_boat"]').count(), 0,
        'the 2031 cargo notes do not belong in the station log');
    }
    if (code === 'doc-009') {
      const times = page.locator('#doc-009 [data-offset-pane="2"] td:first-child code');
      assert.equal(await times.count(), 4);
      assert.ok(await times.evaluateAll(els => els.every(el => el.getClientRects().length === 1)));
      await shot('porch');
    }
    if (code === 'pocket' || code === 'fiftythird') {
      const end = '#' + code + '.current [data-folio-end="' + file + '"]';
      await page.locator(end).evaluate(el => el.scrollIntoView({block: 'center', behavior:'instant'}));
      await shot('end-' + code);
      await click(end);
    } else {
      await click(marker);
    }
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
  // Read the bridge letter before the transfer on a phone and after it on desktop.
  async function sendPrints() {
    await select('cargo');
    await click('#folioDesk [data-open-postcards]');
    for (const [i, v] of ['aside', 'fog', 'night', 'aside', 'fog', 'night'].entries()) {
      await click('#bridgeBody input[name="row' + i + '"][value="' + v + '"] + span');
    }
    const submit = '#bridgeBody [type="submit"]';
    await click(submit);
    await click('[data-bridge-print="fog"]');
    await page.fill('[data-entry="1"]', '艾朵');
    await click('#bridgeBody input[value="left"] + span');
    await page.fill('[data-entry="2"]', '15002');
    await page.fill('[data-entry="3"]', '20');
    await click(submit);
    await click('#bridgeBody input[value="plain"] + span');
    await click(submit);
    assert.match(await page.innerText('#mailDetail'), /最底下那块/);
  }
  async function checkKeyCard() {
    const card = page.locator('#mailDetail .keycard');
    const input = i => card.locator('input').nth(i);
    async function write(i, value) {
      await input(i).click();
      await page.keyboard.insertText(value);
      assert.equal(await input(i).inputValue(), value, 'writing one field must not replace the form');
      assert.ok(await input(i).evaluate(el => document.activeElement === el), 'lost focus inside a draft');
    }
    const lookup = async (term, code) => {
      await click('[data-key-search]');
      await page.fill('#wsQuery', term);
      await click('#wsSubmit');
      await click('[data-ws-hit="' + code + '"]');
      await page.locator('#' + code + '.current').waitFor();
      await click('#mailBtn');
      await card.waitFor();
    };
    await select('name');
    await click('[data-folio-mail="mail-keys"]');
    await shot('keycard');
    await click('[data-key-search]');
    await click('#wsBack');
    await card.waitFor();
    await lookup('第三个铜钩', 'bai-notes');
    await write(0, '闻笙');
    await write(1, '北榆夜航的后门');
    await lookup('黄铜钥匙', 'delay');
    assert.equal(await input(0).inputValue(), '闻笙');
    await input(2).fill('二楼阁楼木门');
    await input(3).fill('第一段');
    await input(4).fill(mobile ? '扣子罐' : '装着扣子的罐子');
    await card.locator('[type="submit"]').click();
    assert.match(await card.innerText(), /段号/);
    assert.equal(await card.locator('[data-sleeve]').count(), 0);
    await page.reload();
    await click('#mailBtn');
    await click('[data-mail-id="mail-keys"]');
    assert.equal(await input(3).inputValue(), '第一段');
    await input(3).fill(mobile ? '第二段' : '２');
    await input(1).fill('不是后门');
    await card.locator('[type="submit"]').click();
    assert.match(await card.innerText(), /立秋那天/);
    await input(1).fill('后门');
    await input(5).fill('公证书');
    await card.locator('[type="submit"]').click();
    assert.match(await card.innerText(), /公证员喊/);
    await input(5).fill(mobile ? '船契' : '船舶买卖合同');
    await input(4).press('Enter');
    await card.locator('[data-sleeve]').first().waitFor();
    await shot('sleeve');
    const [key, reply] = width <= 360 ? ['machine', /踏板/] : mobile ? ['jar', /指甲/] : ['answer', /松了口气/];
    await click('[data-sleeve="' + key + '"]');
    assert.match(await page.innerText('#mailDetail'), reply);
    await shot('reply');
    if (mobile) await click('[data-mail-back]');
    await click('[data-mail-id="mail-keys"]');
    assert.equal(await card.locator('[data-sleeve]').count(), 0);
    await click('[data-read-sleeve]');
    assert.match(await page.innerText('#mailDetail'), reply);
    await click('[data-enclosed-mail="mail-breakfast"]');
    await lookup(mobile ? '鲜肉馄饨' : '左满舵', 'nextstop');
    await write(0, '乔岑');
    await write(1, '小满');
    await click('#mailDesk [data-close-slips]');
    await click('#mailBtn');
    await card.waitFor();
    assert.equal(await input(1).inputValue(), '小满', 'return to the letter after reading a cross-reference');
    await lookup('H-113', 'chart');
    assert.equal(await input(1).inputValue(), '小满');
    await input(2).fill('乔岑');
    await input(3).fill('乔小满');
    await input(4).fill('「饼单包。」');
    await card.locator('[type="submit"]').click();
    assert.match(await card.innerText(), /十二号那份/);
    await shot('breakfast');
    await input(2).fill('宁');
    await input(2).press('Enter');
    assert.match(await page.innerText('#mailDetail'), /背了一路/);
    await shot('note');
    if (mobile) await click('[data-mail-back]');
    await click('[data-mail-id="mail-breakfast"]');
    await click('[data-enclosed-mail="mail-breakfast-back"]');
    assert.match(await page.innerText('#mailDetail'), /今早有饼/);
    await click('#mailDesk [data-desk-tab="slips"]');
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
    await vote('passSecond');
    await submit(['sample', 'pattern', 'first'], /夜航订裙子时要的/);
    await shot('order-feedback');
    await clip('pattern');
    await clip('first');
    await vote('passFirst');
    await submit(['blank', 'lining'], /第一张单子时/);
    await clip('lining');
    await submit(['first'], /拿尺子量/);
    await vote('passSecond');
    await submit([], /扉页上的四个洞/);
    assert.match(await desk.innerText(), /0316 和 0317 都有效/);
    await shot('cargo-done');
    if (mobile) {
      await sendPrints();
      assert.equal(await page.locator('.bridge-fold').count(), 0);
      await click('[data-desk-tab="slips"]');
    }

    await select('name');
    await collect('name', 'will', 1);
    await collect('name', 'morning', 0);
    await submit(['withdraw', 'invite', 'reply'], /写下判断/);
    await vote('shortBoth');
    await submit([], /独自去/);
    await clip('invite');
    await submit(['wait'], /两声「哎」都在答艾朵/);
    await vote('vacantOne');
    await submit([], /五秒/);
    await shot('two-replies');
    await vote('shortOne');
    await submit([], /要不要改回来/);
    await collect('name', 'clip', 1);
    await collect('name', 'fiftythird', 0);
    await submit(['front', 'notary', 'back'], /另一位也叫过这个名字/);
    await clip('notary');
    await submit(['chronology'], /主管在另一头/);
    await clip('chronology');
    await submit(['calllog'], /复印两次/);
    await clearance('L2');
    assert.equal(await page.locator('[data-mail-id="mail-keys"]').count(), 0);
    await click('#folioDesk [data-review-line="test"]');
    await clearance('L2');
    assert.match(await desk.innerText(), /另约的一共有几份/);
    await shot('trial');
    await click('#folioDesk [data-review-line="later"]');
    await clearance('L3');
    await checkKeyCard();
    await clearance('L3');

    await select('lamp');
    await collect('lamp', 'play', 0);
    await shot('lamp-visit');
    await collect('lamp', 'leave', 1);
    await submit(['manual', 'thursday'], /前一天有人挂完灯/);
    await clip('thursday');
    await submit(['spark'], /被一栏吃掉的时间/);
    await collect('lamp', 'beacon', 1);
    await shot('lamp');
    await vote('voice');
    await submit(['relay', 'off', 'call'], /替他握住了舵/);
    await clip('relay');
    await submit(['gap'], /话筒通了/);
    await clearance('L3');
    await clip('call');
    await submit(['on'], /那十二秒/);
    await vote('empty');
    await submit([], /交给了谁/);
    await vote('tug');
    await submit([], /话筒里有了人声/);
    await vote('standby');
    await submit([], /空带/);
    await clearance('L4');

    await select('knot');
    await collect('knot', 'window', 0);
    await collect('knot', 'pocket', 1);
    await submit(['casement', 'note', 'inside'], /裁衣本/);
    await clip('note');
    await submit(['cut'], /手写的一行/);
    await collect('knot', 'counter', 1);
    await collect('knot', 'doc-009', 0);
    assert.match(await desk.locator('[data-folio-check]').innerText(), /写下判断/);
    await click('[data-folio-check]');
    assert.ok(await desk.locator('.folio-ruling').evaluate(el => {
      const prompt = el.getBoundingClientRect();
      const pane = el.closest('[data-desk-pane]').getBoundingClientRect();
      const bar = el.parentElement.querySelector('.folio-order').getBoundingClientRect();
      return prompt.top >= pane.top - 1 && prompt.bottom <= bar.top + 1;
    }), 'the decision must be readable above the selection bar');
    await shot('decision');
    await vote('stairs');
    await submit(['shift', 'delivery', 'tape'], /那时踏板有没有受力/);
    await clip('shift');
    await submit(['change'], /踏板上的重量/);
    await vote('walk');
    await submit([], /第三副筷子/);
    await shot('receipt');
    await click('[data-folio-sign="宁"]');
    await click('[data-folio-return]');
    assert.match(await desk.innerText(), /胶带下面/);
    await click('[data-folio-sign="宁"]');
    await click('[data-folio-return]');
    await click('[data-folio-mail]');
    assert.match(await page.innerText('#mailDetail'), /原样收了/);
    if (!mobile) {
      assert.equal(await page.locator('.bridge-fold').count(), 0);
      await click('[data-desk-tab="slips"]');
      await sendPrints();
    }
    await click('.bridge-fold summary');
    await page.waitForFunction(() => {
      const fold = document.querySelector('.bridge-fold[open]');
      return fold && fold.querySelector('.mail-body').getBoundingClientRect().top <
        document.getElementById('mailDetail').getBoundingClientRect().bottom - 60;
    });
    assert.match(await page.innerText('.bridge-fold'), /看不见檐下/);
    assert.equal(await page.isVisible('#argToast'), false);
    await shot('overlap');
    const save = await page.evaluate(() => EetoArchive.exportSave());
    const state = JSON.parse(save);
    assert.equal(state.endingReached, false, 'the folio must not answer the radio for the player');
    assert.equal(state.evidence.filter(key => key.startsWith('paper:')).length, 14);
    assert.equal(state.evidence.filter(key => key.startsWith('solved:')).length, 8);
    assert.equal(state.evidence.filter(key => key.startsWith('sleeve:')).length, 1);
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
    assert.equal(await page.locator('[data-mail-id="mail-sleeve"]').count(), 1);
    assert.equal(await page.locator('[data-mail-id="mail-breakfast-back"]').count(), 1);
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
    console.log(width + 'x' + height + ' 14 sources, 8 deductions, 5 judgments, trial review, 2 letter inquiries, receipt, quiet mode, save and L0 loop passed');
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
