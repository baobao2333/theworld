/* Archive visibility, discovery and observation records. */
(function () {
  'use strict';
  const payload = id => JSON.parse(document.getElementById(id).textContent);
  const config = payload('argdata');
  const mailData = payload('maildata');
  const folios = payload('foliodata');
  const works = config.works;
  const ids = Object.keys(works);
  const initial = ids.filter(id => works[id].initial);
  const rank = { L1: 1, L2: 2, L3: 3, L4: 4 };
  const saveKey = 'aido.arg.v2', quietKey = 'aido.quiet.read';
  const memory = new Map();
  let storageAvailable = true;
  function storageError(error) {
    if (!['SecurityError', 'QuotaExceededError'].includes(error.name)) throw error;
    storageAvailable = false;
  }
  function load(key) {
    if (storageAvailable) {
      try {
        const value = localStorage.getItem(key);
        if (value !== null) memory.set(key, value);
        return value;
      }
      catch (error) { storageError(error); }
    }
    return memory.get(key) || null;
  }
  function store(key, value) {
    memory.set(key, value);
    if (storageAvailable) {
      try { localStorage.setItem(key, value); }
      catch (error) { storageError(error); }
    }
  }
  function savedJson(key, fallback) {
    const raw = load(key);
    if (raw === null) return fallback;
    try { return JSON.parse(raw); }
    catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
      console.warn('Invalid observation record:', key);
      return fallback;
    }
  }
  const unique = values => Array.from(new Set(values));
  const knownIds = values => unique(values.filter(id => typeof id === 'string' && Object.hasOwn(works, id)));
  const fresh = () => ({
    version: 2, mode: 'arg', endingReached: false,
    discovered: initial.slice(), read: [], folioDrafts: {}, evidence: [], offsets: {},
    pendingQueries: [], recentDiscovered: [], mailRead: [], hintLevels: {},
    radioFreq: 1078, proxyTried: false, windowUnlatched: false, loopSent: false, welcomeSeen: false
  });
  let clearanceFloor = 'L1';
  function computeClearance(value) {
    const ev = new Set(value.evidence);
    const hasL2 = ev.has('ev_cargo_contradiction') || ev.has('ev_power_contradiction');
    const hasL3 = hasL2 && ev.has('ev_109_outlier') && ev.has('ev_self_consent');
    const hasL4 = hasL3 && (ev.has('ev_dual_sign') || ev.has('ev_shore_lantern'));
    const level = hasL4 ? 'L4' : hasL3 ? 'L3' : hasL2 ? 'L2' : 'L1';
    return rank[clearanceFloor] > rank[level] ? clearanceFloor : level;
  }
  function normalize(raw) {
    let query = String(raw || '').normalize('NFKC').toLowerCase().trim().replace(/\s+/g, ' ');
    for (const [from, to] of Object.entries(config.synonyms)) query = query.split(from).join(to);
    return query;
  }
  const codeKey = value => normalize(value).replace(/[-\s_:#]/g, '');
  const stops = new Set(config.stopWords.map(normalize));
  function matches(query, discover) {
    return discover.exact.some(key => codeKey(query) === codeKey(key)) ||
      discover.aliases.some(key => normalize(key) === query) ||
      discover.concepts.some(group => group.every(key => query.includes(normalize(key))));
  }
  // Older drafts contain just the clippings. A final cell now holds an optional judgment.
  function validDrafts(drafts) {
    const result = {};
    const notes = drafts?.postcards;
    if (Array.isArray(notes) && notes.length === mailData.postcards.length + 5 &&
        notes.every(s => typeof s === 'string' && s.length <= 24)) result.postcards = notes.slice();
    for (const key of ['keycard', 'breakfast']) {
      const card = drafts?.[key];
      if (!Array.isArray(card) || !card.every(s => typeof s === 'string' && s.length <= 24)) continue;
      if (key === 'keycard' && card.length === 5) result[key] = [...card, ''];
      else if (card.length === (key === 'keycard' ? 6 : 5)) result[key] = card.slice();
    }
    for (const file of folios) {
      file.questions.forEach((question, i) => {
        const key = file.id + ':' + i;
        const rows = drafts && drafts[key];
        if (!Array.isArray(rows)) return;
        const count = question.slots.length;
        // The original two-sided card gained a middle slot for the order of death and deposit.
        let picks = rows.slice(0, count);
        if (rows.length === 2 && count === 3) {
          if (key === 'name:1') picks = [rows[0], '', rows[1]];
          if (key === 'cargo:1') picks = [rows[0], '', ''];
          if (key === 'knot:0') picks = ['', '', rows[1] === 'inside' ? 'inside' : ''];
        }
        if (picks.length !== count || !picks.every(row => row === '' || (typeof row === 'string' && file.papers.some(p =>
          question.papers.includes(p.work) && Object.hasOwn(p.clips, row))))) return;
        if (question.ruling) {
          const vote = rows[count];
          picks.push(typeof vote === 'string' && Object.hasOwn(question.ruling.choices, vote) ? vote : '');
        }
        result[key] = picks;
      });
    }
    return result;
  }
  function validate(value) {
    if (!value || value.version !== 2 || !['arg', 'read'].includes(value.mode) ||
        typeof value.endingReached !== 'boolean')
      throw new TypeError('观测记录格式无效');
    for (const key of ['discovered', 'read', 'recentDiscovered']) {
      if (!Array.isArray(value[key]) || value[key].some(id => typeof id !== 'string' || !Object.hasOwn(works, id)))
        throw new TypeError('观测记录包含未知档案');
    }
    if (!Array.isArray(value.evidence) || value.evidence.some(item => typeof item !== 'string') ||
        !value.offsets || Array.isArray(value.offsets) || typeof value.offsets !== 'object' ||
        !Array.isArray(value.pendingQueries)) throw new TypeError('观测记录格式无效');
    const offsets = {};
    for (const [id, indexes] of Object.entries(value.offsets)) {
      if (!Object.hasOwn(works, id) || !Array.isArray(indexes) ||
          indexes.some(idx => !Number.isInteger(idx) || !Object.hasOwn(works[id].offset_levels || {}, idx)))
        throw new TypeError('校勘记录无效');
      offsets[id] = unique(indexes);
    }
    const pending = new Map();
    for (const item of value.pendingQueries) {
      if (!item || typeof item.query !== 'string' || !['L0', ...Object.keys(rank)].includes(item.neededLevel) ||
          !Number.isFinite(item.ts)) throw new TypeError('待检索记录无效');
      pending.set(codeKey(item.query), { query: item.query, neededLevel: item.neededLevel, ts: item.ts });
    }
    const defaults = fresh();
    const { mailRead, hintLevels, radioFreq, proxyTried, windowUnlatched, loopSent, welcomeSeen } = { ...defaults, ...value };
    if (!Array.isArray(mailRead) || mailRead.some(id => !mailData.mails.some(mail => mail.id === id)) ||
        !hintLevels || Array.isArray(hintLevels) || typeof hintLevels !== 'object' ||
        Object.entries(hintLevels).some(([id, level]) => !mailData.cases.some(c => c.id === id) ||
          !Number.isInteger(level) || level < 0 || level > 4) ||
        !Number.isFinite(radioFreq) || radioFreq < 1076 || radioFreq > 1083 ||
        [proxyTried, windowUnlatched, loopSent, welcomeSeen].some(flag => typeof flag !== 'boolean'))
      throw new TypeError('站内信观测记录格式无效');
    const discovered = unique([...initial, ...value.discovered, ...(value.endingReached ? ['unlisted-1081'] : [])]);
    return { version: 2, mode: value.mode, endingReached: value.endingReached,
      discovered, read: unique(value.read), folioDrafts: validDrafts(value.folioDrafts),
      evidence: unique(value.evidence), offsets, pendingQueries: [...pending.values()].filter(item =>
        !discovered.some(id => works[id].discover && matches(normalize(item.query), works[id].discover))),
      recentDiscovered: unique(value.recentDiscovered).filter(id => discovered.includes(id)),
      mailRead: unique(mailRead), hintLevels, radioFreq, proxyTried, windowUnlatched, loopSent, welcomeSeen };
  }
  function validatedSave(saved = savedJson(saveKey, null)) {
    if (!saved) return null;
    try { return validate(saved); }
    catch (error) {
      if (!(error instanceof TypeError)) throw error;
      console.warn(error.message);
      return null;
    }
  }
  function mergeStates(previous, next) {
    const offsets = { ...previous.offsets };
    for (const [id, indexes] of Object.entries(next.offsets)) offsets[id] = unique([...(offsets[id] || []), ...indexes]);
    const hintLevels = { ...previous.hintLevels };
    for (const [id, level] of Object.entries(next.hintLevels)) hintLevels[id] = Math.max(hintLevels[id] || 0, level);
    return validate({ ...next,
      endingReached: next.endingReached || previous.endingReached, offsets,
      mailRead: [...previous.mailRead, ...next.mailRead], hintLevels,
      folioDrafts: { ...previous.folioDrafts, ...next.folioDrafts },
      windowUnlatched: previous.windowUnlatched || next.windowUnlatched,
      loopSent: previous.loopSent || next.loopSent, welcomeSeen: previous.welcomeSeen || next.welcomeSeen,
      discovered: [...previous.discovered, ...next.discovered], read: [...previous.read, ...next.read],
      evidence: [...previous.evidence, ...next.evidence], pendingQueries: [...previous.pendingQueries, ...next.pendingQueries],
      recentDiscovered: [...next.recentDiscovered, ...previous.recentDiscovered] });
  }
  const saved = savedJson(saveKey, null);
  const restored = validatedSave(saved);
  let state = restored || fresh();
  if (!saved) {
    const legacy = savedJson('aido.v1', savedJson('theworld.aido.read.v1', {})) || {};
    if (Array.isArray(legacy.read)) state.read = knownIds(legacy.read);
    else if (Array.isArray(legacy)) state.read = knownIds(legacy);
    for (const [key, prefix] of [['aido.clues', 'clue:'], ['aido.fragments', 'fragment:']]) {
      const entries = savedJson(key, []);
      if (Array.isArray(entries)) state.evidence.push(...entries.map(item => prefix + item));
    }
    if (load('aido.unlatched') === '1') state.evidence.push('memory:awakened');
    if (load('aido.secret1081') === '1') {
      state.endingReached = true;
      state.discovered.push('unlisted-1081');
    }
  }
  let sessionRead = new URLSearchParams(location.search).get('mode') === 'read';
  let mode = sessionRead ? 'read' : state.mode;
  function savedQuietRead() {
    const saved = savedJson(quietKey, []);
    return Array.isArray(saved) ? knownIds(saved) : [];
  }
  let quietRead = savedQuietRead();
  let discovered = new Set(state.discovered);
  const listeners = new Set();
  function notify(type, id) {
    for (const listener of listeners) listener({ type, id });
  }
  function persist(type, id) {
    store(saveKey, JSON.stringify(state));
    notify(type, id);
  }
  function syncState(next) {
    if (JSON.stringify(next) === JSON.stringify(state)) return;
    state = next;
    discovered = new Set(state.discovered);
    mode = sessionRead ? 'read' : state.mode;
    notify('storage');
  }
  function refreshArg() {
    const latest = validatedSave();
    if (latest) syncState(mergeStates(state, latest));
  }
  function prepareArgWrite() {
    if (mode !== 'arg') return false;
    refreshArg();
    return mode === 'arg';
  }
  function syncQuietRead(next) {
    if (JSON.stringify(next) === JSON.stringify(quietRead)) return;
    quietRead = next;
    notify('read');
  }
  window.addEventListener('storage', event => {
    if (event.key === saveKey) {
      const latest = validatedSave();
      if (latest) syncState(latest);
    } else if (event.key === quietKey) {
      syncQuietRead(savedQuietRead());
    }
  });
  if (!restored && mode === 'arg') store(saveKey, JSON.stringify(state));
  const records = new Map(payload('searchdata').map(rec => [rec.id, rec]));
  const vault = payload('vaultdata');
  function decode(encoded) {
    return new TextDecoder().decode(Uint8Array.from(atob(encoded), char => char.charCodeAt(0)));
  }
  function isVisible(id) {
    return Object.hasOwn(works, id) && (mode === 'read' || discovered.has(id));
  }
  function canAccessOffset(id, idx) {
    if (!isVisible(id)) return false;
    const levels = works[id].offset_levels;
    if (!levels) return idx === 0;
    if (!Object.hasOwn(levels, idx)) return false;
    return mode === 'read' || rank[computeClearance(state)] >= rank[levels[idx]];
  }
  function getRecord(id) {
    if (!isVisible(id)) return null;
    if (!records.has(id)) records.set(id, JSON.parse(decode(vault[id])));
    const rec = records.get(id);
    const { slices, ...result } = rec;
    if (slices) {
      for (const [idx, encoded] of Object.entries(slices)) {
        if (canAccessOffset(id, Number(idx))) result.text += '\n' + decode(encoded);
      }
    }
    return result;
  }
  function matchesTitle(rec, query) {
    return !!(query && (normalize(rec.title).includes(query) ||
      codeKey(rec.id) === codeKey(query) || codeKey(rec.id.replace(/^doc-/, 'EETO-')) === codeKey(query)));
  }
  function isTitleMatch(id, rawQuery) {
    const rec = getRecord(id);
    return !!rec && matchesTitle(rec, normalize(rawQuery));
  }
  function matchesWorkQuery(id, rawQuery) {
    const discover = works[id]?.discover;
    return isTitleMatch(id, rawQuery) || !!(discover && matches(normalize(rawQuery), discover));
  }
  function discoverWork(id) {
    if (!prepareArgWrite() || !Object.hasOwn(works, id) || discovered.has(id)) return false;
    const level = works[id].level;
    if (level === 'L0' ? !state.endingReached : rank[level] > rank[computeClearance(state)]) return false;
    state.pendingQueries = state.pendingQueries.filter(item => !matches(normalize(item.query), works[id].discover));
    discovered.add(id);
    state.discovered.push(id);
    state.recentDiscovered.unshift(id);
    persist('discover', id);
    return true;
  }
  function recordEvidence(evidence) {
    if (!prepareArgWrite() || typeof evidence !== 'string' || state.evidence.includes(evidence)) return;
    state.evidence.push(evidence);
    persist('evidence', evidence);
  }
  function recordOffset(id, idx) {
    if (!prepareArgWrite() || !Number.isInteger(idx) || !canAccessOffset(id, idx) || !works[id].offset_levels) return;
    const indexes = state.offsets[id] || (state.offsets[id] = []);
    if (indexes.includes(idx)) return;
    indexes.push(idx);
    persist('offset', id);
  }
  function addPendingQuery(query, neededLevel) {
    if (!prepareArgWrite() || state.pendingQueries.some(item => codeKey(item.query) === codeKey(query))) return;
    state.pendingQueries.push({ query, neededLevel, ts: Date.now() });
    persist('pending');
  }
  function search(rawQuery, { commit = false } = {}) {
    const query = normalize(rawQuery);
    let captured = null, restricted = null;
    const eligible = mode === 'arg' && query.length >= 2 && !stops.has(query) && (!commit || prepareArgWrite());
    const matchesHidden = eligible ? ids.filter(id => !discovered.has(id) && matches(query, works[id].discover)) : [];
    const canDiscover = id => works[id].level === 'L0'
      ? state.endingReached : rank[works[id].level] <= rank[computeClearance(state)];
    if (commit && eligible) {
      const target = matchesHidden.find(canDiscover);
      if (target) {
        if (discoverWork(target)) captured = getRecord(target);
      } else if (matchesHidden.length) {
        const neededLevel = matchesHidden.map(id => works[id].level)
          .sort((a, b) => (rank[a] || 5) - (rank[b] || 5))[0];
        restricted = { neededLevel, query, ...(neededLevel === 'L0' ? { hint: '需完成 L4 终局应答后显影' } : {}) };
        // Preserve the spelling of the player's original lead in the return link.
        addPendingQuery(String(rawQuery).trim(), neededLevel);
      }
    }
    const terms = query.split(' ').filter(Boolean);
    const hits = ids.filter(isVisible).map(getRecord).filter(rec => {
      if (!terms.length) return true;
      if (matchesTitle(rec, query) || (works[rec.id].discover && matches(query, works[rec.id].discover))) return true;
      const hay = normalize([rec.title, rec.form, rec.time, rec.who, rec.author, rec.deck, rec.conn, rec.text].join(' '));
      return terms.every(term => hay.includes(term));
    });
    // Direct titles and new discoveries come before incidental mentions in another volume.
    if (query) {
      const lead = captured || hits.find(rec => normalize(rec.title) === query) || hits.find(rec => matchesTitle(rec, query));
      if (lead) {
        const pos = hits.findIndex(rec => rec.id === lead.id);
        if (pos >= 0) hits.splice(pos, 1);
        hits.unshift(lead);
      }
    }
    const unsearched = !commit && matchesHidden.some(canDiscover);
    return { hits, captured, restricted, unsearched };
  }
  function getClimaxMissing() {
    const missing = [];
    if (computeClearance(state) !== 'L4') missing.push('L4 · 调阅权限');
    for (const item of mailData.cases[3].items) {
      if (!state.evidence.includes(item.id)) missing.push(item.label);
    }
    return missing;
  }
  function canOpenClimax() {
    return mode === 'arg' && getClimaxMissing().length === 0;
  }
  function getMails() {
    if (mode === 'read') return [];
    const level = computeClearance(state);
    const keys = rank[level] >= rank.L3 && state.evidence.includes('solved:name:1');
    const sleeve = keys && state.evidence.includes('keys:checked') &&
      ['machine', 'jar', 'answer'].some(line => state.evidence.includes('sleeve:' + line));
    const bridge = rank[level] >= rank.L2 &&
      (state.evidence.includes('solved:cargo:1') || state.evidence.includes('postcard:turned'));
    const triggers = {
      bridge,
      bridgeBack: bridge && state.evidence.includes('postcards:filed') &&
        ['bowl', 'call', 'plain'].some(key => state.evidence.includes('postcards:' + key)),
      welcome: true,
      firstSnow: state.evidence.includes('window:opened') || state.discovered.length > initial.length || rank[level] >= 4,
      outlier: state.evidence.includes('ev_109_outlier'),
      offset: discovered.has('doc-004'),
      ready: canOpenClimax(),
      ending: state.endingReached,
      folio: level === 'L4' && state.evidence.includes('folio:closed'),
      keys, sleeve,
      breakfast: sleeve && state.evidence.includes('breakfast:checked'),
      loop: state.loopSent
    };
    const pair = mailData.overlap;
    const together = triggers.bridgeBack && triggers.folio && pair.letters.every(id => state.mailRead.includes(id));
    return mailData.mails.filter(mail => mail.trigger === 'clearance' ? rank[level] >= rank[mail.level] : triggers[mail.trigger])
      .map(({ replies, ...mail }) => {
        // Evidence is recorded in play order. Solving the other case later must not rewrite a letter.
        const first = replies && state.evidence.find(id => Object.hasOwn(replies, id));
        const paragraphs = [mail.body];
        // Answer the reader before opening the next case. Tape transcriptions follow their cover note.
        if (first && mail.trigger === 'clearance') paragraphs.unshift(replies[first]);
        else if (first) paragraphs.push(replies[first]);
        return {
          ...mail,
          afterword: together && pair.letters.includes(mail.id) ? pair : null,
          body: paragraphs.join('\n\n'),
          date: mail.id === 'mail-first-snow' && state.windowUnlatched ? '公元 40353.03.30' : mail.date,
          read: state.mailRead.includes(mail.id)
        };
      });
  }
  function getCases() {
    if (mode === 'read') return [];
    const level = computeClearance(state);
    return mailData.cases.map(c => {
      const items = c.items.map(item => ({ ...item, checked: state.evidence.includes(item.id) }));
      const verified = c.rule === 'any' ? items.some(item => item.checked) : items.every(item => item.checked);
      return { ...c, items, available: rank[level] >= rank[c.from], verified,
        complete: c.to === 'L0' ? state.endingReached : rank[level] >= rank[c.to], hintLevel: state.hintLevels[c.id] || 0 };
    });
  }
  window.EetoArchive = {
    getState: () => JSON.parse(JSON.stringify({ ...state, mode, clearance: computeClearance(state) })),
    getMode: () => mode,
    visibleIds: () => ids.filter(isVisible),
    isKnown: id => Object.hasOwn(works, id),
    getMeta: id => works[id],
    getRecord, isVisible, canAccessOffset, discoverWork, recordEvidence, recordOffset, addPendingQuery, search,
    isTitleMatch, matchesWorkQuery,
    getMails, getCases, canOpenClimax, getClimaxMissing,
    getPostcardLines: () => mailData.postcards,
    getFolios() {
      if (mode !== 'arg') return [];
      const level = computeClearance(state);
      return folios.filter(file => rank[file.level] <= rank[level]);
    },
    saveFolioDraft(key, rows) {
      if (!prepareArgWrite()) return;
      // syncState compares serialized saves. Keep the same key order as validate(),
      // or the next keystroke looks like a change from another tab and replaces the input.
      const drafts = validDrafts({ ...state.folioDrafts, [key]: rows });
      if (!Object.hasOwn(drafts, key)) return;
      state.folioDrafts = drafts;
      persist('draft', key);
    },
    getUnreadCount: () => getMails().filter(mail => !mail.read).length,
    markMailRead(id) {
      if (!prepareArgWrite() || !getMails().some(mail => mail.id === id && !mail.read)) return;
      state.mailRead.push(id);
      if (id === 'mail-welcome') state.welcomeSeen = true;
      persist('mail');
    },
    markWelcomeSeen() {
      if (!prepareArgWrite() || state.welcomeSeen) return;
      state.welcomeSeen = true;
      persist('mail');
    },
    advanceHint(caseId) {
      if (!prepareArgWrite()) return;
      const c = getCases().find(c => c.id === caseId);
      if (!c || !c.available || c.hintLevel === 4) return;
      state.hintLevels[caseId] = c.hintLevel + 1;
      persist('hint', caseId);
    },
    setRadioFreq(freq) {
      if (!prepareArgWrite() || !Number.isFinite(freq) || freq < 1076 || freq > 1083 || state.radioFreq === freq) return;
      state.radioFreq = freq;
      persist('radio');
    },
    tryProxyConfirm() {
      if (!prepareArgWrite() || !canOpenClimax() || state.endingReached || state.proxyTried) return;
      state.proxyTried = true;
      if (!state.evidence.includes('radio:proxy-preview')) state.evidence.push('radio:proxy-preview');
      persist('proxy');
    },
    withdrawProxyConfirm() {
      if (!prepareArgWrite() || !state.proxyTried) return;
      state.proxyTried = false;
      persist('proxy');
    },
    completeClimax() {
      if (!prepareArgWrite() || !canOpenClimax() || state.endingReached) return false;
      state.proxyTried = false;
      state.endingReached = true;
      discovered.add('unlisted-1081');
      state.discovered.push('unlisted-1081');
      state.recentDiscovered.unshift('unlisted-1081');
      state.pendingQueries = state.pendingQueries.filter(item => item.neededLevel !== 'L0');
      persist('climax', 'unlisted-1081');
      return true;
    },
    unlatchFinalWindow() {
      if (!prepareArgWrite() || !state.endingReached || state.windowUnlatched) return;
      state.windowUnlatched = true;
      persist('window');
    },
    sendFirstLetterBack() {
      if (!prepareArgWrite() || !state.windowUnlatched || state.loopSent) return;
      state.loopSent = true;
      persist('loop');
    },
    getSnowLevel: () => mode === 'read' ? 0 : state.endingReached || state.windowUnlatched ? 5 : rank[computeClearance(state)],
    getRead: () => (mode === 'read' ? quietRead : state.read).slice(),
    recordRead(id) {
      if (mode === 'read') syncQuietRead(unique([...quietRead, ...savedQuietRead()]));
      else if (!prepareArgWrite()) return;
      if (!isVisible(id)) return;
      const read = mode === 'read' ? quietRead : state.read;
      if (read.includes(id)) return;
      read.push(id);
      if (mode === 'read') { store(quietKey, JSON.stringify(quietRead)); notify('read', id); }
      else persist('read', id);
    },
    mergeLegacyRead(values) {
      if (!prepareArgWrite()) return;
      const read = unique([...state.read, ...knownIds(values)]);
      if (read.length === state.read.length) return;
      state.read = read;
      persist('read');
    },
    setMode(next) {
      if (!['arg', 'read'].includes(next) || next === mode) return;
      state = validatedSave() || state;
      discovered = new Set(state.discovered);
      sessionRead = false;
      mode = next;
      state.mode = next;
      const url = new URL(location.href);
      url.searchParams.delete('mode');
      history.replaceState(history.state, '', url);
      persist('mode');
    },
    setClearance(level) {
      if (!prepareArgWrite() || !Object.hasOwn(rank, level) || rank[level] <= rank[computeClearance(state)]) return;
      clearanceFloor = level;
      notify('clearance');
    },
    exportSave: () => JSON.stringify(state, null, 2),
    importSave(jsonStr, { merge = false } = {}) {
      if (mode !== 'arg') return false;
      let next = validate(JSON.parse(jsonStr));
      if (merge) {
        if (!prepareArgWrite()) return false;
        next = mergeStates(state, next);
      }
      state = { ...next, mode };
      if (!merge) clearanceFloor = 'L1';
      discovered = new Set(state.discovered);
      persist('import');
      return true;
    },
    resetArgSave() {
      if (mode !== 'arg') return;
      clearanceFloor = 'L1';
      state = fresh();
      discovered = new Set(state.discovered);
      persist('reset');
    },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
  };
})();
