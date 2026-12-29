// Run with Node, Playwright and Chrome. Only the temporary browser context is modified.
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const index = pathToFileURL(path.resolve(__dirname, '../index.html')).href;

// Reproduce exploratory routes from the blind playtest without opening any privileged entry.
async function checkExploration(page) {
  await page.goto(index + '#catalog');
  await page.fill('#query', '夹页联查');
  await page.press('#query', 'Enter');
  assert.ok(await page.isHidden('#emptyList'));
  const row = await page.locator('.cat-search').evaluate(el => el.clientHeight);
  assert.ok(row < 56, 'catalogue search must fit on one line');
  await page.click('#catArchiveFeedback [data-search-desk="slips"]');
  await page.waitForSelector('#folioDesk .folio-ask');
  await page.click('#mailDesk [data-close-slips]');
  await page.goto(index);
  await page.click('#start');
  await page.click('#mailBtn');
  await page.click('[data-desk-tab="cases"]');
  assert.doesNotMatch(await page.innerText('#evidenceWall'), /停收后仍签发|仍未算完/);
  await page.click('#evidenceWall a[href="#leave"]');
  await page.waitForSelector('#leave.current');
  const cargoLink = page.locator('#leave .resonance-thread[data-target="empty"]').first();
  assert.match(await cargoLink.innerText(), /检索.*货运听证记录/);
  await cargoLink.click();
  await page.waitForSelector('#wsResults [data-ws-hit="empty"]');
  assert.equal(await page.inputValue('#wsQuery'), '空船');
  assert.ok(await page.isHidden('#archiveClue'));
  await page.keyboard.press('Escape');
  assert.match(await cargoLink.innerText(), /满舱的空船/);
  assert.doesNotMatch(await cargoLink.innerText(), /检索/);
  const inline = page.locator('#leave .crossref.is-sealed').first();
  await inline.click();
  await page.waitForSelector('#clueSearch');
  await page.click('#clueClose');
  await page.click('#passageBack');
  const link = page.locator('#window a.crossref[href="#play"]').first();
  await link.evaluate(async el => { await document.fonts.ready; el.scrollIntoView({block:'center', behavior:'instant'}); });
  const origin = await page.evaluate(() => scrollY);
  assert.ok(origin > 100);
  await link.click();
  await page.waitForSelector('#play.current');
  const lanterns = page.locator('#play .bar-lanterns');
  assert.match(await lanterns.innerText(), /夜校.*ROOM-XM-0409/);
  await lanterns.locator('button.lantern-toggle').click();
  assert.match(await lanterns.innerText(), /倒班房.*22:06.*22:08/);
  assert.doesNotMatch(await lanterns.innerText(), /ROOM-XM-0409/);
  if (process.env.SCREEN_DIR) await page.screenshot({ path: path.join(process.env.SCREEN_DIR, 'shifts-' + page.viewportSize().width + '.png') });
  await lanterns.locator('button.lantern-toggle').click();
  assert.match(await lanterns.innerText(), /ROOM-XM-0409/);
  await page.click('#play .lb-trigger[data-full*="harbor_boat"]');
  assert.match(await page.innerText('#lbInspection .lb-hotspots'), /2031.*货运/);
  assert.ok(await page.isHidden('[data-lb-mode="compare"]'));
  await page.keyboard.press('Escape');
  const hud = page.locator('#topbar');
  assert.ok(await hud.evaluate(el => el.scrollWidth <= el.clientWidth), 'article navigation clips the screen');
  const viewport = page.viewportSize();
  if (viewport.width > 800) {
    await page.setViewportSize({ width: 641, height: viewport.height });
    assert.ok(await hud.evaluate(el => el.scrollWidth <= el.clientWidth), 'tablet menu clipped beside 回原处');
    await page.setViewportSize(viewport);
  }
  await page.click('#passageBack');
  await page.waitForFunction(y => location.hash === '#window' && Math.abs(scrollY - y) < 3, origin);

  async function search(term) {
    await page.click('#searchTrigger');
    await page.keyboard.insertText(term);
    assert.equal(await page.inputValue('#wsQuery'), term, 'typing a new query must replace the old one');
    await page.keyboard.press('Enter');
  }
  await search('证据墙');
  await page.click('#wsArchiveFeedback [data-search-desk="cases"]');
  await page.waitForSelector('#evidenceWall');
  await page.click('#mailDesk [data-close-slips]');
  await search('明晚还下雪吗');
  assert.equal(await page.locator('#wsResults [data-ws-hit]').first().getAttribute('data-ws-hit'), 'window');
  assert.doesNotMatch(await page.innerText('#wsResults'), /当面相见并牵手|生前/);
  await page.keyboard.press('Escape');
  await search('包包');
  assert.doesNotMatch(await page.innerText('#wsResults'), /辞世|生前/);
  await page.keyboard.press('Escape');
  await search('四号柜');
  await page.click('#wsResults [data-ws-hit="empty"]');
  assert.doesNotMatch(await page.innerText('#empty .arg-evidence-bar'), /07:50|07:55/);
  await page.click('#empty [data-start-folio="cargo"]');
  await page.waitForSelector('#folioDesk .folio-ask');
  await page.click('#mailDesk [data-close-slips]');
  await search('里衬');
  assert.equal(await page.locator('#wsResults [data-ws-hit]').first().getAttribute('data-ws-hit'), 'scrap');
  await page.keyboard.press('Escape');
  for (const term of ['宋桂芳', '质检', '制造园', '登记簿']) {
    await search(term);
    await page.waitForSelector('#wsResults [data-ws-hit="scrap"]');
    await page.keyboard.press('Escape');
  }
  await page.evaluate(() => EetoArchive.resetArgSave());
  await page.goto(index + '#leave');
  await page.locator('#leave .crossref.is-sealed').filter({ hasText: '四只箱子' }).click();
  const title = page.locator('#clueSearch b');
  assert.match(await title.innerText(), /货运听证记录/);
  assert.ok(await page.locator('#archiveClue').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
  if (process.env.SCREEN_DIR) await page.screenshot({ path: path.join(process.env.SCREEN_DIR, 'clue-' + page.viewportSize().width + '.png') });
  await title.click();
  await page.waitForSelector('#wsResults [data-ws-hit="empty"]');
  assert.equal(await page.inputValue('#wsQuery'), '空船');
  await page.keyboard.press('Escape');
  await page.evaluate(() => EetoArchive.resetArgSave());
}

// Take different paths through the same story. All progress here comes from the visible controls.
async function checkLetters(page, openFromSearch, alternate) {
  async function readMail(id) {
    await page.click('#mailBtn');
    await page.click('[data-mail-id="' + id + '"]');
    const body = await page.innerText('#mailDetail');
    const paper = { 'mail-l2-clearance': 'name', 'mail-l3-clearance': 'lamp', 'mail-l4-clearance': 'knot' }[id];
    if (paper) {
      const help = page.locator('#mailDetail .mail-assist');
      assert.equal(await help.evaluate(el => el.open), false);
      if (id === 'mail-l2-clearance') {
        const opening = await page.innerText('#mailDetail .mail-body');
        assert.match(opening, alternate ? /^我照秦师傅/ : /^四号柜/);
        assert.match(opening, /杯底的价签/);
        assert.doesNotMatch(opening, /108|109/);
        if (process.env.SCREEN_DIR) await page.screenshot({ path: path.join(process.env.SCREEN_DIR, 'mail-' + page.viewportSize().width + '.png') });
        await help.locator('summary').click();
        assert.match(await help.innerText(), /108 次复跑/);
      }
      await page.click('#mailDetail [data-start-folio="' + paper + '"]');
      assert.equal(await page.inputValue('#folioDesk select'), paper);
    }
    await page.click('#mailDesk [data-close-slips]');
    return body;
  }

  async function verify(query, code, evidence, offset = 0) {
    await openFromSearch(query, code);
    if (offset) await page.click('#' + code + ' [data-offset-target="' + offset + '"]');
    await page.click('#' + code + ' .arg-evidence-btn[data-evidence="' + evidence + '"]:visible');
  }

  await page.goto(index);
  await page.click('#start');
  assert.match(await page.innerText('#mailBtn'), /调查信箱/);
  await page.click('#window [data-latch]');
  await page.click('#mailBtn');
  assert.equal(await page.locator('#mailList .mail-entry').first().getAttribute('data-mail-id'), 'mail-welcome');
  if (process.env.SCREEN_DIR) await page.screenshot({ path: path.join(process.env.SCREEN_DIR, 'invitation-' + page.viewportSize().width + '.png') });
  await page.click('[data-mail-id="mail-welcome"]');
  assert.match(await page.innerText('#mailDetail'), /四箱/);
  await page.click('#mailDesk [data-close-slips]');
  assert.doesNotMatch(await page.innerText('#mailBtn'), /调查/);
  const search = page.locator('#searchTrigger');
  const searchX = (await search.boundingBox()).x;
  assert.match(await readMail('mail-first-snow'), /未校准/);
  assert.ok(Math.abs((await search.boundingBox()).x - searchX) < 1, 'clearing unread mail moved the search button');

  const cargo = ['空船', 'empty', 'ev_cargo_contradiction'];
  const power = ['KF-2040-118', 'electric', 'ev_power_contradiction'];
  await page.click('#searchTrigger');
  await page.fill('#wsQuery', 'EETO-002');
  await page.click('#wsSubmit');
  await page.waitForSelector('#wsArchiveFeedback.is-restricted');
  await page.keyboard.press('Escape');
  await verify(...(alternate ? power : cargo));
  await page.click('#searchTrigger');
  await page.click('#wsArchiveFeedback [data-desk-search="EETO-002"]');
  await page.waitForSelector('[data-ws-hit="doc-002"]');
  await page.keyboard.press('Escape');
  const first = await readMail('mail-l2-clearance');
  assert.match(first, alternate ? /门槛/ : /四号柜/);
  assert.doesNotMatch(first, alternate ? /四号柜/ : /门槛/);
  await verify(...(alternate ? cargo : power));
  assert.equal(await readMail('mail-l2-clearance'), first, 'a later case rewrote the first reply');

  await verify('验收表第30题', 'morning', 'ev_self_consent');
  const log = page.locator('#morning [data-log-entry]');
  assert.equal(await log.count(), 4);
  for (const item of await log.all()) {
    const text = await item.getAttribute('data-log-entry');
    await item.click();
    assert.ok((await page.innerText('#morning .search-hit')).includes(text), text);
    await page.locator('#morning .search-hit').waitFor();
  }
  if (alternate) {
    await openFromSearch('TAP-HG-205604-K04', 'will');
    assert.doesNotMatch(await page.innerText('#will .context'), /创造了|四万年/);
    const parts = (await page.innerText('#will .prose')).split('申请人末次记录');
    assert.match(parts[0], /验收登记/);
    assert.doesNotMatch(parts[0], /1998\s*—\s*2076|后称宁/);
    assert.match(parts[1], /后称宁/);
    if (process.env.SCREEN_DIR) {
      const register = page.locator('#will .prose dt').filter({hasText: '验收登记'});
      await register.evaluate(el => el.scrollIntoView({block: 'center', behavior: 'instant'}));
      await page.screenshot({ path: path.join(process.env.SCREEN_DIR, 'will-opening.png') });
    }
    await page.click('#will .lb-trigger[data-full*="archive_desk"]');
    const modes = page.locator('[data-lb-mode="compare"]');
    const position = await modes.boundingBox();
    await page.click('[data-lb-mode="back"]');
    assert.deepEqual(await modes.boundingBox(), position, 'turning the photo moved the buttons');
    if (process.env.SCREEN_DIR) await page.screenshot({ path: path.join(process.env.SCREEN_DIR, 'photo-back.png') });
    await page.click('[data-lb-mode="compare"]');
    assert.deepEqual(await modes.boundingBox(), position, 'comparing photos moved the buttons');
    if (process.env.SCREEN_DIR) await page.screenshot({ path: path.join(process.env.SCREEN_DIR, 'photo-compare.png') });
    await page.click('#lbInspection [data-review-line="exam"]');
    assert.equal(await page.textContent('#clearanceBadge'), 'L2');
    await page.click('#lbInspection [data-review-line="later"]');
    await page.waitForSelector('#lbInspection [data-lb-evidence="ev_109_outlier"]:disabled');
    await page.keyboard.press('Escape');
    assert.equal(await page.textContent('#clearanceBadge'), 'L3');
    await page.click('#searchTrigger');
    await page.fill('#wsQuery', '长信供电争议');
    assert.equal(await page.locator('[data-ws-hit="delay"]').count(), 0);
    await page.click('#wsArchiveFeedback [data-search-more]');
    await page.waitForSelector('[data-ws-hit="delay"]');
    await page.keyboard.press('Escape');
  } else await verify('TAP-HG-205604-K04', 'will', 'ev_109_outlier');
  assert.match(await readMail('mail-l3-clearance'), /我叫宁/);
  if (alternate) await verify('短波接力', 'beacon', 'ev_shore_lantern');
  else await verify('重复岸线', 'port', 'ev_dual_sign');
  const next = await readMail('mail-l4-clearance');
  assert.match(next, alternate ? /三十七秒/ : /第二笔/);
  assert.doesNotMatch(next, alternate ? /第二笔/ : /三十七秒/);

  await verify('EETO-012', 'doc-012', 'ev_radio_phase_3_2s', 1);
  if (alternate) await verify('19.4秒', 'last', 'ev_phase_2056_backfill');
  else await verify('EETO-011', 'doc-011', 'ev_phase_2056_backfill', 1);
  await verify('EETO-009', 'doc-009', 'ev_bowtie_knot_diff');
  await openFromSearch('EETO-012', 'doc-012');
  await page.click('#doc-012 [data-offset-target="0"]');
  const dial = page.locator('#doc-012 .radio-slider:visible');
  await dial.press('End');
  for (let i = 0; i < 16; i++) await dial.press('ArrowLeft');
  assert.equal(await dial.inputValue(), '1081.4');
  if (alternate) {
    await page.click('[data-climax-action="proxy"]');
    assert.equal(await page.textContent('#clearanceBadge'), 'L4');
    await page.click('[data-climax-action="withdraw"]');
    await page.reload();
    await page.waitForSelector('[data-climax-action="proxy"]');
  }
  await page.click('[data-climax-action="reserve"]');
  const ending = await readMail('mail-l0-window');
  assert.equal(ending.includes('重新空下来'), alternate);
  await page.click('#doc-012 a[href="#unlisted-1081"]');
  await page.click('[data-final-latch]');
  assert.match(await readMail('mail-first-snow'), /40353\.03\.30/);
  await page.click('[data-loop-action="later"]');
  await page.click('#homeAnchor');
  await page.click('#start');
  await page.click('[data-loop-action="send"]');
  assert.match(await readMail('mail-l0-loop-closed'), /已寄出/);
}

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

  await checkExploration(page);
  await page.goto(index);
  const initial = await page.evaluate(() => EetoArchive.exportSave());
  await openFromSearch('空船', 'empty');
  await page.click('#empty [data-evidence="ev_cargo_contradiction"]');
  await openFromSearch('TAP-HG-205604-K04', 'will');
  await page.click('#will [data-evidence="ev_109_outlier"]');
  await openFromSearch('EETO-006', 'doc-006');
  await page.click('#doc-006 [data-aido-mode="raw"] .aido-try-btn');
  await page.click('#doc-006 .aido-withdraw-btn');
  const revision = page.locator('#doc-006 .offset-tab[data-offset-target="1"]');
  const revisionName = await revision.getAttribute('data-label-open');
  assert.equal(await revision.locator('.off-lbl').textContent(), '修订封存');
  await revision.click();
  await page.locator('#doc-006[data-active-offset="1"]').waitFor();
  await page.click('#doc-006 .offset-tab[data-offset-target="0"]');
  await page.locator('#doc-006[data-active-offset="0"]').waitFor();
  await page.reload();
  assert.equal(await revision.locator('.off-lbl').textContent(), revisionName, 'read revision was sealed again');
  await revision.click();
  await page.locator('#doc-006[data-active-offset="1"]').waitFor();
  await leaveAt(1467);
  await resume('#doc-006/offset/1', 1467);

  await page.goto(index + '?mode=read#doc-004/offset/3');
  const quietRevision = page.locator('#doc-011 .offset-tab[data-offset-target="1"]');
  assert.equal(await quietRevision.locator('.off-lbl').textContent(), await quietRevision.getAttribute('data-label-open'));
  await leaveAt(380);
  await resume('#doc-004/offset/3', 380);
  await page.goto(index + '#hub');
  await resume('#doc-006/offset/1', 1467);

  // A lower-clearance import must neither expose the old revision nor reuse its scroll position.
  await page.click('#homeAnchor');
  await page.evaluate(save => EetoArchive.importSave(save), initial);
  await resume('#doc-006', 0);
  await page.evaluate(() => EetoArchive.resetArgSave());
  await checkLetters(page, openFromSearch, width < 600);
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
