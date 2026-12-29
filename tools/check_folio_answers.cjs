// White-box companion to check_folios.cjs. Replay complete drafts in isolation so
// a correct submission never makes the rest of a question's combinations unreachable.
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');
const folios = require('../src/folios.json');

function exercise(files) {
  function* arrange(available, count, rows = []) {
    if (!count) {
      yield rows;
      return;
    }
    for (const id of available) {
      yield* arrange(available.filter(other => other !== id), count - 1, [...rows, id]);
    }
  }

  function examine(file, question, index) {
    const key = file.id + ':' + index;
    const baseline = [
      ...file.papers.map(p => 'paper:' + file.id + ':' + p.work),
      ...file.questions.slice(0, index).map((_, i) => 'solved:' + file.id + ':' + i)
    ];
    const clips = question.papers.flatMap(code => Object.keys(file.papers.find(p => p.work === code).clips));
    const votes = question.ruling ? Object.keys(question.ruling.choices) : [''];
    const expected = [...question.answer, ...(question.ruling ? [question.ruling.answer] : [])];
    const stats = { key, tries: 0, accepted: 0, wrongClip: 0, wrongOrder: 0, wrongVote: 0 };
    const host = document.createElement('div');
    const desk = document.createElement('section');
    host.hidden = true;
    host.append(desk);
    document.body.append(host);
    let state;
    const archive = {
      getState: () => state,
      getFolios: () => [file],
      getMails: () => [],
      getMeta: () => ({}),
      canAccessOffset: () => true,
      recordEvidence: id => state.evidence.push(id)
    };
    const app = window.createFolioDesk({ archive, desk, escapeHtml: s => s });
    for (const picks of arrange(clips, question.slots.length)) {
      for (const vote of votes) {
        const rows = vote ? [...picks, vote] : picks;
        const label = key + ' [' + rows.join(', ') + ']';
        state = { clearance: file.level, evidence: baseline.slice(), folioDrafts: { [key]: rows } };
        app.render();
        const submit = desk.querySelector('[data-folio-check]');
        if (!submit || submit.disabled) throw Error('Cannot submit ' + label);
        submit.click();
        stats.tries++;
        const passed = state.evidence.includes('solved:' + key);
        const correct = rows.length === expected.length && rows.every((id, i) => id === expected[i]);
        if (passed !== correct) throw Error('Wrong verdict for ' + label);
        if (passed) {
          if (question.evidence && !state.evidence.includes(question.evidence)) throw Error('Missing evidence ' + label);
          stats.accepted++;
          continue;
        }
        if (state.evidence.length !== baseline.length) throw Error('Wrong answer earned evidence ' + label);
        const tip = desk.querySelector('.folio-feedback')?.textContent;
        if (!tip || /undefined|null/.test(tip)) throw Error('Missing feedback ' + label);
        const wrong = picks.find(id => !question.answer.includes(id));
        if (wrong) {
          if (!question.objections[wrong] || !tip.includes(question.objections[wrong])) throw Error('Wrong objection ' + label);
          stats.wrongClip++;
        } else if (picks.some((id, i) => question.answer[i] !== id)) {
          if (!tip.includes('哪一栏')) throw Error('Missing order feedback ' + label);
          stats.wrongOrder++;
        } else {
          if (tip !== question.ruling.retry[vote]) throw Error('Wrong judgment feedback ' + label);
          stats.wrongVote++;
        }
      }
    }
    host.remove();
    if (stats.accepted !== 1) throw Error(key + ' accepted ' + stats.accepted + ' answers');
    return stats;
  }
  return files.flatMap(file => file.questions.map((q, index) => examine(file, q, index)));
}

(async () => {
  const browser = await chromium.launch(process.env.CHROME_EXE
    ? { executablePath: process.env.CHROME_EXE } : { channel: 'chrome' });
  try {
    const page = await browser.newPage({ offline: true });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addScriptTag({ path: path.resolve(__dirname, '../src/folios.js') });
    const results = await page.evaluate(exercise, folios);
    assert.deepEqual(errors, []);
    assert.equal(results.length, 8);
    console.table(results);
    console.log(results.reduce((sum, result) => sum + result.tries, 0), 'submissions checked');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
