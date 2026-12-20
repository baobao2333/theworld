/* Archive visibility, discovery and observation records. */
(function () {
  'use strict';
  const payload = id => JSON.parse(document.getElementById(id).textContent);
  const config = payload('argdata');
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
    version: 2, mode: 'arg', clearance: 'L1', endingReached: false,
    discovered: initial.slice(), read: [], evidence: [], offsets: {},
    pendingQueries: [], recentDiscovered: []
  });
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
  function validate(value) {
    if (!value || value.version !== 2 || !['arg', 'read'].includes(value.mode) ||
        !Object.hasOwn(rank, value.clearance) || typeof value.endingReached !== 'boolean')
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
    const discovered = unique([...initial, ...value.discovered]);
    return { version: 2, mode: value.mode, clearance: value.clearance, endingReached: value.endingReached,
      discovered, read: unique(value.read),
      evidence: unique(value.evidence), offsets, pendingQueries: [...pending.values()],
      recentDiscovered: unique(value.recentDiscovered).filter(id => discovered.includes(id)) };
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
    return validate({ ...next, clearance: rank[next.clearance] > rank[previous.clearance] ? next.clearance : previous.clearance,
      endingReached: next.endingReached || previous.endingReached, offsets,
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
  if (!restored) store(saveKey, JSON.stringify(state));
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
    return mode === 'read' || rank[state.clearance] >= rank[levels[idx]];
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
  function discoverWork(id, specialFinalUnlock = false, query) {
    if (!prepareArgWrite() || !Object.hasOwn(works, id) || discovered.has(id)) return false;
    const level = works[id].level;
    if (level === 'L0' ? !state.endingReached && !specialFinalUnlock : rank[level] > rank[state.clearance]) return false;
    if (level === 'L0') state.endingReached = true;
    if (query !== undefined) state.pendingQueries = state.pendingQueries.filter(item => codeKey(item.query) !== codeKey(query));
    discovered.add(id);
    state.discovered.push(id);
    state.recentDiscovered.unshift(id);
    persist('discover', id);
    return true;
  }
  function recordEvidence(evidence) {
    if (!prepareArgWrite() || typeof evidence !== 'string' || state.evidence.includes(evidence)) return;
    state.evidence.push(evidence);
    persist('evidence');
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
    if (commit && query.length >= 2 && !stops.has(query) && prepareArgWrite()) {
      const matchesHidden = ids.filter(id => !discovered.has(id) && matches(query, works[id].discover));
      const specialFinalUnlock = ['1081.4', '1081.4khz'].includes(codeKey(query));
      const target = matchesHidden.find(id => works[id].level === 'L0'
        ? state.endingReached || specialFinalUnlock : rank[works[id].level] <= rank[state.clearance]);
      if (target) {
        if (discoverWork(target, specialFinalUnlock, query)) captured = getRecord(target);
      } else if (matchesHidden.length) {
        const neededLevel = matchesHidden.map(id => works[id].level)
          .sort((a, b) => (rank[a] || 5) - (rank[b] || 5))[0];
        restricted = { neededLevel, query };
        addPendingQuery(query, neededLevel);
      }
    }
    const terms = query.split(' ').filter(Boolean);
    const hits = ids.filter(isVisible).map(getRecord).filter(rec => {
      if (!terms.length) return true;
      if (works[rec.id] && works[rec.id].discover && matches(query, works[rec.id].discover)) return true;
      const hay = normalize([rec.title, rec.form, rec.time, rec.who, rec.author, rec.deck, rec.conn, rec.text].join(' '));
      return terms.every(term => hay.includes(term));
    });
    if (captured && !hits.some(rec => rec.id === captured.id)) hits.unshift(captured);
    return { hits, captured, restricted };
  }
  window.EetoArchive = {
    getState: () => JSON.parse(JSON.stringify({ ...state, mode })),
    getMode: () => mode,
    visibleIds: () => ids.filter(isVisible),
    isKnown: id => Object.hasOwn(works, id),
    getMeta: id => works[id],
    getRecord, isVisible, canAccessOffset, discoverWork, recordEvidence, recordOffset, addPendingQuery, search,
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
      if (!prepareArgWrite() || !Object.hasOwn(rank, level) || rank[level] <= rank[state.clearance]) return;
      state.clearance = level;
      persist('clearance');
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
      discovered = new Set(state.discovered);
      persist('import');
      return true;
    },
    resetArgSave() {
      if (mode !== 'arg') return;
      state = fresh();
      discovered = new Set(state.discovered);
      persist('reset');
    },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
  };
})();
