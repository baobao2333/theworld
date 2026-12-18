/* Navigation, accurate full-text snippet search, dual-track highlighting, drawer, timeline & lightbox. */
(function () {
  'use strict';
  const id = n => document.getElementById(n);
  const list = q => Array.from(document.querySelectorAll(q));
  const key = 'theworld.aido.read.v1';
  const pages = list('main > section');
  const routes = new Set(pages.map(p => p.id));
  const hubAnchors = new Set(['hub', 'hero', 'preface', 'core', 'one', 'two', 'hubScrubber', 'else']);
  const canonAnchors = new Set(['folio', 'submit']);
  const scene = window.Aido;

  const pref = id('prefs'), toc = id('toc'), drawer = id('drawer');
  const queryInput = id('query'), clearBtn = id('clearQuery');
  const lb = id('lightbox'), lbImg = id('lbImg'), lbCap = id('lbCap');
  const catRows = list('#matches .cat-row');
  const searchRecords = JSON.parse(id('searchdata').textContent);
  const recordById = new Map(searchRecords.map(r => [r.id, r]));
  const offlineAssets = id('offlineassets') ? JSON.parse(id('offlineassets').textContent) : null;

  if (offlineAssets) {
    list('img[data-offimg]').forEach(img => {
      const dataUrl = offlineAssets[img.dataset.offimg];
      if (dataUrl) img.src = dataUrl;
    });
  }

  function applyPageSkin(page) {
    if (!page || page.id === 'hub') {
      delete document.body.dataset.skin;
      return;
    }
    let skin = page.dataset.skin || '';
    if (page.dataset.hasOffsets) {
      const openPane = page.querySelector('[data-offset-pane]:not([hidden])');
      if (openPane && openPane.dataset.offsetSkin) skin = openPane.dataset.offsetSkin;
    }
    if (skin) document.body.dataset.skin = skin;
    else delete document.body.dataset.skin;
    if (scene && scene.setGravitySplit) {
      const openPane = page.querySelector('[data-offset-pane]:not([hidden])');
      scene.setGravitySplit(page.id === 'doc-004' && openPane && openPane.dataset.offsetPane === '1');
    }
  }

  const state = { theme: 'dark', size: 18, font: 'serif', read: [], last: '', y: 0 };
  let current = '', filterVal = 'all', timer = 0, locked = false, lastQuery = '';
  let lastTrigger = null;

  try { Object.assign(state, JSON.parse(localStorage.getItem(key) || '{}')); } catch (_) {}

  let cloudTimer = 0, cloudLastJson = '', cloudRetries = 0;

  function save(syncCloud) {
    try { localStorage.setItem(key, JSON.stringify(state)); } catch (_) {}
    if (syncCloud) scheduleCloudSync();
  }

  // Optional Bilibili Toy SDK bridge (graceful capability detection + safe-area sync + throttled cloud storage)
  function applyToyContainer(info) {
    if (!info || typeof info !== 'object') return;
    const sa = info.safeArea || info.safeAreaInsets || info.insets || info;
    const rootStyle = document.documentElement.style;
    const px = v => (typeof v === 'number' && isFinite(v) && v >= 0) ? (v + 'px') : null;
    const top = px(sa.top), bot = px(sa.bottom), left = px(sa.left), right = px(sa.right);
    if (top) rootStyle.setProperty('--sat', top);
    if (bot) rootStyle.setProperty('--sab', bot);
    if (left) rootStyle.setProperty('--sal', left);
    if (right) rootStyle.setProperty('--sar', right);
  }

  function toySupported(ability) {
    const toy = window.toy;
    if (!toy) return Promise.resolve(false);
    if (typeof toy.isSupport !== 'function') return Promise.resolve(true);
    try {
      const res = toy.isSupport(ability);
      return Promise.resolve(res).then(v => !!v).catch(() => false);
    } catch (_) {
      return Promise.resolve(false);
    }
  }

  function scheduleCloudSync() {
    const toy = window.toy;
    if (!toy || typeof toy.setCloudStorage !== 'function') return;
    const payload = JSON.stringify({
      theme: state.theme,
      size: state.size,
      font: state.font,
      read: state.read,
      last: state.last,
    });
    if (payload === cloudLastJson) return;
    clearTimeout(cloudTimer);
    cloudTimer = setTimeout(() => {
      toySupported('setCloudStorage').then(ok => {
        if (!ok) return;
        try {
          Promise.resolve(toy.setCloudStorage({ key, value: payload }))
            .then(() => {
              cloudLastJson = payload;
              cloudRetries = 0;
            })
            .catch(err => {
              // Rate-limit backoff for Bilibili Toy 307044 without blocking reading
              if (err && Number(err.code) === 307044 && cloudRetries < 3) {
                cloudRetries++;
                clearTimeout(cloudTimer);
                cloudTimer = setTimeout(() => scheduleCloudSync(), 3000 * Math.pow(2, cloudRetries));
              }
            });
        } catch (_) {}
      });
    }, 2800);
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
    if (typeof toy.getCloudStorage === 'function') {
      toySupported('getCloudStorage').then(ok => {
        if (!ok) return;
        try {
          Promise.resolve(toy.getCloudStorage({ key })).then(res => {
            const raw = typeof res === 'string' ? res : (res && (res.value || res.data));
            if (!raw) return;
            const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
            if (!parsed || typeof parsed !== 'object') return;
            if (Array.isArray(parsed.read)) {
              const merged = Array.from(new Set([...state.read, ...parsed.read]));
              state.read = merged;
            }
            if (parsed.theme === 'dark' || parsed.theme === 'light') state.theme = parsed.theme;
            if ([16, 18, 21].includes(Number(parsed.size))) state.size = Number(parsed.size);
            if (parsed.font === 'serif' || parsed.font === 'kai') state.font = parsed.font;
            if (parsed.last && !state.last && routes.has(parsed.last)) state.last = parsed.last;
            cloudLastJson = JSON.stringify({
              theme: state.theme, size: state.size, font: state.font, read: state.read, last: state.last,
            });
            try { localStorage.setItem(key, JSON.stringify(state)); } catch (_) {}
            appearance();
            syncReadMarks();
          }).catch(() => {});
        } catch (_) {}
      });
    }
  }
  function rememberPosition() {
    try { history.replaceState({ y: window.scrollY }, '', location.href); } catch (_) {}
  }

  function appearance() {
    document.body.classList.toggle('dark', state.theme === 'dark');
    document.body.dataset.font = state.font || 'serif';
    document.documentElement.style.setProperty('--read', state.size + 'px');
    list('[data-size]').forEach(b => b.classList.toggle('active', Number(b.dataset.size) === state.size));
    list('[data-theme]').forEach(b => b.classList.toggle('active', b.dataset.theme === state.theme));
    list('[data-font]').forEach(b => b.classList.toggle('active', b.dataset.font === (state.font || 'serif')));
  }

  function settings(open) {
    pref.hidden = !open;
    id('set').setAttribute('aria-expanded', String(open));
  }

  function toggleMenu(open) {
    if (open) toggleDrawer(false);
    toc.hidden = !open;
    id('menu').setAttribute('aria-expanded', String(open));
    id('menu').setAttribute('aria-label', open ? '关闭菜单' : '打开菜单');
    document.documentElement.classList.toggle('menu-open', open);
    document.querySelector('main').toggleAttribute('inert', open);
    if (open) {
      settings(false);
      toc.querySelector('a').focus({ preventScroll: true });
    }
    scene.suspend(open);
  }

  function toggleDrawer(open) {
    if (open) {
      if (!toc.hidden) toggleMenu(false);
      settings(false);
    }
    drawer.hidden = !open;
    id('drawerBtn').setAttribute('aria-expanded', String(open));
    document.documentElement.classList.toggle('drawer-open', open);
    if (open) {
      const curItem = drawer.querySelector('.dr-item.is-current') || drawer.querySelector('.dr-item');
      if (curItem) curItem.focus({ preventScroll: true });
    }
  }

  function syncReadMarks() {
    const readSet = new Set(state.read);
    const total = searchRecords.length;
    const readCount = searchRecords.filter(r => readSet.has(r.id)).length;

    catRows.forEach(a => a.classList.toggle('seen', readSet.has(a.dataset.code)));
    list('.core-card, .astro-star, .portal-slice, .main-entry, .shelf-item, .else-card, .dr-item').forEach(el => {
      if (el.dataset.code) el.classList.toggle('seen', readSet.has(el.dataset.code));
      el.classList.toggle('is-current', el.dataset.code === current);
    });

    const meter = id('readProgress');
    if (meter) meter.textContent = '已读 ' + readCount + ' / ' + total;
    const hubMeter = id('hubReadMeter');
    if (hubMeter) hubMeter.textContent = readCount ? ('已读 ' + readCount + '/' + total + ' 卷') : (total + ' 卷');
    const drStat = id('drawerStat');
    if (drStat) drStat.textContent = readCount + ' / ' + total;

    const start = id('start');
    if (!start) return;
    if (routes.has(state.last) && id(state.last).classList.contains('work')) {
      const next = id(state.last).querySelector('[rel="next"]');
      let target = state.last;
      if (readSet.has(target) && next) target = next.hash.slice(1);
      const tTitle = id(target).querySelector('h1').textContent;
      start.href = '#' + target;
      start.textContent = '继续阅读《' + tTitle + '》';
      start.setAttribute('aria-label', '继续阅读《' + tTitle + '》');
    }
  }

  // Real-time living day counter stitched directly into《七万日》timeline (2022.07.07 -> today)
  function initLiveEphemeris() {
    const box = id('liveEphemeris');
    if (!box) return;
    const origin = Date.UTC(2022, 6, 7);
    const now = new Date();
    const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    const elapsed = Math.max(1, Math.floor((today - origin) / 86400000) + 1);
    const remain = Math.max(0, 70000 - elapsed);
    const fmt = n => n.toLocaleString('en-US');
    box.innerHTML =
      '<span>2022.07.07 — 今日 · 第 <b>' + fmt(elapsed) + '</b> 日</span>' +
      '<small>距第七万日尚余 ' + fmt(remain) + ' 日</small>';
  }

  // Accurate full-text search: ONLY title, deck, form, time, author, connection & prose (no nav/links)
  function escapeHtml(s) {
    return s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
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
    const start = Math.max(0, bestPos - 26);
    const end = Math.min(text.length, bestPos + 78);
    let slice = (start > 0 ? '……' : '') + text.slice(start, end) + (end < text.length ? '……' : '');
    let html = escapeHtml(slice);
    const hlList = fullPhrase && lower.includes(fullPhrase) ? [fullPhrase] : terms;
    for (const term of hlList) {
      const safe = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      html = html.replace(new RegExp(safe, 'gi'), m => '<mark>' + m + '</mark>');
    }
    return html;
  }

  function runSearch() {
    const raw = queryInput.value.trim();
    lastQuery = raw;
    clearBtn.hidden = !raw;
    const terms = raw ? raw.toLowerCase().split(/\s+/).filter(Boolean) : [];
    const readSet = new Set(state.read);
    let shown = 0;

    catRows.forEach(row => {
      const code = row.dataset.code;
      const rec = recordById.get(code);
      const catOk = filterVal === 'all' || filterVal === row.dataset.cat || (filterVal === 'new' && !readSet.has(code));
      let match = catOk;
      const snipEl = row.querySelector('.cat-snippet');

      if (match && terms.length) {
        const hay = (rec.title + ' ' + rec.form + ' ' + rec.time + ' ' + rec.who + ' ' + rec.author + ' ' + rec.deck + ' ' + rec.conn + ' ' + rec.text).toLowerCase();
        match = terms.every(t => hay.includes(t));
        if (match && snipEl) {
          const phrase = raw.toLowerCase();
          const bodySnip = makeSnippet(rec.text, terms, phrase) || makeSnippet(rec.conn, terms, phrase);
          if (bodySnip) {
            snipEl.innerHTML = bodySnip;
            snipEl.hidden = false;
          } else {
            snipEl.hidden = true;
          }
        }
      } else if (snipEl) {
        snipEl.hidden = true;
      }

      row.hidden = !match;
      if (match) shown++;
    });

    id('emptyList').hidden = shown > 0;
    id('count').textContent = terms.length || filterVal !== 'all'
      ? ('找到 ' + shown + ' 卷')
      : ('共 ' + shown + ' 卷');
  }

  // Highlight matched search term inside opened article and scroll to it once (auto-switches offset pane if needed)
  function focusMatchedTerm(page, rawTerm) {
    list('.search-hit').forEach(el => el.classList.remove('search-hit'));
    if (!rawTerm) return false;
    const phrase = rawTerm.trim().toLowerCase();
    const terms = phrase.split(/\s+/).filter(Boolean);
    if (!terms.length) return false;
    const blocks = Array.from(page.querySelectorAll('.prose p, .prose li, .prose h2, .prose h3, .prose blockquote, .prose dd, .prose td, .noteBox'));
    const hit =
      blocks.find(b => b.textContent.toLowerCase().includes(phrase)) ||
      blocks.find(b => terms.every(t => b.textContent.toLowerCase().includes(t))) ||
      blocks.find(b => b.textContent.toLowerCase().includes(terms[0]));
    if (hit) {
      const pane = hit.closest('[data-offset-pane]');
      if (pane && pane.hidden) {
        setOffset(page, Number(pane.dataset.offsetPane), true, false, true);
      }
      hit.classList.add('search-hit');
      hit.scrollIntoView({ behavior: scene.paused() ? 'auto' : 'smooth', block: 'center' });
      return true;
    }
    return false;
  }

  function setOffset(page, idx, updateHash, scrollTop, replaceHistory) {
    const panes = Array.from(page.querySelectorAll('[data-offset-pane]'));
    if (!panes.length) return;
    const safe = Math.max(0, Math.min(panes.length - 1, Number(idx) || 0));
    panes.forEach(p => { p.hidden = Number(p.dataset.offsetPane) !== safe; });
    page.querySelectorAll('.offset-tab').forEach(tab => {
      const tIdx = Number(tab.dataset.offsetTarget);
      const isActive = tIdx === safe;
      tab.setAttribute('aria-selected', String(isActive));
      if (isActive && tab.dataset.unlocked !== 'true') {
        tab.dataset.unlocked = 'true';
        const lbl = tab.querySelector('.off-lbl');
        if (lbl && tab.dataset.labelOpen) lbl.textContent = tab.dataset.labelOpen;
      }
    });
    applyPageSkin(page);
    if (updateHash) {
      const targetHash = '#' + page.id + (safe > 0 ? '/' + safe : '');
      if (location.hash !== targetHash) {
        try {
          if (replaceHistory) history.replaceState({}, '', targetHash);
          else history.pushState({}, '', targetHash);
        } catch (_) { location.hash = targetHash; }
      }
    }
    if (scrollTop) {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      document.documentElement.scrollTop = 0;
    }
  }

  function resolveRoute(hash) {
    const raw = (hash || 'hub').replace(/^#?\/+|^#/, '');
    const parts = raw.split('/');
    const clean = parts[0] || 'hub';
    const offsetIdx = parts.length > 1 && /^\d+$/.test(parts[1]) ? Number(parts[1]) : 0;
    if (hubAnchors.has(clean)) return { pageId: 'hub', subId: clean === 'hub' ? '' : clean, offsetIdx: 0 };
    if (clean === 'submit') return { pageId: 'guide', subId: 'submit', offsetIdx: 0 };
    if (clean === 'folio') return { pageId: 'canon', subId: 'folio', offsetIdx: 0 };
    if (clean.startsWith('era-')) return { pageId: 'timeline', subId: clean, offsetIdx: 0 };
    if (routes.has(clean)) return { pageId: clean, subId: '', offsetIdx };
    return { pageId: 'hub', subId: '', offsetIdx: 0 };
  }

  function updateBarTheme() {
    const bar = id('topbar');
    if (!bar) return;
    if (current === 'hub') {
      const heroH = id('hero') ? id('hero').offsetHeight : window.innerHeight;
      bar.classList.toggle('bar-solid', window.scrollY > heroH * 0.72);
    } else {
      bar.classList.add('bar-solid');
    }
  }

  function jump(where, y, smooth, searchJump) {
    if (!toc.hidden) toggleMenu(false);
    if (!drawer.hidden) toggleDrawer(false);
    settings(false);

    const { pageId, subId, offsetIdx } = resolveRoute(where);
    const home = pageId === 'hub';
    const previous = current;
    current = pageId;
    const page = id(current);

    locked = true;
    document.documentElement.classList.toggle('at-home', home);
    pages.forEach(p => p.classList.toggle('current', p === page));
    if (page.dataset.hasOffsets) setOffset(page, offsetIdx, false, false, false);
    applyPageSkin(page);
    document.title = home ? '艾朵中心页' : page.querySelector('h1').textContent + ' · 艾朵中心页';

    // Update topbar quick nav active indicator
    list('.bar-nav a').forEach(a => {
      const target = a.hash.slice(1);
      const active = target === current || (home && subId === target);
      a.classList.toggle('is-active', active);
    });

    if (page.classList.contains('work')) {
      state.last = current;
      state.y = y || 0;
      save(true);
    }
    syncReadMarks();
    if (current === 'catalog') runSearch();

    let scrolledToHit = false;
    if (searchJump && lastQuery && page.classList.contains('work')) {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
      scrolledToHit = focusMatchedTerm(page, lastQuery);
    }
    if (!scrolledToHit) {
      let top = 0;
      if (typeof y === 'number') {
        top = y;
      } else if (subId && id(subId)) {
        const barH = id('topbar') ? id('topbar').offsetHeight : 68;
        top = Math.max(0, id(subId).getBoundingClientRect().top + window.scrollY - barH - 12);
      }
      const animate = smooth && previous === current && !scene.paused();
      window.scrollTo({ top, left: 0, behavior: animate ? 'smooth' : 'instant' });
      if (!animate) {
        document.documentElement.scrollTop = top;
        document.body.scrollTop = top;
      }
    }

    scene.activate(home);
    updateBarTheme();
    if (previous && previous !== current) {
      page.tabIndex = -1;
      page.focus({ preventScroll: true });
    }
    const ensureTop = () => {
      if (!scrolledToHit && typeof y !== 'number' && !subId) {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
        document.documentElement.scrollTop = 0;
      }
    };
    requestAnimationFrame(() => {
      ensureTop();
      locked = false;
      measure();
      observeReveals();
    });
    setTimeout(ensureTop, 40);
  }

  function updateHubMotion() {
    if (current !== 'hub') return;
    const rail = id('ephemerisRail');
    const railLinks = list('#ephemerisRail a');
    if (railLinks.length) {
      const mid = window.innerHeight * 0.44;
      let activeSec = 'hero';
      for (const a of railLinks) {
        const el = id(a.dataset.sec);
        if (el && el.getBoundingClientRect().top <= mid) activeSec = a.dataset.sec;
      }
      railLinks.forEach(a => a.classList.toggle('is-on', a.dataset.sec === activeSec));
    }
    // Auto-fade ephemeris rail over full-bleed photographic vistas (06 white-seam & 08 rooftop) so it NEVER collides with art/titles!
    if (rail) {
      const vh = window.innerHeight;
      const vistas = list('.white-seam-vista, .rooftop-finale');
      const overVista = vistas.some(v => {
        const vr = v.getBoundingClientRect();
        return vr.top < vh * 0.72 && vr.bottom > vh * 0.24;
      });
      rail.classList.toggle('is-hidden', overVista);
    }
    // Cross-fade Season 1 left sticky dream-window across corridor -> tailor -> rainstop
    const s1 = id('one');
    if (s1) {
      const r = s1.getBoundingClientRect();
      const imgs = s1.querySelectorAll('.rs-img');
      if (imgs.length === 3 && r.height > 0) {
        const p = Math.max(0, Math.min(1, (-r.top + window.innerHeight * 0.35) / Math.max(1, r.height - window.innerHeight * 0.4)));
        const activeIdx = p < 0.36 ? 0 : (p < 0.72 ? 1 : 2);
        imgs.forEach((im, idx) => im.classList.toggle('is-visible', idx === activeIdx));
      }
    }
    if (!scene.paused()) {
      list('[data-parallax]').forEach(box => {
        const img = box.querySelector('img');
        if (!img) return;
        const rect = box.getBoundingClientRect();
        if (rect.bottom < -60 || rect.top > window.innerHeight + 60) return;
        const pct = (rect.top + rect.height * 0.5 - window.innerHeight * 0.5) / window.innerHeight;
        const shift = Math.max(-24, Math.min(24, pct * -30));
        img.style.transform = 'translate3d(0,' + shift.toFixed(1) + 'px,0) scale(1.07)';
      });
    }
  }

  function selectAstrolabe(code) {
    const shell = document.querySelector('.astrolabe-shell');
    if (!shell || !code) return;
    shell.dataset.active = code;
    let deg = 0;
    shell.querySelectorAll('[data-astro]').forEach(btn => {
      const on = btn.dataset.astro === code;
      btn.setAttribute('aria-selected', String(on));
      if (on && btn.dataset.deg) deg = Number(btn.dataset.deg);
    });
    const ptr = id('astroPointer');
    if (ptr) ptr.style.transform = 'rotate(' + deg + 'deg)';
    shell.querySelectorAll('[data-astro-panel]').forEach(p => {
      p.hidden = p.dataset.astroPanel !== code;
    });
  }

  function measure() {
    updateBarTheme();
    updateHubMotion();
    if (locked) return;
    const h = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const page = id(current);
    const reading = page && page.classList.contains('work');
    id('progress').style.width = reading ? Math.min(100, (window.scrollY * 100) / h) + '%' : '0';
    if (reading) {
      state.y = window.scrollY;
      const em = page.querySelector('.endmark');
      if (em && em.getBoundingClientRect().top < innerHeight && !state.read.includes(current)) {
        state.read.push(current);
        save(true);
        syncReadMarks();
      }
    }
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!locked) rememberPosition();
      save();
    }, 160);
  }

  // Live Golden SVG Constellation Web connecting hovered primary chapter star to linked satellite archives
  function setupDualTrackHighlight() {
    list('.constellation-field').forEach(field => {
      const web = field.querySelector('.constellation-web');
      const items = Array.from(field.querySelectorAll('[data-code][data-links]'));
      function clear() {
        field.classList.remove('has-highlight');
        items.forEach(el => el.classList.remove('is-lit', 'is-source'));
        if (web) web.innerHTML = '';
      }
      let lineTimer = 0;
      function drawLines(srcEl, targetEls) {
        if (!web || window.innerWidth <= 1020) return;
        const fr = field.getBoundingClientRect();
        const isMirrored = field.classList.contains('constellation-mirrored');
        const srcIsPrimary = srcEl.classList.contains('star-primary');
        const srcTitle = srcEl.querySelector('.star-title, .sat-title') || srcEl;
        const srcBox = srcEl.querySelector('.star-link') || srcEl;
        const sr = srcTitle.getBoundingClientRect();
        const sb = srcBox.getBoundingClientRect();
        // Exit horizontally PAST the full whisper/link bounding box on the title's clear air line — 0% text crossing!
        const srcOnLeft = isMirrored ? !srcIsPrimary : srcIsPrimary;
        const x1 = srcOnLeft ? (sr.right - fr.left + 14) : (sr.left - fr.left - 14);
        const y1 = sr.top - fr.top + sr.height * 0.5;
        const clearX = srcOnLeft
          ? Math.max(x1 + 12, sb.right - fr.left + 16)
          : Math.min(x1 - 12, sb.left - fr.left - 16);
        const shapes = [];
        let hasValidTarget = false;
        targetEls.forEach(t => {
          const tgtIsPrimary = t.classList.contains('star-primary');
          if (tgtIsPrimary === srcIsPrimary) return;
          const tgtTitle = t.querySelector('.star-title, .sat-title') || t;
          const tr = tgtTitle.getBoundingClientRect();
          const tgtOnLeft = isMirrored ? !tgtIsPrimary : tgtIsPrimary;
          const x2 = tgtOnLeft ? (tr.right - fr.left + 14) : (tr.left - fr.left - 14);
          const y2 = tr.top - fr.top + tr.height * 0.5;
          // Ensure bend point stays strictly inside the text-free middle corridor between clearX and x2
          const gx = srcOnLeft ? Math.min(clearX, x2 - 22) : Math.max(clearX, x2 + 22);
          const c1x = gx + (x2 - gx) * 0.48;
          const c2x = gx + (x2 - gx) * 0.52;
          hasValidTarget = true;
          shapes.push(
            '<path class="c-thread" d="M' + x1.toFixed(1) + ',' + y1.toFixed(1) +
            ' L' + gx.toFixed(1) + ',' + y1.toFixed(1) +
            ' C' + c1x.toFixed(1) + ',' + y1.toFixed(1) + ' ' + c2x.toFixed(1) + ',' + y2.toFixed(1) + ' ' + x2.toFixed(1) + ',' + y2.toFixed(1) + '"/>' +
            '<circle class="c-node" cx="' + x2.toFixed(1) + '" cy="' + y2.toFixed(1) + '" r="1.8"/>'
          );
        });
        if (hasValidTarget) {
          shapes.unshift('<circle class="c-node" cx="' + x1.toFixed(1) + '" cy="' + y1.toFixed(1) + '" r="2.1"/>');
        }
        web.removeAttribute('viewBox');
        web.innerHTML = shapes.join('');
      }
      function highlight(el) {
        clearTimeout(lineTimer);
        const code = el.dataset.code;
        const set = new Set((el.dataset.links || '').split(',').filter(Boolean));
        field.classList.add('has-highlight');
        const linkedEls = [];
        items.forEach(other => {
          const oc = other.dataset.code;
          const isSrc = oc === code;
          const isLit = isSrc || set.has(oc);
          other.classList.toggle('is-source', isSrc);
          other.classList.toggle('is-lit', isLit);
          if (!isSrc && isLit) linkedEls.push(other);
        });
        drawLines(el, linkedEls);
        // Re-snap target endpoints smoothly once whisper expansion settles
        lineTimer = setTimeout(() => {
          if (field.classList.contains('has-highlight')) drawLines(el, linkedEls);
        }, 320);
      }
      items.forEach(el => {
        el.addEventListener('mouseenter', () => highlight(el));
        el.addEventListener('mouseleave', clear);
        el.addEventListener('focusin', () => highlight(el));
        el.addEventListener('focusout', e => {
          if (!field.contains(e.relatedTarget)) clear();
        });
      });
    });

    // Shimmering 200-Dust-Mote Starlight Arc in clear dark sky below 2089 -> 31017
    const dust = id('dustString');
    const readout = id('dustReadout');
    if (dust && readout) {
      const motesG = dust.querySelector('.ds-motes');
      if (motesG) {
        const ns = 'http://www.w3.org/2000/svg';
        // Quadratic Bezier M(10,20) Q(112,62) (210,32) suspended in clear midnight void below eclipse glare
        for (let i = 0; i < 96; i++) {
          const u = (i + 0.5) / 96;
          const inv = 1 - u;
          const bx = inv * inv * 10 + 2 * inv * u * 112 + u * u * 210;
          const by = inv * inv * 20 + 2 * inv * u * 62 + u * u * 32;
          const spread = Math.sin(i * 7.3) * 5.6 + Math.cos(i * 3.1) * 2.4;
          const c = document.createElementNS(ns, 'circle');
          c.setAttribute('cx', (bx + Math.cos(i * 5.9) * 1.4).toFixed(1));
          c.setAttribute('cy', (by + spread).toFixed(1));
          c.setAttribute('r', (0.55 + ((i * 23) % 9) * 0.14).toFixed(2));
          c.setAttribute('fill', i % 3 === 0 ? '#c4e0ff' : '#fae3b4');
          c.setAttribute('opacity', (0.34 + ((i * 29) % 10) * 0.068).toFixed(2));
          motesG.appendChild(c);
        }
      }
      dust.addEventListener('pointermove', e => {
        const r = dust.getBoundingClientRect();
        const pct = Math.max(0, Math.min(1, (e.clientX - r.left) / Math.max(1, r.width)));
        const n = Math.max(1, Math.min(200, Math.round(pct * 199) + 1));
        readout.textContent = '第 ' + String(n).padStart(3, '0') + ' 封';
        readout.style.left = (pct * 100).toFixed(1) + '%';
        dust.classList.add('is-reading');
      });
      dust.addEventListener('pointerleave', () => {
        dust.classList.remove('is-reading');
        readout.textContent = '两百封信';
        readout.style.left = '52%';
      });
    }
  }

  // Scroll-reveal choreography for Hub sections & Season SVG emblems
  let revealObserver = null;
  function observeReveals() {
    const targets = list('[data-reveal]:not(.revealed)');
    if (!targets.length) return;
    if (!('IntersectionObserver' in window) || scene.paused()) {
      targets.forEach(t => t.classList.add('revealed'));
      return;
    }
    if (!revealObserver) {
      revealObserver = new IntersectionObserver(entries => {
        entries.forEach(ent => {
          if (ent.isIntersecting) {
            ent.target.classList.add('revealed');
            revealObserver.unobserve(ent.target);
          }
        });
      }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });
    }
    targets.forEach(t => revealObserver.observe(t));
  }

  // Lightbox for high-res artwork viewing (gracefully falls back to inline WebP when offline)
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
    lb.hidden = false;
    document.documentElement.classList.add('lb-open');
    lb.querySelector('.lb-close').focus({ preventScroll: true });
  }
  function closeLightbox() {
    if (lb.hidden) return;
    lb.hidden = true;
    lbImg.removeAttribute('src');
    document.documentElement.classList.remove('lb-open');
    if (lastTrigger) lastTrigger.focus({ preventScroll: true });
  }

  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  document.addEventListener('click', e => {
    // Lightbox open / close
    const lbOpenBtn = e.target.closest('[data-full]');
    if (lbOpenBtn) { openLightbox(lbOpenBtn); return; }
    if (e.target.closest('[data-close-lb]')) { closeLightbox(); return; }

    // Drawer open / close
    if (e.target.closest('#drawerBtn')) { toggleDrawer(drawer.hidden); return; }
    if (e.target.closest('[data-close-drawer]')) { toggleDrawer(false); return; }

    // Interactive Celestial Astrolabe nodes (#hub #core)
    const astroBtn = e.target.closest('[data-astro]');
    if (astroBtn) {
      selectAstrolabe(astroBtn.dataset.astro);
      return;
    }

    // Interactive Painted Six-Moon Eclipse Chronicle (#hubScrubber)
    const epBtn = e.target.closest('[data-epoch]');
    if (epBtn) {
      const wrap = id('hubScrubber');
      const idx = epBtn.dataset.epoch;
      if (wrap) {
        wrap.querySelectorAll('[data-epoch]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.epoch === idx)));
        wrap.querySelectorAll('[data-epoch-pane]').forEach(p => { p.hidden = p.dataset.epochPane !== idx; });
        if (scene && scene.setEpochShift) scene.setEpochShift(idx);
      }
      return;
    }

    // Dossier SCP Offset switcher (top tabs or bottom revision gate)
    const offBtn = e.target.closest('[data-offset-target]');
    if (offBtn) {
      const page = offBtn.closest('section.article');
      if (page) setOffset(page, Number(offBtn.dataset.offsetTarget), true, true, false);
      return;
    }

    // Interactive diegetic widgets across story & dossier pages
    const latchBtn = e.target.closest('.iw-latch-btn');
    if (latchBtn) {
      const box = latchBtn.closest('.interactive-window');
      const open = box.dataset.open !== 'true';
      box.dataset.open = String(open);
      latchBtn.setAttribute('aria-pressed', String(open));
      latchBtn.textContent = open ? '合上这扇窗' : '推开这扇窗';
      return;
    }

    const lanternBtn = e.target.closest('.lantern-toggle');
    if (lanternBtn) {
      const box = lanternBtn.closest('.bar-lanterns');
      const note = box.querySelector('.lantern-note');
      const alt = box.dataset.lanterns === 'waiting';
      box.dataset.lanterns = alt ? 'checked' : 'waiting';
      note.textContent = alt
        ? '十点零五分，两盏灯还挂在岸上。自动发船已停用，等本人亲手解缆。'
        : '报表显示停服。岸上两盏灯仍亮着。';
      return;
    }

    const aidoBtn = e.target.closest('.aido-try-btn');
    if (aidoBtn) {
      const box = aidoBtn.closest('.aido-widget');
      const reply = box.querySelector('.aido-reply');
      if (box.dataset.aidoMode === 'raw') {
        const num = box.querySelector('.aido-counters b');
        if (num) num.textContent = String(Math.max(0, Number(num.textContent) - 1));
        box.classList.add('aido-fired');
        reply.textContent = '已于 0.04 秒前替您发出“晚安”，落款 AI DO。您今晚可以早些睡了。';
      } else {
        box.classList.add('aido-fired');
        reply.textContent = '桌面已擦净，热茶已备好。按半步协约第四款，按下确认须由您本人完成。';
      }
      return;
    }

    const stoneSlab = e.target.closest('.stone-slab');
    if (stoneSlab && stoneSlab.dataset.awake !== 'true') {
      const next = Math.min(3, (Number(stoneSlab.dataset.knocks) || 0) + 1);
      stoneSlab.dataset.knocks = String(next);
      stoneSlab.classList.remove('knock-pulse');
      void stoneSlab.offsetWidth;
      stoneSlab.classList.add('knock-pulse');
      const st = stoneSlab.querySelector('.ck-status');
      if (next === 1) st.textContent = '七层城基之下寂静无声。';
      else if (next === 2) st.textContent = '力场合拢，石面仍无回音。';
      else {
        stoneSlab.dataset.awake = 'true';
        st.textContent = '……';
        // Deliberate 0.9s silence before three warm rose-gold answering ripples blossom from inside
        setTimeout(() => {
          stoneSlab.classList.add('stone-answered');
          st.textContent = '石棺内壁传来了三声轻敲。';
          const rev = stoneSlab.querySelector('.ck-reveal');
          if (rev) rev.hidden = false;
        }, 900);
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
        7: '第七年：增量 0.0 毫米，全班双脚未曾长大。'
      };
      box.querySelector('.fp-readout').textContent = notes[yr] || '';
      return;
    }

    const spBtn = e.target.closest('.sp-btn');
    if (spBtn) {
      const box = spBtn.closest('.spelling-switch');
      const f = spBtn.dataset.sp;
      box.dataset.form = f;
      box.querySelectorAll('.sp-btn').forEach(b => b.setAttribute('aria-pressed', String(b === spBtn)));
      box.querySelector('.sp-note').textContent = f === 'eeto'
        ? '北榆清脆调，夹在铁丝绳最右边那张信封上的拼写。'
        : '海风隔半海里呼喊时清塞音浊化，留在了冰港帆布铺门框上。';
      return;
    }

    const elBtn = e.target.closest('.el-btn');
    if (elBtn) {
      const box = elBtn.closest('.elevator-panel');
      const fl = Number(elBtn.dataset.floor);
      box.querySelectorAll('.el-btn').forEach(b => b.setAttribute('aria-pressed', String(b === elBtn)));
      box.querySelector('.el-floor').textContent = fl + 'F';
      const msgs = {
        1: '大堂。门轻轻合上。',
        2: '门开着，没有提示音。',
        3: '走廊飘来晚归住户煮面的葱花味。',
        4: '门外放着一双刚刷干净的白球鞋。',
        5: '楼梯口通往能看见星星的天台。'
      };
      box.querySelector('.el-msg').textContent = msgs[fl] || '';
      return;
    }

    const htBtn = e.target.closest('.ht-door');
    if (htBtn) {
      const box = htBtn.closest('.hotel-corridor');
      const num = htBtn.dataset.door;
      box.querySelectorAll('.ht-door').forEach(b => b.setAttribute('aria-pressed', String(b === htBtn)));
      box.dataset.starbeam = String(num === '16');
      box.querySelector('.ht-msg').textContent = num === '16'
        ? '16 号房门微开，门缝漏出淡银色星光。'
        : num + ' 号房门紧闭，门后是平稳的呼吸声。';
      return;
    }

    const stBtn = e.target.closest('.st-stand');
    if (stBtn) {
      const box = stBtn.closest('.stage-playbill');
      box.querySelectorAll('.st-stand').forEach(b => b.setAttribute('aria-pressed', String(b === stBtn)));
      const head = stBtn.querySelector('em') ? stBtn.querySelector('em').textContent : '';
      box.querySelector('.pb-note').textContent = '第' + head + '声部：' + stBtn.dataset.stand;
      return;
    }

    const btBtn = e.target.closest('.bt-step');
    if (btBtn) {
      const box = btBtn.closest('.battle-telemetry');
      box.querySelectorAll('.bt-step').forEach(b => b.setAttribute('aria-pressed', String(b === btBtn)));
      box.dataset.tone = btBtn.dataset.btTone || 'warn';
      const valEl = box.querySelector('.bt-val');
      const barEl = box.querySelector('.bt-bar i');
      const noteEl = box.querySelector('.bt-note');
      if (valEl) valEl.textContent = btBtn.dataset.btVal || '';
      if (barEl) barEl.style.width = (btBtn.dataset.btPct || '50') + '%';
      if (noteEl) noteEl.textContent = btBtn.dataset.btNote || '';
      return;
    }

    const scBtn = e.target.closest('.sc-cut');
    if (scBtn) {
      const box = scBtn.closest('.shear-cadence');
      box.querySelectorAll('.sc-cut').forEach(b => b.setAttribute('aria-pressed', String(b === scBtn)));
      const noteEl = box.querySelector('.sc-note');
      if (noteEl) noteEl.textContent = scBtn.dataset.scNote || '';
      return;
    }

    // Spoiler unveil on canon folio
    const unveil = e.target.closest('.unveil-btn');
    if (unveil) {
      const fig = unveil.closest('.spoiler-plate');
      if (fig) fig.dataset.revealed = 'true';
      return;
    }

    // Eye-aligned morph tabs on canon page
    const morphTab = e.target.closest('[data-morph]');
    if (morphTab) {
      const wrap = morphTab.closest('.morph');
      const mode = morphTab.dataset.morph;
      wrap.dataset.state = mode;
      wrap.querySelectorAll('[data-morph]').forEach(t => t.setAttribute('aria-selected', String(t === morphTab)));
      wrap.querySelector('.cap-human').hidden = mode !== 'human';
      wrap.querySelector('.cap-lich').hidden = mode !== 'lich';
      return;
    }

    // Tactile wax-seal envelope for Letter #200
    const envBtn = e.target.closest('.envelope-trigger');
    if (envBtn) {
      const wrap = envBtn.closest('.envelope-wrap');
      const body = id('letter-200');
      const open = wrap.dataset.opened !== 'true';
      wrap.dataset.opened = String(open);
      envBtn.setAttribute('aria-expanded', String(open));
      body.hidden = !open;
      envBtn.querySelector('.env-act').textContent = open ? '合上' : '拆封';
      return;
    }

    // Timeline key-only toggle
    if (e.target.closest('#tlKeyOnly')) {
      const btn = id('tlKeyOnly');
      const on = btn.getAttribute('aria-pressed') !== 'true';
      btn.setAttribute('aria-pressed', String(on));
      id('timeline').classList.toggle('key-only', on);
      return;
    }

    // Catalog filter pills
    const pill = e.target.closest('#filterPills button');
    if (pill) {
      filterVal = pill.dataset.f;
      list('#filterPills button').forEach(b => b.setAttribute('aria-pressed', String(b === pill)));
      runSearch();
      return;
    }

    // Clear search
    if (e.target.closest('#clearQuery')) {
      queryInput.value = '';
      runSearch();
      queryInput.focus();
      return;
    }

    // Random unread work ("随手推开一扇门")
    if (e.target.closest('#randomWork')) {
      const readSet = new Set(state.read);
      const pool = searchRecords.filter(r => !readSet.has(r.id));
      const listPool = pool.length ? pool : searchRecords;
      const pick = listPool[Math.floor(Math.random() * listPool.length)];
      if (pick) {
        rememberPosition();
        try { history.pushState({}, '', '#' + pick.id); } catch (_) { location.hash = '#' + pick.id; }
        jump(pick.id, 0, false);
      }
      return;
    }

    // Menu & reader preferences
    const b = e.target.closest('button');
    if (b === id('menu')) { toggleMenu(toc.hidden); return; }
    if (e.target === toc) { toggleMenu(false); return; }
    if (b === id('set')) { settings(pref.hidden); return; }
    if (!pref.contains(e.target)) settings(false);
    if (b && b.dataset.size) state.size = Number(b.dataset.size);
    if (b && b.dataset.theme) state.theme = b.dataset.theme;
    if (b && b.dataset.font) state.font = b.dataset.font;
    if (b && pref.contains(b)) { appearance(); save(true); measure(); return; }

    // Internal hash navigation
    const a = e.target.closest('a[href^="#"]');
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const where = a.hash.slice(1);
    const fromSearch = !!a.closest('#matches') && !!lastQuery;
    const dest = a.id === 'start' && state.last === where && !state.read.includes(where) ? state.y : undefined;
    rememberPosition();
    if (location.hash !== a.hash) {
      try { history.pushState({}, '', a.hash); } catch (_) { location.hash = a.hash; }
    }
    jump(where, dest, true, fromSearch);
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (!lb.hidden) { closeLightbox(); return; }
      if (!drawer.hidden) { toggleDrawer(false); id('drawerBtn').focus(); return; }
      if (!toc.hidden) { toggleMenu(false); id('menu').focus(); return; }
      settings(false);
    }
    if (e.key === 'Tab' && !toc.hidden) {
      const links = [id('menu'), ...toc.querySelectorAll('a')];
      const i = links.indexOf(document.activeElement);
      e.preventDefault();
      links[(i + links.length + (e.shiftKey ? -1 : 1)) % links.length].focus({ preventScroll: true });
    }
  });

  queryInput.addEventListener('input', runSearch);
  window.addEventListener('popstate', e => jump(location.hash.slice(1), e.state && typeof e.state.y === 'number' ? e.state.y : undefined, false));
  window.addEventListener('hashchange', () => jump(location.hash.slice(1), undefined, false));
  window.addEventListener('scroll', measure, { passive: true });
  window.addEventListener('pagehide', save);

  // Desktop hover preview on Celestial Astrolabe star-nodes & Six-Moon phases
  list('.astro-star').forEach(btn => {
    btn.addEventListener('mouseenter', () => selectAstrolabe(btn.dataset.astro));
  });
  list('.moon-spot').forEach(btn => {
    btn.addEventListener('mouseenter', () => {
      const wrap = id('hubScrubber');
      const idx = btn.dataset.epoch;
      if (wrap) {
        wrap.querySelectorAll('[data-epoch]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.epoch === idx)));
        wrap.querySelectorAll('[data-epoch-pane]').forEach(p => { p.hidden = p.dataset.epochPane !== idx; });
        if (scene && scene.setEpochShift) scene.setEpochShift(idx);
      }
    });
  });

  initToyBridge();
  initLiveEphemeris();
  setupDualTrackHighlight();
  appearance();
  jump(location.hash.slice(1), history.state ? history.state.y : undefined, false);
})();
