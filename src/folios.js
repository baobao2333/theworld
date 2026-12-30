/* Optional cross-reading cases. The archive owns the save; the desk holds only transient UI. */
window.createFolioDesk = function (options) {
  'use strict';
  const { archive, desk, escapeHtml: esc, showToast, openDesk, openMail, visit } = options;
  let selected = '', feedback = '', signer = '', locating = '';
  const paperKey = (file, paper) => 'paper:' + file.id + ':' + paper.work;
  const questionKey = (file, index) => file.id + ':' + index;
  const canRead = paper => archive.canAccessOffset(paper.work, paper.offset || 0);
  const hasPaper = (state, file, paper) => canRead(paper) && state.evidence.includes(paperKey(file, paper));
  const source = (file, code) => file.papers.find(p => p.work === code);
  const action = (name, value, text) => '<button type="button" class="desk-action" data-folio-' +
    name + '="' + esc(value) + '">' + esc(text) + '</button>';

  function progress(state, file) {
    const at = file.questions.findIndex((q, i) =>
      !state.evidence.includes('solved:' + questionKey(file, i)) ||
      q.papers.some(code => !hasPaper(state, file, source(file, code))));
    return at < 0 ? file.questions.length : at;
  }

  // Keep the question in view when a search result opens at the beginning of a long record.
  function guide(page, file, paper, offset) {
    const note = document.createElement('aside');
    note.className = 'search-landing';
    note.dataset.folioGuide = file.id;
    const missing = (paper.offset || 0) !== offset;
    note.innerHTML = '<span>追查「' + esc(paper.label) + '」' +
      (missing ? ' · 公开目录少了一页，试试最后一个编号的下一页。' : '') + '</span>' +
      '<button type="button" class="desk-action">' + (missing ? '手动校勘' : '定位原文') + '</button>' +
      '<button type="button" data-search-dismiss aria-label="关闭追查提示">×</button>';
    note.querySelector('.desk-action').onclick = () => {
      if (missing) {
        const form = page.querySelector('.manual-offset');
        form.querySelector('span').hidden = false;
        form.scrollIntoView({ block: 'center', behavior: 'instant' });
        form.querySelector('input').focus({ preventScroll: true });
      } else {
        const tab = page.querySelector('[data-collect-paper="' + file.id + '"]');
        tab.scrollIntoView({ block: 'center', behavior: 'instant' });
        tab.focus({ preventScroll: true });
      }
    };
    page.prepend(note);
  }

  // Attach only to the current original passage, including lazily mounted revisions.
  function mark(page) {
    const state = archive.getState();
    const files = archive.getFolios();
    const offset = Number(page?.dataset.activeOffset || 0);
    const scope = page?.querySelector('[data-offset-pane]:not([hidden])') || page;
    const old = new Set(document.querySelectorAll('[data-collect-paper]'));
    document.querySelectorAll('[data-folio-guide], [data-folio-end]').forEach(el => el.remove());
    for (const file of files) {
      const paper = source(file, page?.id);
      if (!paper || !canRead(paper)) continue;
      const saved = hasPaper(state, file, paper);
      const returning = locating === paperKey(file, paper);
      if (!saved && returning) guide(page, file, paper, offset);
      if ((paper.offset || 0) !== offset) continue;
      let tab = scope.querySelector('[data-collect-paper="' + file.id + '"]');
      if (!tab) {
        const anchor = Array.from(scope.querySelectorAll('.prose p, .prose li, .prose aside, .prose blockquote, .prose td'))
          .find(block => block.textContent.includes(paper.anchor));
        if (!anchor) continue;
        tab = document.createElement('button');
        tab.type = 'button';
        tab.className = 'folio-tab';
        tab.dataset.collectPaper = file.id;
        if (anchor.matches('td')) anchor.append(tab);
        else (anchor.closest('blockquote') || anchor).after(tab);
      }
      old.delete(tab);
      tab.textContent = (saved ? '已夹入 · ' : '夹入信箱 · ') + paper.label +
        (saved ? '　去联查 ›' : returning ? '　回到联查 ›' : '　＋');
      // A reader who stayed for the ending shouldn't have to hunt back up the article.
      if (returning) {
        const end = document.createElement('button');
        end.type = 'button';
        end.className = 'folio-tab';
        end.dataset.folioEnd = file.id;
        end.textContent = saved ? '回到联查 ›' : '夹上「' + paper.label + '」回到联查 ›';
        end.onclick = () => take(tab);
        tab.closest('.prose').append(end);
      }
    }
    for (const tab of old) tab.remove();
  }

  function take(button) {
    const file = archive.getFolios().find(f => f.id === button.dataset.collectPaper);
    const page = button.closest('.work.current');
    const paper = file && source(file, page?.id);
    if (!paper || !canRead(paper) || Number(page.dataset.activeOffset || 0) !== (paper.offset || 0)) return;
    selected = file.id;
    feedback = '';
    const key = paperKey(file, paper);
    const goBack = locating === key || hasPaper(archive.getState(), file, paper);
    locating = '';
    archive.recordEvidence(key);
    if (goBack) openDesk();
    else showToast('已夹入「' + paper.label + '」 · 点此联查', 2, 'slips');
  }

  function renderPaper(state, file, paper, picks) {
    const saved = hasPaper(state, file, paper);
    const meta = archive.getMeta(paper.work);
    let contents;
    if (saved) {
      contents = Object.entries(paper.clips).map(([key, [label, text]]) => {
        const at = picks.indexOf(key);
        return '<button type="button" class="folio-clip" data-folio-clip="' + key + '" aria-pressed="' +
          (at >= 0) + '"><small>' + (at >= 0 ? '<i>' + (at + 1) + '</i>' : '') + esc(label) +
          '</small> ' + esc(text) + '</button>';
      }).join('') + action('visit', paper.work, '回看原文 ›');
    } else if (canRead(paper)) {
      const title = archive.getRecord(paper.work).title;
      const jump = action('visit', paper.work, '定位原文 ›');
      const hidden = paper.offset && !(state.offsets[paper.work] || []).includes(paper.offset);
      contents = '<p>《' + esc(title) + '》</p>' + (hidden ?
        '<details><summary>目录里没有这一页</summary><p>试试在最后一版的编号上加一。手机上可直接调阅。</p>' +
        jump + '</details>' : jump);
    } else {
      contents = '<p>' + esc(meta.lockedLabel) + '</p><div class="desk-actions">' +
        action('find', paper.work, '自己检索 ›') + '<details><summary>给我检索词</summary>' +
        '<p>' + (paper.offset ? '底带不在公开目录里。进卷后找「手动校勘」。' :
          '检索下方词条，进卷后在相关段落旁点「夹入信箱」。') + '</p>' +
        '<button type="button" class="desk-action" data-folio-find="' + paper.work + '" data-desk-search="' + esc(meta.clueHint) +
        '">检索「' + esc(meta.clueHint) + '」 ›</button></details></div>';
    }
    return '<section class="folio-paper"><h4>' + esc(paper.label) +
      '<small>' + (saved ? '已收录' : '待摘录') + '</small></h4>' + contents + '</section>';
  }

  function draft(state, file, index) {
    const q = file.questions[index];
    const papers = q.papers.map(code => source(file, code));
    const clips = {};
    for (const paper of papers) if (hasPaper(state, file, paper)) Object.assign(clips, paper.clips);
    const rows = state.folioDrafts[questionKey(file, index)] || [];
    const picks = q.slots.map((_, i) => Object.hasOwn(clips, rows[i]) ? rows[i] : '');
    return { q, papers, clips, picks, vote: rows[picks.length] || '' };
  }

  function renderQuestion(state, file, index) {
    const { q, papers, clips, picks, vote } = draft(state, file, index);
    const ready = papers.every(p => hasPaper(state, file, p));
    const ruling = ready && q.ruling;
    const needsVote = ruling && !vote;
    const ballot = ruling ? '<section class="folio-ruling" aria-label="我的判断"><p>' + esc(ruling.prompt) +
      '</p><div>' + Object.entries(ruling.choices).map(([value, label]) =>
        '<button type="button" data-folio-vote="' + value + '" aria-pressed="' + (vote === value) + '">' +
        esc(label) + '</button>').join('') + '</div></section>' : '';
    const slots = q.slots.map((slot, i) => '<button type="button" data-folio-remove="' + i +
      '" ' + (picks[i] ? '' : 'disabled') + '><small>' + (i + 1) + ' · ' + esc(slot) + '</small>' +
      (picks[i] ? esc(clips[picks[i]][0]) + ' ×' : i === picks.indexOf('') && Object.keys(clips).length ? '点选原句' : '待填') + '</button>').join('');
    return '<h3>' + esc(q.title) + '<small>' + (index + 1) + ' / ' + file.questions.length + '</small></h3>' +
      '<p class="folio-ask">' + esc(q.ask) + '</p><div class="folio-sources">' +
      papers.map(p => renderPaper(state, file, p, picks)).join('') + '</div>' +
      ballot + '<div class="folio-instructions">' + (ready ? '点选原句填入下方各栏，再点一次可取下。' :
        '在原文旁点「夹入信箱」。按下方顺序点选原句，离开后保留选择。') + '</div>' +
      '<div class="folio-order">' + slots + '<button type="button" class="folio-submit" data-folio-check' +
      (picks.includes('') && !needsVote ? ' disabled' : '') + '>' +
      (needsVote ? '写下判断 ›' : '核对') + '</button></div>' +
      '<details class="folio-hint"><summary>要一点提示</summary><p>' + esc(q.hint) + '</p></details>';
  }

  function receipt(state) {
    if (state.evidence.includes('folio:closed')) return '<p class="folio-result">原件已归还。宁寄来了一封回信。' +
      action('mail', '', '拆信 ›') + '</p>';
    return '<section class="folio-receipt"><h3>最后一张移交单</h3><p>「倘若它自己醒了呢？」</p>' +
      '<p>柜台第六条下的铅笔字。只登记有原件作证的姓名。</p>' +
      '<div class="folio-sign">执笔人　<strong>' + esc(signer) + '</strong>' +
      ['艾朵', '宁', '白兔'].map(name => '<button type="button" class="desk-action" data-folio-sign="' +
        name + '" aria-pressed="' + (signer === name) + '">' + name + (signer === name ? ' ×' : '') + '</button>').join('') +
      '<button type="button" class="folio-submit" data-folio-return>交还原件</button></div></section>';
  }

  // The two photographs and the two collected papers carry the same audit slip.
  function review() {
    const form = archive.getFolios().find(f => f.id === 'name')?.review;
    if (!form) return '';
    if (archive.getState().evidence.includes('ev_109_outlier')) {
      return '<aside class="reviewed-copy">原件单列 · 复跑 108 份<br><s>' +
        esc(form.lines[form.answer]) + '</s><br>她可以约明天，也可以改主意。</aside>';
    }
    return '<section class="trial-review"><small>河皋 · 2057.03　' + esc(form.title) + '</small>' +
      '<p>' + esc(form.records) + '</p><p>' + esc(form.prompt) + '</p>' +
      Object.entries(form.lines).map(([key, line]) =>
        '<button type="button" data-review-line="' + key + '">' + esc(line) + '</button>').join('') +
      '<p role="status"></p></section>';
  }
  function checkReview(button) {
    const form = archive.getFolios().find(f => f.id === 'name')?.review;
    if (!form) return false;
    const key = button.dataset.reviewLine;
    if (key !== form.answer) {
      const message = button.closest('.trial-review').querySelector('[role="status"]');
      message.textContent = form.retry[key];
      message.scrollIntoView({ block: 'nearest' });
      return false;
    }
    archive.recordEvidence('ev_109_outlier');
    return true;
  }

  function render() {
    const files = archive.getFolios();
    const state = archive.getState();
    if (!files.length) { desk.replaceChildren(); return; }
    const unfinished = files.find(f => progress(state, f) < f.questions.length);
    const file = files.find(f => f.id === selected) ||
      files.find(f => state.folioDrafts[questionKey(f, progress(state, f))]?.some(Boolean)) ||
      unfinished || files[0];
    const at = progress(state, file);
    const done = at === file.questions.length;
    const menu = files.map(f => '<option value="' + f.id + '"' + (f === file ? ' selected' : '') + '>' +
      esc(f.title) + (progress(state, f) === f.questions.length ? ' ✓' : '') + '</option>').join('');
    const notes = file.questions.slice(0, at).map((q, i) =>
      '<details class="folio-note"' + (i === at - 1 ? ' open' : '') + '><summary>已核对 · ' +
      esc(q.title) + (q.evidence ? '　已核入证据墙' : '') + '</summary><p>' + esc(q.finding) + '</p><div class="desk-actions">' +
      q.papers.map(code => action('visit', code, source(file, code).label + ' ›')).join('') + '</div></details>').join('');
    const extra = done && file.id === 'name' ? review() : '';
    const body = done ? '<article class="folio-leaf"><small>' + esc(file.leaf.credit) + '</small><h3>' +
      esc(file.leaf.title) + '</h3><p>' + esc(file.leaf.body) + '</p></article>' +
      extra +
      (file.id === 'name' && archive.getMails().some(m => m.id === 'mail-keys') ?
        '<p>' + action('mail', 'mail-keys', '宁的散页 · 三把钥匙，两盘带子 ›') + '</p>' : '') +
      (unfinished ? action('next', unfinished.id, '继续联查 · ' + unfinished.title + ' ›') :
        files.some(f => f.level === 'L4') ? receipt(state) : extra && state.clearance === 'L2' ? '' :
        '<p>下一组夹页需要 ' + (state.clearance === 'L2' ? 'L3' : state.clearance === 'L3' ? 'L4' : 'L2') +
        '。' + action('cases', '', '去证据墙看未核实的记录 ›') + '</p>') : renderQuestion(state, file, at);
    const mail = archive.getMails();
    const bridge = mail.some(m => m.id === 'mail-bridge');
    const resume = bridge && !mail.some(m => m.id === 'mail-bridge-back') &&
      (state.folioDrafts.postcards || state.evidence.includes('postcards:sorted'));
    desk.innerHTML = (resume ? '<button type="button" class="desk-action" data-open-postcards>接着核对 · 两勺油泼辣子 ›</button>' : '') +
      '<div class="folio-head"><small>联查 0' + (files.indexOf(file) + 1) +
      ' / 04</small><select aria-label="选择联查案卷">' + menu + '</select></div>' +
      notes + body + '<p class="folio-feedback" role="status">' + esc(feedback) + '</p>' +
      (file.id === 'cargo' && done && bridge && !resume ?
        '<button type="button" class="desk-action" data-open-postcards>另有来片 · 两勺油泼辣子 ›</button>' : '');
  }

  function choose(id) {
    selected = id;
    feedback = signer = locating = '';
    render();
    desk.parentElement.scrollTop = 0;
  }

  desk.addEventListener('change', event => {
    if (event.target.matches('select')) {
      choose(event.target.value);
      desk.querySelector('select')?.focus({ preventScroll: true });
    }
  });

  desk.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || button.dataset.reviewLine) return;
    const data = button.dataset;
    const files = archive.getFolios();
    const file = files.find(f => f.id === desk.querySelector('select')?.value);
    if (!file) return;
    selected = file.id;
    feedback = '';
    const state = archive.getState();
    const index = progress(state, file);
    if (data.folioFind) {
      locating = paperKey(file, source(file, data.folioFind));
      if (!('deskSearch' in data)) options.search();
      return;
    }
    if (data.folioVisit) {
      const paper = source(file, data.folioVisit);
      if (!paper || !canRead(paper)) return;
      locating = paperKey(file, paper);
      visit(file.id, paper);
      return;
    }
    if (data.folioNext) { choose(data.folioNext); return; }
    if ('folioMail' in data) { openMail(data.folioMail || 'mail-folio'); return; }
    if (data.folioSign) {
      signer = signer === data.folioSign ? '' : data.folioSign;
    } else if ('folioReturn' in data) {
      if (!files.some(f => f.level === 'L4') || files.some(f => progress(state, f) < f.questions.length)) return;
      if (!signer) archive.recordEvidence('folio:closed');
      else feedback = {
        '艾朵': '胶带是她贴的。她拿起钢笔时，问号已经在了。',
        '宁': '宁进门时，那行字已经在胶带下面。',
        '白兔': '这行字问的是白兔。纸上没有署名。'
      }[signer] + ' 再点姓名可以取下。';
    } else if (index < file.questions.length) {
      const { q, clips, picks, vote } = draft(state, file, index);
      const key = questionKey(file, index);
      if ('folioCheck' in data) {
        if (q.ruling && !vote) {
          const ballot = desk.querySelector('.folio-ruling');
          ballot.scrollIntoView({ block: 'center' });
          ballot.querySelector('button').focus({ preventScroll: true });
          return;
        }
        const supported = q.answer.every((value, i) => picks[i] === value);
        if (supported && (!q.ruling || q.ruling.answer === vote)) {
          if (q.evidence) archive.recordEvidence(q.evidence);
          archive.recordEvidence('solved:' + key);
          choose(file.id);
          return;
        }
        const conflict = picks.find(key => Object.hasOwn(q.objections, key));
        feedback = supported ? q.ruling.retry[vote]
          : conflict ? '「' + clips[conflict][0] + '」还对不上。' + q.objections[conflict]
          : '原句都找齐了。再核对一下它们分别该放在哪一栏。';
      } else {
        if (data.folioClip && Object.hasOwn(clips, data.folioClip)) {
          const existing = picks.indexOf(data.folioClip);
          const empty = picks.indexOf('');
          if (existing >= 0) picks[existing] = '';
          else if (empty >= 0) picks[empty] = data.folioClip;
          else feedback = '每栏都有原句了。点一下想替换的那一栏，先把它取下。';
        } else if ('folioRemove' in data) picks[Number(data.folioRemove)] = '';
        if (q.ruling) picks.push(data.folioVote || vote);
        if (!feedback) archive.saveFolioDraft(key, picks);
      }
    }
    // Updating a selection should not move the paper under the pointer or lose keyboard focus.
    const position = desk.parentElement.scrollTop;
    const token = button.getAttributeNames().find(name => name.startsWith('data-folio-'));
    render();
    desk.parentElement.scrollTop = position;
    if (token) desk.querySelector('[' + token + '="' + button.getAttribute(token) + '"]')?.focus({ preventScroll: true });
    if (feedback) desk.querySelector('.folio-feedback').scrollIntoView({ block: 'nearest' });
  });

  function pendingPaper() {
    if (!locating) return;
    const file = archive.getFolios().find(f => f.id === selected);
    return file?.papers.find(p => paperKey(file, p) === locating);
  }

  return { render, mark, take, choose, review, checkReview, pendingPaper,
    endSearch() { locating = ''; },
    reset() { selected = feedback = signer = locating = ''; } };
};
