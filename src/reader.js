/* 4D Memory Astrolabe Router, Phase Thread, Live World Search, Artifact Widgets & Toy Sync. */
(function () {
  'use strict';
  const id = n => document.getElementById(n);
  const list = q => Array.from(document.querySelectorAll(q));
  const root = document.documentElement;
  const body = document.body;
  const key = 'theworld.aido.read.v1';
  const clamp = (v, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v);

  const pages = list('main > section');
  const routes = new Set(pages.map(p => p.id));
  const eraRoutes = new Set(list('#timeline .tl-era[id]').map(era => era.id));
  const zoneAnchors = {
    hub: 'entry',
    hero: 'entry',
    preface: 'entry',
    core: 'core',
    one: 'one',
    hubScrubber: 'eclipse',
    two: 'two',
    else: 'else',
  };
  const scene = window.Aido;
  const Archive = window.EetoArchive;

  const pref = id('prefs'), toc = id('toc'), drawer = id('drawer'), paperDesk = id('paperDesk');
  const mailDesk = id('mailDesk'), mailBtn = id('mailBtn'), clearanceBadge = id('clearanceBadge'), slipsList = id('slipsList');
  const operatorCluster = id('operatorCluster'), operatorBadge = id('operatorBadge');
  const guideModal = id('guideModal'), guideMeta = id('guideMeta'), guideConfirmPane = id('guideConfirmPane'), guideResultPane = id('guideResultPane');
  // Keep the dialog's close control ahead of its decorative backdrop in DOM order.
  guideModal.append(guideModal.querySelector('.guide-backdrop'));
  const ws = id('worldSearch'), wsInput = id('wsQuery'), wsClear = id('wsClear'), wsResults = id('wsResults'), wsCount = id('wsCount');
  const queryInput = id('query'), clearBtn = id('clearQuery');
  const lb = id('lightbox'), lbImg = id('lbImg'), lbCap = id('lbCap');
  const lbForensics = lb.querySelector('.lb-forensics'), lbInspection = id('lbInspection');
  const catRows = list('#matches .cat-row');

  function parseJsonEl(elId, fallback) {
    const node = id(elId);
    if (!node) return fallback;
    const raw = (node.textContent || '').trim();
    if (!raw || (raw[0] !== '{' && raw[0] !== '[')) return fallback;
    try { return JSON.parse(raw); } catch (_) { return fallback; }
  }

  const searchRecords = parseJsonEl('searchdata', []);
  const rawWorldData = parseJsonEl('worlddata', null);
  const offlineAssets = parseJsonEl('offlineassets', null);
  const photoSets = JSON.parse(id('photodata').textContent);
  const folioDesk = window.createFolioDesk({
    archive: Archive, desk: id('folioDesk'), escapeHtml, showToast,
    openDesk() { toggleSlips(true, 'slips'); },
    search() { wsInput.value = ''; toggleWorldSearch(true); },
    openMail(mailId) { selectDeskTab('mail'); selectMail(mailId); },
    visit(fileId, paper) {
      navigateTo(workHash(paper.work, paper.offset), { noAnim: true, instant: true });
      const tab = id(paper.work).querySelector('[data-collect-paper="' + fileId + '"]');
      if (tab) {
        tab.scrollIntoView({ block: 'center', behavior: 'instant' });
        tab.focus({ preventScroll: true });
      }
    }
  });
  const postcards = window.createPostcardDesk({
    archive: Archive, desk: id('postcardsPane'), escapeHtml,
    search(term) {
      resumeSheet = 'mail-bridge';
      wsInput.value = term;
      toggleWorldSearch(true, !!term);
    },
    openMail(mailId) { selectDeskTab('mail'); selectMail(mailId); }
  });
  const photoEntries = new Map(Object.values(photoSets).flatMap(group =>
    Object.entries(group.photos).map(([stem, photo]) => [stem, { group, photo }])));

  let visitedDoc002Off1 = false;
  let discoveredFrags = new Set();

  function awakenMemory() {
    Archive.recordEvidence('memory:awakened');
    if (scene && scene.setMemoryAwakened) scene.setMemoryAwakened(true);
  }

  function recordClue(cid) {
    if (cid) Archive.recordEvidence('clue:' + cid);
  }

  const SLIP_DEFS = [
    { id: '1', label: '纸条 · 一', where: '雪夜木窗', href: '#window', text: '他说“明晚……”停了半拍；她擦开窗角看雪，没有催。' },
    { id: '2', label: '纸条 · 二', where: '底账残行 #109', href: '#doc-002', text: '第 108 组自动归并已剔除句式“一封里要是恰好有点无聊的事，劳驾放在开头”；第 109 组检出未署名保留锁，清洗跳过。' },
    { id: '3', label: '纸条 · 三', where: '低权废词铅笔痕', href: '#lexicon', text: '被划掉两次的词条边缘留着极淡的铅笔勾选痕，旁侧再无批注。' },
    { id: '4', label: '纸条 · 四', where: '卷末纸背压痕', href: '#doc-001', text: '原件第二页背面检出无墨钝铅笔压痕，“窗栓已锁”四字被横线划去三次，旁侧压印三字：未上锁。' },
    { id: '5', label: '纸条 · 五', where: '1081.4 kHz 磁带底噪', href: '#doc-012', text: '“喂——听得见吗？听得见我就把窗开着了，不锁。”' },
  ];

  function syncSlipsUI() {
    if (!id('folioDesk').parentElement.hidden || Archive.getMode() === 'read') folioDesk.render();
    const html = SLIP_DEFS
        .filter(s => discoveredFrags.has(s.id) && Archive.isVisible(s.href.slice(1)))
        .map(s =>
          '<a class="pd-slip" href="' + s.href + '">' +
            '<span class="pd-slip-meta">' + escapeHtml(s.label + ' · ' + s.where) + '</span>' +
            '<span class="pd-slip-text">' + escapeHtml(s.text) + '</span>' +
          '</a>'
        ).join('');
    slipsList.innerHTML = html || '<p class="pd-empty">另有旧纸条散在卷外。翻翻照片背面，留心窗扣和收音机的刻度。</p>';
  }

  function recordFragment(fid) {
    if (Archive.getMode() !== 'arg') return;
    const k = String(fid);
    if (!k) return;
    if (!discoveredFrags.has(k)) {
      discoveredFrags.add(k);
      Archive.recordEvidence('fragment:' + k);
    }
    syncSlipsUI();
  }

  function syncFragmentVeils(page) {
    if (!page) return;
    page.querySelectorAll('[data-frag]').forEach(el => {
      if (el.classList.contains('is-open-story')) return;
      const fid = String(el.dataset.frag || '');
      const revealed = fid === '0' || discoveredFrags.has(fid) || el.dataset.manualOpen === 'true';
      el.classList.toggle('is-revealed', revealed);
      el.classList.toggle('is-veiled', !revealed);
      el.classList.toggle('is-peeking', el.dataset.manualOpen === 'true');
      el.dataset.fragState = revealed ? 'revealed' : 'veiled';
      if (!revealed && !el.hasAttribute('tabindex')) el.tabIndex = 0;
    });
  }

  function hydrateImages(container) {
    if (!offlineAssets || !container) return;
    container.querySelectorAll('img[data-offimg]').forEach(img => {
      if (img.dataset.offHydrated === '1') return;
      const dataUrl = offlineAssets[img.dataset.offimg];
      if (dataUrl) {
        img.src = dataUrl;
        img.dataset.offHydrated = '1';
      }
    });
  }
  // Hydrate only landing/hub images at boot; reading articles hydrate lazily on first entry!
  hydrateImages(id('hub'));

  // Exact valid offset map (visible panes + <template data-hidden-offset="N">)
  const availableOffsets = new Map();
  pages.forEach(p => {
    const valid = new Set();
    p.querySelectorAll('[data-offset-pane]').forEach(el => {
      const n = Number(el.dataset.offsetPane);
      if (Number.isSafeInteger(n) && n >= 0) valid.add(n);
    });
    p.querySelectorAll('template[data-hidden-offset]').forEach(tm => {
      const n = Number(tm.dataset.hiddenOffset);
      if (Number.isSafeInteger(n) && n >= 0) valid.add(n);
    });
    if (valid.size) availableOffsets.set(p.id, valid);
  });

  function isHiddenOffset(pageId, idx) {
    const p = id(pageId);
    return !!(p && p.querySelector('template[data-hidden-offset="' + idx + '"]'));
  }

  // Default 9 temporal phase milestones (4th dimension tau in [0, 1])
  const DEFAULT_EPOCHS = [
    { tau: 0.06, short: '1998', label: '序章 · 两个愿望', span: '1998 — 2021', major: true },
    { tau: 0.16, short: '2022', label: '窗外的人', span: '2022 — 2046', major: true },
    { tau: 0.26, short: '2056', label: '两个包包', span: '2056 — 2063', major: false },
    { tau: 0.35, short: '2076', label: '第五十三站', span: '2075 — 2088', major: false },
    { tau: 0.43, short: '2089', label: '日蚀深渊', span: '2089 — 2214', major: true },
    { tau: 0.58, short: '19842', label: '典籍锁', span: '2214 — 25979', major: false },
    { tau: 0.72, short: '31017', label: '白缝双岸', span: '30891 — 38910', major: true },
    { tau: 0.84, short: '40353', label: '从里面开门', span: '40161 — 40353', major: true },
    { tau: 0.95, short: '别处', label: '时间之外', span: '∞', major: true },
  ];

  const hasValidEpochs = rawWorldData
    && Array.isArray(rawWorldData.epochs)
    && rawWorldData.epochs.length >= 4
    && rawWorldData.epochs.every(e => e && typeof e.tau === 'number' && isFinite(e.tau));

  const epochs = hasValidEpochs
    ? rawWorldData.epochs.map(e => ({
        tau: clamp(e.tau, 0, 1),
        short: e.short || e.year || '',
        label: e.label || e.title || '',
        span: e.span || e.short || '',
        major: e.major !== false,
      }))
    : DEFAULT_EPOCHS;

  function parseYearNum(str) {
    if (!str) return 0;
    const m = String(str).match(/(\d{4,5})/);
    return m ? Number(m[1]) : 0;
  }

  function yearToTau(yr, grp) {
    if (grp === 'else') return 0.95;
    if (!yr) return grp === 'core' ? 0.30 : 0.5;
    if (yr <= 2021) return 0.04 + ((yr - 1998) / 24) * 0.08;
    if (yr <= 2055) return 0.14 + ((yr - 2022) / 34) * 0.10;
    if (yr <= 2074) return 0.25 + ((yr - 2056) / 19) * 0.08;
    if (yr <= 2088) return 0.33 + ((yr - 2075) / 14) * 0.07;
    if (yr <= 2214) return 0.41 + ((yr - 2089) / 126) * 0.06;
    if (yr <= 26000) return 0.48 + ((yr - 2214) / 24000) * 0.18;
    if (yr <= 39500) return 0.67 + ((yr - 26000) / 13500) * 0.13;
    return 0.80 + clamp((yr - 39500) / 1000, 0, 1) * 0.07;
  }

  function groupHue(grp, idx) {
    if (grp === 'core') return (330 + idx * 14) % 360;
    if (grp === 'one' || grp === 'shelf1') return 212 + (idx % 6) * 5;
    if (grp === 'two' || grp === 'shelf2') return 196 + (idx % 8) * 6;
    if (grp === 'else') return 36 + (idx % 5) * 8;
    return 222;
  }

  // Build deterministic 62-node 4D world coordinates (prefers #worlddata, falls back cleanly to DOM + #searchdata)
  function buildWorldNodes() {
    // Collect links from existing hub constellation markup if available
    const domLinks = new Map();
    const domGroups = new Map();
    list('[data-code][data-links]').forEach(el => {
      domLinks.set(el.dataset.code, (el.dataset.links || '').split(',').filter(Boolean));
    });
    catRows.forEach(row => {
      if (row.dataset.code && row.dataset.group) domGroups.set(row.dataset.code, row.dataset.group);
    });

    let items = [];
    if (rawWorldData && Array.isArray(rawWorldData.works) && rawWorldData.works.length) {
      items = rawWorldData.works.map((w, idx) => {
        const grp = w.group || domGroups.get(w.id) || 'one';
        const yr = Number(w.year) || parseYearNum(w.time);
        const rawPos = Array.isArray(w.pos) && w.pos.length === 3 ? w.pos : null;
        return {
          id: w.id,
          doc_id: w.doc_id || (/^doc-/i.test(w.id) ? w.id.replace(/^doc-/i, 'EETO-') : ''),
          title: w.title || w.id,
          short_title: w.short_title || '',
          displayTitle: w.short_title || ((grp === 'core' && w.title && w.title.includes('\u3000'))
            ? w.title.split('\u3000').slice(1).join(' ')
            : (w.title || w.id)),
          group: grp,
          category: w.category || '',
          form: w.form || '',
          time: w.time || '',
          year: yr,
          tau: typeof w.tau === 'number' ? clamp(w.tau, 0, 1) : yearToTau(yr, grp),
          wx: rawPos ? Number(rawPos[0]) : null,
          wy: rawPos ? Number(rawPos[1]) : null,
          wz: rawPos ? clamp(Number(rawPos[2]), 0.08, 1) : 0.45,
          archetype: w.archetype || '',
          theme: w.theme || w.id,
          font_voice: w.font_voice || '',
          hue: typeof w.hue === 'number' ? w.hue : groupHue(grp, idx),
          hume: typeof w.hume === 'number' ? clamp(w.hume, 0, 1) : 0.5,
          deck: w.deck || '',
          links: Array.isArray(w.links) ? w.links : (domLinks.get(w.id) || []),
          tier: (grp === 'core' || grp === 'one' || grp === 'two' || grp === 'else') ? 'primary' : 'sat',
          unlisted: !!w.unlisted,
          passcodes: Array.isArray(w.passcodes) ? w.passcodes : null,
          offsets: Array.isArray(w.offsets) ? w.offsets : null,
        };
      });
    } else {
      items = searchRecords.map((rec, idx) => {
        const grp = domGroups.get(rec.id) || (rec.id.startsWith('doc-') ? 'core' : 'one');
        const yr = parseYearNum(rec.time);
        const secEl = id(rec.id);
        return {
          id: rec.id,
          doc_id: /^doc-/i.test(rec.id) ? rec.id.replace(/^doc-/i, 'EETO-') : '',
          title: rec.title,
          short_title: rec.title.includes('\u3000') ? rec.title.split('\u3000')[1] : rec.title,
          displayTitle: (grp === 'core' && rec.title.includes('\u3000')) ? rec.title.split('\u3000')[1] : rec.title,
          group: grp,
          form: rec.form,
          time: rec.time,
          year: yr,
          tau: secEl && secEl.dataset.tau ? clamp(Number(secEl.dataset.tau), 0, 1) : yearToTau(yr, grp),
          wx: null, wy: null, wz: grp === 'core' ? 0.52 : (grp === 'one' || grp === 'two' ? 0.65 : 0.35),
          archetype: secEl ? (secEl.dataset.archetype || '') : '',
          theme: secEl ? (secEl.dataset.theme || rec.id) : rec.id,
          font_voice: secEl ? (secEl.dataset.fontVoice || '') : '',
          hue: groupHue(grp, idx),
          hume: 0.5,
          deck: rec.deck || '',
          links: domLinks.get(rec.id) || [],
          tier: (grp === 'core' || grp === 'one' || grp === 'two' || grp === 'else') ? 'primary' : 'sat',
          offsets: null,
        };
      });
    }

    // Ensure every node has a graceful 3D spatial position (if missing or out of bounds)
    const buckets = { core: [], one: [], shelf1: [], two: [], shelf2: [], else: [] };
    items.forEach(n => { (buckets[n.group] || buckets.one).push(n); });

    const needLayout = items.some(n => n.wx === null || !isFinite(n.wx) || Math.abs(n.wx) > 2.2);
    if (needLayout) {
      // 12-star Core Astrolabe Outer Crown Ring (30° intervals, framing Aido's Sanctuary!)
      buckets.core.forEach((n, i) => {
        if (n.wx !== null && isFinite(n.wx) && Math.abs(n.wx) <= 1.8) return;
        const ang = (i / Math.max(1, buckets.core.length)) * Math.PI * 2 - Math.PI * 0.5;
        n.wx = Math.cos(ang) * 0.64;
        n.wy = Math.sin(ang) * 0.52 - 0.02;
        n.wz = 0.55;
      });
      // Season 1 winding stream (left wing outside Sanctuary)
      buckets.one.forEach((n, i) => {
        if (n.wx !== null && isFinite(n.wx) && Math.abs(n.wx) <= 1.8) return;
        const k = i / Math.max(1, buckets.one.length - 1);
        n.wx = -1.04 + k * 0.36 + Math.sin(i * 1.9) * 0.06;
        n.wy = -0.38 + k * 0.72;
        n.wz = 0.66;
      });
      buckets.shelf1.forEach((n, i) => {
        if (n.wx !== null && isFinite(n.wx) && Math.abs(n.wx) <= 1.8) return;
        const ang = Math.PI * 0.62 + (i / Math.max(1, buckets.shelf1.length)) * Math.PI * 0.78;
        const rad = 0.78 + (i % 3) * 0.14;
        n.wx = Math.cos(ang) * rad - 0.16;
        n.wy = Math.sin(ang) * rad * 0.62;
        n.wz = 0.36;
      });
      // Season 2 mirrored arc (right wing outside Sanctuary)
      buckets.two.forEach((n, i) => {
        if (n.wx !== null && isFinite(n.wx) && Math.abs(n.wx) <= 1.8) return;
        const k = i / Math.max(1, buckets.two.length - 1);
        n.wx = 0.68 + k * 0.36 + Math.cos(i * 1.7) * 0.06;
        n.wy = -0.38 + k * 0.72;
        n.wz = 0.70;
      });
      buckets.shelf2.forEach((n, i) => {
        if (n.wx !== null && isFinite(n.wx) && Math.abs(n.wx) <= 1.8) return;
        const ang = -Math.PI * 0.38 + (i / Math.max(1, buckets.shelf2.length)) * Math.PI * 0.78;
        const rad = 0.78 + (i % 3) * 0.14;
        n.wx = Math.cos(ang) * rad + 0.16;
        n.wy = Math.sin(ang) * rad * 0.64;
        n.wz = 0.40;
      });
      // 5 Elsewhere Vertical-Slit Halo (outer lower/upper arc)
      buckets.else.forEach((n, i) => {
        if (n.wx !== null && isFinite(n.wx) && Math.abs(n.wx) <= 1.8) return;
        const ang = Math.PI * 0.18 + (i / Math.max(1, buckets.else.length - 1)) * Math.PI * 0.64;
        n.wx = Math.cos(ang) * 0.92;
        n.wy = Math.sin(ang) * 0.64;
        n.wz = 0.76;
      });
    } else {
      // Gently normalize external coordinates into [-1.22, 1.22] x [-0.68, 0.68]
      let maxAbsX = 0.01, maxAbsY = 0.01;
      items.forEach(n => {
        if (Math.abs(n.wx) > maxAbsX) maxAbsX = Math.abs(n.wx);
        if (Math.abs(n.wy) > maxAbsY) maxAbsY = Math.abs(n.wy);
      });
      const sx = maxAbsX > 1.22 ? 1.16 / maxAbsX : 1;
      const sy = maxAbsY > 0.70 ? 0.64 / maxAbsY : 1;
      items.forEach(n => { n.wx *= sx; n.wy *= sy; });
    }

    // Dual-layer Sanctuary protection (world space): keep ALL stars outside Aido's central portrait ellipse!
    const sancRx = 0.56, sancRy = 0.48;
    const enforceSanctuary = n => {
      const nx = n.wx / sancRx, ny = n.wy / sancRy;
      const r = Math.hypot(nx, ny);
      if (r < 1.04) {
        const ang = r > 0.001 ? Math.atan2(ny, nx) : (n.group === 'one' || n.group === 'shelf1' ? Math.PI : 0);
        n.wx = Math.cos(ang) * sancRx * 1.08;
        n.wy = Math.sin(ang) * sancRy * 1.08;
      }
    };
    items.forEach(enforceSanctuary);

    // Deterministic repulsion pass + sanctuary re-clamp so nodes breathe harmoniously
    for (let step = 0; step < 16; step++) {
      for (let i = 0; i < items.length; i++) {
        for (let j = i + 1; j < items.length; j++) {
          const a = items[i], b = items[j];
          const dx = b.wx - a.wx, dy = b.wy - a.wy;
          const d = Math.hypot(dx, dy);
          const minD = (a.group === 'core' && b.group === 'core') ? 0.16 : 0.135;
          if (d < minD && d > 0.0001) {
            const push = (minD - d) * 0.34;
            const nx = dx / d, ny = dy / d;
            a.wx = clamp(a.wx - nx * push, -1.24, 1.24);
            a.wy = clamp(a.wy - ny * push, -0.72, 0.72);
            b.wx = clamp(b.wx + nx * push, -1.24, 1.24);
            b.wy = clamp(b.wy + ny * push, -0.72, 0.72);
          }
        }
      }
      items.forEach(enforceSanctuary);
    }
    return items;
  }

  // Extract 15 milestone letter captions directly from rendered #letters DOM
  function extractLetterMilestones() {
    const out = [];
    list('#letters .letter-entry').forEach(art => {
      const metaEl = art.querySelector('.letter-meta span');
      const p = art.querySelector('p');
      if (!metaEl || !p) return;
      const m = metaEl.textContent.match(/第\s*(\d+)\s*封\s*·?\s*([\d.]*)/);
      if (m) out.push([Number(m[1]), m[2] || '', p.textContent.trim().slice(0, 44)]);
    });
    return out;
  }

  const worldNodes = buildWorldNodes();
  const worldNodeMap = new Map(worldNodes.map(n => [n.id, n]));
  const letterMilestones = extractLetterMilestones();

  // Persistence & Toy Bridge
  const quietPositionKey = 'aido.quiet.position';
  function loadReaderData(name) {
    try { return JSON.parse(localStorage.getItem(name)) || {}; } catch (_) { return {}; }
  }
  function bookmark({ last = '', offset = 0, y = 0 } = {}) {
    return { last: typeof last === 'string' ? last : '', offset, y: Number.isFinite(y) && y >= 0 ? y : 0 };
  }
  const savedReader = loadReaderData(key);
  const { theme = 'dark', size = 18, font = 'serif' } = savedReader;
  const state = { theme, size, font };
  const positions = { arg: bookmark(savedReader), read: bookmark(loadReaderData(quietPositionKey)) };
  let current = '', currentMode = 'atlas', filterVal = 'all', timer = 0, locked = false, lastQuery = '';
  let returnPassage = null;
  let lastTrigger = null;
  let previousArchiveMode = Archive.getMode();

  function workHash(code, offset) {
    return '#' + code + (offset > 0 ? '/offset/' + offset : '');
  }

  function resumeTarget() {
    const { last, offset, y } = positions[Archive.getMode()];
    if (!Archive.isVisible(last)) return null;
    // Importing an older save can revoke access to a previously open revision.
    if (!Number.isSafeInteger(offset) || !Archive.canAccessOffset(last, offset)) {
      return { last, hash: '#' + last, y: 0 };
    }
    return { last, hash: workHash(last, offset), y };
  }

  function markPosition(page, y) {
    const pos = positions[Archive.getMode()];
    pos.last = page.id;
    pos.offset = Number(page.dataset.activeOffset || 0);
    pos.y = y;
  }

  let cloudTimer = 0, cloudLastJson = '', cloudRetries = 0;

  function saveLocal(mode) {
    try {
      if (mode === 'read') {
        localStorage.setItem(quietPositionKey, JSON.stringify(positions.read));
        // Share appearance only. A quiet tab must not replace a newer investigation bookmark.
        const saved = loadReaderData(key);
        if (Object.keys(state).every(name => state[name] === saved[name])) return;
        localStorage.setItem(key, JSON.stringify({ ...saved, ...state }));
      } else {
        localStorage.setItem(key, JSON.stringify({ ...state, ...positions.arg }));
      }
    } catch (_) {}
  }

  function save(syncCloud, immediate = false) {
    saveLocal(Archive.getMode());
    if (syncCloud) scheduleCloudSync(immediate);
  }

  function applyToyContainer(info) {
    if (!info || typeof info !== 'object') return;
    const sa = info.safeArea || info.safeAreaInsets || info.insets || info;
    const st = root.style;
    const px = v => (typeof v === 'number' && isFinite(v) && v >= 0) ? (v + 'px') : null;
    if (px(sa.top)) st.setProperty('--sat', px(sa.top));
    if (px(sa.bottom)) st.setProperty('--sab', px(sa.bottom));
    if (px(sa.left)) st.setProperty('--sal', px(sa.left));
    if (px(sa.right)) st.setProperty('--sar', px(sa.right));
  }

  function toySupported(ability) {
    const toy = window.toy;
    if (!toy) return Promise.resolve(false);
    if (typeof toy.isSupport !== 'function') return Promise.resolve(true);
    try { return Promise.resolve(toy.isSupport(ability)).then(v => !!v).catch(() => false); }
    catch (_) { return Promise.resolve(false); }
  }

  let pendingToyCloud = null;

  function flushPendingToyCloud() {
    if (!pendingToyCloud || Archive.getMode() !== 'arg') return;
    const data = pendingToyCloud;
    pendingToyCloud = null;
    if (Array.isArray(data.read)) Archive.mergeLegacyRead(data.read);
    if (data.last && !positions.arg.last && Archive.isVisible(data.last)) {
      positions.arg = bookmark({ last: data.last });
    }
    cloudLastJson = JSON.stringify({ theme: state.theme, size: state.size, font: state.font, read: Archive.getState().read, last: positions.arg.last });
    saveLocal('arg');
    syncReadMarks();
  }

  function scheduleCloudSync(immediate = false) {
    const toy = window.toy;
    if (!toy || typeof toy.setCloudStorage !== 'function') return;
    clearTimeout(cloudTimer);
    if (Archive.getMode() !== 'arg') return;
    const sync = () => {
      if (Archive.getMode() !== 'arg') return;
      toySupported('setCloudStorage').then(ok => {
        if (!ok || Archive.getMode() !== 'arg') return;
        const payload = JSON.stringify({ theme: state.theme, size: state.size, font: state.font, read: Archive.getState().read, last: positions.arg.last });
        if (payload === cloudLastJson) return;
        try {
          Promise.resolve(toy.setCloudStorage({ key, value: payload }))
            .then(() => { cloudLastJson = payload; cloudRetries = 0; })
            .catch(err => {
              if (err && Number(err.code) === 307044 && cloudRetries < 3 && Archive.getMode() === 'arg') {
                cloudRetries++;
                clearTimeout(cloudTimer);
                cloudTimer = setTimeout(() => scheduleCloudSync(), 3000 * Math.pow(2, cloudRetries));
              }
            });
        } catch (_) {}
      });
    };
    if (immediate) sync();
    else cloudTimer = setTimeout(sync, 2800);
  }

  function initToyBridge() {
    const toy = window.toy;
    if (!toy) return;
    if (typeof toy.getContainerState === 'function') {
      toySupported('getContainerState').then(ok => {
        if (!ok) return;
        try { Promise.resolve(toy.getContainerState()).then(applyToyContainer).catch(() => {}); } catch (_) {}
      });
    }
    if (typeof toy.onContainerChange === 'function') {
      try { toy.onContainerChange(applyToyContainer); } catch (_) {}
    }
    requestToyUserProfile(false);
    if (typeof toy.getCloudStorage === 'function') {
      toySupported('getCloudStorage').then(ok => {
        if (!ok) return;
        try {
          Promise.resolve(toy.getCloudStorage({ key })).then(res => {
            const raw = typeof res === 'string' ? res : (res && (res.value || res.data));
            if (!raw) return;
            const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
            if (!parsed || typeof parsed !== 'object') return;
            if (parsed.theme === 'dark' || parsed.theme === 'light') state.theme = parsed.theme;
            if ([16, 18, 21].includes(Number(parsed.size))) state.size = Number(parsed.size);
            if (parsed.font === 'serif' || parsed.font === 'kai') state.font = parsed.font;
            if (Archive.getMode() === 'arg') {
              if (Array.isArray(parsed.read)) Archive.mergeLegacyRead(parsed.read);
              if (parsed.last && !positions.arg.last && Archive.isVisible(parsed.last)) {
                positions.arg = bookmark({ last: parsed.last });
              }
              cloudLastJson = JSON.stringify({ theme: state.theme, size: state.size, font: state.font, read: Archive.getState().read, last: positions.arg.last });
            } else {
              pendingToyCloud = {
                read: Array.isArray(parsed.read) ? parsed.read.slice() : null,
                last: typeof parsed.last === 'string' ? parsed.last : '',
              };
            }
            saveLocal(Archive.getMode());
            appearance();
            syncReadMarks();
          }).catch(() => {});
        } catch (_) {}
      });
    }
  }

  function rememberPosition() {
    const pos = positions[Archive.getMode()];
    if (!locked && current && current === pos.last && pos.offset === Number(id(current).dataset.activeOffset || 0)) {
      pos.y = window.scrollY;
    }
    try { history.replaceState(Object.assign({}, history.state || {}, { y: window.scrollY }), '', location.href); } catch (_) {}
  }

  function appearance() {
    const isLight = state.theme === 'light';
    body.classList.toggle('dark', !isLight);
    body.dataset.font = state.font || 'serif';
    root.style.setProperty('--read', state.size + 'px');
    list('[data-size]').forEach(b => b.classList.toggle('active', Number(b.dataset.size) === state.size));
    list('[data-theme]').forEach(b => b.classList.toggle('active', b.dataset.theme === state.theme));
    list('[data-font]').forEach(b => b.classList.toggle('active', b.dataset.font === (state.font || 'serif')));
    if (scene && scene.setThemeLight) scene.setThemeLight(isLight);
  }

  function settings(open) {
    pref.hidden = !open;
    const btn = id('set');
    if (btn) btn.setAttribute('aria-expanded', String(open));
    id('tocSettings').setAttribute('aria-expanded', String(open));
    const hud = id('topbar');
    if (hud) hud.classList.toggle('has-open-prefs', open);
  }

  const LEVEL_LABELS = {
    L1: 'L1 公开',
    L2: 'L2 受限',
    L3: 'L3 机密',
    L4: 'L4 绝密',
    L0: 'L0 · 窗外',
  };
  let operatorName = '观测终端';
  let operatorSource = 'default';
  let guideConfirmed = false;

  function setOperatorIdentity(name, source) {
    const clean = String(name || '').trim().replace(/[\r\n\t]+/g, ' ').slice(0, 32);
    if (!clean) return;
    operatorName = clean;
    operatorSource = source || operatorSource;
    if (operatorBadge) {
      operatorBadge.textContent = operatorName;
      operatorBadge.title = source === 'toy'
        ? ('当前账号：' + operatorName)
        : source === 'local'
          ? ('本地测试终端：' + operatorName)
          : ('当前观测终端：' + operatorName);
      operatorBadge.classList.toggle('is-clickable', !!(window.toy && source !== 'toy'));
    }
    if (guideModal && !guideModal.hidden) renderGuideModal();
    if (paperDesk && !paperDesk.hidden) renderDesk();
  }

  function extractToyName(res) {
    if (!res || typeof res !== 'object') return '';
    const u = res.userInfo || res.user || res.data || res;
    if (!u || typeof u !== 'object') return '';
    return String(u.nickname || u.uname || u.name || u.userName || '').trim();
  }

  function requestToyUserProfile(fromGesture) {
    const toy = window.toy;
    if (!toy) return;
    const direct = extractToyName(toy.userInfo || toy.account || toy.profile);
    if (direct) {
      setOperatorIdentity(direct, 'toy');
      try { localStorage.setItem('aido.operator.toy', direct); } catch (_) {}
      return;
    }
    const methods = ['getUserProfile', 'getUserInfo', 'get_user_profile'];
    const callMethod = name => {
      if (typeof toy[name] !== 'function') return false;
      toySupported(name).then(ok => {
        if (!ok) return;
        try {
          Promise.resolve(toy[name]()).then(res => {
            const nick = extractToyName(res);
            if (!nick) return;
            setOperatorIdentity(nick, 'toy');
            try { localStorage.setItem('aido.operator.toy', nick); } catch (_) {}
          }).catch(() => {});
        } catch (_) {}
      });
      return true;
    };
    for (let i = 0; i < methods.length; i++) {
      if (callMethod(methods[i])) {
        if (!fromGesture && operatorBadge) operatorBadge.classList.add('is-clickable');
        return;
      }
    }
  }

  function initOperatorIdentity() {
    let cachedToy = '';
    try { cachedToy = localStorage.getItem('aido.operator.toy') || ''; } catch (_) {}
    if (window.toy && cachedToy) {
      setOperatorIdentity(cachedToy, 'toy');
      return;
    }
    const isLocalOrigin = location.hostname === '127.0.0.1' || location.hostname === 'localhost' || location.protocol === 'file:';
    if (isLocalOrigin) {
      const metaHost = document.querySelector('meta[name="local-host"]');
      const localHost = (metaHost && metaHost.getAttribute('content')) || window.__LOCAL_HOST__ || '';
      if (String(localHost).trim()) {
        setOperatorIdentity(localHost, 'local');
        return;
      }
    }
    setOperatorIdentity('观测终端', 'default');
  }

  function researcherTitle() {
    return (operatorSource === 'toy' || operatorSource === 'local') && operatorName && operatorName !== '观测终端'
      ? (operatorName + ' 研究员')
      : '研究员';
  }
  function formatMailBody(text) {
    return String(text || '').replace(/研究员/g, researcherTitle());
  }
  function buildProgressGuidance() {
    const st = Archive.getState();
    const cases = Archive.getCases();
    const mails = Archive.getMails();
    const ev = new Set(st.evidence);
    const vis = idStr => Archive.isVisible(idStr);
    const byId = cid => cases.find(c => c.id === cid);
    const who = researcherTitle();

    if (st.endingReached) {
      if (!st.windowUnlatched) {
        return {
          stage: 'L0 · 窗外 · 去推开最后一扇窗',
          body: who + '，终局应答已经留好位置，《零号底稿：两场真雪》现已解锁。现在点下面按钮进去，拨开文中的铜插销。',
          actions: [{ href: '#unlisted-1081', label: '前往《零号底稿》' }],
          caseObj: null,
        };
      }
      if (!st.loopSent) {
        return {
          stage: 'L0 · 窗外 · 把首信寄回入口',
          body: who + '，铜插销已经拨开，最初那封没写年代的信终于补上了「40353.03.30」。回到《零号底稿》窗下点「送回入口，完成闭环」，就能合上整条时间线。',
          actions: [{ href: '#unlisted-1081', label: '回到《零号底稿》窗下' }],
          caseObj: null,
        };
      }
      const left = Math.max(0, 67 - st.discovered.length);
      return {
        stage: 'L0 · 窗外 · 主线闭环已完成',
        body: left > 0
          ? (who + '，主线已经完整闭环，窗外正在下雪。星海里还有 ' + left + ' 卷旁支档案未显影，你可以继续点正文里的虚线词条或用编号检索补齐整张星图。')
          : (who + '，全部 67 卷星辰均已显影，2022 至 40353 年的完整档案都已留在这里。'),
        actions: [{ href: '#unlisted-1081', label: '重访《零号底稿》' }],
        caseObj: null,
      };
    }

    if (st.clearance === 'L1') {
      const c1 = byId('case-1');
      const foundEmpty = vis('empty'), foundElectric = vis('electric');
      const welcomeMail = mails.find(m => m.id === 'mail-welcome');
      if (!foundEmpty && !foundElectric) {
        if (welcomeMail && !welcomeMail.read && st.discovered.length <= 20) {
          return {
            stage: 'L1 公开 · 先看接入回执，再找第一份隐藏档案',
            body: who + '，你现在只能看到 67 卷里的 20 卷。建议先点右上角「信箱」读完 002 的接入通知；想直接开查的话，去《借我四十分钟》点正文里带虚线的「宋桂芳」「四只箱子」或「2031.09 货运听证记录」，就能带入检索追查第一份隐藏旧案。',
            actions: [{ openMail: true, label: '先看信箱' }, { href: '#leave', label: '去《借我四十分钟》' }, { href: '#window', label: '去《明晚还下雪吗》' }],
            caseObj: c1,
          };
        }
        return {
          stage: 'L1 公开 · 查清一处账实矛盾升 L2',
          body: who + '，要升到 L2 受限权限，只需查清 2031 货运案或 2040 供电案任意一份：去《借我四十分钟》点虚线词条「宋桂芳」「四只箱子」或「2031.09 货运听证记录」追查货运旧案，或者在检索栏输入「KF-2040-118」调出供电争议记录。',
          actions: [{ href: '#leave', label: '回到《借我四十分钟》' }, { searchTerm: '空船', label: '直接检索「空船」' }],
          caseObj: c1,
        };
      }
      const target = foundEmpty ? { href: '#empty', label: '去《满舱的空船》底部点核验' } : { href: '#electric', label: '去《谁在夜里用电》底部点核验' };
      return {
        stage: 'L1 公开 · 还差最后一步核验按钮',
        body: who + '，你已经把关键旧案找出来了，只差在正文底部点击「档案核验」确认矛盾。点完后权限会自动升至 L2 受限。',
        actions: [target],
        caseObj: c1,
      };
    }

    if (st.clearance === 'L2') {
      const c2 = byId('case-2');
      const need109 = !ev.has('ev_109_outlier');
      const needConsent = !ev.has('ev_self_consent');
      const parts = [];
      const actions = [];
      if (need109) {
        parts.push('① 核对 1 次原始验收与 108 次复跑（搜 TAP-HG-205604-K04 打开《物证移交卷》点文末核验，或在《EETO-002》点第 109 号异常格）');
        if (vis('will')) actions.push({ href: '#will', label: '去《物证移交卷》' });
        else if (vis('doc-002')) actions.push({ href: '#doc-002', label: '去《EETO-002》' });
        else actions.push({ searchTerm: 'TAP-HG-205604-K04', label: '检索「TAP-HG-205604-K04」' });
      }
      if (needConsent) {
        parts.push('② 核对「拒绝代办、保留本人确认」立场（在《明早九点》文末核验，或直接进《EETO-006》尝试代办后撤回，由本人确认）');
        if (vis('morning')) actions.push({ href: '#morning', label: '去《明早九点》' });
        else actions.push({ href: '#doc-006', label: '去《EETO-006》' });
      }
      return {
        stage: 'L2 受限 · 补齐 2056 河皋两项核验升 L3',
        body: who + '，升至 L3 机密需要两项核验同时完成。你目前还缺：' + parts.join('；') + '。',
        actions,
        caseObj: c2,
      };
    }

    if (st.clearance === 'L3') {
      const c3 = byId('case-3');
      const actions = [];
      if (vis('port')) actions.push({ href: '#port', label: '去《两份入港许可》点核验' });
      if (vis('doc-004')) actions.push({ href: '#doc-004?offset=7', label: '直达 EETO-004 末页' });
      if (vis('beacon')) actions.push({ href: '#beacon', label: '去《第七万零三号岸灯站》点核验' });
      if (vis('doc-007')) actions.push({ href: '#doc-007', label: '去《EETO-007》点核验' });
      if (!actions.length) actions.push({ searchTerm: '重复岸线', label: '检索「重复岸线」' }, { searchTerm: '短波接力', label: '检索「短波接力」' });
      return {
        stage: 'L3 机密 · 任选一条跨时代实证升 L4',
        body: who + '，这一步二选一即可升至 L4 绝密：① 检索「重复岸线」打开《两份入港许可》核对 31017 双签（或搜 XK-31017 打开《EETO-004》后把网址改成 ?offset=7）；② 检索「短波接力」打开《第七万零三号岸灯站》核对活体岸灯。',
        actions,
        caseObj: c3,
      };
    }

    // L4
    const c4 = byId('case-4');
    if (Archive.canOpenClimax()) {
      return {
        stage: 'L4 绝密 · 三份实证已齐，去调收音机',
        body: who + '，三项跨时代实证都已经复核完毕。现在打开《EETO-012》，把 2038 年旧收音机的指针拨到 1081.4 kHz，完成最后那道双端应答。',
        actions: [{ href: '#doc-012', label: '前往 2038 收音机（#doc-012）' }],
        caseObj: c4,
      };
    }
    const missing = [];
    const actions = [];
    if (!ev.has('ev_radio_phase_3_2s')) {
      missing.push('① 打开《EETO-012》切到 Offset 1，在文末核验 +3.2 s 延迟');
      actions.push({ href: '#doc-012?offset=1', label: '① 去 EETO-012 修订页' });
    }
    if (!ev.has('ev_phase_2056_backfill')) {
      missing.push('② 打开《EETO-011》切到 Offset 1（或《雨夜十九点四秒》），核验 98.7% 同相谱回填');
      actions.push({ href: '#doc-011?offset=1', label: '② 去 EETO-011 修订页' });
    }
    if (!ev.has('ev_bowtie_knot_diff')) {
      missing.push('③ 检索并打开《EETO-009》，核对 2089 死结与 40353 活扣');
      if (vis('doc-009')) actions.push({ href: '#doc-009', label: '③ 去《EETO-009》' });
      else actions.push({ searchTerm: 'EETO-009', label: '③ 检索「EETO-009」' });
    }
    return {
      stage: 'L4 绝密 · 还差这几项实证就能去调收音机',
      body: who + '，所有 40353 修订页（Offset 1）现在都能直接打开。请补齐以下核验：' + missing.join('；') + '。',
      actions,
      caseObj: c4,
    };
  }

  function renderGuideModal() {
    if (!guideModal || !guideMeta || !guideConfirmPane || !guideResultPane) return;
    const st = Archive.getState();
    const levelKey = st.endingReached ? 'L0' : st.clearance;
    const levelLabel = LEVEL_LABELS[levelKey] || st.clearance;
    guideMeta.innerHTML =
      '<span>终端 <strong>' + escapeHtml(operatorName) + '</strong></span>' +
      '<span>调查等级 <strong>' + escapeHtml(levelLabel) + '</strong></span>' +
      '<span>显影 <strong>' + st.discovered.length + '/67</strong></span>';
    guideConfirmPane.hidden = guideConfirmed;
    guideResultPane.hidden = !guideConfirmed;
    if (!guideConfirmed) return;

    const g = buildProgressGuidance();
    const actHtml = (g.actions || []).map(a => {
      if (a.openMail) return '<button type="button" class="desk-action" data-guide-open-mail>' + escapeHtml(a.label) + '</button>';
      return deskAction(a, a.label);
    }).join('');
    let deeperHtml = '';
    let deeperBtn = '';
    if (g.caseObj) {
      if (g.caseObj.hintLevel > 0) {
        deeperHtml = '<div class="case-hints">' + g.caseObj.hints.slice(0, g.caseObj.hintLevel).map(h =>
          '<p>' + escapeHtml(h.text) + '<span class="desk-actions">' +
          deskAction(h, h.searchTerm ? '带入检索' : '回到原文') +
          (h.actions || []).map(a => deskAction(a)).join('') + '</span></p>'
        ).join('') + '</div>';
      }
      if (g.caseObj.hintLevel < 4) {
        deeperBtn = '<button type="button" class="desk-action" data-guide-deeper="' + g.caseObj.id + '">' +
          (g.caseObj.hintLevel ? ('再深入一层提示 · ' + (g.caseObj.hintLevel + 1) + '/4') : '展开更细一层提示') + '</button>';
      }
    }
    guideResultPane.innerHTML =
      '<h3 class="guide-stage">' + escapeHtml(g.stage) + '</h3>' +
      '<p class="guide-body">' + escapeHtml(g.body) + '</p>' +
      (actHtml ? '<div class="desk-actions">' + actHtml + '</div>' : '') +
      deeperHtml +
      '<div class="desk-actions guide-foot">' +
        deeperBtn +
        '<button type="button" class="desk-action" data-guide-open-wall>查看完整证据墙</button>' +
        '<button type="button" class="desk-action" data-close-guide>收起</button>' +
      '</div>';
  }

  function toggleGuideModal(open) {
    if (!guideModal) return;
    if (open && Archive.getMode() === 'read') return;
    if (open) {
      if (scene && scene.prologueState && scene.prologueState().active) scene.finishPrologue();
      if (!toc.hidden) toggleMenu(false);
      if (drawer && !drawer.hidden) toggleDrawer(false);
      if (paperDesk && !paperDesk.hidden) toggleSlips(false);
      toggleWorldSearch(false);
      settings(false);
      guideConfirmed = false;
      renderGuideModal();
    }
    guideModal.hidden = !open;
    if (clearanceBadge) clearanceBadge.setAttribute('aria-expanded', String(open));
    root.classList.toggle('guide-open', open);
    if (open) {
      const btn = id('guideConfirmBtn');
      if (btn) btn.focus({ preventScroll: true });
    }
  }

  function toggleMenu(open) {
    if (open) { toggleDrawer(false); toggleSlips(false); toggleGuideModal(false); toggleWorldSearch(false); settings(false); }
    toc.hidden = !open;
    id('menu').setAttribute('aria-expanded', String(open));
    id('menu').setAttribute('aria-label', open ? '关闭菜单' : '更多导航');
    root.classList.toggle('menu-open', open);
    const m = id('worldMain');
    if (m) m.toggleAttribute('inert', open);
    if (open) {
      const first = toc.querySelector('a');
      if (first) first.focus({ preventScroll: true });
    }
    if (scene) scene.suspend(open);
  }

  function toggleDrawer(open) {
    if (open) {
      if (!toc.hidden) toggleMenu(false);
      toggleSlips(false);
      toggleGuideModal(false);
      toggleWorldSearch(false);
      settings(false);
    }
    drawer.hidden = !open;
    const btn = id('drawerBtn');
    if (btn) btn.setAttribute('aria-expanded', String(open));
    root.classList.toggle('drawer-open', open);
    if (open) {
      const curItem = drawer.querySelector('.dr-item.is-current') || drawer.querySelector('.dr-item');
      if (curItem) curItem.focus({ preventScroll: true });
    }
  }

  let selectedMail = '';
  let resumeSheet = '';
  function deskAction(action, label = action.label) {
    const text = escapeHtml(label);
    if (action.postcards) return '<button type="button" class="desk-action" data-open-postcards>' + text + '</button>';
    if (typeof action.folio === 'string') return '<button type="button" class="desk-action" data-start-folio="' +
      escapeHtml(action.folio) + '">' + text + '</button>';
    if (action.folio) return '<button type="button" class="desk-action" data-open-folio>' + text + '</button>';
    if (action.href) {
      const [work, offset = '0'] = action.href.slice(1).split('?offset=');
      if (Archive.canAccessOffset(work, Number(offset))) return '<a class="desk-action" href="' + action.href + '">' + text + '</a>';
    }
    if (action.searchTerm) return '<button type="button" class="desk-action" data-desk-search="' +
      escapeHtml(action.searchTerm) + '">' + text + '</button>';
    return '';
  }
  function pendingQueryActions() {
    const { pendingQueries, clearance } = Archive.getState();
    if (!pendingQueries.length) return '';
    return '<div class="desk-pending"><h3>上次没能打开的记录</h3>' + pendingQueries.map(item =>
      deskAction({ searchTerm: item.query }, item.query +
        (item.neededLevel !== 'L0' && item.neededLevel <= clearance ? ' · 现在可以检索 ›' : ' · 需 ' + item.neededLevel))).join('') + '</div>';
  }
  function inboxMails(level) {
    // At L1 the untimed note can arrive before the reader has opened the invitation.
    const mails = Archive.getMails();
    return level === 'L1' ? mails : mails.reverse();
  }
  function renderDesk() {
    const st = Archive.getState();
    const mails = inboxMails(st.clearance);
    const mail = mails.find(m => m.id === selectedMail);
    id('mailList').innerHTML = mails.map(m =>
      '<button type="button" class="mail-entry' + (m.read ? '' : ' is-unread') + '" data-mail-id="' + m.id +
      '" aria-pressed="' + (m.id === selectedMail) + '"><small>' + escapeHtml(m.sender) +
      '</small><strong>' + escapeHtml(m.subject) + '</strong><small>' + escapeHtml(m.date) + '</small></button>').join('');
    id('inboxPane').classList.toggle('has-mail-detail', !!mail);
    const hintLabel = st.endingReached || st.clearance === 'L3' || st.clearance === 'L4' ? '请求宁协助' : '请求 002 协助';
    id('mailDetail').innerHTML = mail ? '<button type="button" class="desk-action mail-back" data-mail-back>← 返回信箱</button>' +
      '<h2>' + escapeHtml(mail.subject) + '</h2><p class="mail-meta">' + escapeHtml(mail.sender) + ' · ' +
      escapeHtml(mail.date) + '</p><p class="mail-body">' + escapeHtml(formatMailBody(mail.body)) + '</p><div class="desk-actions">' +
      (mail.actions || []).map(action => deskAction(action)).join('') + '</div>' +
      (mail.assistActions ? '<details class="mail-assist"><summary>需要辅助检索？点击展开线索</summary>' +
        (mail.assistText ? '<p>' + escapeHtml(mail.assistText) + '</p>' : '') + '<div class="desk-actions">' +
        mail.assistActions.map(action => deskAction(action)).join('') + '</div>' +
        (mail.pending ? pendingQueryActions() : '') + '</details>' : '') : '<p class="pd-empty">选择一封来信</p>';
    if (mail?.afterword) {
      const { label, date, body } = mail.afterword;
      id('mailDetail').querySelector('.mail-body').insertAdjacentHTML('afterend',
        '<details class="mail-assist bridge-fold"><summary>' + escapeHtml(label) + '</summary>' +
        '<p class="mail-meta">' + escapeHtml(date) + '</p><p class="mail-body">' + escapeHtml(body) + '</p></details>');
      const fold = id('mailDetail').querySelector('.bridge-fold');
      fold.addEventListener('toggle', () => {
        if (fold.open) fold.scrollIntoView({ block: 'start', behavior: 'instant' });
      });
    }
    if (mail?.id === 'mail-keys' || mail?.id === 'mail-breakfast') {
      window.renderMailSheet(id('mailDetail'), mail.id, Archive, selectMail, () => {
        resumeSheet = mail.id;
        wsInput.value = '';
        toggleWorldSearch(true);
      });
    }
    if (mail?.id === 'mail-sleeve') {
      id('mailDetail').querySelector('.desk-actions').innerHTML =
        '<button type="button" class="desk-action" data-enclosed-mail="mail-breakfast">附页 · 两张早点铺的单子 ›</button>';
    }
    id('evidenceWall').innerHTML = Archive.getCases().map(c => {
      if (!c.available && !c.complete) {
        return '<section class="ev-case"><header><h3>' + c.from + ' → ' + c.to +
          ' · [需 ' + c.from + ' 权限解密]</h3></header><p class="pd-empty">[更高权限解锁后显示核验项目]</p></section>';
      }
      const items = c.items.map(item => {
        const visible = item.sources.filter(s => Archive.isVisible(s.href.slice(1).split('?')[0]));
        const links = visible.length ? visible.map(s => deskAction({ href: s.href }, '[回到原文] · ' + s.label)).join('') :
          deskAction(item.lead || item.sources[0], item.lead?.label || '查找线索 ›');
        return '<li class="' + (item.checked ? 'is-verified' : '') + '"><span>' +
          (item.checked ? '\u2713 ' : '\u25c7 ') + escapeHtml(item.label) + '</span>' +
          '<div class="desk-actions">' + links + '</div></li>';
      }).join('');
      const hints = c.hints.slice(0, c.hintLevel).map(h => '<p>' + escapeHtml(h.text) +
        '<span class="desk-actions">' + deskAction(h, h.searchTerm ? '带入检索' : '回到原文') +
        (h.actions || []).map(a => deskAction(a)).join('') + '</span></p>').join('');
      return '<section class="ev-case"><header><h3>' + escapeHtml(c.title) + '</h3><small>' +
        (c.complete ? '已复核' : c.available ? (c.verified ? '等待应答' : c.rule === 'any' ? '任选一份核验' : '逐项核验') : '待调阅') +
        '</small></header><ul>' + items + '</ul>' + (hints ? '<div class="case-hints">' + hints + '</div>' : '') +
        (c.available && c.hintLevel < 4 ? '<button type="button" class="desk-action" data-hint-case="' + c.id +
          '">' + hintLabel + (c.hintLevel ? ' · ' + (c.hintLevel + 1) + '/4' : '') + '</button>' : '') +
        (c.to === 'L0' && c.verified && !c.complete ? '<div class="desk-actions">' + deskAction({ href: '#doc-012' }, '前往 2038 收音机') + '</div>' : '') + '</section>';
    }).join('') + pendingQueryActions() + deskAction({ folio: true, label: '夹页联查 · 对照不同卷里的原件 ›' });
    syncSlipsUI();
    if (!id('postcardsPane').hidden) {
      if (!mails.some(m => m.id === 'mail-bridge')) return selectDeskTab('mail');
      hydrateImages(id('postcardsPane'));
      postcards.render();
    }
  }
  function selectDeskTab(tab) {
    // Returning to the desk ends this lookup. The next ordinary search is independent.
    folioDesk.endSearch();
    if (tab !== 'mail' || resumeSheet === 'mail-bridge') resumeSheet = '';
    id('mailDestination').textContent = '信箱';
    const active = tab === 'postcards' ? 'slips' : tab;
    list('#mailDesk [data-desk-tab]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.deskTab === active)));
    list('[data-desk-pane]').forEach(p => { p.hidden = p.dataset.deskPane !== tab; });
    renderDesk();
    if (tab === 'slips') id('folioDesk').parentElement.scrollTop = 0;
    if (tab === 'postcards') id('postcardsPane').scrollTop = 0;
  }
  function selectMail(mailId) {
    selectedMail = mailId;
    if (mailId) {
      Archive.markMailRead(mailId);
      if (toast.dataset.deskTab === 'mail') { toast.hidden = true; toastPriority = 0; }
    }
    renderDesk();
    id('mailDetail').scrollTop = 0;
  }
  function syncMailUI() {
    const st = Archive.getState(), quiet = st.mode === 'read';
    mailBtn.hidden = clearanceBadge.hidden = quiet;
    mailDesk.querySelector('[data-desk-tab="terminal"]').hidden = quiet;
    if (quiet) id('terminalPane').hidden = true;
    if (operatorCluster) operatorCluster.hidden = quiet;
    const levelKey = st.endingReached ? 'L0' : st.clearance;
    clearanceBadge.textContent = levelKey;
    clearanceBadge.dataset.label = LEVEL_LABELS[levelKey].slice(2);
    id('terminalPane').querySelector('[data-term-command="signal 1081.4"]').hidden = quiet || !(st.clearance === 'L4' || st.endingReached);
    clearanceBadge.title = '当前调查等级：' + LEVEL_LABELS[levelKey] + '（已显影 ' + st.discovered.length + '/67）· 点击查看阶段引导';
    const count = Archive.getUnreadCount();
    id('mailPurpose').hidden = quiet || st.clearance !== 'L1' || st.mailRead.includes('mail-welcome');
    id('mailBadge').textContent = count;
    id('mailBadge').hidden = count === 0;
    syncBrowserSignals();
    if (quiet && !paperDesk.hidden) toggleSlips(false);
    if (quiet && guideModal && !guideModal.hidden) toggleGuideModal(false);
    if (!paperDesk.hidden) renderDesk();
    if (guideModal && !guideModal.hidden) renderGuideModal();
  }
  function toggleSlips(open, tab = 'mail') {
    if (open && Archive.getMode() === 'read') return;
    if (!open && !paperDesk.hidden && !id('postcardsPane').hidden && Archive.getMode() === 'arg' &&
        (resumeSheet === 'mail-bridge' || !Archive.getMails().some(m => m.id === 'mail-bridge-back'))) {
      resumeSheet = 'mail-bridge';
      id('mailDestination').textContent = '回明信片';
    }
    if (!open && !paperDesk.hidden && !id('inboxPane').hidden && Archive.getMode() === 'arg' &&
        list('#mailDetail .keycard form input').some(input => input.value)) {
      // Readers can also leave by closing the letter and following a link in the margin.
      resumeSheet = selectedMail;
    }
    if (open) {
      if (scene.prologueState().active) scene.finishPrologue();
      if (toast.dataset.deskTab) { toast.hidden = true; toastPriority = 0; }
      if (!toc.hidden) toggleMenu(false);
      if (drawer && !drawer.hidden) toggleDrawer(false);
      if (guideModal && !guideModal.hidden) toggleGuideModal(false);
      toggleWorldSearch(false);
      settings(false);
      selectedMail = '';
      if (tab === 'mail' && resumeSheet === 'mail-bridge') tab = 'postcards';
      if (tab === 'postcards') {
        if (Archive.getMails().some(m => m.id === 'mail-bridge')) Archive.markMailRead('mail-bridge');
        else tab = 'mail';
      }
      selectDeskTab(tab);
    }
    paperDesk.hidden = !open;
    mailDesk.hidden = !open;
    mailBtn.setAttribute('aria-expanded', String(open));
    root.classList.toggle('slips-open', open);
    if (open) {
      if (tab === 'mail' && resumeSheet && Archive.getMails().some(m => m.id === resumeSheet)) {
        selectMail(resumeSheet);
        resumeSheet = '';
        id('mailDetail').querySelector('.keycard').scrollIntoView({ block: 'start' });
      } else if (tab === 'mail' && !matchMedia('(max-width: 640px)').matches) {
        const mails = inboxMails(Archive.getState().clearance);
        selectMail((mails.find(m => !m.read) || mails[0]).id);
      }
      mailDesk.querySelector('[data-desk-tab][aria-pressed="true"]').focus({ preventScroll: true });
    }
  }

  function toggleWorldSearch(open, autoCommit = false) {
    if (!ws) return;
    if (open) {
      if (!toc.hidden) toggleMenu(false);
      if (!drawer.hidden) toggleDrawer(false);
      toggleSlips(false);
      toggleGuideModal(false);
      settings(false);
    }
    ws.hidden = !open;
    const btn = id('searchTrigger');
    if (btn) btn.setAttribute('aria-expanded', String(open));
    root.classList.toggle('ws-open', open);
    if (open) {
      runWorldSearch(autoCommit === true);
      // Surface the reader's own lead when a detour raised their clearance.
      const feedback = id('wsArchiveFeedback');
      if (!autoCommit && feedback.hidden && wsInput.value && Archive.getMode() === 'arg' && !resumeSheet && !folioDesk.pendingPaper()) {
        const { pendingQueries, clearance } = Archive.getState();
        const ready = pendingQueries.find(item => item.neededLevel !== 'L0' && item.neededLevel <= clearance);
        if (ready) {
          feedback.hidden = false;
          feedback.innerHTML = deskAction({ searchTerm: ready.query }, '接着查「' + ready.query + '」 ›');
        }
      }
      if (wsInput) {
        wsInput.focus({ preventScroll: true });
        if (!autoCommit) wsInput.select();
      }
    } else if (scene && scene.setSearchFilter) {
      scene.setSearchFilter(null);
    }
  }

  function syncReadMarks() {
    const readSet = new Set(Archive.getRead());
    const total = catRows.filter(row => Archive.isVisible(row.dataset.code)).length;
    const readCount = catRows.filter(row => Archive.isVisible(row.dataset.code) && readSet.has(row.dataset.code)).length;
    const label = Archive.getMode() === 'read' ? '已读 ' + readCount + ' / 66' : '已显影 ' + Archive.visibleIds().length;

    catRows.forEach(a => a.classList.toggle('seen', readSet.has(a.dataset.code)));
    list('.dr-item').forEach(el => {
      if (el.dataset.code) el.classList.toggle('seen', readSet.has(el.dataset.code));
      el.classList.toggle('is-current', el.dataset.code === current);
    });
    const meter = id('readProgress');
    if (meter) meter.textContent = Archive.getMode() === 'arg' ? label + ' / 67 卷' : label;
    const hubMeter = id('hubReadMeter');
    if (hubMeter) hubMeter.textContent = label;
    const drStat = id('drawerStat');
    if (drStat) drStat.textContent = label;
    const catTotal = id('catTotal');
    if (catTotal) catTotal.textContent = String(total);

    if (scene && scene.setReadSet) scene.setReadSet([...readSet]);

    const start = id('start');
    start.href = '#window';
    start.textContent = '从第一扇窗开始';
    start.setAttribute('aria-label', start.textContent);
    const resume = resumeTarget();
    if (resume) {
      const h1 = id(resume.last).querySelector('h1');
      if (h1) {
        start.href = resume.hash;
        start.textContent = '继续阅读《' + h1.textContent.trim() + '》';
        start.setAttribute('aria-label', start.textContent);
      }
    }
  }

  const toast = id('argToast');
  let toastTimer = 0;
  let toastPriority = 0;
  let toastDuration = 3200;
  function hideToastLater() {
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.hidden = true; toastPriority = 0; }, toastDuration);
  }
  function showToast(message, priority = 0, tab = '', duration = 3200) {
    if (!toast.hidden && priority > 0 && priority < toastPriority) return;
    toastPriority = priority;
    toastDuration = duration;
    toast.dataset.deskTab = tab;
    toast.textContent = message;
    toast.hidden = false;
    hideToastLater();
  }
  let lastArchiveState = Archive.getState();
  let deliveredIds = new Set(Archive.getMails().map(mail => mail.id));
  function notifyArchiveProgress(event) {
    const st = Archive.getState();
    const mails = Archive.getMails();
    const arrived = mails.filter(mail => !deliveredIds.has(mail.id));
    const evidenceCase = event.type === 'evidence' && Archive.getCases().find(c => c.items.some(item => item.id === event.id));
    if (st.mode === 'arg' && lastArchiveState.mode === 'arg' && !['reset', 'import'].includes(event.type)) {
      if ((st.endingReached && !lastArchiveState.endingReached) || (st.clearance === 'L4' && lastArchiveState.clearance !== 'L4')) {
        console.info('[宁] 窗外开始落雪了。');
      } else if (st.clearance > lastArchiveState.clearance) {
        console.info('[002] ' + researcherTitle() + '，权限已更新，那份记录我替你留着了。');
      }
      if (st.endingReached && !lastArchiveState.endingReached) showToast('\u25c7 调阅权限已升至 L0 · 窗外', 3, 'cases');
      else if (st.clearance > lastArchiveState.clearance) showToast('\u25c7 调阅权限已升至 ' + st.clearance, 3, 'cases');
      else if (evidenceCase) {
        const c = evidenceCase;
        const progress = c.items.filter(item => item.checked).length + '/' + c.items.length;
        showToast(c.available ? (c.to === 'L0' ? '◇ 终局实证已核验' : '◇ 已核入证据墙') + '（' + progress + '）' : '◇ 已核入证据墙', 3, 'cases');
      } else if (arrived.length && !event.id?.startsWith('sleeve:') &&
          !event.id?.startsWith('postcards:') && event.id !== 'breakfast:checked') {
        showToast('\u2709 收到' + (arrived.length === 1 ? '一封' : arrived.length + ' 封') + '站内信 · 点击查看', 2, 'mail');
      } else if (event.type === 'discover' && ws.hidden && current !== 'catalog') {
        showToast('\u2726 新档案显影 · ' + Archive.getRecord(event.id).title, 1, 'cases');
      }
    }
    deliveredIds = new Set(mails.map(mail => mail.id));
    lastArchiveState = st;
  }
  toast.addEventListener('mouseenter', () => clearTimeout(toastTimer));
  toast.addEventListener('mouseleave', hideToastLater);

  function syncSealedLinks(scope = document) {
    scope.querySelectorAll('.crossref[data-target], .resonance-thread[data-target], .letter-ref[data-target], section.work a[href^="#"]').forEach(link => {
      const target = link.dataset.target || link.hash.slice(1);
      if (!Archive.isKnown(target)) return;
      link.dataset.target = target;
      if (link.dataset.realTitle === undefined) link.dataset.realTitle = link.title;
      const visible = Archive.isVisible(target);
      const meta = Archive.getMeta(target);
      link.classList.toggle('is-sealed', !visible);
      if (visible) {
        if (link.dataset.realTitle) link.title = link.dataset.realTitle;
      } else {
        link.removeAttribute('title');
      }
      if (link.classList.contains('resonance-thread')) {
        link.querySelector('span').textContent = visible ? link.dataset.realTitle : '检索 · ' + meta.lockedLabel;
        link.querySelector('small').hidden = !visible;
      } else if (link.classList.contains('letter-ref')) {
        link.textContent = '随信 · ' + (visible ? '《' + link.dataset.realTitle + '》' : meta.lockedLabel);
      }
    });
  }

  function openClue(link) {
    const old = id('archiveClue');
    if (old) old.remove();
    const meta = Archive.getMeta(link.dataset.target);
    const pop = document.createElement('span');
    pop.id = 'archiveClue';
    pop.className = 'archive-clue';
    pop.innerHTML = '<button type="button" id="clueSearch"><b>' + escapeHtml(meta.lockedLabel) +
      '</b><span>' + escapeHtml(meta.clueHint) + '</span><span class="clue-action">带入检索</span></button>' +
      '<button type="button" id="clueClose" aria-label="关闭旁注">×</button>';
    pop.dataset.hint = meta.clueHint;
    link.after(pop);
    pop.querySelector('button').focus({ preventScroll: true });
  }

  function syncTimeline() {
    list('.tl-archive-placeholder').forEach(el => el.remove());
    const keyOnly = id('timeline').classList.contains('key-only');
    const hideUnread = id('tlHideUnread').getAttribute('aria-pressed') === 'true';
    const read = new Set(Archive.getRead());
    list('.tl-era').forEach(era => {
      let inGap = false;
      era.querySelectorAll('.tl-row').forEach(row => {
        const refs = row.dataset.refs.split(',').filter(Boolean);
        const sealed = refs.length > 0 && refs.every(code => !Archive.isVisible(code));
        row.hidden = sealed;
        row.querySelectorAll('.tl-ref').forEach(a => {
          const code = a.hash.slice(1);
          const cell = a.closest('.tl-cell');
          cell.hidden = !Archive.isVisible(code);
          const summary = cell.querySelector('p');
          if (summary.dataset.original === undefined) summary.dataset.original = summary.textContent;
          summary.textContent = hideUnread && !read.has(code) ? '（尚未阅读该卷 · 点击前往阅读）' : summary.dataset.original;
        });
        if (keyOnly && row.dataset.key === 'false') return;
        if (sealed && !inGap) {
          const gap = document.createElement('p');
          gap.className = 'tl-archive-placeholder';
          gap.textContent = '\u25f7 部分纪年待校准';
          row.before(gap);
        }
        inGap = sealed;
      });
    });
  }

  function syncOffsetTabs() {
    const { offsets, mode } = Archive.getState();
    pages.filter(p => p.dataset.hasOffsets).forEach(page => {
      const meta = Archive.getMeta(page.id);
      page.querySelectorAll('.offset-tab').forEach(tab => {
        const idx = Number(tab.dataset.offsetTarget);
        const allowed = Archive.canAccessOffset(page.id, idx);
        tab.classList.toggle('is-offset-locked', !allowed);
        const lbl = tab.querySelector('.off-lbl');
        if (!tab.dataset.realTitle) tab.dataset.realTitle = tab.title;
        tab.title = allowed ? tab.dataset.realTitle : '需 ' + meta.offset_levels[idx] + ' 权限';
        const opened = idx === 0 || mode === 'read' || (offsets[page.id] || []).includes(idx);
        tab.dataset.unlocked = String(opened);
        lbl.textContent = allowed ? (opened ? tab.dataset.labelOpen : tab.dataset.labelSealed) : tab.title;
      });
      if (!page.querySelector('.manual-offset')) {
        const form = document.createElement('form');
        form.className = 'manual-offset';
        form.noValidate = true;
        form.innerHTML = '<button type="button" class="manual-toggle">手动校勘</button><span hidden><input type="number" step="1" required aria-label="校勘偏移量" placeholder="Offset"><button type="submit">调阅</button></span>';
        page.querySelector('.offset-bar').after(form);
        form.addEventListener('submit', e => {
          e.preventDefault();
          const val = form.querySelector('input').value;
          const idx = Number(val);
          if (!val || !availableOffsets.get(page.id).has(idx)) { showToast('未检出 Offset ' + val + ' 归档切片'); return; }
          setOffset(page, idx, true, 'anchor', false);
        });
      }
    });
  }

  function syncArchiveUI() {
    const archiveState = Archive.getState();
    const visibleIds = Archive.visibleIds();
    if (scene && scene.applyArchiveState) scene.applyArchiveState({ visibleIds, clearance: archiveState.clearance, endingReached: archiveState.endingReached });
    syncSnowUI();
    syncMailUI();
    syncPhotoTriggers();
    if (!lb.hidden) {
      if (archiveState.mode === 'read') renderPhotoMode('front');
      else renderPhotoMode(lb.dataset.mode);
    }
    syncQuestArticles();
    list('#drawer .dr-item[data-code], #preface [data-code]').forEach(el => {
      el.hidden = Archive.isKnown(el.dataset.code) && !Archive.isVisible(el.dataset.code);
    });
    list('#preface a[href^="#"]').forEach(a => {
      const target = a.hash.slice(1).split('/')[0];
      if (Archive.isKnown(target)) a.hidden = !Archive.isVisible(target);
    });
    list('#preface [data-astro]').forEach(el => { el.hidden = !Archive.isVisible(el.dataset.astro); });
    list('#preface [data-astro-panel]').forEach(el => {
      el.hidden = !Archive.isVisible(el.dataset.astroPanel) || el.dataset.astroPanel !== el.closest('.astrolabe-shell').dataset.active;
    });
    list('#preface [data-epoch-pane]').forEach(pane => {
      const link = pane.querySelector('.enter-link');
      const visible = Archive.isVisible(link.hash.slice(1));
      if (!visible) pane.hidden = true;
      list('#preface [data-epoch="' + pane.dataset.epochPane + '"]').forEach(el => { el.hidden = !visible; });
    });
    list('#preface .inline-refs').forEach(el => {
      const count = el.querySelectorAll('a:not([hidden])').length;
      el.hidden = count === 0;
      el.querySelector('summary').textContent = '旁证（' + count + '）';
    });
    list('#preface .pdf-quiet').forEach(el => { el.hidden = !Archive.isVisible('return'); });
    list('#drawer .dr-group:not(.dr-util)').forEach(group => { group.hidden = !group.querySelector('.dr-item:not([hidden])'); });
    list('.pd-zero-link').forEach(el => { el.hidden = !Archive.isVisible('unlisted-1081'); });
    id('archiveNotice').hidden = archiveState.mode === 'read' || visibleIds.length === 67;
    list('[data-archive-mode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.archiveMode === archiveState.mode)));
    id('argImport').disabled = id('argReset').disabled = archiveState.mode === 'read';
    syncSealedLinks();
    syncTimeline();
    syncOffsetTabs();
    syncReadMarks();
    runSearch();
    if (!ws.hidden) runWorldSearch();
  }

  function syncEvidence() {
    const evidence = Archive.getState().evidence;
    discoveredFrags = new Set(evidence.filter(e => e.startsWith('fragment:')).map(e => e.slice(9)));
    if (scene && scene.setMemoryAwakened) scene.setMemoryAwakened(Archive.getMode() === 'arg' && evidence.includes('memory:awakened'));
    syncSlipsUI();
  }

  const evidenceBars = [
    ["empty", "ev_cargo_contradiction", "核对矛盾：07:50 停收，07:55 四号柜才匹配成功"],
    ["electric", "ev_power_contradiction", "核对记录：KF-2040-118 按时复电，次晨步态仍未算完"],
    ["will", "ev_109_outlier", "核对实验：1 次原始验收与 108 次复跑对照"],
    ["morning", "ev_self_consent", "核对立场：拒绝代办，保留本人确认"],
    ["port", "ev_dual_sign", "核对双签：海港和冰港的第三泊位都获准入港"],
    ["beacon", "ev_shore_lantern", "核对原件：2030 停服传真与 33418 活体岸灯同源"],
    ["doc-007", "ev_shore_lantern", "核对原件：2030 停服传真与 33418 活体岸灯同源"],
    ["doc-012", "ev_radio_phase_3_2s", "记录相位延迟：+3.2 s 跨层回声", [1]],
    ["doc-011", "ev_phase_2056_backfill", "反时性回填：将 40353.03.18（98.7% 同相）核入 2056.04.14 河皋记录", [1]],
    ["last", "ev_phase_2056_backfill", "反时性回填：将 40353.03.18（98.7% 同相）核入 2056.04.14 河皋记录"],
    ["doc-009", "ev_bowtie_knot_diff", "核对查验记录 · 2089 死结与 40353.03.19 活扣", [0, 1, 2]]
  ];
  let quietWindowUnlatched = false, quietRadioFreq = 1078, loopDeferred = false;
  function syncSnowUI() {
    scene.setSnowLevel(Archive.getMode() === 'read' && quietWindowUnlatched ? 5 : Archive.getSnowLevel());
  }
  const exhibitVisits = new Set();
  const exhibitNotes = {
    "window": { "selector": ".window-observation", "evidence": "window:opened", "label": "木窗留缝", "note": "木窗留缝已记录，可以继续检索七月七的北窗。", "terms": ["七月七"] },
    "play": { "selector": ".bar-lanterns", "note": "照片背面还夹着次年的货签。船名叫「海石榴」。停服传真后来去了哪里，得听那份短波接力。", "terms": ["空船", "短波接力"] },
    "postcard": { "selector": ".artifact-postcard-wrap", "evidence": "postcard:turned", "label": "雾崖来片", "note": "邮戳在，划掉的是正文。照片夹里另有两条河皋的索引。", "terms": ["TAP-HG-205604-K04", "验收表第30题"] },
    "doc-002": { "selector": ".artifact-diffmatrix", "always": true, "note": "第 109 号格的保留锁与低权重词项复核记录有关。", "terms": ["DH-19842-0031", "TAP-HG-205604-K04"] },
    "doc-006": { "selector": ".aido-widget", "evidence": "ev_self_consent", "label": "核对「拒绝代办、保留本人确认」立场", "note": "本人确认的立场已核对，可以继续核查验收表第30题。", "terms": ["验收表第30题"] },
    "lexicon": { "selector": ".artifact-formchecks", "evidence": "ev_lexicon_pencil", "label": "词项铅笔划痕", "note": "划掉的铅笔痕指向拼写核定案 #0412 与典籍锁协议。", "terms": ["#0412", "典籍锁"] },
    "wake": { "selector": ".stone-slab", "evidence": "ev_wake_three_knocks", "label": "石面三声回音", "note": "三声回音已记录。关联记录指向 19.4 秒雨夜开灯与归乡时刻。", "terms": ["19.4秒", "大归乡"] },
    "clock": { "selector": ".footprint-audit", "evidence": "ev_clock_year7", "label": "第七年足印", "note": "第七年足印增量归零。关联线索指向《第二个夏天》。", "terms": ["第二个夏天"] },
    "spelling": { "selector": ".spelling-switch", "evidence": "ev_spelling_edo", "label": "Eeto / Edo 拼写分叉", "note": "Eeto / Edo 拼写分叉已核对，现可直接检索「别处的艾朵」关联卷宗。", "terms": ["16号房", "旧剧场", "第十三点"] },
    "bell": { "selector": ".elevator-panel", "note": "2F 门开无声、5F 通向天台。可顺着旅馆门牌或剧场帷幕继续检索。", "terms": ["16号房", "旧剧场"] },
    "hotel": { "selector": ".hotel-corridor", "evidence": "ev_hotel_door16", "label": "16 号房门缝星光", "note": "16 号房门缝星光已记录，关联线索指向《旧剧场》与《第十三点》。", "terms": ["旧剧场", "第十三点"] },
    "airfield": { "selector": ".margin-folio", "always": true, "note": "飞行记录与别处的剧场和钟楼记录同属一组卷宗。可以继续检索。", "terms": ["第十三点", "旧剧场"] },
    "curtain": { "selector": ".stage-playbill", "note": "节目单列有六个声部。可以顺着旅馆门牌和钟楼记录查找关联卷宗。", "terms": ["16号房", "第十三点"] },
    "scissor": { "selector": ".shear-cadence", "note": "三剪的时序已列出。可对照旧剧场的节目单和旅馆记录。", "terms": ["旧剧场", "16号房"] },
    "ashschool": { "selector": ".battle-telemetry", "note": "粮运走廊读数变动已列出。可核对寄养船听证记录和典籍锁路由。", "terms": ["寄养船孤儿", "典籍锁"] },
    "noonblade": { "selector": ".battle-telemetry", "note": "聚光与抽吸的读数可以和弥沙的遮光帆及断镜暗礁遥测对照。", "terms": ["遮光帆", "DSA-36412-RB09"] },
    "redbuoy": { "selector": ".battle-telemetry", "note": "母钟漂移和主动改写读数已列出。可查无源共振阵列及航录。", "terms": ["ARCHLICH", "LOG-NS-002"] },
    "seamwar": { "selector": ".battle-telemetry", "note": "三个战区的重力读数已列出。可继续核对重复岸线与大归乡。", "terms": ["重复岸线", "大归乡"] },
    "letters": { "selector": ".letters-ribbon-box", "note": "信笺按年代展开，可检索第一百五十二封信的附件和第二个夏天。", "terms": ["第一百五十二封信", "第二个夏天"] },
    "nextstop": { "selector": ".margin-folio", "always": true, "note": "2112 年的下一站号后来仍在浅水湾测绘。2168 年的夜班海图留有乔岑的批注，可以查阅。", "terms": ["乔岑", "最后一张海图"] },
    "doors": { "selector": ".mirror-rail .gallery-plate", "always": true, "note": "共同母港后续听证保留了孩子的证词。可以检索寄养船孤儿。", "terms": ["寄养船孤儿"] },
    "doc-008": { "selector": ".exhibit-stack", "always": true, "note": "深空浮标阵列的测量记录可与后来的两份实测卷核对：36412 年断镜暗礁浮标遥测，以及 38910 年东域农垦测绘站的低休谟月报。", "terms": ["DSA-36412-RB09", "DY-FARM-38910-04"] },
    "misha": { "selector": ".margin-folio", "always": true, "note": "32641 年的战史记下了南禾县的地面测量。38910 年第七测绘站还记录了当地农田休谟与收成的变化，可以核对后续实测。", "terms": ["DY-FARM-38910-04"] },
    "doc-010": { "selector": ".exhibit-stack", "always": true, "note": "典籍锁协议后来有一份低权重词项复核表，记下了地方词汇被剔除的过程。可查卷内词项编号 DH-19842-0031。", "terms": ["DH-19842-0031"] },
    "july-custom": { "selector": ".artifact-joinery", "always": true, "note": "这份民俗记录里的日常词语也有后续档案。19842 年有一份复核表记下了小学教师为「锅巴」提出的保留异议。", "terms": ["锅巴"] },
    "vigil": { "selector": ".prose", "always": true, "note": "35820 年墓海西港的海事仲裁卷，可以与 36412 年下一站号遇袭后的治安移交卷对照。断镜暗礁浮标保留了当时的遥测。", "terms": ["DSA-36412-RB09"] },
    "port": { "selector": ".margin-folio", "always": true, "note": "双重力岸线的测绘记录有后续调岗申请。可查第七测绘站。", "terms": ["DY-FARM-38910-04"] }
  };
  function syncExhibitNotes() {
    const st = Archive.getState();
    for (const [code, note] of Object.entries(exhibitNotes)) {
      const allowed = st.mode === 'arg' && Archive.isVisible(code) &&
        (note.always || exhibitVisits.has(code) || st.evidence.includes(note.evidence));
      for (const anchor of id(code).querySelectorAll(note.selector)) {
        let strip = anchor.nextElementSibling;
        if (!strip?.classList.contains('exhibit-arg-note')) {
          if (!allowed) continue;
          strip = document.createElement('aside');
          strip.className = 'exhibit-arg-note';
          strip.innerHTML = '<p>研究员，' + escapeHtml(note.note) + '</p><div class="desk-actions">' +
            (code === 'postcard' ? deskAction({ postcards: true, label: '对照另一张桥景 ›' }) : '') +
            searchActions(note.terms) + '</div>';
          anchor.after(strip);
        }
        strip.hidden = !allowed;
        if (code === 'postcard') {
          strip.querySelector('[data-open-postcards]').hidden = !Archive.getMails().some(m => m.id === 'mail-bridge');
        }
      }
    }
  }
  function revealExhibitNote(code) {
    if (Archive.getMode() !== 'arg') return;
    const note = exhibitNotes[code];
    if (note.evidence) Archive.recordEvidence(note.evidence);
    else {
      exhibitVisits.add(code);
      syncExhibitNotes();
    }
  }

  function syncQuestArticles() {
    folioDesk.mark(id(current));
    const st = Archive.getState();
    for (const [code, evidence, label, indexes] of evidenceBars) {
      const page = id(code);
      const scopes = page.dataset.hasOffsets ? page.querySelectorAll('[data-offset-pane]') : [page];
      for (const scope of scopes) {
        const idx = Number(scope.dataset.offsetPane || 0);
        const allowed = st.mode === 'arg' && !scope.hidden && Archive.canAccessOffset(code, idx) &&
          (!indexes || indexes.includes(idx));
        let bar = scope.querySelector('.arg-evidence-bar');
        if (!allowed) {
          if (bar) bar.remove();
          continue;
        }
        if (!bar) {
          bar = document.createElement('div');
          bar.className = 'arg-evidence-bar';
          const file = Archive.getFolios().find(f => f.questions.some(q => q.evidence === evidence && q.papers.includes(code)));
          const investigate = file ? '<button type="button" class="desk-action" data-start-folio="' +
            file.id + '">夹页联查 · ' + escapeHtml(file.title) + ' ›</button>' : '';
          bar.innerHTML = '<small>档案核验</small>' + investigate +
            '<button type="button" class="arg-evidence-btn" data-evidence="' + evidence +
            '"></button><span class="ev-stamp" aria-live="polite"></span>';
          const prose = scope.querySelector('.prose');
          if (prose) prose.after(bar);
          else scope.append(bar);
        }
        const checked = st.evidence.includes(evidence);
        const verify = bar.querySelector('.arg-evidence-btn');
        verify.disabled = checked;
        verify.textContent = checked ? label : bar.querySelector('[data-start-folio]') ? '跳过推理，直接核验' : '核验这份记录';
        bar.classList.toggle('is-verified', checked);
        bar.querySelector('.ev-stamp').textContent = checked ? '\u2713 已核入证据墙' : '';
      }
    }
    syncRadioUI();
    syncFinalWindow();
    syncExhibitNotes();
  }
  function syncFinalWindow() {
    const st = Archive.getState();
    const quiet = st.mode === 'read';
    const open = quiet ? quietWindowUnlatched : st.windowUnlatched;
    const box = id('unlisted-1081').querySelector('.final-window-latch');
    const latch = box.querySelector('[data-final-latch]');
    latch.setAttribute('aria-pressed', String(open));
    latch.querySelector('.latch-label').textContent = open ? '铜搭扣 · 已拨开' : '铜搭扣 · 未上锁';
    box.classList.toggle('is-unlatched', open);
    if (current === 'unlisted-1081') body.classList.toggle('is-dawn-unlatched', open);
    const note = box.querySelector('.latch-dawn-note');
    note.hidden = !open;
    if (open) note.textContent = '窗已推开半寸 · 自 2022.07.07 至今第 ' + getElapsedDays().toLocaleString('en-US') + ' 日，风还在吹。';
    let panel = box.querySelector('.first-letter-loop');
    if (!panel) {
      panel = document.createElement('div');
      panel.className = 'first-letter-loop';
      box.append(panel);
    }
    panel.hidden = quiet || !open || (loopDeferred && !st.loopSent);
    panel.innerHTML = panel.hidden ? '' : st.loopSent ? '<p>已寄回 2022 入口 · 窗外正在下雪</p>' :
      '<small>公元 40353.03.30 · 原信</small><p>“窗扣不用拧紧。留一点缝就好。”</p>' +
      '<div class="desk-actions"><button type="button" class="desk-action" data-loop-action="send">送回入口，完成闭环</button>' +
      '<button type="button" class="desk-action" data-loop-action="later">稍后再寄</button></div>';
  }

  function syncRevisitNotes(scope = document) {
    const read = Archive.getRead();
    scope.querySelectorAll('[data-revisit-after]').forEach(el => {
      const reqs = el.dataset.revisitAfter.split(',').map(s => s.trim()).filter(Boolean);
      el.hidden = !(read.length >= 3 || reqs.some(r => read.includes(r)));
    });
  }

  function onArchiveChange(event) {
    if (event.type === 'draft') return;
    const levelChanged = Archive.getState().clearance !== lastArchiveState.clearance;
    const modeChanged = Archive.getMode() !== previousArchiveMode;
    if (modeChanged || ['reset', 'import'].includes(event.type)) {
      folioDesk.reset();
      resumeSheet = '';
      id('mailDestination').textContent = '信箱';
      returnPassage = null;
      id('passageBack').hidden = true;
    }
    notifyArchiveProgress(event);
    if (event.type === 'read') { syncReadMarks(); syncTimeline(); return; }
    if (event.type === 'offset') return;
    if (['mail', 'hint', 'pending'].includes(event.type)) { syncMailUI(); return; }
    if (['radio', 'proxy'].includes(event.type)) { syncRadioUI(); return; }
    if (event.type === 'evidence' && !levelChanged) {
      syncEvidence();
      syncMailUI();
      syncQuestArticles();
      return;
    }
    if (event.type === 'evidence') syncEvidence();
    const replaced = ['mode', 'reset', 'import', 'storage'].includes(event.type);
    if (replaced) {
      closeLightbox();
      exhibitVisits.clear();
      id('termLog').replaceChildren();
      offsetSwapToken++;
      if (modeChanged) saveLocal(previousArchiveMode);
      previousArchiveMode = Archive.getMode();
      if (modeChanged) id('tlHideUnread').setAttribute('aria-pressed', String(previousArchiveMode === 'arg'));
      if (previousArchiveMode !== 'arg') clearTimeout(cloudTimer);
      if (event.type === 'reset') positions.arg = bookmark();
      if (event.type === 'mode' && previousArchiveMode === 'arg') flushPendingToyCloud();
      visitedDoc002Off1 = false;
      quietWindowUnlatched = false;
      quietRadioFreq = 1078;
      loopDeferred = false;
      if (Archive.getMode() === 'read') { toast.hidden = true; toastPriority = 0; }
      list('.unreliable-mut').forEach(el => { el.textContent = el.dataset.orig; });
      list('[data-manual-open]').forEach(el => { delete el.dataset.manualOpen; });
      list('.aido-widget').forEach(box => {
        box.classList.remove('aido-fired');
        box.querySelector('.aido-try-btn').disabled = false;
        const reply = box.querySelector('.aido-reply');
        if (box.dataset.aidoMode === 'raw') {
          box.querySelector('.aido-withdraw-btn').hidden = true;
          box.querySelector('.aido-counters b').textContent = '412';
          reply.textContent = '待命。';
        } else {
          reply.textContent = '桌面已擦净，热茶已备好。其余部分等待本人到场。';
        }
      });
      syncEvidence();
      syncFragmentVeils(id('unlisted-1081'));
      syncRevisitNotes();
      const clue = id('archiveClue');
      if (clue) clue.remove();
    }
    syncArchiveUI();
    if (event.type === 'discover' || event.type === 'climax') {
      if (scene && scene.igniteNode) scene.igniteNode(event.id);
    }
    if (replaced && current) {
      const page = id(current);
      if (current === 'archiveGate' || (Archive.isKnown(current) && !Archive.isVisible(current)) ||
          (page.dataset.hasOffsets && !Archive.canAccessOffset(current, Number(page.dataset.activeOffset)))) {
        commitRoute(location.hash.slice(1), undefined, false, false, false, null, false);
      }
    } else if (current === 'archiveGate' && (event.type === 'discover' || event.type === 'clearance')) {
      const resolved = resolveRoute(location.hash.slice(1), false);
      if (resolved.pageId && resolved.pageId !== 'archiveGate') {
        const keepWs = !!(ws && !ws.hidden);
        const hadFocus = keepWs && document.activeElement === wsInput;
        const selStart = hadFocus ? wsInput.selectionStart : null;
        const selEnd = hadFocus ? wsInput.selectionEnd : null;
        commitRoute(location.hash.slice(1), undefined, false, false, false, null, false, keepWs);
        if (hadFocus && wsInput) {
          wsInput.focus({ preventScroll: true });
          if (selStart !== null && selEnd !== null) {
            try { wsInput.setSelectionRange(selStart, selEnd); } catch (_) {}
          }
        }
      }
    }
  }

  // Real-time living day counter stitched to 2022.07.07 -> today
  function getElapsedDays() {
    const origin = Date.UTC(2022, 6, 7);
    const now = new Date();
    const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.max(1, Math.floor((today - origin) / 86400000) + 1);
  }

  function initLiveEphemeris() {
    const box = id('liveEphemeris');
    if (!box) return;
    const elapsed = getElapsedDays();
    const remain = Math.max(0, 70000 - elapsed);
    const fmt = n => n.toLocaleString('en-US');
    box.innerHTML =
      '<span>2022.07.07 — 今日 · 第 <b>' + fmt(elapsed) + '</b> 日</span>' +
      '<small>距第七万日尚余 ' + fmt(remain) + ' 日</small>';
  }

  // Accurate full-text snippet search
  function escapeHtml(s) {
    return String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  }
  function makeSnippet(text, terms, fullPhrase) {
    const lower = text.toLowerCase();
    let bestPos = fullPhrase ? lower.indexOf(fullPhrase) : -1;
    if (bestPos < 0) {
      for (const term of terms) {
        const idx = lower.indexOf(term);
        if (idx >= 0 && (bestPos < 0 || idx < bestPos)) bestPos = idx;
      }
    }
    if (bestPos < 0) return '';
    const start = Math.max(0, bestPos - 22);
    const end = Math.min(text.length, bestPos + 72);
    let html = escapeHtml((start > 0 ? '……' : '') + text.slice(start, end) + (end < text.length ? '……' : ''));
    const hlList = fullPhrase && lower.includes(fullPhrase) ? [fullPhrase] : terms;
    for (const term of hlList) {
      const safe = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      html = html.replace(new RegExp(safe, 'gi'), m => '<mark>' + m + '</mark>');
    }
    return html;
  }

  function searchFeedback(el, result, raw) {
    // A first visit often starts at the catalogue, even when the reader wants the desk.
    if (raw && Archive.getMode() === 'arg') {
      const label = /^(夹页|联查)$/.test(raw) ? '夹页联查' : /^(调查)?信箱$/.test(raw) ? '站内信' : raw;
      const tab = list('#mailDesk [data-desk-tab]').find(button => button.textContent.trim() === label);
      if (tab) {
        el.hidden = false;
        el.classList.remove('is-restricted');
        el.innerHTML = '<button type="button" class="desk-action" data-search-desk="' + tab.dataset.deskTab +
          '">打开调查信箱 · ' + escapeHtml(label) + ' ›</button>';
        return true;
      }
    }
    el.hidden = !result.captured && !result.restricted && !result.unsearched;
    el.classList.toggle('is-restricted', !!result.restricted);
    if (result.captured) {
      el.innerHTML = '\u2726 新档案显影 · <a href="#' + result.captured.id + '">' + escapeHtml(result.captured.title) + '</a>';
    } else if (result.restricted) {
      el.innerHTML = escapeHtml('〔检出 1 条受限记录 · ' + (result.restricted.hint || '需 ' + result.restricted.neededLevel + ' 权限') + '〕已自动暂存至待核验列表。') +
        ' <button type="button" class="desk-action" data-open-guide>查看当前升级指引</button>';
    } else if (result.unsearched) {
      el.innerHTML = '<button type="button" class="desk-action" data-search-more>另有尚未显影的记录 · 继续检索 ›</button>';
    } else {
      el.textContent = '';
    }
    return false;
  }

  function runWorldSearch(commit = false) {
    const raw = wsInput.value.trim();
    lastQuery = raw;
    wsClear.hidden = !raw;
    const result = Archive.search(raw, { commit: commit === true });
    const feedback = id('wsArchiveFeedback');
    const deskMatch = searchFeedback(feedback, result, raw);
    if (!raw && Archive.getMode() === 'arg') {
      feedback.innerHTML = pendingQueryActions();
      feedback.hidden = !feedback.innerHTML;
    }
    const terms = raw.toLowerCase().split(/\s+/).filter(Boolean);
    const read = new Set(Archive.getRead());
    const hits = result.hits;
    wsResults.scrollTop = 0;
    const lead = !resumeSheet && folioDesk.pendingPaper();
    const back = id('wsBack');
    back.hidden = !(resumeSheet || lead);
    back.textContent = resumeSheet === 'mail-bridge' ? '← 回明信片' : resumeSheet ? '← 回散页' : '← 回联查';
    id('wsRandom').hidden = !back.hidden;
    if (scene && scene.setSearchFilter) scene.setSearchFilter(raw ? hits.map(rec => rec.id) : null);
    if (!raw) {
      wsCount.textContent = resumeSheet === 'mail-bridge' ? '查两张来片 · 可输入地名、物件或人名' :
        lead ? '追查 · ' + lead.label : '已显影 ' + Archive.visibleIds().length + ' 卷 · 输入关键词点亮星群';
      wsResults.replaceChildren();
      return;
    }
    if (!hits.length) {
      if (deskMatch) wsCount.textContent = '调查入口';
      else if (result.unsearched) wsCount.textContent = '有记录待显影';
      else if (result.restricted) wsCount.textContent = '检出受限记录（权限不足）';
      else wsCount.textContent = '点亮 0 颗星辰';
      wsResults.innerHTML = feedback.hidden ? '<p class="ws-empty">还没找到「' +
        escapeHtml(raw) + '」。试试人名、年份或物件。</p>' : '';
    } else {
      wsCount.textContent = (result.captured ? '新档案显影 · ' : '') + '点亮 ' + hits.length + ' 颗星辰';
      wsResults.innerHTML = hits.map(rec => {
        const preview = Archive.getMode() === 'read' || read.has(rec.id);
        const snip = preview ? makeSnippet(rec.text, terms, raw.toLowerCase()) || makeSnippet(rec.conn || rec.deck, terms, raw.toLowerCase()) : '';
        return '<a class="ws-hit" role="option" data-ws-hit="' + rec.id + '" href="#' + rec.id + '">' +
          '<div class="ws-hit-head"><b>' + escapeHtml(rec.title) + '</b><small>' + escapeHtml(rec.time || rec.form) + '</small></div>' +
          (snip ? '<p>' + snip + '</p>' : '') + '</a>';
      }).join('');
    }
    if (commit === true && lead && !deskMatch && !result.restricted && !Archive.isVisible(lead.work)) {
      feedback.hidden = false;
      const { lockedLabel, clueHint } = Archive.getMeta(lead.work);
      // Common years do not reveal records. A reader holding a slip can complete its printed label.
      const year = raw.normalize('NFKC');
      const partial = /^\d{4,5}$/.test(year) && lockedLabel.startsWith(year) && Archive.matchesWorkQuery(lead.work, lockedLabel);
      feedback.insertAdjacentHTML('beforeend', partial
        ? deskAction({ searchTerm: lockedLabel }, '补全卷签「' + lockedLabel + '」 ›')
        : '<details><summary>还在找「' + escapeHtml(lead.label) +
          '」？</summary>' + deskAction({ searchTerm: clueHint }, '带入一条检索词 ›') + '</details>');
    }
  }

  function runSearch(commit = false) {
    const raw = queryInput.value.trim();
    lastQuery = raw;
    clearBtn.hidden = !raw;
    const result = Archive.search(raw, { commit: commit === true });
    const deskMatch = searchFeedback(id('catArchiveFeedback'), result, raw);
    const terms = raw.toLowerCase().split(/\s+/).filter(Boolean);
    const readSet = new Set(Archive.getRead());
    const records = new Map(result.hits.map(rec => [rec.id, rec]));
    const oldSecret = id('catSecretCard');
    if (oldSecret) oldSecret.remove();
    const secret = records.get('unlisted-1081');
    if (secret && (filterVal === 'all' || (filterVal === 'new' && !readSet.has(secret.id)))) {
      const card = document.createElement('a');
      card.id = 'catSecretCard';
      card.className = 'cat-secret-card';
      card.href = '#' + secret.id;
      card.textContent = secret.title;
      id('matches').prepend(card);
    }
    let shown = id('catSecretCard') ? 1 : 0;
    catRows.forEach(row => {
      const code = row.dataset.code;
      const rec = records.get(code);
      const catOk = filterVal === 'all' || filterVal === row.dataset.cat || (filterVal === 'new' && !readSet.has(code));
      const match = catOk && !!rec;
      const snipEl = row.querySelector('.cat-snippet');
      const preview = Archive.getMode() === 'read' || readSet.has(code);
      const snippet = match && preview && terms.length ? makeSnippet(rec.text, terms, raw.toLowerCase()) || makeSnippet(rec.conn, terms, raw.toLowerCase()) : '';
      snipEl.hidden = !snippet;
      if (snippet) snipEl.innerHTML = snippet;
      else snipEl.replaceChildren();
      row.hidden = !match;
      if (match) shown++;
    });
    id('emptyList').hidden = shown > 0 || !!result.restricted || result.unsearched || deskMatch;
    id('count').hidden = (deskMatch && !shown) || (Archive.getMode() === 'arg' && !terms.length && filterVal === 'all');
    id('count').textContent = (result.unsearched && !shown) ? '有记录待显影' :
      (result.restricted && !shown) ? '检出受限记录（权限不足）' : ((terms.length || filterVal !== 'all' ? '找到 ' : '共 ') + shown + ' 卷');
  }

  function findMatchedTerm(page, rawTerm) {
    if (!rawTerm) return false;
    const phrase = rawTerm.trim().toLowerCase();
    const terms = phrase.split(/\s+/).filter(Boolean);
    if (!terms.length) return false;
    const blocks = Array.from(page.querySelectorAll('.prose p, .prose li, .prose h2, .prose h3, .prose blockquote, .prose dt, .prose dd, .prose th, .prose td, .prose pre, .prose .artifact-stamp, .marginalia, .frag-head, .frag-body p, .frag-body blockquote')).filter(block => {
      const pane = block.closest('[data-offset-pane]');
      return !pane || Archive.canAccessOffset(page.id, Number(pane.dataset.offsetPane));
    });
    return blocks.find(b => b.textContent.toLowerCase().includes(phrase)) ||
      blocks.find(b => terms.every(t => b.textContent.toLowerCase().includes(t))) ||
      blocks.find(b => b.textContent.toLowerCase().includes(terms[0]));
  }
  function focusMatchedTerm(page, rawTerm) {
    list('.search-hit').forEach(el => el.classList.remove('search-hit'));
    const hit = findMatchedTerm(page, rawTerm);
    if (hit) {
      const pane = hit.closest('[data-offset-pane]');
      if (pane && pane.hidden) setOffset(page, Number(pane.dataset.offsetPane), true, false, true);
      hit.classList.add('search-hit');
      hit.scrollIntoView({ behavior: 'instant', block: 'center' });
      return true;
    }
    return false;
  }

  // Living Scene Stage Engine (10 procedural pure-CSS rigs + full-bleed plates + 2 fixed flagship scenes)
  const sceneStageEl = id('sceneStage');
  const scenePlateEl = id('scenePlate');
  let lastSceneP = -1;
  let activeFlagshipEl = null;
  const SCENE_RIG_MAP = {
    'halfstep': 'flagship-local',
    'unlisted-1081': 'flagship-local',
    // 1. snow-window (eternal snow-night dream & quiet winter glass)
    'window': 'snow-window', 'wake': 'snow-window', 'green': 'snow-window', 'july-custom': 'snow-window',
    // 2. passing-train (night platforms & transit glass)
    'fiftythird': 'passing-train', 'nextstop': 'passing-train', 'rainstop': 'passing-train', 'airfield': 'passing-train',
    // 3. rain-pane (rainy nights, harbors & mist)
    'rain': 'rain-pane', 'port': 'rain-pane', 'redbuoy': 'rain-pane', 'postcard': 'rain-pane', 'misha': 'rain-pane',
    // 4. desk-lamp (warm tungsten rooms, sewing & ledgers)
    'rentnight': 'desk-lamp', 'bai-notes': 'desk-lamp', 'work': 'desk-lamp', 'play': 'desk-lamp',
    'will': 'desk-lamp', 'hem': 'desk-lamp', 'clip': 'desk-lamp', 'counter': 'desk-lamp',
    'scissor': 'desk-lamp', 'staff': 'desk-lamp',
    // 5. archive-vault (formal dossiers, deep-well slices & ledgers)
    'doc-001': 'archive-vault', 'doc-002': 'archive-vault', 'doc-004': 'archive-vault',
    'doc-005': 'archive-vault', 'doc-006': 'archive-vault', 'doc-007': 'archive-vault',
    'doc-009': 'archive-vault', 'doc-010': 'archive-vault', 'doc-011': 'archive-vault',
    'lexicon': 'archive-vault', 'surveyor': 'archive-vault', 'chalk': 'archive-vault', 'spelling': 'archive-vault',
    // 6. corridor-horizon (receding doors & thresholds)
    'doors': 'corridor-horizon', 'hotel': 'corridor-horizon', 'empty': 'corridor-horizon',
    'bridge': 'corridor-horizon', 'ashschool': 'corridor-horizon',
    // 7. tide-compass (charts, sea-fog & brass bearings)
    'chart': 'tide-compass', 'beacon': 'tide-compass', 'seamwar': 'tide-compass',
    'clipper': 'tide-compass', 'clock': 'tide-compass',
    // 8. dawn-ceiling (indigo pre-dawn drifting toward morning warmth)
    'morning': 'dawn-ceiling', 'summer': 'dawn-ceiling', 'noonblade': 'dawn-ceiling',
    'ice': 'dawn-ceiling', 'return': 'dawn-ceiling', 'last': 'dawn-ceiling',
    'vigil': 'dawn-ceiling', 'leave': 'dawn-ceiling', 'scrap': 'dawn-ceiling',
    // 9. stage-curtain (parting wings & spotlight chambers)
    'curtain': 'stage-curtain', 'pocket': 'stage-curtain', 'spider': 'stage-curtain',
    'bell': 'stage-curtain', 'electric': 'stage-curtain', 'letters': 'stage-curtain',
    // 10. signal-scope (carrier line & radio tuning scale)
    'doc-003': 'signal-scope', 'doc-008': 'signal-scope', 'doc-012': 'signal-scope',
    'hearing': 'signal-scope', 'delay': 'signal-scope',
  };

  function cacheFlagshipGeometry(page) {
    activeFlagshipEl = page ? page.querySelector('.flagship-scene') : null;
  }

  function applyFlagshipProgress(p) {
    if (!activeFlagshipEl) return;
    const isReduced = !!(scene && scene.paused());
    const eff = isReduced ? 1 : clamp(p, 0, 1);
    const smooth = (p0, p1, v) => {
      const u = clamp((v - p0) / Math.max(0.0001, p1 - p0), 0, 1);
      return u * u * (3 - 2 * u);
    };
    activeFlagshipEl.style.setProperty('--p', eff.toFixed(4));
    activeFlagshipEl.classList.toggle('is-paused', isReduced);

    // #halfstep: crowd stays present through waking dinner, then parts smoothly left/right for the dream reveal!
    if (activeFlagshipEl.dataset.scene === 'halfstep') {
      const stageW = activeFlagshipEl.dataset.stageW ? Number(activeFlagshipEl.dataset.stageW) : window.innerWidth;
      const isMob = stageW < 820;
      const slideT = smooth(0.46, 0.90, eff);
      const fadeT = smooth(0.08, 0.92, eff);
      const op = eff < 0.46 ? (1 - smooth(0.0, 0.46, eff) * 0.28) : (0.72 * (1 - smooth(0.50, 0.92, eff)));
      const maxDistPct = isMob ? 62 : 52;
      const distPx = slideT * maxDistPct * stageW / 100;
      const sc = 1 + slideT * 0.05;
      const cl = activeFlagshipEl.querySelector('.hs-crowd-l');
      const cr = activeFlagshipEl.querySelector('.hs-crowd-r');
      if (cl) { cl.style.transform = 'translate3d(' + (-distPx).toFixed(1) + 'px,0,0) scale(' + sc.toFixed(4) + ')'; cl.style.opacity = op.toFixed(3); }
      if (cr) { cr.style.transform = 'translate3d(' + distPx.toFixed(1) + 'px,0,0) scale(' + sc.toFixed(4) + ')'; cr.style.opacity = op.toFixed(3); }
    }

    // #unlisted-1081: 2056 warm amber window behind Act I -> crossfade to 40353 silver behind Act II -> mutual love!
    if (activeFlagshipEl.dataset.scene === 'dual-snow') {
      const eraT = smooth(0.32, 0.50, eff);
      const s1a = smooth(0.02, 0.14, eff) * (1 - smooth(0.30, 0.42, eff));
      const s1b = smooth(0.16, 0.28, eff) * (1 - smooth(0.30, 0.42, eff));
      const s2a = smooth(0.48, 0.60, eff);
      const s2b = smooth(0.62, 0.74, eff);
      const s2s = smooth(0.70, 0.80, eff);
      const fog1 = 0.72 - smooth(0.04, 0.28, eff) * 0.36;
      const fog2 = eraT * (0.58 - smooth(0.50, 0.86, eff) * 0.38);
      const warmL = activeFlagshipEl.querySelector('.ds-era-2056');
      const coldL = activeFlagshipEl.querySelector('.ds-era-40353');
      const fog1El = activeFlagshipEl.querySelector('.ds-fog-1');
      const fog2El = activeFlagshipEl.querySelector('.ds-fog-2');
      if (warmL) warmL.style.opacity = (1 - eraT).toFixed(3);
      if (coldL) coldL.style.opacity = eraT.toFixed(3);
      if (fog1El) fog1El.style.opacity = ((1 - eraT) * fog1).toFixed(3);
      if (fog2El) fog2El.style.opacity = fog2.toFixed(3);
      const setGlass = (sel, t) => {
        const el = activeFlagshipEl.querySelector(sel);
        if (!el) return;
        el.style.opacity = t.toFixed(3);
        el.style.transform = 'translate3d(' + ((1 - t) * -8).toFixed(1) + 'px, 0, 0)';
      };
      setGlass('.ds-stroke-1a', s1a);
      setGlass('.ds-stroke-1b', s1b);
      setGlass('.ds-stroke-2a', s2a);
      setGlass('.ds-stroke-2b', s2b);
      setGlass('.ds-stroke-2s', s2s);
      const replyEl = activeFlagshipEl.querySelector('.ds-glass-reply');
      if (replyEl) replyEl.classList.toggle('is-on', isReduced || eff >= 0.80);
    }
  }

  function syncScenePaused() {
    const p = !!(scene && scene.paused());
    if (sceneStageEl) sceneStageEl.classList.toggle('is-paused', p);
    if (activeFlagshipEl) {
      activeFlagshipEl.classList.toggle('is-paused', p);
      if (p) applyFlagshipProgress(1);
    }
  }
  const motionBtnEl = id('motion');
  if (motionBtnEl) motionBtnEl.addEventListener('click', () => setTimeout(syncScenePaused, 20));

  function syncSceneStage(page, offsetIdx) {
    if (!sceneStageEl) return;
    if (!page || !page.classList.contains('work')) {
      sceneStageEl.dataset.rig = 'none';
      delete sceneStageEl.dataset.doc;
      delete sceneStageEl.dataset.offset;
      delete sceneStageEl.dataset.axis;
      sceneStageEl.classList.remove('has-plate');
      if (scenePlateEl) scenePlateEl.removeAttribute('src');
      activeFlagshipEl = null;
      return;
    }
    const rig = SCENE_RIG_MAP[page.id] || 'archive-vault';
    sceneStageEl.dataset.rig = rig;
    sceneStageEl.dataset.doc = page.id;
    sceneStageEl.dataset.offset = String(offsetIdx || '0');
    sceneStageEl.dataset.axis = page.dataset.offAxis || 'left';
    sceneStageEl.classList.toggle('is-paused', !!(scene && scene.paused()));
    // Project real painted plate into full-viewport living background on all illustrated pages!
    if (scenePlateEl && rig !== 'flagship-local') {
      const offKey = page.dataset.bgOffimg;
      const srcUrl = (offKey && offlineAssets && offlineAssets[offKey]) ? offlineAssets[offKey] : (page.dataset.bgPlate || '');
      if (srcUrl) {
        if (scenePlateEl.getAttribute('src') !== srcUrl) scenePlateEl.src = srcUrl;
        sceneStageEl.classList.add('has-plate');
      } else {
        scenePlateEl.removeAttribute('src');
        sceneStageEl.classList.remove('has-plate');
      }
    } else if (scenePlateEl) {
      sceneStageEl.classList.remove('has-plate');
    }
    if (rig !== 'flagship-local') {
      const cs = getComputedStyle(page);
      const a = cs.getPropertyValue('--t-accent').trim();
      const b = cs.getPropertyValue('--t-accent-2').trim();
      if (a) sceneStageEl.style.setProperty('--sc-a', a);
      if (b) sceneStageEl.style.setProperty('--sc-b', b);
    }
    lastSceneP = -1;
    cacheFlagshipGeometry(page);
    if (activeFlagshipEl) {
      activeFlagshipEl.dataset.stageW = String(Math.round(window.innerWidth));
      applyFlagshipProgress(clamp(window.scrollY / Math.max(1, root.scrollHeight - window.innerHeight), 0, 1));
    }
  }

  // Apply unified world/theme attributes onto <body> & living canvas
  function applyPageSkin(page) {
    if (!page || page.id === 'hub' || page.id === 'catalog' || page.id === 'timeline') {
      delete body.dataset.skin;
      delete body.dataset.doc;
      delete body.dataset.theme;
      delete body.dataset.archetype;
      delete body.dataset.fontVoice;
      delete body.dataset.offset;
      if (scene && scene.setGravitySplit) scene.setGravitySplit(false);
      syncSceneStage(null, '0');
      return;
    }
    const openPane = page.dataset.hasOffsets ? page.querySelector('[data-offset-pane]:not([hidden])') : null;
    const skin = (openPane && openPane.dataset.offsetSkin) || page.dataset.skin || '';
    const archetype = (openPane && openPane.dataset.archetype) || page.dataset.archetype || '';
    const fontVoice = (openPane && openPane.dataset.fontVoice) || page.dataset.fontVoice || '';
    const theme = (openPane && openPane.dataset.theme) || page.dataset.theme || page.id;
    const offsetIdx = openPane ? (openPane.dataset.offsetPane || '0') : '0';

    if (skin) body.dataset.skin = skin; else delete body.dataset.skin;
    body.dataset.doc = page.id;
    body.dataset.theme = theme;
    if (archetype) body.dataset.archetype = archetype; else delete body.dataset.archetype;
    if (fontVoice) body.dataset.fontVoice = fontVoice; else delete body.dataset.fontVoice;
    body.dataset.offset = offsetIdx;
    syncSceneStage(page, offsetIdx);

    const wn = worldNodeMap.get(page.id);
    const offMeta = wn && wn.offsets && wn.offsets[Number(offsetIdx)];
    const targetTau = (offMeta && typeof offMeta.tau === 'number') ? offMeta.tau : (wn ? wn.tau : 0.3);
    const gravitySplit = page.id === 'doc-004' && offsetIdx === '4';

    if (scene && scene.setDocAtmosphere) {
      scene.setDocAtmosphere({
        id: page.id,
        hue: (offMeta && typeof offMeta.hue === 'number') ? offMeta.hue : (wn ? wn.hue : 222),
        hume: (offMeta && typeof offMeta.hume === 'number') ? offMeta.hume : (wn ? wn.hume : 0.5),
        tau: targetTau,
        gravitySplit,
        archetype,
      });
    }
  }

  function mountOffsetPane(page, safeIdx) {
    // Unmount any previously mounted hidden template panes when leaving them
    page.querySelectorAll('[data-mounted-from-template="true"]').forEach(el => {
      if (Number(el.dataset.offsetPane) !== safeIdx) el.remove();
    });
    let target = page.querySelector('[data-offset-pane="' + safeIdx + '"]');
    if (!target) {
      const tmpl = page.querySelector('template[data-hidden-offset="' + safeIdx + '"]');
      if (tmpl && tmpl.content) {
        const frag = tmpl.content.cloneNode(true);
        target = frag.querySelector('[data-offset-pane]');
        if (target) {
          target.dataset.mountedFromTemplate = 'true';
          target.dataset.offsetHidden = 'true';
          tmpl.parentNode.insertBefore(frag, tmpl);
          hydrateImages(target);
        }
      }
    }
    return target;
  }

  let offsetSwapToken = 0;
  function setOffset(page, idx, updateHash, scrollOpts, replaceHistory) {
    const validSet = availableOffsets.get(page.id);
    if (!validSet || !validSet.size) return 0;
    const rawNum = Number(idx);
    let safe = (Number.isSafeInteger(rawNum) && validSet.has(rawNum)) ? rawNum : 0;
    if (!Archive.canAccessOffset(page.id, safe)) {
      showToast('该修订切片需 ' + Archive.getMeta(page.id).offset_levels[safe] + ' 权限调阅');
      if (updateHash) return Number(page.dataset.activeOffset || 0);
      safe = 0;
    }
    const wasMounted = page.querySelector('[data-offset-pane]:not([hidden])');
    const prevIdx = wasMounted ? Number(wasMounted.dataset.offsetPane) : -1;
    const isHiddenSlice = isHiddenOffset(page.id, safe);

    const applySwap = () => {
      mountOffsetPane(page, safe);
      const panes = Array.from(page.querySelectorAll('[data-offset-pane]'));
      let activePane = null;
      panes.forEach(p => {
        const active = Number(p.dataset.offsetPane) === safe;
        p.hidden = !active;
        p.classList.toggle('is-active', active);
        p.classList.remove('is-fading-out');
        if (active) {
          activePane = p;
          p.classList.remove('is-shifting');
          requestAnimationFrame(() => p.classList.add('is-shifting'));
        }
      });

      // Update public tabs & roving tabindex (never permanently mutate hidden tabs!)
      const tabs = Array.from(page.querySelectorAll('.offset-tab'));
      tabs.forEach(tab => {
        const tIdx = Number(tab.dataset.offsetTarget);
        const isActive = tIdx === safe;
        tab.setAttribute('aria-selected', String(isActive));
        tab.tabIndex = isActive ? 0 : (safe === tIdx ? 0 : -1);
        if (isActive && tab.dataset.unlocked !== 'true') {
          tab.dataset.unlocked = 'true';
          const lbl = tab.querySelector('.off-lbl');
          if (lbl && tab.dataset.labelOpen) lbl.textContent = tab.dataset.labelOpen;
        }
      });
      // If active tab is a hidden slice without a visible tab, ensure first tab stays keyboard reachable
      if (tabs.length && !tabs.some(t => !t.hidden && t.tabIndex === 0)) tabs.find(t => !t.hidden).tabIndex = 0;
      page.classList.toggle('is-unsealed-view', isHiddenSlice);
      page.dataset.activeOffset = String(safe);

      syncSealedLinks(activePane || page);
      hydrateImages(activePane || page);
      applyPageSkin(page);

      if (safe > 0) Archive.recordOffset(page.id, safe);
      if (page.id === 'doc-001' && safe === 2) {
        awakenMemory();
        if (Archive.getMode() === 'arg') {
          Archive.recordEvidence('ev_doc001_offset2');
          showToast('◇ 已调阅 EETO-001 原始底单（Offset 2）');
        }
      }
      if (page.id === 'doc-004' && safe === 7) Archive.recordEvidence('ev_dual_sign');
      if (page.id === 'doc-009' && safe === 2) Archive.recordEvidence('ev_bowtie_knot_diff');
      syncQuestArticles();

      // Unreliable document silent text mutation (#doc-002 Off 1 -> Off 0)
      if (page.id === 'doc-002') {
        if (safe === 1) visitedDoc002Off1 = true;
        else if (safe === 0 && visitedDoc002Off1) {
          page.querySelectorAll('.unreliable-mut').forEach(el => {
            if (el.dataset.mut) el.textContent = el.dataset.mut;
          });
          recordFragment('2');
        }
      }

      if (page.id === 'doc-004') armSeamAnomaly(page, activePane);

      // Anchor Y compensation for smooth zero-jump tab switches
      if (scrollOpts === 'anchor' && scrollAnchorEl && prevAnchorTop !== null) {
        const nextTop = scrollAnchorEl.getBoundingClientRect().top;
        const delta = nextTop - prevAnchorTop;
        if (Math.abs(delta) > 1) {
          const targetY = Math.max(0, Math.min(Math.max(0, root.scrollHeight - window.innerHeight), window.scrollY + delta));
          window.scrollTo({ top: targetY, left: 0, behavior: 'instant' });
        }
      } else if (scrollOpts === 'top' || scrollOpts === true) {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
        root.scrollTop = 0;
      }

      if (updateHash && current === page.id) {
        markPosition(page, window.scrollY);
        save(false);
        syncReadMarks();
      }
      return activePane;
    };

    const scrollAnchorEl = page.querySelector('.offset-bar, .dossier-head') || null;
    const prevAnchorTop = (scrollOpts === 'anchor' && scrollAnchorEl) ? scrollAnchorEl.getBoundingClientRect().top : null;

    if (scrollOpts === 'anchor' && wasMounted && prevIdx !== safe && !(scene && scene.paused())) {
      const tok = ++offsetSwapToken;
      wasMounted.classList.add('is-fading-out');
      setTimeout(() => {
        if (tok !== offsetSwapToken) return;
        applySwap();
        const wn = worldNodeMap.get(page.id);
        if (wn && wn.offsets && wn.offsets[safe] && typeof wn.offsets[safe].tau === 'number' && scene) {
          scene.setTau(wn.offsets[safe].tau, true);
        }
        if (scene && scene.setAudioScene) scene.setAudioScene(currentMode, page.id, safe);
        window.dispatchEvent(new CustomEvent('aido:world', { detail: { mode: currentMode, doc: page.id, offset: safe, tau: scene ? scene.getTau() : 0 } }));
      }, 135);
    } else {
      offsetSwapToken++;
      applySwap();
      if (updateHash) {
        const targetHash = workHash(page.id, safe);
        if (location.hash !== targetHash) {
          try {
            if (replaceHistory) history.replaceState(Object.assign({}, history.state || {}), '', targetHash);
            else history.pushState({}, '', targetHash);
          } catch (_) { location.hash = targetHash; }
        }
      }
      if (updateHash) {
        const wn = worldNodeMap.get(page.id);
        if (wn && wn.offsets && wn.offsets[safe] && typeof wn.offsets[safe].tau === 'number' && scene) {
          scene.setTau(wn.offsets[safe].tau, true);
        }
        if (scene && scene.setAudioScene) scene.setAudioScene(currentMode, page.id, safe);
        window.dispatchEvent(new CustomEvent('aido:world', { detail: { mode: currentMode, doc: page.id, offset: safe, tau: scene ? scene.getTau() : 0 } }));
      }
      return safe;
    }

    if (updateHash) {
      const targetHash = workHash(page.id, safe);
      lastRouteKey = targetHash;
      if (location.hash !== targetHash) {
        try {
          if (replaceHistory) history.replaceState(Object.assign({}, history.state || {}), '', targetHash);
          else history.pushState({}, '', targetHash);
        } catch (_) { location.hash = targetHash; }
      }
    }
    return safe;
  }

  // Pure side-effect-free URL parser (priority: path > hashQuery > urlSearch > 0; rejects invalid high-priority values!)
  function parseOffsetURL(href) {
    try {
      const url = new URL(href, location.href);
      const rawHash = url.hash.slice(1).replace(/^\/+/, '');
      const q = rawHash.indexOf('?');
      const path = q < 0 ? rawHash : rawHash.slice(0, q);
      const hashParams = new URLSearchParams(q < 0 ? '' : rawHash.slice(q + 1));

      if (!path) return { pageId: 'hub', offset: 0, hasExplicitPathOffset: false, hadOuterOffset: url.searchParams.has('offset') };
      const cleanFirst = path.split('/')[0] || 'hub';
      const match = path.match(/^([a-z][a-z0-9-]*)(?:\/offset\/(\d+)|\/(\d+))?$/i);
      if (!match) return { pageId: cleanFirst, offset: 0, hasExplicitPathOffset: false, hadOuterOffset: url.searchParams.has('offset') };

      const pageId = match[1];
      const pathOff = match[2] !== undefined ? match[2] : match[3];
      const hasHashQ = hashParams.has('offset');
      const rawOff = pathOff !== undefined ? pathOff : (hasHashQ ? hashParams.get('offset') : url.searchParams.get('offset'));
      const n = (rawOff !== null && /^\d+$/.test(rawOff)) ? Number(rawOff) : 0;
      const validSet = availableOffsets.get(pageId);
      const valid = Number.isSafeInteger(n) && validSet && validSet.has(n);
      return { pageId, offset: valid ? n : 0, hasExplicitPathOffset: pathOff !== undefined, hadOuterOffset: url.searchParams.has('offset') };
    } catch (_) {
      return { pageId: 'hub', offset: 0, hasExplicitPathOffset: false, hadOuterOffset: false };
    }
  }

  let initialSearchConsumed = false;
  function resolveRoute(hash, isBootOrHistory) {
    const raw = (hash || '').replace(/^#?\/+|^#/, '');
    const baseNoHash = location.href.split('#')[0];
    const hrefForParse = (isBootOrHistory && !initialSearchConsumed)
      ? location.href
      : (baseNoHash.split('?')[0] + (raw ? '#' + raw : ''));
    const parsed = parseOffsetURL(hrefForParse);
    if (isBootOrHistory && parsed.hadOuterOffset && !initialSearchConsumed) {
      initialSearchConsumed = true;
      try {
        const cleanUrl = new URL(location.href);
        cleanUrl.searchParams.delete('offset');
        const nextHref = cleanUrl.pathname + cleanUrl.search + (parsed.pageId && parsed.pageId !== 'hub' ? workHash(parsed.pageId, parsed.offset) : cleanUrl.hash);
        history.replaceState(Object.assign({}, history.state || {}), '', nextHref);
      } catch (_) {}
    }
    const clean = parsed.pageId || 'hub';
    if (zoneAnchors[clean]) return { pageId: 'hub', zone: zoneAnchors[clean], subId: '', offsetIdx: 0 };
    if (clean === 'submit') return { pageId: 'guide', zone: '', subId: 'submit', offsetIdx: 0 };
    if (clean === 'folio') return { pageId: 'canon', zone: '', subId: 'folio', offsetIdx: 0 };
    if (eraRoutes.has(clean)) return { pageId: 'timeline', zone: '', subId: clean, offsetIdx: 0 };
    if (routes.has(clean) && (!Archive.isKnown(clean) || Archive.isVisible(clean))) return { pageId: clean, zone: '', subId: '', offsetIdx: parsed.offset };
    return { pageId: 'archiveGate', zone: '', subId: '', offsetIdx: 0 };
  }

  let leaveTimer = 0;
  let enterTimer = 0;
  let enteringPageEl = null;
  let leavingPageEl = null;
  let lastRouteKey = '';

  function clearEnterTransition() {
    if (enterTimer) { clearTimeout(enterTimer); enterTimer = 0; }
    if (enteringPageEl) {
      enteringPageEl.classList.remove('is-entering', 'is-entering-zoom', 'is-entering-peer');
      enteringPageEl = null;
    }
    if (!leavingPageEl) root.classList.remove('is-routing');
  }

  function clearLeaveTransition() {
    if (leaveTimer) { clearTimeout(leaveTimer); leaveTimer = 0; }
    if (leavingPageEl) {
      leavingPageEl.classList.remove('is-leaving-to-atlas', 'is-leaving-peer', 'current');
      leavingPageEl.style.top = '';
      leavingPageEl.style.removeProperty('--exit-oy');
      if ('inert' in leavingPageEl) leavingPageEl.inert = false;
      leavingPageEl = null;
    }
    if (!enteringPageEl) root.classList.remove('is-routing');
  }

  function clearPageTransition() {
    clearEnterTransition();
    clearLeaveTransition();
  }

  function navigateTo(hash, opts) {
    rememberPosition();
    let pushed = false;
    if (location.hash !== hash) {
      try { history.pushState({}, '', hash); pushed = true; }
      catch (_) { location.hash = hash; return; } // hashchange handles fallback commit once!
    }
    lastRouteKey = location.hash;
    commitRoute(hash.slice(1), opts && opts.y, !(opts && opts.instant), !!(opts && opts.fromSearch), !(opts && opts.noAnim), opts && opts.origin, false);
    void pushed;
  }

  function jump(where, y, smooth, searchJump, animateEnter, zoomOrigin, isBootOrHistory) {
    commitRoute(where, y, smooth, searchJump, animateEnter, zoomOrigin, !!isBootOrHistory);
  }

  function commitRoute(where, y, smooth, searchJump, animateEnter, zoomOrigin, isBootOrHistory, keepSearchOpen) {
    offsetSwapToken++;
    if (toc && !toc.hidden) toggleMenu(false);
    if (drawer && !drawer.hidden) toggleDrawer(false);
    if (paperDesk && !paperDesk.hidden) toggleSlips(false);
    if (guideModal && !guideModal.hidden) toggleGuideModal(false);
    if (!keepSearchOpen && ws && !ws.hidden) toggleWorldSearch(false);
    settings(false);

    const { pageId, zone, subId, offsetIdx } = resolveRoute(where, isBootOrHistory);
    const home = pageId === 'hub';
    const isWork = !home && id(pageId) && id(pageId).classList.contains('work');
    const wasRead = isWork && Archive.getRead().includes(pageId);
    const searchQuery = searchJump ? lastQuery : '';
    const searchAtTop = searchQuery && isWork && (!wasRead || Archive.isTitleMatch(pageId, searchQuery));
    const nextMode = home ? 'atlas' : (pageId === 'catalog' ? 'index' : (pageId === 'timeline' ? 'timeline' : 'reading'));
    const previous = current;
    const prevMode = currentMode;
    current = pageId;
    currentMode = nextMode;
    if (current === 'unlisted-1081' && previous !== current) loopDeferred = false;
    const page = id(current);
    const prevPage = previous ? id(previous) : null;
    if (previous !== current) {
      returnPassage = !isBootOrHistory && isWork && prevPage?.classList.contains('work') && Archive.isVisible(previous)
        ? { last: previous, offset: Number(prevPage.dataset.activeOffset || 0), y: window.scrollY } : null;
      const back = id('passageBack');
      back.hidden = !returnPassage;
      back.title = returnPassage ? '回到《' + Archive.getRecord(previous).title + '》原来的位置' : '';
    }
    const allowMotion = !!animateEnter && !!previous && previous !== current && !(scene && scene.paused());
    const targetY = !searchAtTop && typeof y === 'number' ? y : 0;
    list('.search-landing').forEach(el => el.remove());
    list('.search-hit').forEach(el => el.classList.remove('search-hit'));

    locked = true;
    clearPageTransition();
    const prevScrollY = window.scrollY || 0;

    // Disconnect seam observer whenever switching pages
    if (seamObs) { seamObs.disconnect(); seamObs = null; }

    root.classList.toggle('at-home', home);
    root.dataset.worldMode = nextMode;
    body.dataset.worldMode = nextMode;
    if (allowMotion) root.classList.add('is-routing');

    if (prevPage && prevPage !== page) {
      prevPage.classList.remove('is-entering', 'is-entering-zoom', 'is-entering-peer');
      if (allowMotion && !home && prevMode !== 'atlas') {
        const exitOy = prevScrollY + window.innerHeight * 0.38;
        prevPage.style.top = (-prevScrollY) + 'px';
        prevPage.style.setProperty('--exit-oy', Math.round(exitOy) + 'px');
        if ('inert' in prevPage) prevPage.inert = true;
        prevPage.classList.add('is-leaving-peer');
        leavingPageEl = prevPage;
        const onEnd = () => { prevPage.removeEventListener('animationend', onEnd); prevPage.removeEventListener('animationcancel', onEnd); clearLeaveTransition(); };
        prevPage.addEventListener('animationend', onEnd, { once: true });
        prevPage.addEventListener('animationcancel', onEnd, { once: true });
        leaveTimer = setTimeout(clearLeaveTransition, 320);
      } else if (allowMotion && home && prevMode !== 'atlas') {
        const exitOy = prevScrollY + window.innerHeight * 0.44;
        prevPage.style.top = (-prevScrollY) + 'px';
        prevPage.style.setProperty('--exit-oy', Math.round(exitOy) + 'px');
        if ('inert' in prevPage) prevPage.inert = true;
        prevPage.classList.add('is-leaving-to-atlas');
        leavingPageEl = prevPage;
        const onEnd = () => { prevPage.removeEventListener('animationend', onEnd); prevPage.removeEventListener('animationcancel', onEnd); clearLeaveTransition(); };
        prevPage.addEventListener('animationend', onEnd, { once: true });
        prevPage.addEventListener('animationcancel', onEnd, { once: true });
        leaveTimer = setTimeout(clearLeaveTransition, 420);
      } else {
        prevPage.classList.remove('current');
      }
    } else if (!prevPage) {
      pages.forEach(p => { if (p !== page) p.classList.remove('current', 'is-entering', 'is-entering-zoom', 'is-entering-peer'); });
    }

    page.classList.add('current');
    page.classList.remove('is-entering', 'is-entering-zoom', 'is-entering-peer', 'is-leaving-to-atlas', 'is-leaving-peer');
    page.style.top = '';
    if ('inert' in page) page.inert = false;

    hydrateImages(page);

    let safeOffset = 0;
    if (page.dataset.hasOffsets) {
      safeOffset = setOffset(page, offsetIdx, false, false, false);
    } else {
      applyPageSkin(page);
    }

    if (allowMotion && !home) {
      enteringPageEl = page;
      const rect = page.getBoundingClientRect();
      if (prevMode === 'atlas') {
        const ox = (zoomOrigin && isFinite(zoomOrigin.ox) ? zoomOrigin.ox : window.innerWidth * 0.5) - rect.left;
        const oy = targetY + (zoomOrigin && isFinite(zoomOrigin.oy) ? zoomOrigin.oy : window.innerHeight * 0.46);
        page.style.setProperty('--zoom-ox', Math.round(ox) + 'px');
        page.style.setProperty('--zoom-oy', Math.round(oy) + 'px');
        page.classList.add('is-entering-zoom');
        const onInEnd = () => { page.removeEventListener('animationend', onInEnd); page.removeEventListener('animationcancel', onInEnd); clearEnterTransition(); };
        page.addEventListener('animationend', onInEnd, { once: true });
        page.addEventListener('animationcancel', onInEnd, { once: true });
        enterTimer = setTimeout(clearEnterTransition, 480);
      } else {
        page.style.setProperty('--enter-oy', Math.round(targetY + window.innerHeight * 0.38) + 'px');
        page.classList.add('is-entering-peer');
        const onInEnd = () => { page.removeEventListener('animationend', onInEnd); page.removeEventListener('animationcancel', onInEnd); clearEnterTransition(); };
        page.addEventListener('animationend', onInEnd, { once: true });
        page.addEventListener('animationcancel', onInEnd, { once: true });
        enterTimer = setTimeout(clearEnterTransition, 340);
      }
    }

    syncBrowserSignals();
    if (current !== 'unlisted-1081') body.classList.remove('is-dawn-unlatched');

    list('.tools .hud-link').forEach(a => {
      a.classList.toggle('is-active', a.hash.slice(1) === current);
    });

    if (isWork) {
      markPosition(page, targetY);
      save(true);
    } else if (prevPage && prevPage.classList.contains('work')) save(false);
    syncReadMarks();
    syncSlipsUI();
    if (current === 'catalog') runSearch();

    if (isWork) {
      syncQuestArticles();
      syncRevisitNotes(page);
      if (page.querySelector('[data-revisit-after]:not([hidden])')) recordFragment('1');
      if (page.id === 'unlisted-1081') syncFragmentVeils(page);
    }

    // Single consolidated camera & audio commit!
    if (scene) {
      scene.setMode(nextMode);
      if (scene.setAudioScene) scene.setAudioScene(nextMode, current, safeOffset);
      if (home) {
        scene.setActiveId('');
        if (prevMode === 'reading' && zone === 'entry' && previous && previous !== 'hub') {
          scene.restoreFromReading(allowMotion);
        } else if (zone) {
          scene.focusZone(zone);
        }
      } else if (isWork) {
        scene.setActiveId(current);
        scene.focusNode(current, true);
      } else {
        scene.setActiveId('');
      }
    }

    let scrolledToHit = false;
    if (searchQuery && isWork && !page.querySelector('[data-folio-guide]')) {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      if (searchAtTop) {
        if (findMatchedTerm(page, searchQuery)) {
          const banner = document.createElement('aside');
          banner.className = 'search-landing';
          banner.dataset.query = searchQuery;
          banner.innerHTML = '<span>已从检索「' + escapeHtml(searchQuery) + '」打开</span> ' +
            '<button type="button" class="desk-action" data-search-jump>跳至匹配片段</button>' +
            '<button type="button" data-search-dismiss aria-label="关闭检索提示">×</button>';
          page.prepend(banner);
        }
      } else {
        scrolledToHit = focusMatchedTerm(page, searchQuery);
      }
    }
    if (!scrolledToHit) {
      let top = 0;
      if (typeof y === 'number' && !searchAtTop) top = y;
      else if (subId && id(subId)) {
        top = Math.max(0, id(subId).getBoundingClientRect().top + window.scrollY - 64);
      }
      window.scrollTo({ top, left: 0, behavior: (smooth && previous === current && !(scene && scene.paused())) ? 'smooth' : 'instant' });
      if (!(smooth && previous === current)) {
        root.scrollTop = top;
        body.scrollTop = top;
      }
    }

    if (previous && previous !== current) {
      page.tabIndex = -1;
      page.focus({ preventScroll: true });
    }

    requestAnimationFrame(() => {
      locked = false;
      refreshScrollCache();
      measure();
    });
    window.dispatchEvent(new CustomEvent('aido:world', { detail: { mode: nextMode, doc: current, offset: safeOffset, tau: scene ? scene.getTau() : 0 } }));
  }

  // Cached scrollHeight + rAF-throttled GPU scaleX #progress (ZERO layout thrash / ZERO :root writes!)
  const progressBar = id('progress');
  let cachedMaxScroll = 1;
  let scrollRaf = 0;

  function refreshScrollCache() {
    cachedMaxScroll = Math.max(1, root.scrollHeight - window.innerHeight);
    if (activeFlagshipEl) {
      activeFlagshipEl.dataset.stageW = String(Math.round(window.innerWidth));
    }
  }
  if ('ResizeObserver' in window) {
    try {
      const ro = new ResizeObserver(() => {
        if (currentMode !== 'atlas') refreshScrollCache();
      });
      if (id('worldMain')) ro.observe(id('worldMain'));
    } catch (_) {}
  }

  function measure() {
    id('topbar').classList.toggle('is-scrolled', window.scrollY > 16);
    if (locked || currentMode === 'atlas') {
      if (progressBar) progressBar.style.transform = 'scaleX(0)';
      return;
    }
    const y = window.scrollY;
    const pct = clamp(y / cachedMaxScroll, 0, 1);
    const page = id(current);
    const reading = page && page.classList.contains('work');
    if (progressBar) {
      progressBar.style.transform = reading ? ('scaleX(' + pct.toFixed(4) + ')') : 'scaleX(0)';
    }
    if (reading && sceneStageEl && Math.abs(pct - lastSceneP) >= 0.001) {
      lastSceneP = pct;
      sceneStageEl.style.setProperty('--sp', pct.toFixed(4));
    }
    if (reading && activeFlagshipEl) {
      applyFlagshipProgress(pct);
    }

    if (reading) {
      markPosition(page, y);
      if (pct > 0.86 && !Archive.getRead().includes(current)) {
        Archive.recordRead(current);
        save(true);
      }
    }
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!locked) rememberPosition();
      save(false);
    }, 220);
  }

  function onScroll() {
    if (scrollRaf) return;
    scrollRaf = requestAnimationFrame(() => {
      scrollRaf = 0;
      measure();
    });
  }

  // 4D Time-Phase Thread (#phaseThread)
  function initPhaseThread() {
    const track = id('ptTrack');
    const ticksEl = id('ptTicks');
    const fillEl = id('ptFill');
    const headEl = id('ptHead');
    const eraEl = id('ptEra');
    const yrEl = id('ptYear');
    if (!track || !ticksEl) return;

    ticksEl.innerHTML = epochs.map((ep, idx) =>
      '<button type="button" class="pt-tick' + (ep.major ? ' is-major' : '') + '" data-tau-idx="' + idx + '" style="left:' + (ep.tau * 100).toFixed(2) + '%" aria-label="' + escapeHtml(ep.label + ' ' + ep.span) + '">' +
        '<span>' + escapeHtml(ep.short) + '</span>' +
      '</button>'
    ).join('');
    const tickBtns = Array.from(ticksEl.querySelectorAll('.pt-tick'));

    function renderPhase(tVal) {
      const pct = (clamp(tVal, 0, 1) * 100).toFixed(2) + '%';
      if (fillEl) fillEl.style.width = pct;
      if (headEl) headEl.style.left = pct;
      let nearestIdx = 0, bestD = 99;
      epochs.forEach((ep, i) => {
        const d = Math.abs(ep.tau - tVal);
        if (d < bestD) { bestD = d; nearestIdx = i; }
      });
      const ep = epochs[nearestIdx];
      if (eraEl) eraEl.textContent = ep.label;
      if (yrEl) yrEl.textContent = ep.span;
      track.setAttribute('aria-valuenow', String(Math.round(tVal * 100)));
      track.setAttribute('aria-valuetext', ep.label + ' · ' + ep.span);
      tickBtns.forEach((b, i) => b.classList.toggle('is-active', i === nearestIdx));
    }

    function scrubAt(clientX) {
      const r = track.getBoundingClientRect();
      const val = clamp((clientX - r.left) / Math.max(1, r.width), 0, 1);
      if (scene) {
        scene.setTau(val, false);
        if (scene.getCamera().z < 0.22) scene.focusZone(val < 0.36 ? 'one' : val < 0.50 ? 'eclipse' : val < 0.86 ? 'two' : 'else');
      }
      renderPhase(val);
    }

    let scrubbing = false;
    track.addEventListener('pointerdown', e => {
      if (e.target.closest('.pt-tick')) return;
      scrubbing = true;
      track.setPointerCapture && track.setPointerCapture(e.pointerId);
      scrubAt(e.clientX);
    });
    track.addEventListener('pointermove', e => {
      if (!scrubbing) return;
      scrubAt(e.clientX);
    });
    const endScrub = () => { scrubbing = false; };
    track.addEventListener('pointerup', endScrub);
    track.addEventListener('pointercancel', endScrub);

    ticksEl.addEventListener('click', e => {
      const btn = e.target.closest('[data-tau-idx]');
      if (!btn || !scene) return;
      const ep = epochs[Number(btn.dataset.tauIdx)];
      if (!ep) return;
      if (Archive.getMode() === 'arg' && !worldNodes.some(node => Archive.isVisible(node.id) &&
        epochs.every(other => Math.abs(node.tau - ep.tau) <= Math.abs(node.tau - other.tau)))) {
        showToast('该纪元暂无已显影星辰');
      }
      if (scene.getCamera().z < 0.22) scene.enterCosmos();
      scene.setTau(ep.tau, true);
      renderPhase(ep.tau);
    });

    track.addEventListener('keydown', e => {
      if (!scene) return;
      const cur = scene.getTau();
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); scene.setTau(clamp(cur + 0.04, 0, 1), true); }
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); scene.setTau(clamp(cur - 0.04, 0, 1), true); }
      else if (e.key === 'Home') { e.preventDefault(); scene.setTau(0, true); }
      else if (e.key === 'End') { e.preventDefault(); scene.setTau(1, true); }
    });

    if (scene && scene.setCallbacks) {
      scene.setCallbacks({
        selectNode(nodeId, fromCanvas, origin) {
          navigateTo('#' + nodeId, { instant: !fromCanvas, origin });
        },
        phaseChange(tVal) {
          renderPhase(tVal);
        },
        dustLetter() {
          navigateTo('#letters');
        },
      });
    }
    renderPhase(scene ? scene.getTau() : 0.06);
  }

  function stepEpoch(dir) {
    if (!scene) return;
    const cur = scene.getTau();
    let best = 0, bestD = 99;
    epochs.forEach((ep, i) => {
      const d = Math.abs(ep.tau - cur);
      if (d < bestD) { bestD = d; best = i; }
    });
    const nextIdx = Math.max(0, Math.min(epochs.length - 1, best + dir));
    if (scene.getCamera().z < 0.22) scene.enterCosmos();
    scene.setTau(epochs[nextIdx].tau, true);
  }

  function randomWarp() {
    const readSet = new Set(Archive.getRead());
    const visible = Archive.visibleIds();
    const pool = visible.filter(id => !readSet.has(id));
    const listPool = pool.length ? pool : visible;
    navigateTo('#' + listPool[Math.floor(Math.random() * listPool.length)]);
  }

  // Restrained 680ms local silver-white exposure along XK-31017 seam (only watches ACTIVE slice!)
  let seamObs = null;
  function armSeamAnomaly(page, activePane) {
    if (seamObs) { seamObs.disconnect(); seamObs = null; }
    try { if (sessionStorage.getItem('aido.seamGlitch') === '1') return; } catch (_) {}
    const scope = activePane || (page && page.querySelector('[data-offset-pane]:not([hidden])')) || page;
    const target = scope && scope.querySelector('.artifact-seamhorizon');
    if (!target || !('IntersectionObserver' in window)) return;
    seamObs = new IntersectionObserver(entries => {
      if (!entries.some(ent => ent.isIntersecting)) return;
      seamObs.disconnect();
      seamObs = null;
      try { sessionStorage.setItem('aido.seamGlitch', '1'); } catch (_) {}
      const msg = '【31017.09.06 · 0.00g 剪切面串扰 // 海港第三泊位 ⇄ 冰港第三泊位 同刻并列】';
      const note = document.createElement('p');
      note.className = 'seam-glitch-note';
      note.setAttribute('role', 'status');
      note.textContent = msg;
      target.insertAdjacentElement('afterend', note);
      if (scene && scene.paused()) return;
      const band = document.createElement('span');
      band.className = 'seam-pulse-band';
      band.setAttribute('aria-hidden', 'true');
      target.classList.add('is-seam-pulsing');
      target.appendChild(band);
      setTimeout(() => {
        if (band.parentNode) band.parentNode.removeChild(band);
        target.classList.remove('is-seam-pulsing');
      }, 720);
    }, { threshold: 0.45 });
    seamObs.observe(target);
  }

  // Lightbox
  let activePhoto = null;
  function photoForTrigger(trigger) {
    const stem = trigger.dataset.full.match(/(?:^|\/)plates\/([^/]+)\.webp$/)?.[1];
    const entry = photoEntries.get(stem);
    return entry && entry.photo.works.includes(trigger.closest('section.work')?.id) ? entry : null;
  }
  function syncPhotoTriggers() {
    const quiet = Archive.getMode() === 'read';
    list('[data-full]').forEach(trigger => {
      const entry = photoForTrigger(trigger);
      if (!entry) return;
      let badge = trigger.querySelector('.lb-photo-badge');
      if (!badge) {
        badge = document.createElement('span');
        badge.className = 'lb-photo-badge';
        badge.textContent = entry.group.compare ? '可翻看背面与对比' : '翻看背面 ›';
        trigger.append(badge);
      }
      badge.hidden = quiet;
      trigger.setAttribute('aria-label', quiet ? '查看原图' : '查看原图，' + badge.textContent);
    });
  }
  function searchActions(terms = []) {
    return terms.map(term => deskAction({ searchTerm: term }, '带入检索：' + term)).join('');
  }
  function photoLevelAllowed(record) {
    return !record.level || Number(Archive.getState().clearance.slice(1)) >= record.level;
  }
  function photoInspectionDetails(record) {
    if (!photoLevelAllowed(record)) return '<p>' + escapeHtml(record.lockedNote) + '</p>';
    const stamp = record.stamp ? '<strong class="lb-stamp">' + escapeHtml(record.stamp) + '</strong>' : '';
    const evidence = record.evidence;
    const checked = evidence && Archive.getState().evidence.includes(evidence.id);
    if (evidence?.id === 'ev_109_outlier' && !checked) return '<p>' + escapeHtml(record.note) + '</p>' + folioDesk.review();
    return stamp + '<p>' + escapeHtml(record.note) + '</p><div class="desk-actions">' +
      searchActions((record.searchTerms || []).filter(term => !Archive.matchesWorkQuery(current, term))) +
      (evidence ? '<button type="button" class="desk-action" data-lb-evidence="' + evidence.id + '"' +
        (checked ? ' disabled' : '') + '>' + escapeHtml(evidence.label) + '</button>' : '') +
      '</div>' + (checked ? '<p role="status">研究员，已核入证据墙。</p>' : '');
  }
  function renderPhotoMode(mode) {
    const enabled = activePhoto && Archive.getMode() === 'arg';
    if (lb.dataset.mode !== mode) lb.querySelector('.lb-stage').scrollTop = 0;
    lbForensics.hidden = !enabled;
    lb.dataset.mode = enabled ? mode : 'front';
    lbImg.hidden = lbCap.hidden = enabled && mode !== 'front';
    lbInspection.replaceChildren();
    if (!enabled) return;
    const { group, photo } = activePhoto;
    lbForensics.querySelector('[data-lb-mode="compare"]').hidden = !group.compare;
    lbForensics.querySelectorAll('[data-lb-mode]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.lbMode === mode));
    });
    if (mode === 'front') {
      lbInspection.innerHTML = '<div class="lb-hotspots" role="group" aria-label="检视热点"><span>检视热点</span>' +
        photo.hotspots.map((spot, i) => '<button type="button" data-lb-hotspot="' + i +
          '" aria-pressed="false">' + escapeHtml(spot.label) + '</button>').join('') +
        '</div><p id="lbHotspotNote" role="status">研究员，选择检视热点查看记录。</p>';
    } else if (mode === 'back') {
      lbInspection.innerHTML = '<div class="lb-photo-back">' + photoInspectionDetails(group.back) + '</div>';
    } else {
      const compare = group.compare;
      if (photoLevelAllowed(compare) || compare.preview) {
        const grid = document.createElement('div');
        grid.className = 'lb-compare-grid';
        for (const [stem, entry] of Object.entries(group.photos)) {
          const figure = document.createElement('figure');
          const img = document.createElement('img');
          const path = 'assets/web/plates/' + stem + '.webp';
          img.src = offlineAssets ? offlineAssets[path] : path;
          img.alt = entry.label;
          const caption = document.createElement('figcaption');
          caption.textContent = entry.label;
          figure.append(img, caption);
          grid.append(figure);
        }
        lbInspection.append(grid);
      }
      const note = document.createElement('div');
      note.className = 'lb-compare-note';
      note.innerHTML = photoInspectionDetails(compare);
      lbInspection.append(note);
    }
    if (group.metadata && photoLevelAllowed(group.metadata)) {
      const metadata = document.createElement('div');
      metadata.className = 'lb-metadata';
      metadata.innerHTML = '<strong>已恢复元数据 · L' + group.metadata.level + '</strong>' +
        photoInspectionDetails(group.metadata);
      lbInspection.append(metadata);
    }
  }
  function openLightbox(trigger) {
    lastTrigger = trigger;
    const thumb = trigger.querySelector('img');
    const full = trigger.dataset.full || '';
    const isOfflineImg = thumb && thumb.src.startsWith('data:');
    const mapped = offlineAssets && offlineAssets[full];
    lbImg.src = mapped || (isOfflineImg ? thumb.src : full);
    lbImg.alt = trigger.dataset.caption || (thumb ? thumb.alt : '');
    lbImg.onerror = () => { if (thumb && lbImg.src !== thumb.src) lbImg.src = thumb.src; };
    lbCap.textContent = trigger.dataset.caption || '';
    activePhoto = photoForTrigger(trigger);
    renderPhotoMode('front');
    lb.hidden = false;
    root.classList.add('lb-open');
    const closeBtn = lb.querySelector('.lb-close');
    if (closeBtn) closeBtn.focus({ preventScroll: true });
  }
  function closeLightbox() {
    if (lb.hidden) return;
    lb.hidden = true;
    activePhoto = null;
    renderPhotoMode('front');
    lbImg.removeAttribute('src');
    root.classList.remove('lb-open');
    if (lastTrigger) lastTrigger.focus({ preventScroll: true });
  }

  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  // Delegated click handler
  document.addEventListener('click', e => {
    if (e.target.closest('#passageBack') && returnPassage) {
      const { last, offset, y } = returnPassage;
      if (Archive.canAccessOffset(last, offset)) navigateTo(workHash(last, offset), { y, instant: true, noAnim: true });
      else id('passageBack').hidden = true;
      return;
    }
    const modeButton = e.target.closest('[data-archive-mode]');
    if (modeButton) { Archive.setMode(modeButton.dataset.archiveMode); return; }
    if (e.target.closest('[data-search-dismiss]')) { e.target.closest('.search-landing').remove(); return; }
    if (e.target.closest('[data-search-jump]')) {
      const banner = e.target.closest('.search-landing');
      const query = banner.dataset.query;
      const page = banner.closest('section.work');
      banner.remove();
      focusMatchedTerm(page, query);
      return;
    }
    if (e.target.closest('[data-open-guide]')) { toggleGuideModal(true); return; }
    if (e.target.closest('#gateRead')) { Archive.setMode('read'); return; }
    if (e.target.closest('#gateSearch')) { toggleWorldSearch(true); return; }
    if (e.target.closest('[data-search-more]')) {
      if (e.target.closest('#worldSearch')) runWorldSearch(true);
      else runSearch(true);
      return;
    }
    if (e.target.closest('#wsSubmit')) { runWorldSearch(true); return; }
    if (e.target.closest('#catSubmit')) { runSearch(true); return; }
    if (e.target.closest('#argExport')) {
      const url = URL.createObjectURL(new Blob([Archive.exportSave()], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'eeto-observations.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast('观测记录已导出');
      return;
    }
    if (e.target.closest('#argImport')) { id('argFile').click(); return; }
    if (e.target.closest('#argReset')) { id('argResetPrompt').hidden = false; return; }
    if (e.target.closest('#argResetNo')) { id('argResetPrompt').hidden = true; return; }
    if (e.target.closest('#argResetYes')) {
      id('argResetPrompt').hidden = true;
      Archive.resetArgSave();
      save(true, true);
      showToast('观测记录已重置');
      return;
    }
    const sealed = e.target.closest('.is-sealed[data-target]');
    if (sealed) {
      e.preventDefault();
      // Endnotes already show the full search label. Inline words still need the clue first.
      if (sealed.classList.contains('resonance-thread')) {
        wsInput.value = Archive.getMeta(sealed.dataset.target).clueHint;
        toggleWorldSearch(true, true);
      } else openClue(sealed);
      return;
    }
    if (e.target.closest('#clueSearch')) {
      wsInput.value = id('archiveClue').dataset.hint;
      id('archiveClue').remove();
      toggleWorldSearch(true, true);
      return;
    }
    if (e.target.closest('#clueClose')) { id('archiveClue').remove(); return; }
    const manual = e.target.closest('.manual-toggle');
    if (manual) {
      const fields = manual.nextElementSibling;
      fields.hidden = !fields.hidden;
      if (!fields.hidden) fields.querySelector('input').focus();
      return;
    }
    // Lightbox
    const lbOpenBtn = e.target.closest('[data-full]');
    if (lbOpenBtn) { openLightbox(lbOpenBtn); return; }
    if (e.target.closest('[data-close-lb]')) { closeLightbox(); return; }
    const photoMode = e.target.closest('[data-lb-mode]');
    if (photoMode) { renderPhotoMode(photoMode.dataset.lbMode); return; }
    const hotspot = e.target.closest('[data-lb-hotspot]');
    if (hotspot) {
      lbInspection.querySelectorAll('[data-lb-hotspot]').forEach(button => {
        button.setAttribute('aria-pressed', String(button === hotspot));
      });
      id('lbHotspotNote').textContent = activePhoto.photo.hotspots[Number(hotspot.dataset.lbHotspot)].note;
      return;
    }
    const reviewLine = e.target.closest('[data-review-line]');
    if (reviewLine) {
      if (folioDesk.checkReview(reviewLine) && !lb.hidden) renderPhotoMode('compare');
      return;
    }
    const photoEvidence = e.target.closest('[data-lb-evidence]');
    if (photoEvidence) {
      const compare = activePhoto.group.compare;
      if (Archive.getMode() === 'arg' && photoLevelAllowed(compare) && compare.evidence.id === photoEvidence.dataset.lbEvidence) {
        Archive.recordEvidence(compare.evidence.id);
        renderPhotoMode('compare');
        lbForensics.querySelector('[data-lb-mode="compare"]').focus();
      }
      return;
    }

    // Floating search
    if (e.target.closest('#searchTrigger')) { toggleWorldSearch(ws.hidden); return; }
    if (e.target.closest('#wsBack')) { toggleSlips(true, resumeSheet ? 'mail' : 'slips'); return; }
    if (e.target.closest('[data-close-ws]')) { toggleWorldSearch(false); return; }
    if (e.target.closest('#wsClear')) {
      wsInput.value = '';
      runWorldSearch();
      wsInput.focus();
      return;
    }
    if (e.target.closest('#wsRandom') || e.target.closest('#warpRandom') || e.target.closest('#randomWork')) {
      randomWarp();
      return;
    }
    const wsHit = e.target.closest('[data-ws-hit]');
    if (wsHit) {
      e.preventDefault();
      lastQuery = wsInput.value.trim();
      navigateTo('#' + wsHit.dataset.wsHit, { fromSearch: true });
      return;
    }

    // Enter Cosmos button on monumental entry
    if (e.target.closest('#enterCosmos')) {
      if (scene) scene.enterCosmos();
      return;
    }

    // Drawer & correspondence desk
    const paperTab = e.target.closest('[data-collect-paper]');
    if (paperTab) { folioDesk.take(paperTab); return; }
    if (e.target.closest('[data-open-postcards]')) { toggleSlips(true, 'postcards'); return; }
    const challenge = e.target.closest('[data-start-folio]');
    if (challenge) {
      toggleSlips(true, 'slips');
      folioDesk.choose(challenge.dataset.startFolio);
      return;
    }
    if (e.target.closest('[data-folio-cases]')) { selectDeskTab('cases'); return; }
    if (e.target.closest('[data-open-folio]')) { selectDeskTab('slips'); return; }
    if (e.target.closest('#drawerBtn')) { toggleDrawer(drawer.hidden); return; }
    if (e.target.closest('[data-close-drawer]')) { toggleDrawer(false); return; }
    if (e.target.closest('#mailBtn')) { toggleSlips(paperDesk.hidden); return; }
    if (e.target.closest('#operatorBadge')) {
      if (window.toy) requestToyUserProfile(true);
      else toggleGuideModal(guideModal ? guideModal.hidden : false);
      return;
    }
    if (e.target.closest('#clearanceBadge')) { toggleGuideModal(guideModal ? guideModal.hidden : true); return; }
    if (e.target.closest('[data-close-guide]')) { toggleGuideModal(false); return; }
    if (e.target.closest('#guideConfirmBtn')) {
      guideConfirmed = true;
      renderGuideModal();
      return;
    }
    if (e.target.closest('[data-guide-open-wall]')) { toggleGuideModal(false); toggleSlips(true, 'cases'); return; }
    if (e.target.closest('[data-guide-open-mail]')) { toggleGuideModal(false); toggleSlips(true, 'mail'); return; }
    const guideDeeper = e.target.closest('[data-guide-deeper]');
    if (guideDeeper) { Archive.advanceHint(guideDeeper.dataset.guideDeeper); renderGuideModal(); return; }
    if (e.target.closest('#guideModal a.desk-action')) { toggleGuideModal(false); }
    if (e.target.closest('[data-close-slips]')) { toggleSlips(false); return; }
    if (e.target.closest('#argToast')) {
      const tab = toast.dataset.deskTab;
      toast.hidden = true;
      toastPriority = 0;
      if (tab) toggleSlips(true, tab);
      return;
    }
    const deskResult = e.target.closest('[data-search-desk]');
    if (deskResult) { toggleSlips(true, deskResult.dataset.searchDesk); return; }
    const tabBtn = e.target.closest('[data-desk-tab]');
    if (tabBtn) { selectDeskTab(tabBtn.dataset.deskTab); return; }
    const termCommand = e.target.closest('[data-term-command]');
    if (termCommand) {
      id('termInput').value = termCommand.dataset.termCommand;
      runTerminalCommand(termCommand.dataset.termCommand);
      return;
    }
    const mailEntry = e.target.closest('[data-mail-id]');
    if (mailEntry) { selectMail(mailEntry.dataset.mailId); return; }
    const enclosed = e.target.closest('[data-enclosed-mail]');
    if (enclosed) { selectMail(enclosed.dataset.enclosedMail); return; }
    if (e.target.closest('[data-mail-back]')) { selectMail(''); return; }
    const deskSearch = e.target.closest('[data-desk-search]');
    if (deskSearch) {
      if (lb.contains(deskSearch)) closeLightbox();
      wsInput.value = deskSearch.dataset.deskSearch;
      toggleWorldSearch(true, true);
      return;
    }
    const hintBtn = e.target.closest('[data-hint-case]');
    if (hintBtn) { Archive.advanceHint(hintBtn.dataset.hintCase); return; }
    const evidenceBtn = e.target.closest('.arg-evidence-btn');
    if (evidenceBtn) {
      const page = evidenceBtn.closest('section.work');
      const pane = evidenceBtn.closest('[data-offset-pane]');
      if (Archive.canAccessOffset(page.id, pane ? Number(pane.dataset.offsetPane) : 0))
        Archive.recordEvidence(evidenceBtn.dataset.evidence);
      return;
    }
    const climaxBtn = e.target.closest('[data-climax-action]');
    if (climaxBtn) {
      const action = climaxBtn.dataset.climaxAction;
      if (action === 'proxy') Archive.tryProxyConfirm();
      else if (action === 'withdraw') Archive.withdrawProxyConfirm();
      else if (action === 'reserve' && Archive.completeClimax()) { recordClue('c5'); recordFragment('5'); }
      return;
    }
    const loopBtn = e.target.closest('[data-loop-action]');
    if (loopBtn) {
      if (loopBtn.dataset.loopAction === 'send') Archive.sendFirstLetterBack();
      else { loopDeferred = true; syncFinalWindow(); }
      return;
    }

    // Final window copper latch (#unlisted-1081)
    const finalLatch = e.target.closest('[data-final-latch]');
    if (finalLatch) {
      const quiet = Archive.getMode() === 'read';
      if (quiet) quietWindowUnlatched = !quietWindowUnlatched;
      else { loopDeferred = false; Archive.unlatchFinalWindow(); }
      if (quiet ? quietWindowUnlatched : Archive.getState().windowUnlatched) {
        awakenMemory();
        if (scene && scene.triggerDawnChord) scene.triggerDawnChord();
      }
      syncSnowUI();
      syncFinalWindow();
      return;
    }

    // Inline redaction tap-to-peek for mobile & desktop click accessibility
    const red = e.target.closest('.redact');
    if (red) {
      const rev = red.classList.toggle('is-revealed');
      red.setAttribute('aria-expanded', String(rev));
      return;
    }

    // Dossier Offset switcher (anchor-compensated smooth swap for tabs; top for bottom .gate-btn!)
    const offBtn = e.target.closest('[data-offset-target]');
    if (offBtn) {
      const page = offBtn.closest('section.article');
      if (page) {
        rememberPosition();
        const isGate = !!offBtn.closest('.offset-gate') || offBtn.classList.contains('gate-btn');
        setOffset(page, Number(offBtn.dataset.offsetTarget), true, isGate ? 'top' : 'anchor', false);
      }
      return;
    }

    // Preserved interactive story & dossier widgets
    const latchBtn = e.target.closest('[data-latch]');
    if (latchBtn) {
      const box = latchBtn.closest('.window-observation');
      const open = box.dataset.open !== 'true';
      box.dataset.open = String(open);
      latchBtn.setAttribute('aria-pressed', String(open));
      latchBtn.textContent = open ? '合上这扇窗' : '推开这扇窗';
      if (open) { revealExhibitNote('window'); recordFragment('1'); }
      return;
    }
    const logEntry = e.target.closest('[data-log-entry]');
    if (logEntry) {
      focusMatchedTerm(logEntry.closest('.work'), logEntry.dataset.logEntry);
      return;
    }
    const lanternBtn = e.target.closest('.lantern-toggle');
    if (lanternBtn) {
      const box = lanternBtn.closest('.bar-lanterns');
      const note = box.querySelector('.lantern-note');
      const alt = box.dataset.lanterns === 'waiting';
      box.dataset.lanterns = alt ? 'checked' : 'waiting';
      if (note) {
        if (!note.dataset.original) note.dataset.original = note.textContent;
        note.textContent = alt ? '倒班房。甲 22:02 挂灯，22:06 离开。乙 22:08 挂灯，22:18 离开。' : note.dataset.original;
      }
      lanternBtn.textContent = alt ? '回看告警' : '查另一间房 · 倒班工人';
      lanternBtn.setAttribute('aria-pressed', String(alt));
      if (lanternBtn.closest('#play') && Archive.isVisible('beacon')) Archive.recordEvidence('ev_shore_lantern');
      if (alt && lanternBtn.closest('#play')) revealExhibitNote('play');
      return;
    }
    const aidoBtn = e.target.closest('.aido-try-btn, .aido-withdraw-btn');
    if (aidoBtn) {
      const box = aidoBtn.closest('.aido-widget');
      const reply = box.querySelector('.aido-reply');
      if (aidoBtn.classList.contains('aido-withdraw-btn')) {
        reply.textContent = '代办已撤回。晚安留待您本人确认。';
        const num = box.querySelector('.aido-counters b');
        num.textContent = String(Number(num.textContent) + 1);
        aidoBtn.hidden = true;
        box.querySelector('.aido-try-btn').disabled = false;
        revealExhibitNote('doc-006');
      } else if (box.dataset.aidoMode === 'raw') {
        aidoBtn.disabled = true;
        box.querySelector('.aido-withdraw-btn').hidden = false;
        const num = box.querySelector('.aido-counters b');
        if (num) num.textContent = String(Math.max(0, Number(num.textContent) - 1));
        box.classList.add('aido-fired');
        if (reply) reply.textContent = '已于 0.04 秒前替您发出“晚安”，落款 AI DO。您今晚可以早些睡了。';
      } else {
        box.classList.add('aido-fired');
        reply.textContent = '桌面已擦净，热茶已备好。按半步协约第四款，按下确认须由您本人完成。';
        revealExhibitNote('doc-006');
      }
      return;
    }
    const flipBtn = e.target.closest('[data-flip]');
    if (flipBtn) {
      const target = flipBtn.closest('[data-flip-card], .flip-card, .article.work') || flipBtn;
      const on = target.classList.toggle('is-flipped');
      target.dataset.flipped = String(on);
      if (flipBtn.tagName === 'BUTTON') {
        flipBtn.setAttribute('aria-pressed', String(on));
        const lblA = flipBtn.dataset.labelA || '翻到背面';
        const lblB = flipBtn.dataset.labelB || '翻回正面';
        (flipBtn.querySelector('[data-flip-label]') || flipBtn).textContent = on ? lblB : lblA;
      }
      if (on && flipBtn.closest('#postcard')) revealExhibitNote('postcard');
      return;
    }
    const checkBtn = e.target.closest('[data-check]');
    if (checkBtn) {
      const on = checkBtn.classList.toggle('is-checked');
      checkBtn.setAttribute('aria-checked', String(on));
      checkBtn.setAttribute('aria-pressed', String(on));
      if (on && checkBtn.closest('#lexicon')) {
        recordClue('c3');
        recordFragment('3');
        revealExhibitNote('lexicon');
      }
      return;
    }
    const fragEl = e.target.closest('[data-frag]');
    if (fragEl && !e.target.closest('a[href^="#"]') && fragEl.dataset.frag !== '0' && !discoveredFrags.has(String(fragEl.dataset.frag))) {
      const next = fragEl.dataset.manualOpen !== 'true';
      fragEl.dataset.manualOpen = String(next);
      fragEl.classList.toggle('is-peeking', next);
      fragEl.classList.toggle('is-veiled', !next);
      fragEl.classList.toggle('is-revealed', next);
      fragEl.dataset.fragState = next ? 'revealed' : 'veiled';
      return;
    }
    const clueEl = e.target.closest('[data-clue], .dm-outlier');
    if (clueEl) {
      const cid = clueEl.dataset.clue || (clueEl.classList.contains('dm-outlier') ? 'c2' : 'clue');
      recordClue(cid);
      if (clueEl.classList.contains('dm-outlier')) {
        if (clueEl.dataset.evidence) Archive.recordEvidence(clueEl.dataset.evidence);
        recordFragment('2');
        const box = clueEl.closest('section.article') || document;
        const note = box.querySelector('.dm-secret-note');
        if (note) note.hidden = false;
      } else {
        const fragMap = { c4: '4', f1: '1', f2: '2', f3: '3', c5: '5' };
        recordFragment(fragMap[cid] || '4');
      }
    }
    const bandBtn = e.target.closest('[data-band]');
    if (bandBtn) {
      const radioBox = bandBtn.closest('.artifact-radio');
      const numFreq = parseFloat(bandBtn.dataset.band || '');
      if (radioBox && isFinite(numFreq)) {
        applyRadioFreq(radioBox, numFreq, false);
        return;
      }
      const grp = bandBtn.closest('[data-band-group], .radio-tuner') || bandBtn.parentElement;
      const val = bandBtn.dataset.band || '';
      if (grp) {
        grp.dataset.activeBand = val;
        grp.querySelectorAll('[data-band]').forEach(b => {
          const active = b === bandBtn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-pressed', String(active));
        });
        const ro = grp.querySelector('[data-band-readout]');
        if (ro && (bandBtn.dataset.bandNote || val)) ro.textContent = bandBtn.dataset.bandNote || val;
      }
      return;
    }
    const stoneSlab = e.target.closest('.stone-slab');
    if (stoneSlab) {
      if (stoneSlab.dataset.awake === 'true') {
        revealExhibitNote('wake');
        return;
      }
      const next = Math.min(3, (Number(stoneSlab.dataset.knocks) || 0) + 1);
      stoneSlab.dataset.knocks = String(next);
      stoneSlab.classList.remove('knock-pulse');
      requestAnimationFrame(() => stoneSlab.classList.add('knock-pulse'));
      const st = stoneSlab.querySelector('.ck-status');
      if (st) {
        if (next === 1) st.textContent = '七层城基之下寂静无声。';
        else if (next === 2) st.textContent = '力场合拢，石面仍无回音。';
        else {
          stoneSlab.dataset.awake = 'true';
          st.textContent = '……';
          revealExhibitNote('wake');
          setTimeout(() => {
            stoneSlab.classList.add('stone-answered');
            st.textContent = '石棺内壁传来了三声轻敲。';
            const rev = stoneSlab.querySelector('.ck-reveal');
            if (rev) rev.hidden = false;
          }, 900);
        }
      }
      return;
    }
    const fpBtn = e.target.closest('.fp-yr');
    if (fpBtn) {
      const box = fpBtn.closest('.footprint-audit');
      const yr = Number(fpBtn.dataset.fp);
      box.dataset.year = String(yr);
      box.querySelectorAll('.fp-yr').forEach(b => b.setAttribute('aria-pressed', String(b === fpBtn)));
      const notes = {
        1: '第一年：平均 32 码，较上年增 6.2 毫米。',
        2: '第二年：平均 33 码，较上年增 6.8 毫米。',
        3: '第三年：平均 34 码，较上年增 7.1 毫米。',
        4: '第四年：平均 35 码，较上年增 6.5 毫米。',
        5: '第五年：平均 36 码，较上年增 7.4 毫米。',
        6: '第六年：平均 37 码，较上年增 6.9 毫米。',
        7: '第七年：增量 0.0 毫米，全班双脚未曾长大。',
      };
      const out = box.querySelector('.fp-readout');
      if (out) out.textContent = notes[yr] || '';
      if (yr === 7) revealExhibitNote('clock');
      return;
    }
    const spBtn = e.target.closest('.sp-btn');
    if (spBtn) {
      const box = spBtn.closest('.spelling-switch');
      const f = spBtn.dataset.sp;
      box.dataset.form = f;
      box.querySelectorAll('.sp-btn').forEach(b => b.setAttribute('aria-pressed', String(b === spBtn)));
      const note = box.querySelector('.sp-note');
      if (note) note.textContent = f === 'eeto' ? '北榆清脆调，夹在铁丝绳最右边那张信封上的拼写。' : '海风隔半海里呼喊时清塞音浊化，留在了冰港帆布铺门框上。';
      if (f === 'edo') revealExhibitNote('spelling');
      return;
    }
    const elBtn = e.target.closest('.el-btn');
    if (elBtn) {
      const box = elBtn.closest('.elevator-panel');
      const fl = Number(elBtn.dataset.floor);
      box.querySelectorAll('.el-btn').forEach(b => b.setAttribute('aria-pressed', String(b === elBtn)));
      const flEl = box.querySelector('.el-floor');
      if (flEl) flEl.textContent = fl + 'F';
      const msgs = {
        1: '大堂。门轻轻合上。',
        2: '门开着，没有提示音。',
        3: '走廊飘来晚归住户煮面的葱花味。',
        4: '门外放着一双刚刷干净的白球鞋。',
        5: '楼梯口通往能看见星星的天台。',
      };
      const msg = box.querySelector('.el-msg');
      if (msg) msg.textContent = msgs[fl] || '';
      if (fl === 2 || fl === 5) revealExhibitNote('bell');
      return;
    }
    const htBtn = e.target.closest('.ht-door');
    if (htBtn) {
      const box = htBtn.closest('.hotel-corridor');
      const num = htBtn.dataset.door;
      box.querySelectorAll('.ht-door').forEach(b => b.setAttribute('aria-pressed', String(b === htBtn)));
      box.dataset.starbeam = String(num === '16');
      const msg = box.querySelector('.ht-msg');
      if (msg) msg.textContent = num === '16' ? '16 号房门微开，门缝漏出淡银色星光。' : num + ' 号房门紧闭，门后是平稳的呼吸声。';
      if (num === '16') revealExhibitNote('hotel');
      return;
    }
    const stBtn = e.target.closest('.st-stand');
    if (stBtn) {
      const box = stBtn.closest('.stage-playbill');
      box.querySelectorAll('.st-stand').forEach(b => b.setAttribute('aria-pressed', String(b === stBtn)));
      const head = stBtn.querySelector('em') ? stBtn.querySelector('em').textContent : '';
      const note = box.querySelector('.pb-note');
      if (note) note.textContent = '第' + head + '声部：' + stBtn.dataset.stand;
      revealExhibitNote('curtain');
      return;
    }
    const btBtn = e.target.closest('.bt-step');
    if (btBtn) {
      const box = btBtn.closest('.battle-telemetry');
      box.querySelectorAll('.bt-step').forEach(b => b.setAttribute('aria-pressed', String(b === btBtn)));
      box.dataset.tone = btBtn.dataset.btTone || 'warn';
      if (box.querySelector('.bt-val')) box.querySelector('.bt-val').textContent = btBtn.dataset.btVal || '';
      if (box.querySelector('.bt-bar i')) box.querySelector('.bt-bar i').style.width = (btBtn.dataset.btPct || '50') + '%';
      if (box.querySelector('.bt-note')) box.querySelector('.bt-note').textContent = btBtn.dataset.btNote || '';
      revealExhibitNote(btBtn.closest('section.work').id);
      return;
    }
    const scBtn = e.target.closest('.sc-cut');
    if (scBtn) {
      const box = scBtn.closest('.shear-cadence');
      box.querySelectorAll('.sc-cut').forEach(b => b.setAttribute('aria-pressed', String(b === scBtn)));
      const note = box.querySelector('.sc-note');
      if (note) note.textContent = scBtn.dataset.scNote || '';
      revealExhibitNote('scissor');
      return;
    }
    const unveil = e.target.closest('.unveil-btn');
    if (unveil) {
      const fig = unveil.closest('.spoiler-plate');
      if (fig) fig.dataset.revealed = 'true';
      return;
    }
    const morphTab = e.target.closest('[data-morph]');
    if (morphTab) {
      const wrap = morphTab.closest('.morph');
      const mode = morphTab.dataset.morph;
      wrap.dataset.state = mode;
      wrap.querySelectorAll('[data-morph]').forEach(t => t.setAttribute('aria-selected', String(t === morphTab)));
      if (wrap.querySelector('.cap-human')) wrap.querySelector('.cap-human').hidden = mode !== 'human';
      if (wrap.querySelector('.cap-lich')) wrap.querySelector('.cap-lich').hidden = mode !== 'lich';
      return;
    }
    const envBtn = e.target.closest('.envelope-trigger');
    if (envBtn) {
      const wrap = envBtn.closest('.envelope-wrap');
      const envBody = id('letter-200');
      const open = wrap.dataset.opened !== 'true';
      wrap.dataset.opened = String(open);
      envBtn.setAttribute('aria-expanded', String(open));
      if (envBody) envBody.hidden = !open;
      const act = envBtn.querySelector('.env-act');
      if (act) act.textContent = open ? '合上' : '拆封';
      if (open && scene && scene.paperRustle) scene.paperRustle();
      return;
    }
    const untieBtn = e.target.closest('[data-untie-letters]');
    if (untieBtn) {
      const host = untieBtn.closest('.letters-bundle, section.article') || id('letters');
      if (host) {
        const untied = host.classList.toggle('is-untied');
        untieBtn.setAttribute('aria-pressed', String(untied));
        const lblA = untieBtn.dataset.labelA || '解开丝带 · 展开全部邮戳';
        const lblB = untieBtn.dataset.labelB || '收拢丝带 · 折好信摞';
        const lblNode = untieBtn.querySelector('.ribbon-lbl') || untieBtn;
        lblNode.textContent = untied ? lblB : lblA;
        if (untied && scene && scene.paperRustle) scene.paperRustle();
        if (untied && untieBtn.closest('#letters')) revealExhibitNote('letters');
      }
      return;
    }
    const letterJump = e.target.closest('[data-letter-jump]');
    if (letterJump) {
      const targetId = letterJump.dataset.letterJump;
      const rawTarget = targetId && id(targetId);
      const targetEl = (rawTarget && rawTarget.hidden && rawTarget.closest('.envelope-wrap'))
        ? rawTarget.closest('.envelope-wrap')
        : rawTarget;
      if (targetEl) {
        e.preventDefault();
        targetEl.scrollIntoView({ behavior: (scene && scene.paused()) ? 'auto' : 'smooth', block: 'center' });
        if (scene && scene.paperRustle) scene.paperRustle();
      }
      return;
    }

    // Timeline & Catalog controls
    if (e.target.closest('#tlHideUnread')) {
      const btn = id('tlHideUnread');
      btn.setAttribute('aria-pressed', String(btn.getAttribute('aria-pressed') !== 'true'));
      syncTimeline();
      return;
    }
    if (e.target.closest('#tlKeyOnly')) {
      const btn = id('tlKeyOnly');
      const on = btn.getAttribute('aria-pressed') !== 'true';
      btn.setAttribute('aria-pressed', String(on));
      id('timeline').classList.toggle('key-only', on);
      syncTimeline();
      return;
    }
    const pill = e.target.closest('#filterPills button');
    if (pill) {
      filterVal = pill.dataset.f;
      list('#filterPills button').forEach(b => b.setAttribute('aria-pressed', String(b === pill)));
      runSearch();
      return;
    }
    if (e.target.closest('#clearQuery')) {
      queryInput.value = '';
      runSearch();
      queryInput.focus();
      return;
    }

    // Menu & reader preferences
    const b = e.target.closest('button');
    if (b === id('menu')) { toggleMenu(toc.hidden); return; }
    if (e.target === toc) { toggleMenu(false); return; }
    if (b === id('tocSettings')) { toggleMenu(false); settings(true); return; }
    if (b === id('tocDrawer')) { toggleDrawer(true); return; }
    if (b === id('set')) { settings(pref.hidden); return; }
    if (pref && !pref.contains(e.target)) settings(false);
    if (b && b.dataset.size) state.size = Number(b.dataset.size);
    if (b && b.dataset.theme) state.theme = b.dataset.theme;
    if (b && b.dataset.font) state.font = b.dataset.font;
    if (b && pref && pref.contains(b)) { appearance(); save(true); measure(); return; }

    // Internal hash navigation (supports in-page anchors inside current section + routes)
    const a = e.target.closest('a[href^="#"]');
    if (!a || a.classList.contains('world-node') || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const where = a.hash.slice(1);
    const firstSeg = where.split('/')[0].split('?')[0];
    if (firstSeg && !routes.has(firstSeg) && !zoneAnchors[firstSeg] && !eraRoutes.has(firstSeg) && firstSeg !== 'submit' && firstSeg !== 'folio') {
      const inPageEl = id(firstSeg);
      const curPageEl = current ? id(current) : null;
      if (inPageEl && curPageEl && curPageEl.contains(inPageEl)) {
        inPageEl.scrollIntoView({ behavior: (scene && scene.paused()) ? 'auto' : 'smooth', block: 'center' });
        if (scene && scene.paperRustle) scene.paperRustle();
        return;
      }
    }
    if (a.closest('#matches, #catArchiveFeedback')) lastQuery = queryInput.value.trim();
    else if (a.closest('#wsArchiveFeedback')) lastQuery = wsInput.value.trim();
    const fromSearch = !!a.closest('#matches, #catArchiveFeedback, #wsArchiveFeedback') && !!lastQuery;
    const resume = a.id === 'start' && resumeTarget();
    const dest = resume && resume.hash === a.hash ? resume.y : undefined;
    navigateTo(a.hash, { y: dest, fromSearch });
  });

  // Keyboard shortcuts for fluid 4D navigation
  document.addEventListener('keydown', e => {
    if (scene && scene.prologueState && scene.prologueState().active) {
      scene.finishPrologue();
    }
    const tag = (e.target && e.target.tagName) || '';
    const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

    if (e.key === 'Escape') {
      if (lb && !lb.hidden) { closeLightbox(); return; }
      if (guideModal && !guideModal.hidden) { toggleGuideModal(false); return; }
      if (paperDesk && !paperDesk.hidden) { toggleSlips(false); return; }
      if (ws && !ws.hidden) { toggleWorldSearch(false); return; }
      if (drawer && !drawer.hidden) { toggleDrawer(false); return; }
      if (toc && !toc.hidden) { toggleMenu(false); return; }
      if (pref && !pref.hidden) { settings(false); return; }
      if (currentMode !== 'atlas') {
        navigateTo('#hub');
      }
      return;
    }

    if (!lb.hidden && e.key === 'Tab') {
      const controls = Array.from(lb.querySelectorAll('button:not(:disabled)')).filter(b => b.getClientRects().length);
      const index = controls.indexOf(document.activeElement);
      const next = index === -1 ? (e.shiftKey ? controls.length - 1 : 0) :
        (index + controls.length + (e.shiftKey ? -1 : 1)) % controls.length;
      e.preventDefault();
      controls[next].focus();
      return;
    }

    if (e.key === 'Tab' && toc && !toc.hidden) {
      const links = [id('menu'), ...toc.querySelectorAll('a, button')].filter(el => el.getClientRects().length);
      const i = links.indexOf(document.activeElement);
      e.preventDefault();
      links[(i + links.length + (e.shiftKey ? -1 : 1)) % links.length].focus({ preventScroll: true });
      return;
    }

    if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229 && (e.target === wsInput || e.target === queryInput)) {
      e.preventDefault();
      if (e.target === wsInput) runWorldSearch(true); else runSearch(true);
      return;
    }

    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('stone-slab')) {
      e.preventDefault();
      e.target.click();
      return;
    }

    if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.classList && e.target.classList.contains('redact')) {
      e.preventDefault();
      e.target.classList.toggle('is-revealed');
      return;
    }

    if (typing || e.ctrlKey || e.metaKey || e.altKey) return;

    if (e.key === '/') {
      e.preventDefault();
      toggleWorldSearch(true);
      return;
    }
    if (e.key === 'r' || e.key === 'R') {
      e.preventDefault();
      randomWarp();
      return;
    }
    if (e.key === '[') { e.preventDefault(); stepEpoch(-1); return; }
    if (e.key === ']') { e.preventDefault(); stepEpoch(1); return; }

    if (currentMode === 'atlas' && scene && (toc.hidden && drawer.hidden && ws.hidden)) {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { scene.nudgeCamera(-0.14, 0); }
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { scene.nudgeCamera(0.14, 0); }
      else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') { scene.nudgeCamera(0, -0.11); }
      else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') { scene.nudgeCamera(0, 0.11); }
    }
  });

  // Roving tabindex arrow-key navigation across .offset-bar tabs
  document.addEventListener('keydown', e => {
    const tab = e.target && e.target.closest && e.target.closest('.offset-bar .offset-tab');
    if (!tab) return;
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    const bar = tab.closest('.offset-bar');
    const tabs = Array.from(bar.querySelectorAll('.offset-tab')).filter(t => !t.hidden);
    if (tabs.length < 2) return;
    const i = tabs.indexOf(tab);
    let next = i;
    if (e.key === 'ArrowRight') next = (i + 1) % tabs.length;
    else if (e.key === 'ArrowLeft') next = (i + tabs.length - 1) % tabs.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = tabs.length - 1;
    e.preventDefault();
    tabs[next].focus();
    tabs[next].click();
  });

  if (wsInput) wsInput.addEventListener('input', runWorldSearch);
  if (queryInput) queryInput.addEventListener('input', runSearch);
  id('argFile').addEventListener('change', async e => {
    const file = e.target.files[0];
    if (!file) return;
    const json = await file.text();
    try {
      if (Archive.importSave(json)) {
        save(true, true);
        showToast('观测记录已导入');
      }
    } catch (error) {
      if (!(error instanceof SyntaxError || error instanceof TypeError)) throw error;
      showToast('观测记录格式无效');
    }
    e.target.value = '';
  });
  window.addEventListener('popstate', e => {
    lastRouteKey = location.hash;
    commitRoute(location.hash.slice(1), e.state && typeof e.state.y === 'number' ? e.state.y : undefined, false, false, false, null, true);
  });
  window.addEventListener('hashchange', () => {
    if (location.hash === lastRouteKey) return;
    lastRouteKey = location.hash;
    commitRoute(location.hash.slice(1), undefined, false, false, true, null, true);
  });
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', () => { if (currentMode !== 'atlas') refreshScrollCache(); }, { passive: true });
  window.addEventListener('pagehide', () => { rememberPosition(); save(false); });

  // Prevent browser native element/image/link dragging and text selection on UI components
  document.addEventListener('dragstart', e => {
    e.preventDefault();
  });
  document.addEventListener('selectstart', e => {
    const el = e.target && e.target.nodeType === 1 ? e.target : e.target && e.target.parentElement;
    if (!el) return;
    if (el.closest('input, textarea, [contenteditable="true"]')) return;
    const cs = window.getComputedStyle(el);
    if (cs && (cs.userSelect === 'none' || cs.webkitUserSelect === 'none')) {
      e.preventDefault();
    }
  });

  // Subtle invisible-ink (::selection .ghost-ink) discovery tracker (debounced)
  let selTimer = 0;
  document.addEventListener('selectionchange', () => {
    clearTimeout(selTimer);
    selTimer = setTimeout(() => {
      const sel = window.getSelection && window.getSelection();
      if (!sel || sel.isCollapsed || !sel.anchorNode) return;
      const node = sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement;
      const ghost = node && node.closest && node.closest('.ghost-ink');
      if (ghost) {
        recordClue('c4');
        recordFragment(current === 'doc-002' ? '2' : '4');
      }
    }, 160);
  });

  // Analog shortwave vernier radio tuner (#doc-012)
  let lastRadioCueAt = 0;
  function renderRadioFreq(box, freq, emitAudio) {
    const prevLocked = box.classList.contains('is-locked');
    const isLocked = Math.abs(freq - 1081.4) <= 0.15;
    const st = Archive.getState();
    const quiet = st.mode === 'read';
    box.dataset.freq = freq.toFixed(1);
    box.classList.toggle('is-locked', isLocked);

    const slider = box.querySelector('.radio-vernier');
    if (slider && slider.value !== freq.toFixed(1)) slider.value = freq.toFixed(1);

    const out = box.querySelector('.radio-freq-out');
    if (out) out.textContent = freq.toFixed(1) + ' kHz';

    // Exact match to visuals.py dial span (1076.0 -> x=22, 1083.0 -> x=318, span=296px)
    const needle = box.querySelector('[data-needle], .radio-needle');
    if (needle) {
      const dx = ((freq - 1076.0) / 7.0) * 296.0;
      needle.style.transform = 'translateX(' + dx.toFixed(1) + 'px)';
    }

    // Smooth magic-eye tube closure peaking at 1081.4 kHz (partial dips at 1078.0 & 1081.0)
    const e1078 = 0.56 * Math.exp(-Math.pow((freq - 1078.0) / 0.35, 2));
    const e1081 = 0.62 * Math.exp(-Math.pow((freq - 1081.0) / 0.24, 2));
    const e10814 = Math.exp(-Math.pow((freq - 1081.4) / 0.19, 2));
    const eyeClose = isLocked ? 1.0 : clamp(Math.max(0.14, e1078, e1081, e10814), 0.14, 0.96);
    box.style.setProperty('--eye-close', eyeClose.toFixed(3));

    // Highlight matching registered preset chips
    box.querySelectorAll('[data-band]').forEach(btn => {
      const bf = parseFloat(btn.dataset.band || '');
      if (bf === 1081) btn.hidden = !Archive.canAccessOffset('doc-012', 1);
      const active = isFinite(bf) && Math.abs(freq - bf) <= 0.05;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    const whisper = box.querySelector('[data-radio-whisper], .radio-whisper');
    if (whisper) {
      if (isLocked && (quiet || st.endingReached)) {
        whisper.textContent = freq.toFixed(1) + ' kHz · “喂——听得见吗？听得见我就把窗开着了，不锁。”';
      } else if (isLocked) {
        whisper.textContent = freq.toFixed(1) + ' kHz · 落雪底噪。';
      } else if (Math.abs(freq - 1081.4) <= 0.32) {
        whisper.textContent = freq.toFixed(1) + ' kHz · 沙沙声渐轻，底噪里似乎有人吸了口气……';
      } else if (Math.abs(freq - 1078.0) <= 0.15) {
        whisper.textContent = '1078.0 kHz · 周四限电夜本底沙沙声，隐约传来铁锅与豆浆桶碰撞。';
      } else if (Math.abs(freq - 1081.0) <= 0.15) {
        whisper.textContent = '1081.0 kHz · 远海低频雾笛回声，载波平稳。';
      } else {
        whisper.textContent = freq.toFixed(1) + ' kHz · 短波白噪沙沙作响，尚未锁入载波。';
      }
    }

    if (current === 'doc-012' && !box.closest('[data-offset-pane]').hidden && scene && scene.setRadioTune) {
      scene.setRadioTune(freq, isLocked);
    }
    if (emitAudio && scene && scene.radioCue) {
      const nowMs = Date.now();
      if ((isLocked && !prevLocked) || nowMs - lastRadioCueAt >= 68) {
        lastRadioCueAt = nowMs;
        scene.radioCue(freq, isLocked && !prevLocked);
      }
    }

    const panel = box.querySelector('.radio-climax-panel');
    panel.hidden = quiet || (!isLocked && !st.endingReached);
    if (panel.hidden) panel.innerHTML = '';
    else if (st.endingReached) {
      panel.innerHTML = '<p>L0 · 窗外 · 双端应答已留位</p><a class="desk-action" href="#unlisted-1081">翻阅《零号底稿：两场真雪》→</a>';
    } else if (Archive.canOpenClimax()) {
      panel.innerHTML = '<h3>《双端应答记录》</h3><p>第一端：已收到<br>第二端：等待本人确认<br>当前调阅权限：L4</p>' +
        (st.proxyTried ? '<p>记录已经补齐。但这一行没有她的字迹。</p>' +
          '<button type="button" class="desk-action" data-climax-action="withdraw">撤回代办</button>' :
          '<button type="button" class="desk-action" data-climax-action="proxy">代为完成确认</button>') +
        ' <button type="button" class="desk-action" data-climax-action="reserve">保留应答位置</button>';
    } else {
      panel.innerHTML = '<p>1081.4 kHz 检测到微弱落雪底噪，双端应答尚未就绪。</p>' +
        (st.clearance !== 'L4' ? '<p>当前权限不足以解码跨层应答。</p>' : '<ul>' +
        Archive.getClimaxMissing().map(item => '<li>' + escapeHtml(item) + '</li>').join('') + '</ul>');
    }
  }
  function syncRadioUI() {
    const st = Archive.getState();
    const freq = st.mode === 'read' ? quietRadioFreq : st.radioFreq;
    list('#doc-012 .artifact-radio').forEach(box => renderRadioFreq(box, freq, false));
  }
  function applyRadioFreq(box, rawFreq, emitAudio) {
    const freq = Math.round(clamp(rawFreq, 1076.0, 1083.0) * 10) / 10;
    renderRadioFreq(box, freq, emitAudio);
    if (Archive.getMode() === 'read') quietRadioFreq = freq;
    else Archive.setRadioFreq(freq);
  }

  document.addEventListener('input', e => {
    const slider = e.target && e.target.closest && e.target.closest('.radio-vernier');
    if (!slider) return;
    const box = slider.closest('.artifact-radio');
    if (box) applyRadioFreq(box, parseFloat(slider.value), true);
  });

  // Scoped non-passive wheel strictly on .artifact-radio (never blocks global page scroll!)
  const radioWheelAccum = new WeakMap();
  id('doc-012').addEventListener('wheel', e => {
      const box = e.target.closest('.artifact-radio');
      if (!box) return;
      if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) < 4) return;
      const cur = parseFloat(box.dataset.freq || '1078.0');
      // Release wheel cleanly at min/max bounds so normal scrolling never traps
      if ((e.deltaY < 0 && cur <= 1076.0) || (e.deltaY > 0 && cur >= 1083.0)) return;
      const prevAcc = radioWheelAccum.get(box) || 0;
      const acc = prevAcc + e.deltaY;
      if (Math.abs(acc) < 28) {
        e.preventDefault();
        radioWheelAccum.set(box, acc);
        return;
      }
      radioWheelAccum.set(box, 0);
      const step = acc > 0 ? 0.1 : -0.1;
      const next = Math.round(clamp(cur + step, 1076.0, 1083.0) * 10) / 10;
      if (next !== cur) {
        e.preventDefault();
        applyRadioFreq(box, next, true);
      }
  }, { passive: false });

  const crescentIcon = '<path d="M41 12A22 22 0 1 0 51 46A23 23 0 0 1 41 12Z" fill="#e6c58a"/>';
  const faviconStates = {
    crescent: crescentIcon,
    unread: crescentIcon + '<circle cx="49" cy="15" r="7" fill="#f5e6bb"/>',
    twin: '<circle cx="23" cy="32" r="16" fill="none" stroke="#e6c58a" stroke-width="5"/><circle cx="41" cy="32" r="16" fill="none" stroke="#9ed6e4" stroke-width="5"/>',
    snow: '<path d="M32 9V55M12 20L52 44M12 44L52 20M23 14L32 24L41 14M23 50L32 40L41 50" stroke="#e7f1fa" stroke-width="4" stroke-linecap="round" fill="none"/>',
    dawn: '<path d="M9 43H55M13 51H51M17 43A15 15 0 0 1 47 43M32 10V19M11 21L18 28M53 21L46 28" stroke="#e6c58a" stroke-width="4" stroke-linecap="round" fill="none"/>'
  };
  let faviconState = '';
  function syncBrowserSignals() {
    const st = Archive.getState();
    const quiet = st.mode === 'read';
    const unread = Archive.getUnreadCount();
    const h1 = current && current !== 'hub' ? id(current).querySelector('h1') : null;
    const currentTitle = current && current !== 'hub' ? (h1 ? h1.textContent.trim() : current) : '';
    let title = currentTitle ? currentTitle + ' · 艾朵世界' : '艾朵世界';
    if (!quiet) {
      if (unread) title = '(' + unread + ') ' + title;
      if (!currentTitle) {
        if (Archive.canOpenClimax() || st.endingReached || st.windowUnlatched) title += ' · 窗外正在下雪';
        else if (st.clearance === 'L3') title += ' · 校勘本 02';
      }
    }
    document.title = title;
    const next = quiet ? 'crescent' : st.windowUnlatched ? 'dawn' :
      st.endingReached || st.clearance === 'L4' ? 'snow' : st.clearance === 'L3' ? 'twin' :
      unread ? 'unread' : 'crescent';
    if (next === faviconState) return;
    faviconState = next;
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" id="' + next + '" viewBox="0 0 64 64">' +
      '<rect width="64" height="64" rx="12" fill="#050714"/>' + faviconStates[next] + '</svg>';
    id('worldFavicon').href = 'data:image/svg+xml,' + encodeURIComponent(svg);
  }

  function initConsoleNing() {
    const commands = {
      help() {
        return '研究员，可使用以下四条指令：\n' +
          'archive.help() — 查看指令\narchive.status() — 查看调查进度\n' +
          'archive.signal(<频率kHz>) — 查询短波信号\n' +
          'archive.verify("<关键词>") — 检索并核验隐藏档案\n' +
          '观测终端内直接输入 help、status、signal <频率> 或 verify <关键词>。';
      },
      status() {
        const st = Archive.getState();
        const labels = new Map(Archive.getCases().filter(c => c.available || c.complete).flatMap(c => c.items.map(item => [item.id, item.label])));
        Object.values(exhibitNotes).forEach(note => {
          if (note.evidence && !labels.has(note.evidence)) labels.set(note.evidence, note.label);
        });
        const verified = st.evidence.filter(item => labels.has(item)).map(item => labels.get(item));
        return '当前终端：' + operatorName + '\n' +
          '调阅权限：' + (st.endingReached ? 'L0' : st.clearance) +
          '\n已显影：' + st.discovered.length + '/67\n已核验证据：' + (verified.join('、') || '暂无') +
          '\n未读站内信：' + Archive.getUnreadCount() + '\n下一步：' + buildProgressGuidance().body.replace(researcherTitle() + '，', '');
      },
      signal(value) {
        const freq = Number(String(value).trim().replace(/\s*kHz$/i, ''));
        if (freq === 1078) return '研究员，1078 kHz 是公开频段，已检出周四夜的限电底噪。可前往 #doc-012 调谐。';
        if (freq === 1081 && Archive.canAccessOffset('doc-012', 1)) return '研究员，1081 kHz 载波平稳，已检出远海雾笛。可前往 #doc-012 修订页调谐。';
        if (freq === 1081 && !Archive.canAccessOffset('doc-012', 1)) return '研究员，1081 kHz 修订记录需 L4 权限。' + buildProgressGuidance().body;
        if (freq !== 1081.4) return '研究员，该频段未检出有效信号，请输入待查询频率（kHz）。';
        const st = Archive.getState();
        if (st.endingReached) return '研究员，1081.4 kHz 的双端应答已留位。';
        if (Archive.canOpenClimax()) return '研究员，1081.4 kHz 的核验证据已齐。请前往 #doc-012，将收音机调至 1081.4 kHz，亲自完成最后的选择。';
        if (st.clearance !== 'L4') return '1081.4 kHz 仅检测到微弱落雪底噪，当前权限（' + st.clearance + '）不足以解码跨层应答。';
        return '研究员，1081.4 kHz 检出微弱信号，当前还缺以下核验：\n' + Archive.getClimaxMissing().join('\n');
      },
      verify(query) {
        if (!String(query ?? '').trim()) return '研究员，请在 verify 后输入档案编号或检索词。';
        const result = Archive.search(query, { commit: true });
        if (result.captured) return '研究员，已显影新档案《' + result.captured.title + '》。';
        if (result.restricted) return '研究员，检出受限记录（需 ' + result.restricted.neededLevel + '），已存入待核验列表。';
        return '研究员，未匹配隐藏词条，可查现有可见卷宗：' +
          (result.hits.map(rec => '《' + rec.title + '》').join('、') || '暂无匹配，请换一个检索词。');
      }
    };
    window.archive = Object.freeze(Object.fromEntries(Object.entries(commands).map(([name, command]) => [name, (...args) => {
      const output = Archive.getMode() === 'arg' ? command(...args) : '研究员，请切换到调查模式使用观测终端。';
      if (Archive.getMode() === 'arg') console.info(output);
      return output;
    }])));
    if (Archive.getMode() === 'arg') console.info('[DAEMON-RABBITCLOUD-002] 档案守护进程在线。研究员，输入 archive.help() 可查看终端指令。');
  }

  function runTerminalCommand(raw) {
    if (Archive.getMode() !== 'arg') return;
    const input = raw.trim();
    if (!input) return;
    const [, name, argument = ''] = input.match(/^(\S+)(?:\s+([\s\S]*))?$/);
    const cmd = name.toLowerCase();
    const output = Object.hasOwn(window.archive, cmd) ? window.archive[cmd](argument) :
      '研究员，未识别这条指令。输入 help 查看可用指令。';
    const entry = document.createElement('div');
    entry.className = 'term-entry';
    const prompt = document.createElement('strong');
    prompt.textContent = '> ' + input;
    const response = document.createElement('p');
    response.textContent = output;
    entry.append(prompt, response);
    id('termLog').append(entry);
    entry.scrollIntoView({ block: 'nearest' });
  }
  id('termForm').addEventListener('submit', e => {
    e.preventDefault();
    runTerminalCommand(id('termInput').value);
    id('termInput').select();
  });

  // Keyboard reveal for veiled fragments
  document.addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.classList && e.target.classList.contains('is-veiled')) {
      e.preventDefault();
      e.target.click();
    }
  });

  initConsoleNing();

  // Boot 4D World Engine
  if (scene && scene.initWorld) {
    scene.initWorld(worldNodes, epochs, letterMilestones);
  }
  Archive.subscribe(onArchiveChange);
  id('tlHideUnread').setAttribute('aria-pressed', String(Archive.getMode() === 'arg'));
  syncEvidence();
  syncArchiveUI();
  syncSlipsUI();
  if (Archive.getMode() === 'arg' && !Archive.getState().welcomeSeen) {
    setTimeout(() => {
      if (Archive.getMode() === 'arg' && !Archive.getState().welcomeSeen &&
          Archive.getMails().some(mail => mail.id === 'mail-welcome' && !mail.read)) {
        showToast('\u2709 四箱裙子没上船 · 拆信调查', 2, 'mail', 6500);
        Archive.markWelcomeSeen();
      }
    }, 1200);
  }
  initPhaseThread();
  initOperatorIdentity();
  initToyBridge();
  initLiveEphemeris();
  appearance();
  const initialRaw = (location.hash || '').replace(/^#?\/+|^#/, '');
  commitRoute(location.hash.slice(1), history.state ? history.state.y : undefined, false, false, false, null, true);
  if ((!initialRaw || initialRaw === 'hub') && !location.search.includes('offset=') && scene && scene.startPrologue && !scene.paused()) {
    scene.startPrologue();
  }
})();
