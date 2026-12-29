/* Unified 4D Memory Astrolabe Canvas Engine (Phase 3 Overhaul).
 * - Single global Canvas2D + pre-baked sky cache + multi-spectral sharp/spike/bokeh sprites
 * - Zero per-frame :root CSS variable writes; smart reading-mode sleep (0.0 ms/frame on scroll)
 * - Dual-layer Aido Sanctuary Ellipse (outer crown + screen-space arc detour + label suppression)
 * - Strict zero-exemption anti-collision label engine + decoupled 4-quadrant #nodeWhisper
 * - Single canonical Euclidean hit-test pickStarAt(clientX, clientY) (star-core absolute priority)
 * - Dual-layer endpoint-faded silk resonance threads & all 3 stars.json morphing clouds
 * - Exposes window.Aido.debugSnapshot() for automated visual/hit/sanctuary verification
 */
window.Aido = (function () {
  'use strict';
  const el = id => document.getElementById(id);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.documentElement;
  const canvas = el('worldCanvas');
  const display = canvas ? canvas.getContext('2d', { alpha: true }) : null;
  let ctx = display, atlasBuffer = null;
  // Sprites and the sky are reused as sources, including by the software paint path.
  const cacheOptions = { willReadFrequently: true };

  const clamp = (v, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v);
  const mix = (a, b, t) => a + (b - a) * t;
  const smoothstep = (e0, e1, x) => {
    const t = clamp((x - e0) / (e1 - e0 || 1));
    return t * t * (3 - 2 * t);
  };
  const TAU = Math.PI * 2;

  // Deterministic PRNG
  let seed = 20220707;
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  // Runtime state
  let w = 0, h = 0, dpr = 1, small = false;
  let canvasLeft = 0, canvasTop = 0;
  let raf = 0, lastTs = 0, t = 0;
  let frameMsEma = 16.6, qualityScale = 1.0;
  let sysReduced = reduced.matches;
  let userStill = false;
  try {
    userStill = localStorage.getItem('aido.still') === 'yes';
  } catch (_) {}
  let still = sysReduced || userStill, suspended = false, lightMode = false;
  let mode = 'atlas'; // 'atlas' | 'reading' | 'index' | 'timeline'
  let gravityForced = false;
  let userHasMoved = false;
  let readingSleepReady = false;
  let readingFramesLeft = 0;
  let atlasExitSnap = null;
  let atlasExitFade = 0;
  let resizeRaf = 0;
  let memAwakened = false;
  let snowLevel = 0;
  const snowCounts = [0, 12, 24, 40, 64, 96];

  // 4D Camera state & targets
  let camX = 0, camY = 0, camZ = 0, tau = 0.06;
  let tgtX = 0, tgtY = 0, tgtZ = 0, tgtTau = 0.06;
  let velX = 0, velY = 0;
  let savedCam = { x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0, tau: 0.06 };

  // Ambient reading tint state
  let ambientDim = 1, tgtAmbientDim = 1;
  let docHue = 222, tgtDocHue = 222;

  // Pointer, hold-to-gather, gaze, ripple & echo
  let px = 0, py = 0, aimX = 0, aimY = 0;
  let mouseX = -1e4, mouseY = -1e4, lastMx = -1e4, lastMy = -1e4;
  let pressed = false, pressId = -1, holdTimer = 0, skipTap = false;
  let gazeGather = false, gazeTimer = 0;
  let holdX = 0, holdY = 0, holdVis = 0;
  let gather = 0.36, gatherVel = 0;
  let rippleTime = -10, rippleX = 0, rippleY = 0;
  let echoTime = -10, echoX = 0, echoY = 0, echoTimer = 0;
  let warpPulse = null;

  // World data & interactive state
  let nodes = [];
  let nodeById = new Map();
  let linksList = [];
  let epochs = [];
  let letters = [];
  let readSet = new Set();
  let searchFilter = null;
  let secretUnlocked = false;
  let visibleIds = new Set(window.EetoArchive.visibleIds());
  const pendingIgnitions = new Set();
  const ignitions = new Map();
  let hoveredId = '';
  let activeId = '';
  let focusedDomId = '';
  let hoveredDustIdx = -1;
  let lastProjList = []; // latest frame projections for canonical pickStarAt & debugSnapshot
  let lastSanctuary = { cx: 0, cy: 0, rx: 0, ry: 0, active: false };
  let lastSpan = 600;
  let lastWhisperRect = null;
  let lastHeroStrength = 1;
  let lastGoldEye = { x: NaN, y: NaN, active: false };
  let lastDrawnCloudCount = 0;
  let nebulaHovered = false;
  let nebulaGlow = 0;
  let diveBoost = 0;
  // Smooth nebula cloud hover morph blend (0=portrait, 1=window, 2=letter)
  let hoverCloudTarget = -1;
  let hoverCloudWeight = 0;

  // One-shot cold-open prologue: lone star -> Zoom-Out -> Aido nebula -> UI layers
  const PROLOGUE_DUR = 2.9;
  let prologueActive = false;
  let prologueDone = false;
  let prologueT = 0;
  const NEBULA_PORTAL = {
    id: '__nebula_eeto001__',
    group: 'core',
    doc_id: 'EETO-001',
    form: '核心入口',
    title: '梦境现实改写实体“艾朵”',
    deck: '轻点星云 · 推入核心封存档',
  };

  // Cached DOM references
  const atlasNodesEl = el('atlasNodes');
  const nodeWhisperEl = el('nodeWhisper');
  const dustEchoEl = el('dustEcho');
  const dustEchoNum = el('dustEchoNum');
  const dustEchoLine = el('dustEchoLine');
  const whiteSeamEl = el('whiteSeamLine');
  const heroOverlayEl = el('heroOverlay');
  const worldWhisperEl = el('worldWhisper');
  const worldHintEl = el('worldHint');
  const hudEl = el('topbar');
  const phaseThreadEl = el('phaseThread');
  const ephemerisEl = el('liveEphemeris');
  const echoEls = {};
  const echoLastOp = {};
  let whisperLastKey = '';
  let whisperLastPos = '';
  let whisperCachedH = 96;
  let whisperCachedW = 244;
  let heroLastOp = -1, heroLastTy = -999, heroLastPe = '';
  let wwLastOp = -1, wwLastTy = -999;
  let seamLastOp = -1, seamLastSx = -1;
  let atlasVisible = true;

  // Callbacks to reader.js
  const cb = {
    selectNode: null,
    phaseChange: null,
    gesture: null,
    dustLetter: null,
  };

  // Album-Grade 6-Space Procedural Web Audio Engine (D-A-F#-E motif, zero MP3 bloat)
  // Topology: Room/UI -> Dry + Dual-Delay Reverb (89/127ms) -> Master Mix -> HPF 24Hz -> LPF 6800Hz -> Comp(-20dB,3:1) -> Soft Limiter -> Master Gain
  let audio = null, masterMix = null, hpfNode = null, lpfNode = null, compressor = null, limiter = null, masterGain = null, reverbSend = null, reverbWet = null;
  let pinkNoiseBuf = null, radioNoiseBuf = null;
  let activeRoom = null;
  let fadingRooms = [];
  let audioSources = new Set();
  let enabled = false, audioOpSeq = 0, schedulerTimer = 0, nextBeatTime = 0, beatStep = 0;
  let curAudioMode = 'atlas', curAudioDoc = '', curAudioOffset = 0;
  let desiredSceneKey = 'atlas', activeSceneKey = '';
  let curRadioFreq = 1078.0, curRadioLocked = false;
  const LOOKAHEAD = 0.15;
  const WAKE_MS = 40;
  const MAX_SOURCES = 24;
  const FADE_SEC = 2.0;
  const FADE_IN_CURVE = new Float32Array(128);
  const FADE_OUT_CURVE = new Float32Array(128);
  for (let i = 0; i < 128; i++) {
    const u = i / 127;
    FADE_IN_CURVE[i] = Math.sin(u * Math.PI * 0.5);
    FADE_OUT_CURVE[i] = Math.cos(u * Math.PI * 0.5);
  }

  function trackSource(src) {
    if (!src) return src;
    if (audioSources.size >= MAX_SOURCES) {
      const oldest = audioSources.values().next().value;
      if (oldest) {
        try { oldest.stop(); } catch (_) {}
        try { oldest.disconnect(); } catch (_) {}
        audioSources.delete(oldest);
      }
    }
    audioSources.add(src);
    src.onended = () => {
      try { src.disconnect(); } catch (_) {}
      audioSources.delete(src);
    };
    return src;
  }

  function makeCrossfadedPinkNoise(ctxRef, seconds) {
    const len = Math.floor(ctxRef.sampleRate * seconds);
    const buf = ctxRef.createBuffer(1, len, ctxRef.sampleRate);
    const out = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      out[i] = Math.max(-0.9, Math.min(0.9, (b0 + b1 + b2 + white * 0.06) * 1.4));
    }
    const xf = Math.min(Math.floor(len * 0.12), Math.floor(ctxRef.sampleRate * 0.18));
    for (let i = 0; i < xf; i++) {
      const u = i / xf;
      out[i] = out[i] * u + out[len - xf + i] * (1 - u);
    }
    return buf;
  }

  function makeSoftClipCurve() {
    const n = 256;
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1;
      curve[i] = Math.tanh(x * 1.25) / Math.tanh(1.25);
    }
    return curve;
  }

  function resolveAudioRoom(m, docId, offIdx) {
    if (m === 'atlas') return 'atlas';
    if (docId === 'doc-001') return offIdx === 2 ? 'doc-001-sub' : 'doc-001';
    if (docId === 'doc-004') return 'doc-004';
    if (docId === 'doc-012') return 'doc-012';
    if (docId === 'window' || docId === 'halfstep' || docId === 'chalk' || docId === 'postcard' || docId === 'rentnight' || docId === 'bai-notes') return 'warm-daily';
    if (docId === 'unlisted-1081') return 'unlisted-1081';
    return 'calm';
  }

  function resolveSceneLabel(m, docId, offIdx) {
    const room = resolveAudioRoom(m, docId, offIdx);
    return room === 'doc-004' ? ('doc-004:' + Math.max(0, Math.min(7, offIdx || 0))) : room;
  }

  function ensureAudioGraph() {
    if (audio) return true;
    const Synth = window.AudioContext || window.webkitAudioContext;
    if (!Synth) return false;
    audio = new Synth();
    masterMix = audio.createGain();
    masterMix.gain.value = 1.0;

    hpfNode = audio.createBiquadFilter();
    hpfNode.type = 'highpass'; hpfNode.frequency.value = 24; hpfNode.Q.value = 0.707;
    lpfNode = audio.createBiquadFilter();
    lpfNode.type = 'lowpass'; lpfNode.frequency.value = 6800; lpfNode.Q.value = 0.707;

    compressor = audio.createDynamicsCompressor();
    compressor.threshold.value = -20; compressor.knee.value = 15; compressor.ratio.value = 3;
    compressor.attack.value = 0.018; compressor.release.value = 0.26;

    limiter = audio.createWaveShaper();
    limiter.curve = makeSoftClipCurve();
    limiter.oversample = 'none';

    masterGain = audio.createGain();
    masterGain.gain.value = 0.36;

    // Shared dual short-delay reverb send (89ms / 127ms, LP 3200Hz, fb 0.25)
    reverbSend = audio.createGain(); reverbSend.gain.value = 1.0;
    reverbWet = audio.createGain(); reverbWet.gain.value = 0.08;
    const rvLp = audio.createBiquadFilter(); rvLp.type = 'lowpass'; rvLp.frequency.value = 3200;
    const d1 = audio.createDelay(0.25); d1.delayTime.value = 0.089;
    const d2 = audio.createDelay(0.25); d2.delayTime.value = 0.127;
    const fb1 = audio.createGain(); fb1.gain.value = 0.24;
    const fb2 = audio.createGain(); fb2.gain.value = 0.22;
    reverbSend.connect(d1); reverbSend.connect(d2);
    d1.connect(rvLp); d2.connect(rvLp);
    d1.connect(fb1); fb1.connect(d2);
    d2.connect(fb2); fb2.connect(d1);
    rvLp.connect(reverbWet);
    reverbWet.connect(masterMix);

    masterMix.connect(hpfNode);
    hpfNode.connect(lpfNode);
    lpfNode.connect(compressor);
    compressor.connect(limiter);
    limiter.connect(masterGain);
    masterGain.connect(audio.destination);

    pinkNoiseBuf = makeCrossfadedPinkNoise(audio, 2.5);
    radioNoiseBuf = makeCrossfadedPinkNoise(audio, 1.6);
    return true;
  }

  function scheduleTone(dest, at, freq, dur, vol, type = 'sine', attack = 0.05) {
    if (!audio || audio.state !== 'running' || !dest) return;
    const osc = audio.createOscillator();
    const g = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    g.gain.setValueAtTime(0.00001, at);
    g.gain.linearRampToValueAtTime(vol, at + attack);
    g.gain.exponentialRampToValueAtTime(0.00001, at + dur);
    osc.connect(g); g.connect(dest);
    trackSource(osc);
    osc.start(at);
    osc.stop(at + dur + 0.06);
  }

  function chime(note, lag = 0, strength = 0.052, dest = null) {
    if (!enabled || !audio || audio.state !== 'running') return;
    const target = dest || masterMix;
    if (!target) return;
    const now = Math.max(audio.currentTime, audio.currentTime + lag);
    for (const partial of [1, 2, 3.003]) {
      scheduleTone(target, now, note * partial, 2.9 / partial, strength / (partial * partial), 'sine', 0.035);
    }
  }

  function addHarmonicDrone(room, freq, type, vol, lpFreq, withHarmonics) {
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.value = vol;
    if (lpFreq) {
      const f = audio.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lpFreq;
      o.connect(f); f.connect(g); room.nodes.push(f);
    } else {
      o.connect(g);
    }
    g.connect(room.bus);
    trackSource(o);
    o.start(audio.currentTime);
    room.nodes.push(o, g);
    if (withHarmonics) {
      const h2 = audio.createOscillator(), g2 = audio.createGain();
      h2.type = 'sine'; h2.frequency.value = freq * 2; g2.gain.value = vol * 0.22;
      h2.connect(g2); g2.connect(room.bus); trackSource(h2); h2.start(audio.currentTime);
      const h3 = audio.createOscillator(), g3 = audio.createGain();
      h3.type = 'sine'; h3.frequency.value = freq * 3; g3.gain.value = vol * 0.09;
      h3.connect(g3); g3.connect(room.bus); trackSource(h3); h3.start(audio.currentTime);
      room.nodes.push(h2, g2, h3, g3);
    }
    return { o, g };
  }

  function addLoopNoise(room, buf, filterType, freq, q, vol) {
    const src = audio.createBufferSource();
    src.buffer = buf; src.loop = true;
    const f = audio.createBiquadFilter();
    f.type = filterType; f.frequency.value = freq; f.Q.value = q;
    const g = audio.createGain(); g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(room.bus);
    trackSource(src);
    src.start(audio.currentTime);
    room.nodes.push(src, f, g);
    return { src, f, g };
  }

  function destroyRoom(room) {
    if (!room || room.destroyed) return;
    room.destroyed = true;
    if (room.killTimer) { clearTimeout(room.killTimer); room.killTimer = 0; }
    room.nodes.forEach(nd => {
      try { if (typeof nd.stop === 'function') nd.stop(); } catch (_) {}
      try { nd.disconnect(); } catch (_) {}
      audioSources.delete(nd);
    });
    room.nodes.length = 0;
    try { room.bus.disconnect(); } catch (_) {}
    try { room.xfade.disconnect(); } catch (_) {}
  }

  function fadeOutRoom(room, durSec) {
    if (!room || room.destroyed) return;
    if (room.killTimer) { clearTimeout(room.killTimer); room.killTimer = 0; }
    const now = audio ? audio.currentTime : 0;
    try {
      room.xfade.gain.cancelScheduledValues(now);
      if (audio && audio.state === 'running' && durSec >= 0.4) {
        room.xfade.gain.setValueCurveAtTime(FADE_OUT_CURVE, now, durSec);
      } else if (audio && audio.state === 'running') {
        const cur = Math.max(0.0001, room.xfade.gain.value || 0.0001);
        room.xfade.gain.setValueAtTime(cur, now);
        room.xfade.gain.linearRampToValueAtTime(0.0001, now + durSec);
      }
    } catch (_) {
      try {
        room.xfade.gain.setValueAtTime(Math.max(0.0001, room.xfade.gain.value || 0.5), now);
        room.xfade.gain.linearRampToValueAtTime(0.0001, now + durSec);
      } catch (__) {}
    }
    room.fadeEnd = now + durSec;
    room.killTimer = setTimeout(() => {
      destroyRoom(room);
      fadingRooms = fadingRooms.filter(r => r !== room);
    }, Math.ceil(durSec * 1000) + 120);
  }

  function buildRoom(roomKey) {
    if (!audio || !masterMix) return null;
    const now = audio.currentTime;
    const room = { key: roomKey, bus: audio.createGain(), xfade: audio.createGain(), nodes: [], fadeEnd: 0, killTimer: 0, destroyed: false, updateTau: null, updateRadio: null, updateDoc004: null, bpm: 54 };
    room.bus.gain.value = 1.0;
    room.xfade.gain.setValueAtTime(0.0001, now);
    room.bus.connect(room.xfade);
    room.xfade.connect(masterMix);
    if (reverbSend) room.xfade.connect(reverbSend);

    if (roomKey === 'atlas' || roomKey === 'calm') {
      room.bpm = 48;
      const sc = roomKey === 'atlas' ? 1.0 : 0.45;
      const d = addHarmonicDrone(room, 146.83, 'triangle', 0.030 * sc, 280 + tau * 420, false);
      addHarmonicDrone(room, 220.0, 'sine', 0.020 * sc, 480, false);
      const flt = room.nodes.find(nd => nd.type === 'lowpass');
      room.updateTau = tv => {
        if (flt && audio) try { flt.frequency.setTargetAtTime(280 + clamp(tv, 0, 1) * 440, audio.currentTime, 0.25); } catch (_) {}
      };
      void d;
    } else if (roomKey === 'doc-001') {
      room.bpm = 54;
      const surf = addLoopNoise(room, pinkNoiseBuf, 'bandpass', 240, 0.9, 0.034);
      room.surf = surf;
    } else if (roomKey === 'doc-001-sub') {
      room.bpm = 40;
      addHarmonicDrone(room, 55.0, 'sine', 0.068, 260, true);
      addHarmonicDrone(room, 110.0, 'triangle', 0.015, 220, false);
    } else if (roomKey === 'doc-004') {
      // Single persistent 8-slice mixer room (continuous parameter morphing, ZERO node rebuild!)
      room.bpm = 60;
      const wash = addLoopNoise(room, pinkNoiseBuf, 'lowpass', 240, 0.7, 0.032);
      const subA = addHarmonicDrone(room, 61.74, 'sine', 0.0001, 240, true); // B1
      const subB = addHarmonicDrone(room, 62.54, 'sine', 0.0001, 240, false);
      const lowD = addHarmonicDrone(room, 73.42, 'sine', 0.0001, 320, true); // D2
      const airA = addHarmonicDrone(room, 440.0, 'sine', 0.0001, 0, false);
      const airE = addHarmonicDrone(room, 659.26, 'sine', 0.0001, 0, false);
      const airB = addHarmonicDrone(room, 987.77, 'sine', 0.0001, 0, false);
      const off7Hum = addHarmonicDrone(room, 49.0, 'sine', 0.0001, 220, true);
      room.sliceIdx = curAudioOffset;
      room.updateDoc004 = oi => {
        room.sliceIdx = Math.max(0, Math.min(7, Number(oi) || 0));
        if (!audio || audio.state !== 'running') return;
        const n = audio.currentTime;
        const set = (p, v, tc = 0.25) => { try { p.setTargetAtTime(v, n, tc); } catch (_) {} };
        // Harbor wash
        set(wash.g.gain, room.sliceIdx <= 1 ? 0.032 : room.sliceIdx <= 3 ? 0.022 : room.sliceIdx === 4 ? 0.008 : room.sliceIdx <= 6 ? 0.012 : 0.0001, 0.3);
        set(wash.f.frequency, room.sliceIdx <= 1 ? 240 : room.sliceIdx <= 3 ? 190 : 1400, 0.3);
        // Beating B1 tension (02–03)
        set(subA.g.gain, room.sliceIdx === 2 ? 0.038 : room.sliceIdx === 3 ? 0.052 : 0.0001, 0.35);
        set(subB.g.gain, room.sliceIdx === 2 ? 0.028 : room.sliceIdx === 3 ? 0.044 : 0.0001, 0.35);
        set(subB.o.frequency, room.sliceIdx === 3 ? 63.74 : 62.54, 0.45);
        // Weightless 0.00g glass shimmer (04 fades bass out in 800ms!)
        set(lowD.g.gain, (room.sliceIdx === 5 || room.sliceIdx === 6) ? 0.044 : 0.0001, room.sliceIdx === 4 ? 0.26 : 0.45);
        set(airA.g.gain, room.sliceIdx === 4 ? 0.024 : room.sliceIdx === 5 ? 0.008 : room.sliceIdx === 6 ? 0.012 : 0.0001, 0.35);
        set(airE.g.gain, room.sliceIdx === 4 ? 0.020 : room.sliceIdx === 6 ? 0.009 : 0.0001, 0.35);
        set(airB.g.gain, room.sliceIdx === 4 ? 0.012 : 0.0001, 0.35);
        set(off7Hum.g.gain, room.sliceIdx === 7 ? 0.032 : 0.0001, 0.28);
        if (reverbWet) set(reverbWet.gain, room.sliceIdx === 4 ? 0.14 : 0.08, 0.35);
      };
      room.updateDoc004(curAudioOffset);
    } else if (roomKey === 'doc-012') {
      room.bpm = 52;
      const hiss = addLoopNoise(room, radioNoiseBuf, 'bandpass', 1100, 1.5, 0.042);
      const c1 = addHarmonicDrone(room, 329.63, 'sine', 0.0001, 0, false); // E4
      const c2 = addHarmonicDrone(room, 493.88, 'sine', 0.0001, 0, false); // B4
      const c3 = addHarmonicDrone(room, 739.99, 'sine', 0.0001, 0, false); // F#5
      room.updateRadio = (freq, locked) => {
        if (!audio || audio.state !== 'running') return;
        const n = audio.currentTime;
        const delta = Math.abs(freq - 1081.4);
        const clarity = Math.exp(-Math.pow(delta / 0.42, 2));
        try {
          // Retains ~10% physical hiss even when locked for authentic radio texture
          hiss.g.gain.setTargetAtTime(locked ? 0.008 : (0.008 + (1 - clarity) * 0.042), n, 0.14);
          hiss.f.frequency.setTargetAtTime(780 + (1 - clarity) * 820, n, 0.14);
          c1.g.gain.setTargetAtTime(0.0001 + clarity * 0.038, n, 0.18);
          c2.g.gain.setTargetAtTime(0.0001 + clarity * 0.026, n, 0.18);
          c3.g.gain.setTargetAtTime(0.0001 + clarity * 0.012, n, 0.18);
        } catch (_) {}
      };
      room.updateRadio(curRadioFreq, curRadioLocked);
    } else if (roomKey === 'warm-daily') {
      room.bpm = 62;
      addLoopNoise(room, pinkNoiseBuf, 'bandpass', 480, 0.8, 0.016);
    } else if (roomKey === 'unlisted-1081') {
      room.bpm = 48;
      addHarmonicDrone(room, 220.0, 'sine', 0.018, 0, false);
      addHarmonicDrone(room, 329.63, 'sine', 0.014, 0, false);
      addLoopNoise(room, pinkNoiseBuf, 'bandpass', 620, 1.2, 0.009);
    }

    try {
      room.xfade.gain.setValueCurveAtTime(FADE_IN_CURVE, now, FADE_SEC);
    } catch (_) {
      try {
        room.xfade.gain.setValueAtTime(0.0001, now);
        room.xfade.gain.linearRampToValueAtTime(1.0, now + FADE_SEC);
      } catch (__) {}
    }
    return room;
  }

  function scheduleNoteAt(at) {
    if (!activeRoom || activeRoom.destroyed || !audio || audio.state !== 'running') return;
    const key = activeRoom.key;
    const step = beatStep++;
    if (key === 'atlas' || key === 'calm') {
      if (step % 4 === 0) {
        const sc = key === 'atlas' ? 1.0 : 0.45;
        const seq = [293.66, 440.0, 369.99, 329.63, 493.88, 587.33]; // D-A-F#-E motif
        const f = seq[(step >> 2) % seq.length];
        scheduleTone(activeRoom.bus, at, f, 3.0, 0.022 * sc, 'sine', 0.04);
      }
    } else if (key === 'doc-001') {
      if (step % 2 === 0) {
        const motif = [293.66, 440.0, 369.99, 329.63, 293.66, 329.63, 369.99];
        const f = motif[(step >> 1) % motif.length];
        scheduleTone(activeRoom.bus, at, f, 2.7, 0.036, 'sine', 0.04);
        scheduleTone(activeRoom.bus, at, f * 2, 1.3, 0.007, 'sine', 0.03);
      }
      if (activeRoom.surf && step % 4 === 0) {
        try { activeRoom.surf.f.frequency.setTargetAtTime(195 + Math.sin(step * 0.45) * 65, at, 1.2); } catch (_) {}
      }
    } else if (key === 'doc-001-sub') {
      if (step % 6 === 0) scheduleTone(activeRoom.bus, at, 82.41, 0.42, 0.020, 'sine', 0.02);
    } else if (key === 'doc-004') {
      const oi = activeRoom.sliceIdx || 0;
      if (oi <= 1 && step % 5 === 0) {
        scheduleTone(activeRoom.bus, at, 329.63, 2.2, 0.022, 'sine', 0.03);
        scheduleTone(activeRoom.bus, at + 0.25, 493.88, 1.9, 0.013, 'sine', 0.03);
      } else if (oi === 7) {
        // Precise AudioContext.currentTime 1 Hz mechanical stopwatch tick!
        scheduleTone(activeRoom.bus, at, step % 2 === 0 ? 1820 : 1480, 0.022, 0.038, 'triangle', 0.002);
      } else if ((oi === 5 || oi === 6) && step % 6 === 0) {
        scheduleTone(activeRoom.bus, at, 174.61, 3.2, 0.014, 'sine', 0.12);
        scheduleTone(activeRoom.bus, at, 329.63, 3.2, 0.011, 'sine', 0.14);
      }
    } else if (key === 'doc-012') {
      if (curRadioLocked && step % 4 === 0) {
        const frag = [293.66, 440.0];
        scheduleTone(activeRoom.bus, at, frag[(step >> 2) % 2], 2.4, 0.012, 'sine', 0.08);
      }
    } else if (key === 'warm-daily') {
      if (step % 4 === 0) {
        const chords = [[392.0, 493.88], [369.99, 440.0], [329.63, 392.0], [293.66, 440.0]];
        const pair = chords[(step >> 2) % chords.length];
        scheduleTone(activeRoom.bus, at, pair[0], 3.1, 0.024, 'sine', 0.08);
        scheduleTone(activeRoom.bus, at, pair[1], 2.8, 0.018, 'triangle', 0.12);
      }
    } else if (key === 'unlisted-1081') {
      if (step % 3 === 0) {
        const motif = [293.66, 440.0, 369.99, 329.63];
        scheduleTone(activeRoom.bus, at, motif[(step / 3) % motif.length], 3.0, 0.028, 'sine', 0.06);
      }
    }
  }

  function runScheduler() {
    schedulerTimer = 0;
    if (!enabled || document.hidden || !audio || audio.state !== 'running') return;
    const now = audio.currentTime;
    if (nextBeatTime < now - 0.05) nextBeatTime = now + 0.02;
    const stepDur = activeRoom ? (60 / (activeRoom.bpm || 54)) : 1.0;
    while (nextBeatTime < now + LOOKAHEAD) {
      scheduleNoteAt(nextBeatTime);
      nextBeatTime += stepDur;
    }
    schedulerTimer = setTimeout(runScheduler, WAKE_MS);
  }

  function stopScheduler() {
    if (schedulerTimer) { clearTimeout(schedulerTimer); schedulerTimer = 0; }
  }

  function transitionAudioSpace(force) {
    const nextRoomKey = resolveAudioRoom(curAudioMode, curAudioDoc, curAudioOffset);
    desiredSceneKey = resolveSceneLabel(curAudioMode, curAudioDoc, curAudioOffset);
    if (!enabled || !audio || audio.state !== 'running' || document.hidden) return;

    // Same room (e.g. doc-004 slice 00..07 or window/chalk/postcard): smooth parameter morph, ZERO node rebuild!
    if (!force && activeRoom && activeRoom.key === nextRoomKey && !activeRoom.destroyed) {
      activeSceneKey = desiredSceneKey;
      if (activeRoom.updateDoc004) activeRoom.updateDoc004(curAudioOffset);
      if (activeRoom.updateTau) activeRoom.updateTau(tau);
      if (activeRoom.updateRadio) activeRoom.updateRadio(curRadioFreq, curRadioLocked);
      return;
    }

    // Cap to <=2 rooms during rapid transitions
    if (fadingRooms.length > 0) {
      fadingRooms.forEach(r => fadeOutRoom(r, 0.05));
      fadingRooms = [];
    }
    if (activeRoom) {
      const old = activeRoom;
      activeRoom = null;
      fadingRooms.push(old);
      fadeOutRoom(old, FADE_SEC);
    }
    activeSceneKey = desiredSceneKey;
    beatStep = 0;
    if (reverbWet && nextRoomKey !== 'doc-004') {
      try { reverbWet.gain.setTargetAtTime(0.08, audio.currentTime, 0.3); } catch (_) {}
    }
    activeRoom = buildRoom(nextRoomKey);
    nextBeatTime = audio.currentTime + 0.04;
    stopScheduler();
    runScheduler();
  }

  function silence() {
    const seq = ++audioOpSeq;
    enabled = false;
    stopScheduler();
    if (audio && audio.state === 'running' && masterGain) {
      try {
        masterGain.gain.cancelScheduledValues(audio.currentTime);
        masterGain.gain.setTargetAtTime(0.0001, audio.currentTime, 0.015);
      } catch (_) {}
    }
    fadingRooms.forEach(r => destroyRoom(r));
    fadingRooms = [];
    if (activeRoom) { destroyRoom(activeRoom); activeRoom = null; }
    audioSources.forEach(s => { try { s.stop(); } catch (_) {} try { s.disconnect(); } catch (_) {} });
    audioSources.clear();
    setTimeout(() => {
      if (seq === audioOpSeq && audio && audio.state === 'running') {
        audio.suspend().catch(() => {});
      }
    }, 60);
    updateSongControls(false);
  }

  async function resumeAudioIfEnabled() {
    if (!enabled || document.hidden || !audio) return;
    const seq = ++audioOpSeq;
    try {
      await audio.resume();
      if (seq !== audioOpSeq || !enabled || document.hidden) return;
      masterGain.gain.setTargetAtTime(0.36, audio.currentTime, 0.14);
      transitionAudioSpace(!activeRoom);
    } catch (_) {}
  }

  function suspendAudioForBackground() {
    const seq = ++audioOpSeq;
    stopScheduler();
    if (audio && audio.state === 'running' && masterGain) {
      try { masterGain.gain.setTargetAtTime(0.0001, audio.currentTime, 0.04); } catch (_) {}
      setTimeout(() => {
        if (seq === audioOpSeq && audio && audio.state === 'running' && document.hidden) {
          audio.suspend().catch(() => {});
        }
      }, 120);
    }
  }

  const songControls = [el('song'), el('tocSong')];
  function updateSongControls(on) {
    songControls.forEach(btn => {
      btn.setAttribute('aria-pressed', String(on));
      btn.setAttribute('aria-label', on ? '关闭星光音效' : '开启星光音效');
    });
  }
  songControls.forEach(btn => {
    if (!window.AudioContext && !window.webkitAudioContext) btn.hidden = true;
    btn.addEventListener('click', async () => {
      if (enabled) { silence(); return; }
      const seq = ++audioOpSeq;
      try {
        if (!ensureAudioGraph()) { songControls.forEach(control => { control.hidden = true; }); return; }
        await audio.resume();
        if (seq !== audioOpSeq) return;
        enabled = true;
        masterGain.gain.setTargetAtTime(0.36, audio.currentTime, 0.08);
        updateSongControls(true);
        [293.66, 440, 587.33, 659.26].forEach((f, i) => chime(f, i * 0.14, 0.036));
        transitionAudioSpace(true);
      } catch (_) {
        // Transient rejection (e.g. autoplay policy): stay retryable, NEVER hide #song!
        enabled = false;
        updateSongControls(false);
      }
    });
  });

  // ========================================================================
  // High-Craft Pre-rendered Multi-Spectral Star Sprite Cache (64x64 / 96x96)
  // ========================================================================
  const DARK_RGBS = [
    '238,244,255', // 0: crisp starlight white
    '142,204,255', // 1: ice moonlight blue
    '248,182,222', // 2: petal blossom rose
    '255,112,172', // 3: rose iris
    '255,212,138', // 4: champagne amber gold
  ];
  const LIGHT_RGBS = [
    '48,58,86',
    '44,94,136',
    '150,68,108',
    '156,60,102',
    '152,108,44',
  ];

  // Crisp pinpoint nucleus with steep 1/(1 + r^2) exponential falloff + subtle halo
  function makeSharpSprite(rgb, soft) {
    const size = 64, c = size / 2;
    const s = document.createElement('canvas');
    s.width = s.height = size;
    const g = s.getContext('2d', cacheOptions);
    const grad = g.createRadialGradient(c, c, 0, c, c, c);
    if (soft) {
      grad.addColorStop(0.0, 'rgba(' + rgb + ',0.92)');
      grad.addColorStop(0.10, 'rgba(' + rgb + ',0.72)');
      grad.addColorStop(0.24, 'rgba(' + rgb + ',0.24)');
      grad.addColorStop(0.52, 'rgba(' + rgb + ',0.06)');
      grad.addColorStop(1.0, 'rgba(' + rgb + ',0)');
    } else {
      grad.addColorStop(0.0, 'rgba(255,253,248,1)');
      grad.addColorStop(0.065, 'rgba(255,252,246,0.96)');
      grad.addColorStop(0.13, 'rgba(' + rgb + ',0.68)');
      grad.addColorStop(0.26, 'rgba(' + rgb + ',0.20)');
      grad.addColorStop(0.54, 'rgba(' + rgb + ',0.05)');
      grad.addColorStop(1.0, 'rgba(' + rgb + ',0)');
    }
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    return s;
  }

  // Hero / Core / Focus star diffraction flare (razor-thin 4-point telescope cross-spikes)
  function makeSpikeSprite(rgb, soft) {
    const size = 96, c = size / 2;
    const s = document.createElement('canvas');
    s.width = s.height = size;
    const g = s.getContext('2d', cacheOptions);

    // Soft chromatic outer aura
    const grad = g.createRadialGradient(c, c, 0, c, c, c * 0.92);
    if (soft) {
      grad.addColorStop(0.0, 'rgba(' + rgb + ',0.95)');
      grad.addColorStop(0.10, 'rgba(' + rgb + ',0.55)');
      grad.addColorStop(0.26, 'rgba(' + rgb + ',0.16)');
      grad.addColorStop(1.0, 'rgba(' + rgb + ',0)');
    } else {
      grad.addColorStop(0.0, 'rgba(255,254,250,1)');
      grad.addColorStop(0.05, 'rgba(255,252,245,0.95)');
      grad.addColorStop(0.12, 'rgba(' + rgb + ',0.52)');
      grad.addColorStop(0.28, 'rgba(' + rgb + ',0.12)');
      grad.addColorStop(0.62, 'rgba(' + rgb + ',0.03)');
      grad.addColorStop(1.0, 'rgba(' + rgb + ',0)');
    }
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);

    // Razor 4-point horizontal & vertical diffraction spikes
    const hGrad = g.createLinearGradient(0, c, size, c);
    hGrad.addColorStop(0.0, 'rgba(' + rgb + ',0)');
    hGrad.addColorStop(0.32, 'rgba(' + rgb + ',0.22)');
    hGrad.addColorStop(0.5, soft ? 'rgba(' + rgb + ',0.72)' : 'rgba(255,252,244,0.92)');
    hGrad.addColorStop(0.68, 'rgba(' + rgb + ',0.22)');
    hGrad.addColorStop(1.0, 'rgba(' + rgb + ',0)');
    g.fillStyle = hGrad;
    g.fillRect(4, c - 0.65, size - 8, 1.3);

    const vGrad = g.createLinearGradient(c, 0, c, size);
    vGrad.addColorStop(0.0, 'rgba(' + rgb + ',0)');
    vGrad.addColorStop(0.32, 'rgba(' + rgb + ',0.22)');
    vGrad.addColorStop(0.5, soft ? 'rgba(' + rgb + ',0.72)' : 'rgba(255,252,244,0.92)');
    vGrad.addColorStop(0.68, 'rgba(' + rgb + ',0.22)');
    vGrad.addColorStop(1.0, 'rgba(' + rgb + ',0)');
    g.fillStyle = vGrad;
    g.fillRect(c - 0.65, 4, 1.3, size - 8);

    // Subtle 45° secondary micro-glints
    g.save();
    g.translate(c, c);
    g.rotate(Math.PI * 0.25);
    g.globalAlpha = 0.26;
    g.fillStyle = hGrad;
    g.fillRect(-c * 0.56, -0.5, c * 1.12, 1.0);
    g.fillStyle = vGrad;
    g.fillRect(-0.5, -c * 0.56, 1.0, c * 1.12);
    g.restore();

    return s;
  }

  // Soft wide defocused bokeh sprite for deep-field parallax depth
  function makeBokehSprite(rgb, soft) {
    const size = 48, c = size / 2;
    const s = document.createElement('canvas');
    s.width = s.height = size;
    const g = s.getContext('2d', cacheOptions);
    const grad = g.createRadialGradient(c, c, 0, c, c, c);
    const a = soft ? 0.42 : 0.62;
    grad.addColorStop(0.0, 'rgba(' + rgb + ',' + a + ')');
    grad.addColorStop(0.32, 'rgba(' + rgb + ',' + (a * 0.48).toFixed(2) + ')');
    grad.addColorStop(0.68, 'rgba(' + rgb + ',' + (a * 0.14).toFixed(2) + ')');
    grad.addColorStop(1.0, 'rgba(' + rgb + ',0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    return s;
  }

  const darkSharp = DARK_RGBS.map(c => makeSharpSprite(c, false));
  const darkSpike = DARK_RGBS.map(c => makeSpikeSprite(c, false));
  const darkBokeh = DARK_RGBS.map(c => makeBokehSprite(c, false));
  const lightSharp = LIGHT_RGBS.map(c => makeSharpSprite(c, true));
  const lightSpike = LIGHT_RGBS.map(c => makeSpikeSprite(c, true));
  const lightBokeh = LIGHT_RGBS.map(c => makeBokehSprite(c, true));

  // ========================================================================
  // Pre-baked Sky & Dual-Nebula Offscreen Canvas (320x200, updated rarely!)
  // ========================================================================
  const skyCache = document.createElement('canvas');
  skyCache.width = 320;
  skyCache.height = 200;
  const skyCtx = skyCache.getContext('2d', cacheOptions);
  let cachedSkyTau = -99, cachedSkyLight = null, cachedSkyMode = '', cachedSkyHue = -99;

  function atmosphereRGB(curTau) {
    if (lightMode) {
      const seam = clamp(1 - Math.abs(curTau - 0.72) / 0.16, 0, 1);
      return {
        bg: [Math.round(mix(243, 236, seam)), Math.round(mix(238, 241, seam)), Math.round(mix(226, 244, seam))],
        n1: [110, 140, 178],
        n2: [188, 138, 144],
      };
    }
    if (curTau < 0.36) {
      const k = curTau / 0.36;
      return {
        bg: [Math.round(mix(5, 7, k)), Math.round(mix(7, 9, k)), Math.round(mix(20, 26, k))],
        n1: [Math.round(mix(88, 128, k)), Math.round(mix(132, 122, k)), Math.round(mix(224, 210, k))],
        n2: [Math.round(mix(228, 212, k)), Math.round(mix(160, 152, k)), Math.round(mix(196, 142, k))],
      };
    }
    if (curTau < 0.50) {
      const dip = Math.sin(((curTau - 0.36) / 0.14) * Math.PI);
      return {
        bg: [Math.round(mix(7, 4, dip)), Math.round(mix(9, 5, dip)), Math.round(mix(24, 14, dip))],
        n1: [76, 98, 156],
        n2: [168, 128, 118],
      };
    }
    if (curTau < 0.80) {
      const k = (curTau - 0.50) / 0.30;
      const seam = Math.sin(clamp((curTau - 0.58) / 0.24, 0, 1) * Math.PI);
      return {
        bg: [Math.round(mix(5, 8, seam)), Math.round(mix(8, 14, seam)), Math.round(mix(22, 32, seam))],
        n1: [Math.round(mix(82, 124, k)), Math.round(mix(142, 198, seam)), Math.round(mix(222, 248, seam))],
        n2: [Math.round(mix(194, 226, seam)), Math.round(mix(152, 168, k)), Math.round(mix(162, 198, seam))],
      };
    }
    if (curTau < 0.90) {
      const k = (curTau - 0.80) / 0.10;
      return {
        bg: [Math.round(mix(8, 11, k)), Math.round(mix(11, 10, k)), Math.round(mix(24, 24, k))],
        n1: [Math.round(mix(110, 186, k)), Math.round(mix(168, 142, k)), Math.round(mix(232, 178, k))],
        n2: [Math.round(mix(228, 240, k)), Math.round(mix(188, 196, k)), Math.round(mix(150, 142, k))],
      };
    }
    return { bg: [6, 5, 14], n1: [112, 92, 148], n2: [204, 154, 108] };
  }

  function ensureSkyCache() {
    const roundedHue = Math.round(docHue);
    if (
      Math.abs(tau - cachedSkyTau) <= 0.014 &&
      cachedSkyLight === lightMode &&
      cachedSkyMode === mode &&
      Math.abs(roundedHue - cachedSkyHue) <= 3
    ) return;
    cachedSkyTau = tau;
    cachedSkyLight = lightMode;
    cachedSkyMode = mode;
    cachedSkyHue = roundedHue;

    const sw = skyCache.width, sh = skyCache.height;
    const pal = atmosphereRGB(tau);
    const inAbyss = mode === 'atlas' ? clamp(1 - Math.abs(tau - 0.43) / 0.11, 0, 1) : 0;
    const nebA = (lightMode ? 0.075 : 0.13) * (1 - inAbyss * 0.48) * (mode === 'atlas' ? 1 : 0.55);

    skyCtx.globalCompositeOperation = 'source-over';
    skyCtx.fillStyle = `rgb(${pal.bg[0]},${pal.bg[1]},${pal.bg[2]})`;
    skyCtx.fillRect(0, 0, sw, sh);

    const g1 = skyCtx.createRadialGradient(sw * (0.28 + Math.sin(tau * 4.2) * 0.08), sh * 0.30, 0, sw * 0.28, sh * 0.30, sw * 0.68);
    g1.addColorStop(0, `rgba(${pal.n1[0]},${pal.n1[1]},${pal.n1[2]},${nebA.toFixed(3)})`);
    g1.addColorStop(1, `rgba(${pal.bg[0]},${pal.bg[1]},${pal.bg[2]},0)`);
    skyCtx.fillStyle = g1;
    skyCtx.fillRect(0, 0, sw, sh);

    const g2 = skyCtx.createRadialGradient(sw * (0.74 - Math.cos(tau * 3.6) * 0.07), sh * 0.64, 0, sw * 0.74, sh * 0.64, sw * 0.62);
    g2.addColorStop(0, `rgba(${pal.n2[0]},${pal.n2[1]},${pal.n2[2]},${(nebA * 0.72).toFixed(3)})`);
    g2.addColorStop(1, `rgba(${pal.bg[0]},${pal.bg[1]},${pal.bg[2]},0)`);
    skyCtx.fillStyle = g2;
    skyCtx.fillRect(0, 0, sw, sh);

    if (mode !== 'atlas' && !lightMode) {
      const ra = skyCtx.createRadialGradient(sw * 0.5, sh * 0.42, 0, sw * 0.5, sh * 0.42, sw * 0.76);
      ra.addColorStop(0, `hsla(${roundedHue}, 38%, 28%, 0.11)`);
      ra.addColorStop(1, 'rgba(5,7,20,0)');
      skyCtx.fillStyle = ra;
      skyCtx.fillRect(0, 0, sw, sh);
    }
  }

  // Normalize ALL 3 point clouds from #stardata (portrait, window, letter)
  function normalizeCloud(raw, idx) {
    const n = raw.length / 4;
    let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    for (let i = 0; i < n; i++) {
      const x = raw[i * 4], y = raw[i * 4 + 1];
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    const cx = (minX + maxX) * 0.5;
    const cy = (minY + maxY) * 0.5;
    const span = Math.max(maxX - minX, maxY - minY, 1);
    const scale = (idx === 0 ? 0.62 : idx === 1 ? 0.56 : 0.72) / span;
    const items = [];
    for (let i = 0; i < n; i++) {
      const j = i * 4;
      const u = (raw[j] - cx) * scale;
      const v = (raw[j + 1] - cy) * scale;
      items.push({ u, v, glow: raw[j + 2] / 99, tint: raw[j + 3], ang: Math.atan2(v, u), origIdx: i });
    }
    if (idx === 0) return items.slice(0, 54).concat(items.slice(54).sort((a, b) => a.ang - b.ang));
    return items.sort((a, b) => a.ang - b.ang);
  }

  let clouds = [[], [], []];
  let totalPoints = 0;
  const particles = [];
  const bgStars = [];
  const ambientMotes = [];
  const dustArcPts = [];
  let meteor = null, nextMeteor = 5 + rand() * 7;

  (function initClouds() {
    const sd = el('stardata');
    if (!sd) return;
    try {
      const parsed = JSON.parse(sd.textContent);
      if (!Array.isArray(parsed) || !parsed.length) return;
      clouds = parsed.slice(0, 3).map((arr, i) => normalizeCloud(Int16Array.from(arr), i));
      while (clouds.length < 3) clouds.push(clouds[0]);
      totalPoints = Math.min(clouds[0].length, clouds[1].length, clouds[2].length);
    } catch (_) {
      return;
    }
    for (let i = 0; i < totalPoints; i++) {
      const a = rand() * TAU;
      const dist = 0.14 + 0.86 * (rand() ** 1.45);
      const origIdx = clouds[0][i].origIdx;
      const tier = origIdx < 54 ? 0 : (origIdx < 1454 ? 1 : (origIdx < 3154 ? 2 : 3));
      const sparkle = rand() ** 6;
      particles.push({
        tier,
        isCore: origIdx < 2,
        isIris: origIdx < 54,
        dx: Math.cos(a) * dist,
        dy: Math.sin(a) * dist,
        phase: rand() * TAU,
        speed: 0.36 + rand() * 0.62,
        depth: rand(),
        keepRank: rand(),
        size: tier === 1 ? (2.3 + rand() * 1.9 + sparkle * 3.8) : (1.7 + rand() * 2.0 + sparkle * 4.8),
        power: tier === 1 ? (0.50 + 0.34 * rand() + sparkle * 0.32) : (0.28 + 0.30 * rand() + sparkle * 0.42),
      });
    }
  })();

  // Deep-field 3D parallax stars (with bokeh depth layer flag)
  for (let i = 0; i < 260; i++) {
    const b = rand() ** 6;
    const z = 0.15 + rand() * 1.15;
    bgStars.push({
      x: (rand() - 0.5) * 2.8,
      y: (rand() - 0.5) * 2.0,
      z,
      size: 1.8 + rand() * 2.6 + b * 5.2,
      alpha: 0.18 + rand() * 0.34 + b * 0.4,
      phase: rand() * TAU,
      tint: rand() < 0.3 ? 1 : rand() < 0.15 ? 2 : rand() < 0.08 ? 4 : 0,
      bokeh: z < 0.36,
    });
  }

  for (let i = 0; i < 96; i++) {
    ambientMotes.push({
      x: rand(),
      y: rand(),
      r: 1.4 + rand() * 2.2 + (rand() ** 5) * 2.8,
      a: 0.12 + rand() * 0.25,
      vx: (rand() - 0.5) * 0.004,
      vy: -0.0022 - rand() * 0.0052,
      phase: rand() * TAU,
      depth: 0.2 + rand() * 0.8,
      tint: rand() < 0.28 ? 1 : rand() < 0.16 ? 2 : rand() < 0.12 ? 4 : 0,
    });
  }

  for (let i = 0; i < 200; i++) {
    const u = i / 199;
    dustArcPts.push({
      u,
      jitter: Math.sin(i * 7.3) * 0.014 + Math.cos(i * 3.1) * 0.006,
      r: 1.5 + ((i * 23) % 8) * 0.26,
      tint: i % 3 === 0 ? 1 : 4,
      phase: rand() * TAU,
    });
  }

  function cacheEchoEls() {
    document.querySelectorAll('[data-echo]').forEach(node => {
      echoEls[node.dataset.echo] = node;
      echoLastOp[node.dataset.echo] = -1;
    });
  }

  function setEcho(name, op, tx, ty, scale) {
    const node = echoEls[name];
    if (!node) return;
    const rounded = op < 0.015 ? 0 : Math.round(op * 100) / 100;
    if (echoLastOp[name] !== rounded) {
      node.style.opacity = String(rounded);
      node.style.visibility = rounded > 0 ? 'visible' : 'hidden';
      echoLastOp[name] = rounded;
    }
    if (rounded > 0) {
      node.style.transform = `translate3d(${tx.toFixed(1)}px,${ty.toFixed(1)}px,0) scale(${scale.toFixed(3)})`;
    }
  }

  function updateCanvasRect() {
    if (!canvas) return;
    const r = canvas.getBoundingClientRect();
    canvasLeft = r.left;
    canvasTop = r.top;
  }

  function size() {
    if (!canvas || !ctx) return;
    w = Math.max(1, window.innerWidth);
    h = Math.max(1, window.innerHeight);
    small = w <= 760 || w < h * 0.85;
    const budget = 9000000;
    dpr = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(budget / Math.max(1, w * h)));
    const nextW = Math.ceil(w * dpr);
    const nextH = Math.ceil(h * dpr);
    if (canvas.width !== nextW || canvas.height !== nextH) {
      atlasBuffer = null;
      ctx = display;
      canvas.width = nextW;
      canvas.height = nextH;
      canvas.style.width = w + 'px';
      canvas.style.height = h + 'px';
    }
    display.setTransform(dpr, 0, 0, dpr, 0, 0);
    updateCanvasRect();
  }

  function stamp(x, y, diameter, alpha, tint, kind) {
    if (alpha <= 0.008 || x < -diameter || x > w + diameter || y < -diameter || y > h + diameter) return;
    const list = kind === 2
      ? (lightMode ? lightSpike : darkSpike)
      : kind === 1
        ? (lightMode ? lightBokeh : darkBokeh)
        : (lightMode ? lightSharp : darkSharp);
    const r = diameter * 0.5;
    ctx.globalAlpha = alpha > 1 ? 1 : alpha;
    ctx.drawImage(list[tint], x - r, y - r, diameter, diameter);
  }

  function worldScale() {
    return Math.min(w, h * 1.18) * 0.56;
  }

  function projectNode(node, zoom, unit) {
    const depthK = 0.84 + node.wz * 0.34;
    const sx = w * 0.5 + (node.wx - camX) * unit * zoom * depthK + px * (14 * node.wz - 5);
    const sy = h * 0.48 + (node.wy - camY) * unit * zoom * depthK + py * (10 * node.wz - 4);
    return { sx, sy, depthK };
  }

  function dustPointAt(u) {
    const p0x = w * 0.12, p0y = h * 0.64;
    const p1x = w * 0.50, p1y = h * 0.78;
    const p2x = w * 0.88, p2y = h * 0.44;
    const inv = 1 - u;
    return {
      x: inv * inv * p0x + 2 * inv * u * p1x + u * u * p2x,
      y: inv * inv * p0y + 2 * inv * u * p1y + u * u * p2y,
    };
  }

  function findFocusNode(id) {
    return visibleIds.has(id) ? nodeById.get(id) : null;
  }

  // Accurate CJK/ASCII label width estimator (zero DOM layout reads!)
  function estimateLabelWidth(text, fontSize) {
    let pxW = 0;
    for (let i = 0; i < text.length; i++) {
      pxW += text.charCodeAt(i) > 127 ? fontSize * 1.14 : fontSize * 0.66;
    }
    return Math.min(220, Math.max(46, Math.ceil(pxW + 18)));
  }

  function pointInEllipse(x, y, s, pad = 0) {
    if (!s || !s.active) return false;
    const dx = (x - s.cx) / Math.max(1, s.rx + pad);
    const dy = (y - s.cy) / Math.max(1, s.ry + pad);
    return dx * dx + dy * dy < 1;
  }

  function rectOverlapsEllipse(x0, y0, x1, y1, s, pad = 0) {
    if (!s || !s.active) return false;
    const cx = clamp(s.cx, x0, x1);
    const cy = clamp(s.cy, y0, y1);
    return pointInEllipse(cx, cy, s, pad);
  }

  // Compute safe quadratic Bezier control point routing threads AROUND Aido's Sanctuary!
  function sanctuaryDetourControl(ax, ay, bx, by, s) {
    const mx0 = (ax + bx) * 0.5;
    const my0 = (ay + by) * 0.5;
    const dx = bx - ax, dy = by - ay;
    const len = Math.hypot(dx, dy) || 1;
    // Slight natural celestial bow
    let cx = mx0 - (dy / len) * Math.min(48, len * 0.11);
    let cy = my0 + (dx / len) * Math.min(48, len * 0.11);

    if (!s || !s.active) return { mx: cx, my: cy, crosses: false };

    // Sample 5 points along straight chord in normalized sanctuary space
    let minNorm = 99, hitX = mx0, hitY = my0;
    for (let k = 1; k <= 5; k++) {
      const u = k / 6;
      const sx = mix(ax, bx, u), sy = mix(ay, by, u);
      const norm = Math.hypot((sx - s.cx) / s.rx, (sy - s.cy) / s.ry);
      if (norm < minNorm) { minNorm = norm; hitX = sx; hitY = sy; }
    }
    if (minNorm < 1.16) {
      // Push control point radially outward around ellipse rim (graceful halo arc!)
      let vx = (hitX - s.cx) / s.rx;
      let vy = (hitY - s.cy) / s.ry;
      let vn = Math.hypot(vx, vy);
      if (vn < 0.08) {
        // Chord cuts dead-center: bow outward perpendicular to chord (prefer upper/outer arc)
        vx = -dy / len;
        vy = dx / len;
        if (vy > 0.35) { vx = -vx; vy = -vy; }
        vn = Math.hypot(vx, vy) || 1;
      }
      const pushR = 1.48;
      cx = s.cx + (vx / vn) * s.rx * pushR;
      cy = s.cy + (vy / vn) * s.ry * pushR;
      return { mx: cx, my: cy, crosses: true };
    }
    return { mx: cx, my: cy, crosses: false };
  }

  // Update decoupled floating #nodeWhisper in best collision-free quadrant
  function updateWhisperCard(focusNode, focusProj, focusRect, projList, sanctuary, atAtlas) {
    if (!nodeWhisperEl) return;
    if (!atAtlas || !focusNode || !focusProj) {
      if (whisperLastKey !== '') {
        nodeWhisperEl.hidden = true;
        whisperLastKey = '';
      }
      lastWhisperRect = null;
      return;
    }

    if (whisperLastKey !== focusNode.id) {
      whisperLastKey = focusNode.id;
      const meta = focusNode.group === 'core'
        ? (focusNode.doc_id || focusNode.id.replace(/^doc-/i, 'EETO-')).toUpperCase()
        : (focusNode.year ? String(focusNode.year) : (focusNode.time || '时间之外'));
      nodeWhisperEl.innerHTML =
        `<span class="nw-kicker">${escapeHtml(meta)}${focusNode.form ? ' · ' + escapeHtml(focusNode.form) : ''}</span>` +
        `<b class="nw-title">${escapeHtml(focusNode.title || focusNode.displayTitle)}</b>` +
        (focusNode.deck ? `<span class="nw-deck">${escapeHtml(focusNode.deck)}</span>` : '');
      nodeWhisperEl.hidden = false;
      whisperCachedW = Math.max(180, nodeWhisperEl.offsetWidth || (small ? Math.min(236, w - 24) : 244));
      whisperCachedH = Math.max(58, nodeWhisperEl.offsetHeight || (focusNode.deck ? (focusNode.deck.length > 34 ? 128 : 98) : 60));
      whisperLastPos = '';
    }

    const ww = small ? Math.min(236, w - 24) : whisperCachedW;
    const wh = whisperCachedH;
    const gap = 34;
    const padX = small ? 12 : 20;
    const padTop = 64;
    const padBot = small ? 120 : 112;

    const candidates = [
      { x: focusProj.sx + gap, y: focusProj.sy + gap * 0.85 },                 // right-down
      { x: focusProj.sx - ww - gap, y: focusProj.sy + gap * 0.85 },            // left-down
      { x: focusProj.sx + gap, y: focusProj.sy - wh - gap * 0.72 },            // right-up
      { x: focusProj.sx - ww - gap, y: focusProj.sy - wh - gap * 0.72 },       // left-up
      { x: focusProj.sx + gap + 18, y: focusProj.sy - wh * 0.5 },              // right-mid
      { x: focusProj.sx - ww - gap - 18, y: focusProj.sy - wh * 0.5 },         // left-mid
    ];

    let best = null, bestScore = 1e12;
    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i];
      const x0 = clamp(c.x, padX, Math.max(padX, w - ww - padX));
      const y0 = clamp(c.y, padTop, Math.max(padTop, h - wh - padBot));
      const x1 = x0 + ww, y1 = y0 + wh;
      let score = i * 2;

      score += (Math.abs(x0 - c.x) + Math.abs(y0 - c.y)) * 1.4;
      // Hard penalty for touching focus label box OR focus star core
      if (focusRect && x0 < focusRect.x1 + 14 && x1 > focusRect.x0 - 14 && y0 < focusRect.y1 + 14 && y1 > focusRect.y0 - 14) {
        score += 8000;
      }
      if (focusProj.sx >= x0 - 18 && focusProj.sx <= x1 + 18 && focusProj.sy >= y0 - 18 && focusProj.sy <= y1 + 18) {
        score += 8000;
      }
      // Huge penalty for intruding on Aido's Sanctuary Ellipse
      if (rectOverlapsEllipse(x0, y0, x1, y1, sanctuary, 12)) {
        score += 4000;
      }
      // Penalize covering ANY nearby visible star dot
      for (let j = 0; j < projList.length; j++) {
        const p = projList[j];
        if (p.vis < 0.18 || p.node.id === focusNode.id) continue;
        if (p.sx >= x0 - 18 && p.sx <= x1 + 18 && p.sy >= y0 - 18 && p.sy <= y1 + 18) {
          score += 950 * p.vis;
        }
      }
      if (score < bestScore) { bestScore = score; best = { x0, y0, x1, y1 }; }
    }

    lastWhisperRect = best;
    const posKey = best.x0.toFixed(1) + ',' + best.y0.toFixed(1);
    if (whisperLastPos !== posKey) {
      nodeWhisperEl.style.transform = `translate3d(${best.x0.toFixed(1)}px,${best.y0.toFixed(1)}px,0)`;
      whisperLastPos = posKey;
    }
  }

  function escapeHtml(s) {
    return String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  }

  function isPointInNebulaCore(clientX, clientY) {
    if (mode !== 'atlas' || prologueActive || lastHeroStrength <= 0.38 || !lastSanctuary.active) return false;
    const dx = (clientX - canvasLeft) - lastSanctuary.cx;
    const dy = (clientY - canvasTop) - lastSanctuary.cy;
    const rx = Math.max(48, lastSpan * 0.17);
    const ry = Math.max(66, lastSpan * 0.25);
    return (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) <= 1.0;
  }

  function applyPrologueChrome(uiReveal) {
    const o = String(Math.round(uiReveal * 1000) / 1000);
    const ty = Math.round((1 - uiReveal) * 100) / 10;
    const lockInert = uiReveal <= 0.6;
    if (heroOverlayEl) {
      heroOverlayEl.style.opacity = o;
      heroOverlayEl.style.transform = `translate3d(0,${ty}px,0)`;
      heroOverlayEl.style.pointerEvents = lockInert ? 'none' : '';
      heroOverlayEl.classList.toggle('is-dismissed', lockInert);
      if ('inert' in heroOverlayEl) heroOverlayEl.inert = lockInert;
    }
    if (hudEl) {
      const inboxAvailable = !el('mailBtn').hidden;
      hudEl.style.opacity = inboxAvailable ? '1' : o;
      hudEl.style.transform = inboxAvailable ? '' : `translate3d(0,${(-ty * 0.6).toFixed(1)}px,0)`;
      if ('inert' in hudEl) hudEl.inert = !inboxAvailable && lockInert;
    }
    if (phaseThreadEl) {
      phaseThreadEl.style.opacity = o;
      phaseThreadEl.style.transform = `translateX(-50%) translate3d(0,${ty}px,0)`;
      if ('inert' in phaseThreadEl) phaseThreadEl.inert = lockInert;
    }
    if (ephemerisEl) ephemerisEl.style.opacity = o;
    if (worldHintEl) worldHintEl.style.opacity = o;
  }

  function clearPrologueChrome() {
    root.classList.remove('prologue-active');
    if (heroOverlayEl) {
      heroOverlayEl.style.opacity = '';
      heroOverlayEl.style.transform = '';
      heroOverlayEl.style.pointerEvents = '';
      heroOverlayEl.classList.remove('is-dismissed');
      if ('inert' in heroOverlayEl) heroOverlayEl.inert = false;
    }
    if (hudEl) { hudEl.style.opacity = ''; hudEl.style.transform = ''; if ('inert' in hudEl) hudEl.inert = false; }
    if (phaseThreadEl) { phaseThreadEl.style.opacity = ''; phaseThreadEl.style.transform = ''; if ('inert' in phaseThreadEl) phaseThreadEl.inert = false; }
    if (ephemerisEl) ephemerisEl.style.opacity = '';
    if (worldHintEl) worldHintEl.style.opacity = '';
    heroLastOp = -1;
    heroLastTy = -999;
    heroLastPe = '__dirty__';
  }

  function finishPrologue(skipPaint) {
    if (!prologueActive && prologueDone) return;
    prologueActive = false;
    prologueDone = true;
    prologueT = PROLOGUE_DUR;
    clearPrologueChrome();
    if (!skipPaint) {
      paint();
      wake();
    }
  }

  function easeOutExpo(x) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    return (1 - Math.pow(2, -4.2 * x)) / (1 - Math.pow(2, -4.2));
  }

  function startPrologue() {
    if (still || mode !== 'atlas' || prologueDone) {
      prologueDone = true;
      return;
    }
    prologueActive = true;
    prologueT = 0;
    root.classList.add('prologue-active');
    applyPrologueChrome(0);
    paint();
    wake();
  }

  // Paint a single serene frame for reading/index/timeline modes (ultra-cheap <0.4ms!)
  function paintCalmBackground() {
    ensureSkyCache();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.drawImage(skyCache, 0, 0, w, h);

    ctx.globalCompositeOperation = lightMode ? 'source-over' : 'lighter';
    const step = 2;
    for (let i = 0; i < bgStars.length; i += step) {
      const s = bgStars[i];
      const sx = ((w * 0.5 + s.x * w * 0.5) % w + w) % w;
      const sy = ((h * 0.5 + s.y * h * 0.54) % h + h) % h;
      stamp(sx, sy, s.size * 0.85, s.alpha * 0.30 * (lightMode ? 0.35 : 1), s.tint, s.bokeh ? 1 : 0);
    }
    ctx.globalAlpha = 1;
    updateAtlasDOM([], 0, 0, false);
  }

  function paintSnow(sanctuary) {
    if (!snowLevel || prologueActive) return;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = lightMode ? '#9ea9be' : '#e9edf7';
    ctx.globalAlpha = 0.28 + snowLevel * 0.045;
    for (let i = 0; i < snowCounts[snowLevel]; i++) {
      const x = w * ((i * 0.61803398875 + 0.024 * Math.sin(i + t * 0.24)) % 1 + 1) % w;
      const y = h * ((i * 0.38196601125 + t * (0.012 + (i % 5) * 0.003)) % 1);
      if (sanctuary.active && pointInEllipse(x, y, sanctuary, 20)) continue;
      const size = 0.8 + (i % 3) * 0.5;
      ctx.fillRect(x, y, size, size);
    }
    ctx.globalAlpha = 1;
  }

  // Main Atlas Paint Pass
  function paint() {
    if (!display || !w || !h) return;
    // On persistently slow desktop renderers, batch the atlas into a single blit.
    // Dropping individual portrait stars left holes without fixing the slow frame.
    if (!atlasBuffer && !small && mode === 'atlas' && frameMsEma > 45 && qualityScale < 0.8) {
      const buffer = document.createElement('canvas');
      buffer.width = canvas.width;
      buffer.height = canvas.height;
      atlasBuffer = buffer.getContext('2d', cacheOptions);
      if (atlasBuffer) atlasBuffer.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    ctx = mode === 'atlas' && atlasBuffer || display;
    drawFrame();
    if (ctx !== display) {
      display.globalAlpha = 1;
      display.globalCompositeOperation = 'source-over';
      display.drawImage(ctx.canvas, 0, 0, w, h);
    }
  }

  function drawFrame() {
    const atAtlas = mode === 'atlas';
    if (!atAtlas) {
      paintCalmBackground();
      if (atlasExitSnap && atlasExitFade > 0.015) {
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = atlasExitFade;
        ctx.drawImage(atlasExitSnap, 0, 0, w, h);
        ctx.globalAlpha = 1;
      }
      return;
    }

    const seamVis = gravityForced
      ? 0.85
      : (clamp(1 - Math.abs(tau - 0.72) / 0.14, 0, 1) * smoothstep(0.14, 0.34, camZ));
    const inAbyss = clamp(1 - Math.abs(tau - 0.43) / 0.11, 0, 1);
    const speedScale = 1 - inAbyss * 0.68;
    const pOn = prologueActive;
    const pt = pOn ? prologueT : PROLOGUE_DUR;
    const bgReveal = pOn ? smoothstep(0.55, 1.85, pt) : 1;
    const zoomP = pOn ? clamp((pt - 0.55) / 1.75, 0, 1) : 1;
    const zEased = pOn ? easeOutExpo(zoomP) : 1;
    const nodeReveal = pOn ? smoothstep(1.75, 2.45, pt) : 1;
    const uiReveal = pOn ? smoothstep(2.05, 2.85, pt) : 1;
    const dim = ambientDim * mix(0.08, 1, bgReveal);

    // 1. Single blitted pre-baked sky + nebulae
    ensureSkyCache();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    if (pOn && bgReveal < 0.99) {
      ctx.fillStyle = lightMode ? '#f3eee2' : '#030510';
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = bgReveal;
      ctx.drawImage(skyCache, 0, 0, w, h);
      ctx.globalAlpha = 1;
    } else {
      ctx.drawImage(skyCache, 0, 0, w, h);
    }

    // 5 faint vertical light-slits when drifting into "Elsewhere" (tau > 0.85)
    const elseVis = smoothstep(0.84, 0.94, tau) * smoothstep(0.14, 0.36, camZ);
    if (elseVis > 0.02 && !lightMode) {
      for (let i = 0; i < 5; i++) {
        const sx = w * (0.16 + i * 0.17) - camX * w * 0.18;
        ctx.fillStyle = `rgba(255,232,188,${(elseVis * 0.045).toFixed(3)})`;
        ctx.fillRect(sx - 10, h * 0.14, 20, h * 0.72);
        ctx.fillStyle = `rgba(255,244,218,${(elseVis * 0.24).toFixed(3)})`;
        ctx.fillRect(sx - 0.5, h * 0.18, 1, h * 0.64);
      }
    }

    // Core 12-star outer astrolabe crown ring
    const zoom = mix(0.68, 2.15, clamp(camZ, 0, 1.15) ** 1.04);
    const unit = worldScale();
    const coreRingAlpha = smoothstep(0.12, 0.36, camZ) * (lightMode ? 0.14 : 0.10) * dim * nodeReveal;
    if (coreRingAlpha > 0.01) {
      const cx = w * 0.5 - camX * unit * zoom * 0.96;
      const cy = h * 0.48 - camY * unit * zoom * 0.96;
      ctx.strokeStyle = lightMode
        ? `rgba(154,110,46,${coreRingAlpha.toFixed(3)})`
        : `rgba(231,199,140,${coreRingAlpha.toFixed(3)})`;
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 0.64 * unit * zoom, 0.52 * unit * zoom, 0, 0, TAU);
      ctx.stroke();
    }

    // Single additive batch pass for all stars, motes, silhouette & threads!
    ctx.globalCompositeOperation = lightMode ? 'source-over' : 'lighter';

    // 2. Deep-field 3D parallax stars (bokeh depth-of-field; seamless 350ms end convergence in prologue!)
    const bgCount = Math.round(bgStars.length * qualityScale);
    const bgPrologueScale = pOn ? mix(3.2, 1.0, zEased) : 1.0;
    const bgPrologueAlpha = pOn ? smoothstep(0.50, 1.55, pt) : 1.0;
    const bgConverge = pOn ? smoothstep(2.55, 2.90, pt) : 1.0;
    if (bgPrologueAlpha > 0.01) {
      for (let i = 0; i < bgCount; i++) {
        const s = bgStars[i];
        const scaleZ = (0.45 + s.z * 0.55 * mix(0.85, 1.25, camZ)) * bgPrologueScale;
        const normX = ((w * 0.5 + (s.x - camX * s.z * 0.34) * w * 0.52 * scaleZ + px * 10 * s.z) % w + w) % w;
        const normY = ((h * 0.5 + (s.y - camY * s.z * 0.34) * h * 0.56 * scaleZ + py * 8 * s.z) % h + h) % h;
        const sx = pOn ? mix(w * 0.5 + s.x * w * 0.52 * scaleZ, normX, bgConverge) : normX;
        const sy = pOn ? mix(h * 0.46 + s.y * h * 0.56 * scaleZ, normY, bgConverge) : normY;
        const tw = still ? 0.9 : (0.74 + 0.26 * Math.sin(t * 0.68 + s.phase));
        stamp(sx, sy, s.size, s.alpha * tw * ambientDim * bgPrologueAlpha * (lightMode ? 0.4 : 0.95), s.tint, s.bokeh ? 1 : 0);
      }
    }

    // 3. Ambient cosmic motes (reverse gravity above/below XK-31017 white seam!)
    const dualGrav = seamVis > 0.25;
    const moteCount = Math.round(ambientMotes.length * qualityScale);
    if (bgPrologueAlpha > 0.05) {
      for (let i = 0; i < moteCount; i++) {
        const m = ambientMotes[i];
        const dirY = dualGrav ? (m.y < 0.5 ? -1 : 1) * Math.abs(m.vy) * 1.55 : m.vy;
        let mx = (((m.x + t * m.vx * speedScale - camX * 0.08 * m.depth) % 1) + 1) % 1 * w;
        let my = (((m.y + t * dirY * speedScale - camY * 0.08 * m.depth) % 1) + 1) % 1 * h;
        if (!still && mouseX >= 0) {
          const dx = mx - mouseX, dy = my - mouseY, d2 = dx * dx + dy * dy;
          if (d2 < 20000 && d2 > 1) {
            const push = (1 - d2 / 20000) * 14 * m.depth;
            const d = Math.sqrt(d2);
            mx += (dx / d) * push;
            my += (dy / d) * push;
          }
        }
        const tw = still ? 0.85 : (0.65 + 0.35 * Math.sin(t * (0.7 + m.depth * 0.5) + m.phase));
        stamp(mx, my, m.r * 2.2, m.a * tw * ambientDim * bgPrologueAlpha * (lightMode ? 0.32 : 0.85), m.tint, 1);
      }
    }

    // 4. All 3 morphing clouds from stars.json (portrait <-> window <-> letter) + Sanctuary Ellipse
    const heroStrength = mix(1.0, 0.38, smoothstep(0.10, 0.52, camZ)) * (1 - smoothstep(0.68, 0.96, camZ));
    lastHeroStrength = heroStrength;
    const span = small
      ? Math.min(w * 0.96, h * 0.62) * mix(1, 1.08, smoothstep(0.1, 0.5, camZ))
      : Math.min(780, Math.min(w * 0.52, h * 0.74)) * mix(1, 1.08, smoothstep(0.1, 0.5, camZ));
    lastSpan = span;
    const baseCx = w * 0.5 + px * 5 - camX * 140;
    const baseCy = h * (small ? 0.42 : 0.45) + py * 4 + (still ? 0 : Math.sin(t * 0.7) * 2.5) - camY * 100;

    // Beat 1 & early Beat 2: lone warm-white star breathing in pure black void
    if (pOn && pt < 1.65) {
      const soloFade = 1 - smoothstep(0.95, 1.62, pt);
      const breath = 1 + 0.1 * Math.sin(pt * 5.2);
      const soloScale = mix(1.0, 1.75, smoothstep(0.42, 0.88, pt)) * mix(1.0, 0.62, smoothstep(0.88, 1.55, pt));
      stamp(baseCx, baseCy, 92 * soloScale * breath, soloFade * 0.92, 4, 2);
      stamp(baseCx, baseCy, 22 * soloScale * breath, soloFade * 1.0, 0, 0);
    }

    // Gentle rose-gold ambient halo when hovering Aido's silhouette (golden cross-sparkle locks onto her golden eye below!)
    if (!pOn && nebulaGlow > 0.015 && heroStrength > 0.25) {
      stamp(baseCx, baseCy - span * 0.03, span * 0.52, nebulaGlow * (memAwakened ? 0.25 : 0.19) * heroStrength * (lightMode ? 0.45 : 1), memAwakened ? 4 : 2, 1);
    }

    // Real-time Sanctuary Ellipse tightly protecting Aido's head, ears, hair & torso!
    const sanctuary = {
      cx: baseCx,
      cy: baseCy,
      rx: span * 0.27,
      ry: span * 0.34,
      active: heroStrength > 0.22 && camZ < 0.72,
    };
    lastSanctuary = sanctuary;

    let goldEyeX = NaN, goldEyeY = NaN, goldEyeVis = 0;
    let drawnCloudCount = 0;

    if (totalPoints > 0 && heroStrength > 0.04) {
      let cA = 0, cB = 0, morph = 0;
      if (camZ < 0.16 || tau < 0.20) { cA = 0; cB = 0; morph = 0; }
      else if (tau < 0.34) { cA = 0; cB = 1; morph = smoothstep(0.20, 0.34, tau); }
      else if (tau < 0.44) { cA = 1; cB = 1; morph = 0; }
      else if (tau < 0.58) { cA = 1; cB = 2; morph = smoothstep(0.44, 0.58, tau); }
      else if (tau < 0.72) { cA = 2; cB = 2; morph = 0; }
      else if (tau < 0.86) { cA = 2; cB = 0; morph = smoothstep(0.72, 0.86, tau); }
      else { cA = 0; cB = 0; morph = 0; }
      if (hoverCloudTarget >= 0 && hoverCloudWeight > 0.02) {
        cA = morph > 0.5 ? cB : cA;
        cB = hoverCloudTarget;
        morph = hoverCloudWeight;
      }

      // Desktop full quality renders 100% (4000/4000) of the angle-sorted silhouette; mobile/low-quality thins uniformly 360° via keepRank so no angular wedge is ever sliced off!
      const keepFrac = small ? clamp(0.72 * qualityScale, 0.45, 1.0) : 1;
      const g = still ? 0.86 : gather;
      const breathe = 0.5 + 0.5 * Math.sin(t * 0.52 - 0.8);
      const curl = (1 - g) * (0.12 + 0.07 * breathe) * Math.sin(t * 0.4);
      const cos = Math.cos(curl), sin = Math.sin(curl);
      const ridge1 = span * (t - rippleTime) * 0.58;
      const ridge2 = span * (t - echoTime) * 0.46;
      const hasR1 = !still && ridge1 >= 0 && ridge1 < span * 0.95;
      const hasR2 = !still && ridge2 >= 0 && ridge2 < span * 0.68;
      const r1Lim = span * 0.095, r2Lim = span * 0.08;
      const density = clamp(0.68 + span / 1450, 0.68, 1.12);
      const arrA = clouds[cA], arrB = clouds[cB];

      for (let i = 0; i < totalPoints; i++) {
        const p = particles[i];
        if (i >= 54 && keepFrac < 0.999 && p.keepRank > keepFrac) continue;
        drawnCloudCount++;
        const a = arrA[i], b = arrB[i];
        const u = morph ? mix(a.u, b.u, morph) : a.u;
        const v = morph ? mix(a.v, b.v, morph) : a.v;
        const glow = morph ? mix(a.glow, b.glow, morph) : a.glow;
        const tint = morph > 0.5 ? b.tint : a.tint;

        let baseSpread;
        if (p.isCore && cA === 0 && morph < 0.25) baseSpread = 0;
        else if (p.isIris && cA === 0 && morph < 0.25) baseSpread = (1 - g) * 0.0028;
        else if (p.tier === 1) baseSpread = mix(0.010 + 0.003 * breathe, 0.0008, g);
        else if (p.tier === 2) baseSpread = mix(0.036 + 0.012 * breathe, 0.0028, g);
        else baseSpread = mix(0.082 + 0.020 * breathe, 0.014, g);

        if (camZ > 0.20) baseSpread += smoothstep(0.20, 0.62, camZ) * 0.07;

        const phi = p.phase + t * p.speed;
        const wave = Math.sin(phi), orbit = Math.cos(phi);
        const parallax = (p.isIris ? 2 : 6) * (p.depth - 0.5);
        const wobble = span * (p.tier <= 1 ? 0.0014 : 0.004) * (1 - 0.85 * g);

        let x = baseCx + span * (u + baseSpread * (p.dx * cos - p.dy * sin)) + (still ? 0 : wave * wobble) + px * parallax;
        let y = baseCy + span * (v + baseSpread * (p.dy * cos + p.dx * sin)) + (still ? 0 : orbit * wobble) + py * parallax;
        let pAlphaMul = 1;
        if (pOn) {
          const delay = p.depth * 0.24;
          const pZoom = easeOutExpo(clamp((zoomP - delay * 0.55) / (1 - delay * 0.55), 0, 1));
          x = mix(baseCx, x, pZoom);
          y = mix(baseCy, y, pZoom);
          pAlphaMul = smoothstep(0.55, 1.05, pt) * (0.28 + 0.72 * pZoom);
        }

        if (!still && mouseX >= 0) {
          const dx = x - mouseX, dy = y - mouseY, d2 = dx * dx + dy * dy;
          if (d2 < 8800) {
            const push = (p.tier <= 1 ? 0.16 : 0.40) * (1 - g * 0.9) * (1 - d2 / 8800) ** 2;
            x += dx * push;
            y += dy * push;
          }
        }

        let ring = 0;
        if (hasR1) {
          const dx = x - rippleX, dy = y - rippleY, d = Math.sqrt(dx * dx + dy * dy);
          if (Math.abs(d - ridge1) < r1Lim) {
            const r1 = (1 - Math.abs(d - ridge1) / r1Lim) ** 2 * (1 - ridge1 / (span * 0.95));
            ring += r1;
            const push = r1 * span * 0.024 / (d + 1);
            x += dx * push;
            y += dy * push;
          }
        }
        if (hasR2) {
          const dx = x - echoX, dy = y - echoY, d = Math.sqrt(dx * dx + dy * dy);
          if (Math.abs(d - ridge2) < r2Lim) {
            const r2 = (1 - Math.abs(d - ridge2) / r2Lim) ** 2 * (1 - ridge2 / (span * 0.68)) * 0.72;
            ring += r2;
            const push = r2 * span * 0.014 / (d + 1);
            x += dx * push;
            y += dy * push;
          }
        }

        const twinkle = still ? 0.94 : (0.82 + 0.14 * wave + 0.06 * Math.sin(p.phase * 4.5 + t * 1.6));
        const tierBoost = p.tier === 1 ? mix(1.16, 1.38, g) : (p.tier === 2 ? mix(0.66, 0.98, g) : mix(0.42, 0.56, g));
        let intensity = (0.3 + 0.88 * glow) * p.power * twinkle * tierBoost;
        if (p.isCore && cA === 0 && morph < 0.25) intensity = 1.0;
        else if (p.isIris && cA === 0 && morph < 0.25) intensity = mix(intensity, 0.92, 0.5);
        intensity = (intensity + 0.42 * ring) * heroStrength * pAlphaMul * (1 + nebulaGlow * 0.16) * (lightMode ? 0.46 : 1);

        const baseSize = p.isCore && cA === 0 && morph < 0.25 ? 15 : (p.isIris ? 4.4 + p.size * 0.28 : p.size * (0.76 + 0.42 * glow));
        const diameter = baseSize * density * (1 + ring * 0.8);

        if (p.isCore && cA === 0 && morph < 0.25) {
          stamp(x, y, diameter * 3.8, intensity * 0.24, tint, 2);
          if (i === 1) {
            goldEyeX = x;
            goldEyeY = y;
            goldEyeVis = 1 - smoothstep(0.06, 0.25, morph);
          }
        } else {
          stamp(x, y, diameter * 1.25, intensity, tint, 0);
        }
      }

      // Hover cross-flare locked pixel-exact onto Aido's golden eye core!
      if (!pOn && nebulaGlow > 0.015 && heroStrength > 0.25 && goldEyeVis > 0.02 && isFinite(goldEyeX)) {
        const eyeFlareAlpha = nebulaGlow * goldEyeVis * (memAwakened ? 0.34 : 0.28) * heroStrength * (lightMode ? 0.5 : 1);
        stamp(goldEyeX, goldEyeY, span * 0.32, eyeFlareAlpha, 4, 2);
      }
    }
    lastDrawnCloudCount = drawnCloudCount;
    lastGoldEye = isFinite(goldEyeX) && goldEyeVis > 0.02
      ? { x: Math.round(goldEyeX * 10) / 10, y: Math.round(goldEyeY * 10) / 10, active: true }
      : { x: NaN, y: NaN, active: false };

    // 5. Shimmering 200-letter curved dust stream arc (tau ~ 0.34..0.88)
    ctx.globalAlpha = 1;
    const dustVis = smoothstep(0.32, 0.45, tau) * (1 - smoothstep(0.84, 0.93, tau)) * smoothstep(0.14, 0.34, camZ);
    if (visibleIds.has('letters') && dustVis > 0.02) {
      for (let i = 0; i < dustArcPts.length; i++) {
        const dp = dustArcPts[i];
        const pt = dustPointAt(dp.u);
        const y = pt.y + (dp.jitter + Math.sin(t * 0.6 + dp.phase) * 0.004) * h;
        const isHi = i === hoveredDustIdx;
        stamp(pt.x, y, dp.r * (isHi ? 7.5 : 2.6), (isHi ? 1.0 : 0.42) * dustVis * (lightMode ? 0.5 : 1), isHi ? 4 : dp.tint, isHi ? 2 : 0);
      }
    }

    // 6. Compute projected 62-node 4D positions & Sanctuary-aware visibility
    const projMap = new Map();
    const projList = [];
    const entryFade = smoothstep(0.0, 0.24, camZ);
    const activeFocus = hoveredId || focusedDomId;
    const focusNode = findFocusNode(activeFocus);
    const focusLinks = focusNode ? new Set(focusNode.links || []) : null;

    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const pr = projectNode(n, zoom, unit);
      if (!visibleIds.has(n.id)) {
        if (!sanctuary.active || !pointInEllipse(pr.sx, pr.sy, sanctuary, 6)) {
          stamp(pr.sx, pr.sy, 4, 0.12 * nodeReveal, 1, 0);
        }
        continue;
      }
      // Keep visible unlisted star safely clear of #topbar and #phaseThread on all viewports
      if (n.unlisted) {
        pr.sx = clamp(pr.sx, 96, Math.max(96, w - 96));
        pr.sy = clamp(pr.sy, 96, Math.max(96, h - 128));
      }
      const dTau = Math.abs(n.tau - tau);
      let phaseVis = 1 - smoothstep(0.09, 0.34, dTau);
      if (n.unlisted) phaseVis = Math.max(0.88, phaseVis);
      else if (n.group === 'core') phaseVis = Math.max(0.46, phaseVis);
      else phaseVis = Math.max(0.17, phaseVis);

      const inSanc = sanctuary.active && pointInEllipse(pr.sx, pr.sy, sanctuary, 6);
      let vis = mix(n.group === 'core' ? 0.36 : (n.unlisted ? 0.85 : 0.20), phaseVis, entryFade) * nodeReveal;
      const isSrc = n.id === activeFocus;
      const isLinked = !!(focusLinks && focusLinks.has(n.id));
      const isHit = !searchFilter || searchFilter.has(n.id);

      if (searchFilter) {
        vis = isHit ? 1.0 : 0.06;
      } else if (activeFocus) {
        vis = (isSrc || isLinked) ? 1.0 : vis * 0.38;
      }
      if (inSanc && !isSrc && !(searchFilter && isHit)) {
        vis *= 0.32;
      }

      const pObj = { sx: pr.sx, sy: pr.sy, depthK: pr.depthK, vis, isSrc, isLinked, isHit, inSanc, node: n, showLabel: false, labelRect: null };
      projMap.set(n.id, pObj);
      projList.push(pObj);
    }
    lastProjList = projList;

    // 7. Dual-Layer Endpoint-Faded Silk Resonance Threads (detouring gracefully around Sanctuary!)
    ctx.globalAlpha = 1;
    let sparkCount = 0;
    for (let i = 0; i < linksList.length; i++) {
      const e = linksList[i];
      const pa = projMap.get(e.a), pb = projMap.get(e.b);
      if (!pa || !pb || pa.vis < 0.01 || pb.vis < 0.01) continue;
      const touchesFocus = activeFocus && (e.a === activeFocus || e.b === activeFocus);
      const bothMatch = searchFilter && pa.isHit && pb.isHit;

      if (!touchesFocus && !bothMatch) {
        if (searchFilter) continue;
        const aQuiet = (lightMode ? 0.025 : 0.022) * Math.min(pa.vis, pb.vis) * mix(0.4, 1, entryFade);
        if (aQuiet < 0.008) continue;
        const ctrl = sanctuaryDetourControl(pa.sx, pa.sy, pb.sx, pb.sy, sanctuary);
        ctx.strokeStyle = lightMode
          ? `rgba(48,96,136,${(ctrl.crosses ? aQuiet * 0.45 : aQuiet).toFixed(3)})`
          : `rgba(159,209,250,${(ctrl.crosses ? aQuiet * 0.45 : aQuiet).toFixed(3)})`;
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        ctx.moveTo(pa.sx, pa.sy);
        ctx.quadraticCurveTo(ctrl.mx, ctrl.my, pb.sx, pb.sy);
        ctx.stroke();
        continue;
      }

      // Active dual-layer endpoint-faded silk filament
      const ctrl = sanctuaryDetourControl(pa.sx, pa.sy, pb.sx, pb.sy, sanctuary);
      const grad = ctx.createLinearGradient(pa.sx, pa.sy, pb.sx, pb.sy);
      const rgb = lightMode ? '154,110,46' : (e.core ? '248,204,162' : '236,204,142');
      const peakA = (ctrl.crosses ? 0.44 : 0.62) * (bothMatch && !touchesFocus ? 0.72 : 1);
      grad.addColorStop(0.0, `rgba(${rgb},0)`);
      grad.addColorStop(0.14, `rgba(${rgb},${(peakA * 0.92).toFixed(3)})`);
      grad.addColorStop(0.50, `rgba(${rgb},${(peakA * 0.34).toFixed(3)})`);
      grad.addColorStop(0.86, `rgba(${rgb},${(peakA * 0.96).toFixed(3)})`);
      grad.addColorStop(1.0, `rgba(${rgb},0)`);

      // Layer 1: subtle chromatic outer glow (softened 2.0px / 0.14)
      ctx.globalAlpha = 0.14;
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(pa.sx, pa.sy);
      ctx.quadraticCurveTo(ctrl.mx, ctrl.my, pb.sx, pb.sy);
      ctx.stroke();

      // Layer 2: razor-fine silk highlight thread
      ctx.globalAlpha = 1.0;
      ctx.strokeStyle = grad;
      ctx.lineWidth = 0.72;
      ctx.beginPath();
      ctx.moveTo(pa.sx, pa.sy);
      ctx.quadraticCurveTo(ctrl.mx, ctrl.my, pb.sx, pb.sy);
      ctx.stroke();

      // At most 2 moving light sparks on active focus links (zero sparks during multi-match search!)
      if (touchesFocus && !searchFilter && sparkCount < 2 && !still && !lightMode) {
        sparkCount++;
        const u = (t * 0.24 + i * 0.27) % 1;
        const inv = 1 - u;
        const sx = inv * inv * pa.sx + 2 * inv * u * ctrl.mx + u * u * pb.sx;
        const sy = inv * inv * pa.sy + 2 * inv * u * ctrl.my + u * u * pb.sy;
        stamp(sx, sy, 12, Math.sin(u * Math.PI) * 0.68, 4, 2);
      }
    }

    // 8. Warp pulse arc
    ctx.globalAlpha = 1;
    if (warpPulse && !still) {
      const p = (t - warpPulse.t0) / warpPulse.dur;
      if (p >= 0 && p <= 1) {
        const mx = (warpPulse.x1 + warpPulse.x2) * 0.5;
        const my = (warpPulse.y1 + warpPulse.y2) * 0.5 - 60;
        const inv = 1 - p;
        const sx = inv * inv * warpPulse.x1 + 2 * inv * p * mx + p * p * warpPulse.x2;
        const sy = inv * inv * warpPulse.y1 + 2 * inv * p * my + p * p * warpPulse.y2;
        stamp(sx, sy, 30, Math.sin(p * Math.PI) * 0.92, 4, 2);
      } else if (p > 1) {
        warpPulse = null;
      }
    }

    // 9. High-craft multi-spectral star nodes (diffraction spike reserved ONLY for focus & core 12!)
    ctx.globalAlpha = 1;
    for (let i = 0; i < projList.length; i++) {
      const p = projList[i];
      const n = p.node;
      const isRead = readSet.has(n.id);
      const isPrimary = n.group === 'core' || n.tier === 'primary';
      const tint = p.isSrc ? 4 : n.group === 'core' ? 2 : n.group === 'else' ? 4 : isRead ? 4 : 1;
      const useSpike = p.isSrc || n.group === 'core';
      const size = (p.isSrc ? 28 : n.group === 'core' ? 22 : isPrimary ? 19 : 13) * mix(0.84, 1.24, p.vis);
      stamp(p.sx, p.sy, size * 1.15, p.vis * (p.isSrc ? 1.0 : 0.90) * (lightMode ? 0.72 : 1), p.isSrc ? 4 : tint, useSpike ? 2 : 0);
      if (ignitions.has(n.id)) {
        const progress = (t - ignitions.get(n.id)) / 1.2;
        if (progress >= 1) ignitions.delete(n.id);
        else if (!p.inSanc) stamp(p.sx, p.sy, 18 + progress * 56, Math.sin(progress * Math.PI) * 0.65, 4, 0);
      }
      if (isRead && p.vis > 0.28 && !lightMode) {
        ctx.globalAlpha = 1;
        ctx.strokeStyle = `rgba(231,199,140,${(p.vis * 0.36).toFixed(3)})`;
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, 8.5, 0, TAU);
        ctx.stroke();
      }
    }

    // 10. Occasional delicate shooting meteor
    ctx.globalAlpha = 1;
    if (!still && !lightMode && meteor) {
      const prog = (t - meteor.t0) / meteor.dur;
      if (prog >= 0 && prog <= 1) {
        const mx = meteor.x + meteor.vx * prog;
        const my = meteor.y + meteor.vy * prog;
        const alpha = Math.sin(prog * Math.PI) * 0.48;
        ctx.strokeStyle = `rgba(240,244,255,${alpha.toFixed(3)})`;
        ctx.lineWidth = 0.95;
        ctx.beginPath();
        ctx.moveTo(mx, my);
        ctx.lineTo(mx - meteor.vx * 0.16, my - meteor.vy * 0.16);
        ctx.stroke();
      } else if (prog > 1) {
        meteor = null;
      }
    }

    // 11. Subtle hold-to-gather ring
    if (!still && holdVis > 0.02) {
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      const r = mix(44, 16, gather);
      ctx.strokeStyle = lightMode
        ? `rgba(154,110,46,${(holdVis * 0.42).toFixed(3)})`
        : `rgba(238,204,255,${(holdVis * 0.38).toFixed(3)})`;
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.arc(holdX, holdY, r, 0, TAU);
      ctx.stroke();
    }

    ctx.globalAlpha = 1;

    paintSnow(sanctuary);
    // 12. Update echo backdrop, strict collision-free labels & decoupled #nodeWhisper
    if (pOn) {
      applyPrologueChrome(uiReveal);
      updateAtlasDOM(projList, entryFade, seamVis, nodeReveal > 0.04, sanctuary, projMap, true);
    } else {
      updateAtlasDOM(projList, entryFade, seamVis, true, sanctuary, projMap, false);
    }
  }

  function updateAtlasDOM(projList, entryFade, seamVis, atAtlas, sanctuary, projMap, skipHero) {
    if (heroOverlayEl && !skipHero) {
      const heroOp = atAtlas ? Math.round(clamp(1 - entryFade * 1.45, 0, 1) * 100) / 100 : 0;
      const heroTy = Math.round(entryFade * -340) / 10;
      const dismissed = heroOp <= 0.2;
      const heroPe = dismissed ? 'none' : '';
      if (heroOp !== heroLastOp) { heroOverlayEl.style.opacity = String(heroOp); heroLastOp = heroOp; }
      if (heroTy !== heroLastTy) { heroOverlayEl.style.transform = `translate3d(0,${heroTy}px,0)`; heroLastTy = heroTy; }
      if (heroPe !== heroLastPe) {
        heroOverlayEl.style.pointerEvents = heroPe;
        heroOverlayEl.classList.toggle('is-dismissed', dismissed);
        heroLastPe = heroPe;
      }
    }
    if (worldWhisperEl) {
      const wOp = atAtlas ? Math.round(smoothstep(0.18, 0.36, camZ) * (1 - smoothstep(0.24, 0.34, tau)) * 92) / 100 : 0;
      const wTy = Math.round((1 - wOp) * 140) / 10;
      if (wOp !== wwLastOp) { worldWhisperEl.style.opacity = String(wOp); wwLastOp = wOp; }
      if (wTy !== wwLastTy) { worldWhisperEl.style.transform = `translate3d(0,${wTy}px,0)`; wwLastTy = wTy; }
    }
    if (whiteSeamEl) {
      const sOp = Math.round(seamVis * 100) / 100;
      const sSx = Math.round(mix(0.32, 1, seamVis) * 100) / 100;
      if (sOp !== seamLastOp) { whiteSeamEl.style.opacity = String(sOp); seamLastOp = sOp; }
      if (sSx !== seamLastSx) { whiteSeamEl.style.transform = `translateY(-50%) scaleX(${sSx})`; seamLastSx = sSx; }
    }

    const baseArt = atAtlas ? smoothstep(0.14, 0.36, camZ) : 0;
    setEcho('crescent', baseArt * clamp(1 - Math.abs(tau - 0.14) / 0.14, 0, 1) * 0.50, px * -18, py * -14, 1.0);
    setEcho('corridor', baseArt * clamp(1 - Math.abs(tau - 0.18) / 0.11, 0, 1) * 0.20, -camX * 36, -camY * 20, 1.03);
    setEcho('tailor', baseArt * clamp(1 - Math.abs(tau - 0.27) / 0.10, 0, 1) * 0.20, -camX * 36, -camY * 20, 1.03);
    setEcho('rain', baseArt * clamp(1 - Math.abs(tau - 0.36) / 0.10, 0, 1) * 0.20, -camX * 36, -camY * 20, 1.03);
    setEcho('seam', baseArt * clamp(1 - Math.abs(tau - 0.72) / 0.16, 0, 1) * 0.30, -camX * 26, -camY * 16, 1.02);
    setEcho('rooftop', baseArt * smoothstep(0.84, 0.96, tau) * 0.26, px * 12, py * 10, 1.02);

    if (!atlasNodesEl) return;
    if (!atAtlas) {
      if (atlasVisible) {
        atlasNodesEl.style.opacity = '0';
        atlasNodesEl.style.visibility = 'hidden';
        atlasVisible = false;
      }
      updateWhisperCard(null, null, null, [], null, false);
      return;
    }
    if (!atlasVisible) {
      atlasNodesEl.style.opacity = '1';
      atlasNodesEl.style.visibility = 'visible';
      atlasVisible = true;
    }

    const focusId = hoveredId || focusedDomId;
    const focusProj = focusId && projMap ? projMap.get(focusId) : null;
    const focusNode = focusProj ? focusProj.node : null;
    const focusLinks = focusNode ? new Set(focusNode.links || []) : null;

    const padX = small ? 14 : 24;
    const padYTop = small ? 60 : 66;
    const padYBot = small ? 124 : 112;
    const margin = 12; // strict breathing gap between ANY two label boxes!
    const occupied = [];

    // 1. Place sole guaranteed focus label & decoupled #nodeWhisper FIRST
    let focusRect = null;
    if (focusProj) {
      const fn = focusProj.node;
      const fs = fn.group === 'core' ? 12 : (fn.tier === 'primary' ? 14.5 : 13);
      const estW = estimateLabelWidth(fn.displayTitle, fs);
      const estH = estW >= 196 ? 56 : 42;
      const rx = clamp(focusProj.sx, estW * 0.5 + padX, Math.max(estW * 0.5 + padX, w - estW * 0.5 - padX));
      const ry = focusProj.sy + 10;
      focusRect = { x0: rx - estW * 0.5, y0: ry - 14, x1: rx + estW * 0.5, y1: ry + estH };
      focusProj.showLabel = true;
      focusProj.labelRect = focusRect;
      occupied.push([focusRect.x0 - margin, focusRect.y0 - margin, focusRect.x1 + margin, focusRect.y1 + margin]);
      updateWhisperCard(fn, focusProj, focusRect, projList, sanctuary, true);
      if (lastWhisperRect) {
        occupied.push([
          lastWhisperRect.x0 - margin,
          lastWhisperRect.y0 - margin,
          lastWhisperRect.x1 + margin,
          lastWhisperRect.y1 + margin,
        ]);
      }
    } else if (nebulaHovered && !skipHero && lastSanctuary.active) {
      // Strictly anchor nebula whisper OUTSIDE Aido's right sanctuary rim (below on narrow screens) — never over her face!
      updateWhisperCard(NEBULA_PORTAL, { sx: -9999, sy: -9999 }, null, [], { active: false }, true);
      if (nodeWhisperEl) {
        const ww = small ? Math.min(236, w - 24) : whisperCachedW;
        const wh = whisperCachedH;
        const nx0 = small
          ? clamp((w - ww) * 0.5, 12, Math.max(12, w - ww - 12))
          : clamp(lastSanctuary.cx + Math.max(lastSanctuary.rx + 28, lastSpan * 0.24), 24, Math.max(24, w - ww - 24));
        const ny0 = small
          ? clamp(lastSanctuary.cy + lastSanctuary.ry * 0.85, 84, Math.max(84, h - wh - 190))
          : clamp(lastSanctuary.cy - wh * 0.5 - 12, 76, Math.max(76, h - wh - 148));
        lastWhisperRect = { x0: nx0, y0: ny0, x1: nx0 + ww, y1: ny0 + wh };
        const posKey = nx0.toFixed(1) + ',' + ny0.toFixed(1);
        if (whisperLastPos !== posKey) {
          nodeWhisperEl.style.transform = `translate3d(${nx0.toFixed(1)}px,${ny0.toFixed(1)}px,0)`;
          whisperLastPos = posKey;
        }
        occupied.push([
          lastWhisperRect.x0 - margin,
          lastWhisperRect.y0 - margin,
          lastWhisperRect.x1 + margin,
          lastWhisperRect.y1 + margin,
        ]);
      }
    } else {
      updateWhisperCard(null, null, null, [], sanctuary, true);
    }

    // 2. Sort remaining candidates (ZERO exemption from collision checks — even linked neighbors!)
    const maxLabels = small ? 6 : 15;
    const ranked = [];
    for (let i = 0; i < projList.length; i++) {
      const p = projList[i];
      const n = p.node;
      if (n.id === focusId) continue;
      if (p.sx < padX || p.sx > w - padX || p.sy < padYTop || p.sy > h - padYBot) continue;
      const distCenter = Math.hypot((p.sx - w * 0.5) / w, (p.sy - h * 0.48) / h);
      let prio = p.vis * 2.0 - distCenter * 0.9;
      if (searchFilter && p.isHit) prio += 30;
      else if (focusLinks && focusLinks.has(n.id)) prio += 14;
      else if (n.group === 'core') prio += 2.4;
      else if (n.tier === 'primary') prio += 1.2;
      ranked.push({ p, prio });
    }
    ranked.sort((a, b) => b.prio - a.prio);

    let labelCount = focusProj ? 1 : 0;
    for (let i = 0; i < ranked.length; i++) {
      const p = ranked[i].p;
      const n = p.node;
      const isLinked = !!(focusLinks && focusLinks.has(n.id));
      const isSearchHit = !!(searchFilter && p.isHit);
      const allowed = (camZ > 0.14 || isSearchHit) &&
        !p.inSanc &&
        (isSearchHit || isLinked || (labelCount < maxLabels && p.vis > 0.36));
      if (!allowed || labelCount >= (isLinked ? maxLabels + 4 : maxLabels)) continue;

      const showMeta = p.vis > 0.60 || n.group === 'core' || isLinked;
      const fs = n.group === 'core' ? 12 : (n.tier === 'primary' ? 14.5 : 13);
      const estW = estimateLabelWidth(n.displayTitle, fs);
      const estH = showMeta ? 40 : 24;
      const rx = clamp(p.sx, estW * 0.5 + padX, Math.max(estW * 0.5 + padX, w - estW * 0.5 - padX));
      const x0 = rx - estW * 0.5, x1 = rx + estW * 0.5;
      const y0 = p.sy - 2, y1 = p.sy + estH;

      // Hard Sanctuary rejection for labels
      if (rectOverlapsEllipse(x0, y0, x1, y1, sanctuary, 8)) continue;

      // Hard rectangle anti-collision check against ALL already-placed rects!
      let collides = false;
      for (let j = 0; j < occupied.length; j++) {
        const o = occupied[j];
        if (x0 < o[2] && x1 > o[0] && y0 < o[3] && y1 > o[1]) { collides = true; break; }
      }
      if (collides) continue;

      occupied.push([x0 - margin, y0 - margin, x1 + margin, y1 + margin]);
      p.showLabel = true;
      p.labelRect = { x0, y0, x1, y1 };
      p._rx = rx;
      labelCount++;
    }

    // 3. Dirty-checked GPU DOM projection writes (ZERO redundant style/class mutations!)
    for (let i = 0; i < projList.length; i++) {
      const p = projList[i];
      const n = p.node;
      const dom = n._el;
      if (!dom) continue;

      const rx = p.showLabel ? (p._rx !== undefined ? p._rx : p.sx) : p.sx;
      const ry = p.sy;
      const showMeta = p.showLabel && (n.id === focusId || p.vis > 0.60 || n.group === 'core' || !!(focusLinks && focusLinks.has(n.id)));
      const op = p.showLabel ? (Math.round(clamp(p.vis * 1.05, 0.72, 1) * 100) / 100) : 0;

      if (op === 0 && n._lo === 0) continue; // already hidden, skip completely!

      const scale = p.isSrc ? 1.06 : 1.0;
      const tStr = `translate3d(${rx.toFixed(1)}px,${ry.toFixed(1)}px,0) translate(-50%,-4px)${scale !== 1 ? ' scale(1.06)' : ''}`;
      if (n._lt !== tStr) { dom.style.transform = tStr; n._lt = tStr; }
      if (n._lo !== op) { dom.style.opacity = String(op); n._lo = op; }

      const flags =
        (p.showLabel ? 1 : 0) |
        (showMeta ? 2 : 0) |
        (p.isSrc ? 4 : 0) |
        ((p.isSrc || !!(focusLinks && focusLinks.has(n.id))) ? 8 : 0) |
        (readSet.has(n.id) ? 16 : 0);

      if (n._lf !== flags) {
        dom.classList.toggle('show-label', !!(flags & 1));
        dom.classList.toggle('show-meta', !!(flags & 2));
        dom.classList.toggle('is-source', !!(flags & 4));
        dom.classList.toggle('is-lit', !!(flags & 8));
        dom.classList.toggle('is-seen', !!(flags & 16));
        n._lf = flags;
      }
    }
  }

  // Single Canonical Hit-Test Resolver (star-core Euclidean nearest ABSOLUTE priority!)
  function pickStarAt(clientX, clientY) {
    if (mode !== 'atlas' || !lastProjList.length) return null;
    const x = clientX - canvasLeft;
    const y = clientY - canvasTop;
    const coreR = small ? 26 : 20;

    // Pass 1: Nearest visible star core within radius R ALWAYS wins
    let best = null, bestD = coreR;
    for (let i = 0; i < lastProjList.length; i++) {
      const p = lastProjList[i];
      if (p.vis < 0.16 || (searchFilter && !p.isHit)) continue;
      const d = Math.hypot(x - p.sx, y - p.sy);
      if (d < bestD) { bestD = d; best = p; }
    }
    if (best) return best.node;

    // Pass 2: Only if far from EVERY visible star core, check visible label rects
    let bestLbl = null, bestLblD = 1e9;
    for (let i = 0; i < lastProjList.length; i++) {
      const p = lastProjList[i];
      if (!p.showLabel || !p.labelRect || (searchFilter && !p.isHit)) continue;
      const r = p.labelRect;
      if (x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1) {
        const d = Math.hypot(x - (r.x0 + r.x1) * 0.5, y - (r.y0 + r.y1) * 0.5);
        if (d < bestLblD) { bestLblD = d; bestLbl = p; }
      }
    }
    return bestLbl ? bestLbl.node : null;
  }

  // Main Animation Loop (auto-sleeps cleanly in reading/index/timeline mode!)
  function tick(ts) {
    raf = 0;
    if (suspended || document.hidden) return;

    const rawDt = !lastTs ? 16.6 : (ts - lastTs);
    lastTs = ts;
    const dt = Math.min(0.05, Math.max(0, rawDt / 1000));

    if (!still && mode === 'atlas' && rawDt > 4 && rawDt < 250) {
      frameMsEma = frameMsEma * 0.92 + rawDt * 0.08;
      if (frameMsEma > 26 && qualityScale > 0.58) qualityScale = Math.max(0.58, qualityScale - 0.04);
      else if (frameMsEma < 18 && qualityScale < 1.0) qualityScale = Math.min(1.0, qualityScale + 0.02);
    }

    if (!still && mode === 'atlas') {
      t += dt;
      if (prologueActive) {
        prologueT += dt;
        if (prologueT >= PROLOGUE_DUR) finishPrologue(true);
      }
      if (!lightMode && !prologueActive && t > nextMeteor && !meteor) {
        meteor = { x: w * (0.14 + rand() * 0.68), y: h * (0.06 + rand() * 0.28), vx: 210 + rand() * 140, vy: 82 + rand() * 68, t0: t, dur: 0.9 + rand() * 0.4 };
        nextMeteor = t + 8 + rand() * 10;
      }
    }

    if (!dragging && mode === 'atlas' && (Math.abs(velX) > 0.0002 || Math.abs(velY) > 0.0002)) {
      tgtX = clamp(tgtX + velX * dt * 60, -1.45, 1.45);
      tgtY = clamp(tgtY + velY * dt * 60, -0.95, 0.95);
      const damp = Math.exp(-dt * 5.6);
      velX *= damp;
      velY *= damp;
    }

    const cLerp = still ? 1 : (1 - Math.exp(-dt * (diveBoost > 0.05 ? 11.5 : 7.8)));
    if (diveBoost > 0) diveBoost = Math.max(0, diveBoost - dt * 2.4);
    nebulaGlow = mix(nebulaGlow, (nebulaHovered && mode === 'atlas' && !prologueActive) ? 1 : 0, still ? 1 : (1 - Math.exp(-dt * 5.5)));
    const wantCloud = (hoveredId === 'window' || hoveredId === 'doors') ? 1 : (hoveredId === 'letters' || hoveredId === 'pocket') ? 2 : -1;
    if (wantCloud >= 0) {
      hoverCloudTarget = wantCloud;
      hoverCloudWeight = mix(hoverCloudWeight, 1, still ? 1 : (1 - Math.exp(-dt * 9.5)));
    } else {
      hoverCloudWeight = mix(hoverCloudWeight, 0, still ? 1 : (1 - Math.exp(-dt * 9.5)));
      if (hoverCloudWeight < 0.01) hoverCloudTarget = -1;
    }
    if (atlasExitFade > 0) atlasExitFade = Math.max(0, atlasExitFade - dt * 5.6);
    const prevTau = tau;
    camX = mix(camX, tgtX, cLerp);
    camY = mix(camY, tgtY, cLerp);
    camZ = mix(camZ, tgtZ, cLerp);
    tau = mix(tau, tgtTau, still ? 1 : (1 - Math.exp(-dt * 8.4)));
    ambientDim = mix(ambientDim, tgtAmbientDim, cLerp);
    docHue = mix(docHue, tgtDocHue, still ? 1 : (1 - Math.exp(-dt * 6.0)));

    if (Math.abs(tau - prevTau) > 0.0008 && cb.phaseChange) cb.phaseChange(tau);
    if (activeRoom && activeRoom.updateTau && Math.abs(tau - prevTau) > 0.004) activeRoom.updateTau(tau);

    if (mode === 'atlas') {
      const targetG = (pressed || gazeGather) ? 1 : 0.36;
      if (still) { gather = 0.86; gatherVel = 0; }
      else if (dt > 0) {
        const k = targetG > 0.5 ? 26 : 16;
        const d = targetG > 0.5 ? 9.5 : 7.5;
        gatherVel += ((targetG - gather) * k - gatherVel * d) * dt;
        gather = clamp(gather + gatherVel * dt, 0, 1);
      }
      holdVis = still ? 0 : mix(holdVis, pressed ? 1 : 0, 1 - Math.exp(-dt * 10));
      px = still ? 0 : mix(px, aimX, 1 - Math.exp(-dt * 5.5));
      py = still ? 0 : mix(py, aimY, 1 - Math.exp(-dt * 5.5));
    }

    paint();

    if (mode !== 'atlas') {
      readingFramesLeft = Math.max(0, readingFramesLeft - 1);
      const settled = Math.abs(tau - tgtTau) < 0.003 && Math.abs(docHue - tgtDocHue) < 1 && atlasExitFade <= 0.01 && readingFramesLeft === 0;
      if (still || settled) {
        tau = tgtTau;
        docHue = tgtDocHue;
        atlasExitFade = 0;
        cachedSkyTau = -99;
        paint();
        readingSleepReady = true;
        return; // STOP rAF cleanly! 0.0 ms/frame during article scroll!
      }
      wake();
      return;
    }

    const moving = Math.abs(camX - tgtX) > 0.002 || Math.abs(camY - tgtY) > 0.002 || Math.abs(camZ - tgtZ) > 0.002 || Math.abs(tau - tgtTau) > 0.002;
    if (!still || moving) wake();
  }

  function wake() {
    if (!raf && !suspended && !document.hidden) {
      raf = requestAnimationFrame(tick);
    }
  }

  function markGesture() {
    if (!userHasMoved) {
      userHasMoved = true;
      if (worldHintEl) worldHintEl.classList.add('is-gone');
      if (cb.gesture) cb.gesture();
    }
  }

  // Build spatial DOM projection nodes (keyboard-accessible only; pointer-events:none!)
  function buildDomNodes() {
    if (!atlasNodesEl) return;
    const frag = document.createDocumentFragment();
    atlasNodesEl.innerHTML = '';
    nodes.forEach(n => {
      if (!visibleIds.has(n.id)) { n._el = null; return; }
      const a = document.createElement('a');
      a.className = 'world-node';
      a.href = '#' + n.id;
      a.dataset.id = n.id;
      a.dataset.group = n.group;
      a.dataset.tier = n.tier || 'sat';
      a.setAttribute('aria-label', n.title + '（' + (n.year || n.time || '') + '）');
      const dot = document.createElement('span');
      dot.className = 'wn-dot';
      dot.setAttribute('aria-hidden', 'true');
      const meta = document.createElement('span');
      meta.className = 'wn-meta';
      const coreCode = n.doc_id || (/^doc-/i.test(n.id) ? n.id.replace(/^doc-/i, 'EETO-') : '');
      meta.textContent = n.group === 'core'
        ? (coreCode || n.id).toUpperCase()
        : (n.year ? String(n.year) : (n.time || '时间之外'));
      const ttl = document.createElement('span');
      ttl.className = 'wn-title';
      ttl.textContent = n.displayTitle;
      a.appendChild(dot);
      a.appendChild(meta);
      a.appendChild(ttl);

      a.addEventListener('click', event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        if (event.detail === 0 && mode === 'atlas' && cb.selectNode) cb.selectNode(n.id, false);
      });
      a.addEventListener('focus', () => {
        focusedDomId = n.id;
        if (mode === 'atlas') {
          tgtX = clamp(n.wx * 0.88, -1.25, 1.25);
          tgtY = clamp(n.wy * 0.88, -0.82, 0.82);
          tgtZ = Math.max(tgtZ, 0.42);
          tgtTau = n.tau;
          wake();
        }
      });
      a.addEventListener('blur', () => {
        if (focusedDomId === n.id) focusedDomId = '';
        wake();
      });

      n._el = a;
      n._lt = '';
      n._lo = -1;
      n._lf = -1;
      frag.appendChild(a);
    });
    atlasNodesEl.appendChild(frag);
  }

  function hitTestDust(cx, cy) {
    if (!visibleIds.has('letters')) return -1;
    const dustVis = mode === 'atlas' && tau > 0.32 && tau < 0.88 && camZ > 0.16;
    if (!dustVis) return -1;
    let best = -1, bestD = 24;
    for (let i = 0; i < dustArcPts.length; i += 2) {
      const pt = dustPointAt(dustArcPts[i].u);
      const d = Math.hypot(cx - canvasLeft - pt.x, cy - canvasTop - pt.y);
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  // Gestures
  let dragging = false, dragMoved = false, dragStartX = 0, dragStartY = 0, dragLastX = 0, dragLastY = 0;
  const activePointers = new Map();
  let lastPinchDist = 0;

  function isHudChrome(target) {
    if (!target || !target.closest) return false;
    if (heroOverlayEl && heroOverlayEl.classList.contains('is-dismissed') && heroOverlayEl.contains(target)) {
      return false;
    }
    return !!target.closest('.world-hud, .phase-thread, #worldSearch, #drawer, #paperDesk, #toc, #lightbox, #prefs, .hero-actions, button, input');
  }
  const hubEl = () => el('hub');

  window.addEventListener('pointerdown', e => {
    if (prologueActive) { finishPrologue(); return; }
    if (mode !== 'atlas' || suspended || isHudChrome(e.target)) return;
    const hb = hubEl();
    if (!hb || !hb.contains(e.target)) return;

    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointers.size === 2) {
      clearTimeout(holdTimer);
      pressed = false;
      skipTap = true;
      dragMoved = true;
      const pts = Array.from(activePointers.values());
      lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      dragging = false;
      return;
    }

    if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
    dragging = true;
    dragMoved = false;
    skipTap = false;
    dragStartX = dragLastX = e.clientX;
    dragStartY = dragLastY = e.clientY;
    velX = velY = 0;
    pressId = e.pointerId;
    holdX = e.clientX - canvasLeft;
    holdY = e.clientY - canvasTop;
    hb.classList.add('is-dragging');

    if (!still && !pickStarAt(e.clientX, e.clientY)) {
      clearTimeout(holdTimer);
      holdTimer = setTimeout(() => {
        if (dragging && !dragMoved && !still && mode === 'atlas') {
          pressed = true;
          skipTap = true;
          markGesture();
          chime(329.63, 0, 0.068);
          chime(493.88, 0.14, 0.062);
          chime(739.99, 0.26, 0.05);
          wake();
        }
      }, 175);
    }
  }, { passive: true });

  window.addEventListener('pointermove', e => {
    if (suspended || mode !== 'atlas') return;
    mouseX = e.clientX - canvasLeft;
    mouseY = e.clientY - canvasTop;

    if (activePointers.has(e.pointerId)) {
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
    if (activePointers.size === 2) {
      const pts = Array.from(activePointers.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (lastPinchDist > 0) {
        tgtZ = clamp(tgtZ + ((dist - lastPinchDist) / Math.max(160, Math.min(w, h) * 0.5)) * 0.85, 0, 1.05);
        markGesture();
        wake();
      }
      lastPinchDist = dist;
      return;
    }

    if (dragging && e.pointerId === pressId) {
      const dx = e.clientX - dragLastX;
      const dy = e.clientY - dragLastY;
      dragLastX = e.clientX;
      dragLastY = e.clientY;
      if (Math.hypot(e.clientX - dragStartX, e.clientY - dragStartY) > 7) {
        dragMoved = true;
        clearTimeout(holdTimer);
        pressed = false;
        markGesture();
        const zoom = mix(0.68, 2.15, clamp(camZ, 0, 1.15) ** 1.04);
        const unit = Math.max(120, worldScale() * zoom);
        const stepX = -dx / unit, stepY = -dy / unit;
        tgtX = clamp(tgtX + stepX, -1.45, 1.45);
        tgtY = clamp(tgtY + stepY, -0.95, 0.95);
        if (tgtZ < 0.24) tgtZ = clamp(tgtZ + Math.hypot(dx, dy) * 0.0022, 0, 0.44);
        velX = stepX * 0.72;
        velY = stepY * 0.72;
        wake();
      }
      return;
    }

    aimX = clamp((mouseX - w * 0.5) / Math.max(1, w) * 2, -1, 1);
    aimY = clamp((mouseY - h * 0.5) / Math.max(1, h) * 2, -1, 1);

    // Unified canonical hit-test for hover (outer stars ALWAYS win before Aido nebula core!)
    if (!isHudChrome(e.target) && !prologueActive) {
      const hit = pickStarAt(e.clientX, e.clientY);
      const nextH = hit ? hit.id : '';
      const nextNeb = !hit && isPointInNebulaCore(e.clientX, e.clientY);
      if (nextH !== hoveredId || nextNeb !== nebulaHovered) {
        hoveredId = nextH;
        nebulaHovered = nextNeb;
        const hb = hubEl();
        if (hb) hb.style.cursor = (nextH || nextNeb) ? 'pointer' : 'grab';
        wake();
      }
    } else if (hoveredId || nebulaHovered) {
      hoveredId = '';
      nebulaHovered = false;
      const hb = hubEl();
      if (hb) hb.style.cursor = 'grab';
      wake();
    }

    const dustIdx = hoveredId ? -1 : hitTestDust(e.clientX, e.clientY);
    if (dustIdx !== hoveredDustIdx) {
      hoveredDustIdx = dustIdx;
      if (dustEchoEl) {
        if (dustIdx >= 0) {
          const n = dustIdx + 1;
          const nearest = letters.reduce((best, cur) => (Math.abs(cur[0] - n) < Math.abs(best[0] - n) ? cur : best), letters[0] || [1, '', '']);
          if (dustEchoNum) dustEchoNum.textContent = '第 ' + String(n).padStart(3, '0') + ' 封' + (nearest && nearest[0] === n ? ' · ' + nearest[1] : '');
          if (dustEchoLine) dustEchoLine.textContent = nearest && nearest[2] ? (Math.abs(nearest[0] - n) <= 4 ? nearest[2] : '点击星弦，读寄往窗下的十五张抄件') : '两百封信';
          dustEchoEl.hidden = false;
        } else {
          dustEchoEl.hidden = true;
        }
      }
      wake();
    }

    const moved = Math.hypot(mouseX - lastMx, mouseY - lastMy);
    lastMx = mouseX; lastMy = mouseY;
    if (moved > 26) {
      gazeGather = false;
      clearTimeout(gazeTimer);
      if (!still && camZ < 0.22 && !hoveredId) {
        gazeTimer = setTimeout(() => {
          if (mode === 'atlas' && !suspended && !still && camZ < 0.22 && mouseX >= 0 && !hoveredId) {
            gazeGather = true;
            wake();
          }
        }, 1200);
      }
    }
  }, { passive: true });

  function endPointer(e) {
    activePointers.delete(e.pointerId);
    if (activePointers.size < 2) lastPinchDist = 0;
    if (e.pointerId !== pressId) return;
    clearTimeout(holdTimer);
    const hb = hubEl();
    if (hb) hb.classList.remove('is-dragging');
    const wasPressed = pressed;
    const wasDragged = dragMoved;
    pressed = false;
    dragging = false;
    pressId = -1;

    if (wasPressed) {
      chime(659.26, 0, 0.055);
      wake();
      return;
    }
    if (!wasDragged && !skipTap && mode === 'atlas' && !isHudChrome(e.target)) {
      const label = e.target.closest('.world-node.show-label');
      const hit = label ? nodeById.get(label.dataset.id) : pickStarAt(e.clientX, e.clientY);
      if (hit) {
        markGesture();
        if (!label && small && hoveredId !== hit.id) {
          hoveredId = hit.id;
          wake();
          return;
        }
        if (cb.selectNode) cb.selectNode(hit.id, true, { ox: e.clientX, oy: e.clientY });
        return;
      }
      if (isPointInNebulaCore(e.clientX, e.clientY)) {
        markGesture();
        diveBoost = 1;
        if (cb.selectNode) cb.selectNode('doc-001', true, { ox: e.clientX, oy: e.clientY, fromNebula: true });
        return;
      }
      const dIdx = hitTestDust(e.clientX, e.clientY);
      if (dIdx >= 0 && cb.dustLetter) {
        markGesture();
        cb.dustLetter();
        return;
      }
      if (!still) {
        rippleX = e.clientX - canvasLeft;
        rippleY = e.clientY - canvasTop;
        rippleTime = t;
        clearTimeout(echoTimer);
        echoTimer = setTimeout(() => {
          if (mode !== 'atlas' || suspended || still) return;
          echoX = mix(w * 0.5, rippleX, 0.22);
          echoY = mix(h * 0.44, rippleY, 0.22);
          echoTime = t;
          chime(880, 0, 0.036);
          chime(1174.66, 0.12, 0.024);
          wake();
        }, 640);
      }
      const notes = [440, 493.88, 587.33, 659.26, 739.99, 880];
      chime(notes[Math.floor(clamp((e.clientX - canvasLeft) / Math.max(1, w), 0, 0.99) * notes.length)], 0, 0.068);
      wake();
    }
  }
  function resetGesture() {
    clearTimeout(holdTimer);
    clearTimeout(gazeTimer);
    pressed = false;
    dragging = false;
    dragMoved = false;
    skipTap = false;
    pressId = -1;
    lastPinchDist = 0;
    gazeGather = false;
    activePointers.clear();
    velX = velY = 0;
    const hb = hubEl();
    if (hb) hb.classList.remove('is-dragging');
  }
  window.addEventListener('pointerup', endPointer, { passive: true });
  window.addEventListener('pointercancel', () => { resetGesture(); }, { passive: true });
  window.addEventListener('blur', resetGesture);
  document.addEventListener('pointerleave', () => {
    clearTimeout(gazeTimer);
    gazeGather = false;
    aimX = 0; aimY = 0; mouseX = -1e4; mouseY = -1e4;
  }, { passive: true });

  // Scoped non-passive wheel ONLY on #hub (reading pages remain 100% passive smooth!)
  const hubWheelTarget = hubEl();
  if (hubWheelTarget) {
    hubWheelTarget.addEventListener('wheel', e => {
      if (e.ctrlKey || e.metaKey) return;
      if (prologueActive) { finishPrologue(); return; }
      if (mode !== 'atlas' || suspended) return;
      if (e.target && e.target.closest && e.target.closest('#worldSearch, #drawer, #toc, #prefs')) return;
      e.preventDefault();
      markGesture();
      if (e.shiftKey || (Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.15 && Math.abs(e.deltaX) > 6)) {
        const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        tgtTau = clamp(tgtTau + delta * 0.00055, 0, 1);
      } else {
        const zoomStep = -e.deltaY * 0.00072;
        const nextZ = clamp(tgtZ + zoomStep, 0, 1.05);
        if (zoomStep > 0 && nextZ > 0.16 && tgtZ < nextZ) {
          const cx = (e.clientX - canvasLeft - w * 0.5) / Math.max(1, worldScale());
          const cy = (e.clientY - canvasTop - h * 0.48) / Math.max(1, worldScale());
          tgtX = clamp(tgtX + cx * zoomStep * 0.30, -1.35, 1.35);
          tgtY = clamp(tgtY + cy * zoomStep * 0.30, -0.88, 0.88);
        }
        tgtZ = nextZ;
        if (tgtZ > 0.18 && tgtTau < 0.12 && tau < 0.12) tgtTau = 0.14;
      }
      wake();
    }, { passive: false });
  }

  function applyMotion() {
    still = sysReduced || userStill;
    root.classList.toggle('still', still);
    const btn = el('motion');
    if (btn) {
      btn.setAttribute('aria-pressed', String(still));
      btn.title = still ? '开启动画' : '暂停动画';
      btn.setAttribute('aria-label', btn.title);
    }
    if (still && prologueActive) finishPrologue(true);
    if (still) { pressed = false; gazeGather = false; rippleTime = -10; echoTime = -10; px = py = 0; }
    lastTs = 0;
    paint();
    wake();
  }
  const motionBtn = el('motion');
  if (motionBtn) {
    motionBtn.addEventListener('click', () => {
      userStill = !userStill;
      try { localStorage.setItem('aido.still', userStill ? 'yes' : 'no'); } catch (_) {}
      applyMotion();
    });
  }
  const onReduce = () => { sysReduced = reduced.matches; applyMotion(); };
  if (reduced.addEventListener) reduced.addEventListener('change', onReduce);
  else if (reduced.addListener) reduced.addListener(onReduce);

  window.addEventListener('resize', () => {
    if (resizeRaf) return;
    resizeRaf = requestAnimationFrame(() => {
      resizeRaf = 0;
      size();
      cachedSkyTau = -99;
      paint();
      wake();
    });
  }, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      resetGesture();
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      suspendAudioForBackground();
    } else {
      lastTs = 0;
      resumeAudioIfEnabled();
      wake();
    }
  });
  window.addEventListener('pagehide', () => { resetGesture(); if (raf) { cancelAnimationFrame(raf); raf = 0; } suspendAudioForBackground(); });
  window.addEventListener('pageshow', () => { lastTs = 0; resumeAudioIfEnabled(); wake(); });

  cacheEchoEls();
  size();
  applyMotion();

  return {
    initWorld(workNodes, epochDefs, letterMilestones) {
      nodes = Array.isArray(workNodes) ? workNodes.slice() : [];
      epochs = Array.isArray(epochDefs) ? epochDefs.slice() : [];
      letters = Array.isArray(letterMilestones) ? letterMilestones.slice() : [];
      nodeById = new Map(nodes.map(n => [n.id, n]));

      const seenEdge = new Set();
      linksList = [];
      nodes.forEach(n => {
        (n.links || []).forEach(tid => {
          if (!nodeById.has(tid) || tid === n.id) return;
          const key = n.id < tid ? n.id + '|' + tid : tid + '|' + n.id;
          if (seenEdge.has(key)) return;
          seenEdge.add(key);
          const other = nodeById.get(tid);
          linksList.push({ a: n.id, b: tid, core: n.group === 'core' || (other && other.group === 'core') });
        });
      });

      buildDomNodes();
      paint();
      wake();
    },
    setCallbacks(handlers) { Object.assign(cb, handlers || {}); },
    setMode(nextMode) {
      const prev = mode;
      if (prev === 'atlas' && nextMode !== 'atlas') {
        savedCam = { x: camX, y: camY, z: camZ, tx: tgtX, ty: tgtY, tz: tgtZ, tau: tgtTau };
        if (!still && canvas && canvas.width > 0 && canvas.height > 0) {
          try {
            if (!atlasExitSnap) atlasExitSnap = document.createElement('canvas');
            if (atlasExitSnap.width !== canvas.width || atlasExitSnap.height !== canvas.height) {
              atlasExitSnap.width = canvas.width;
              atlasExitSnap.height = canvas.height;
            }
            const sc = atlasExitSnap.getContext('2d');
            sc.clearRect(0, 0, atlasExitSnap.width, atlasExitSnap.height);
            sc.drawImage(canvas, 0, 0);
            atlasExitFade = 1.0;
          } catch (_) { atlasExitFade = 0; }
        }
      }
      mode = nextMode;
      cachedSkyMode = '';
      tgtAmbientDim = nextMode === 'atlas' ? 1.0 : nextMode === 'reading' ? 0.30 : 0.36;
      if (nextMode !== 'atlas') {
        if (prologueActive) finishPrologue(true);
        resetGesture();
        hoveredId = '';
        nebulaHovered = false;
        if (dustEchoEl) dustEchoEl.hidden = true;
        readingSleepReady = false;
        readingFramesLeft = still ? 0 : 18;
        if (still) { ambientDim = tgtAmbientDim; atlasExitFade = 0; paint(); return; }
      } else {
        atlasExitFade = 0;
        if (!still) for (const id of pendingIgnitions) ignitions.set(id, t);
        pendingIgnitions.clear();
      }
      wake();
    },
    setThemeLight(isLight) {
      lightMode = !!isLight;
      cachedSkyLight = null;
      paint();
      if (mode === 'atlas') wake();
    },
    setReadSet(arr) { readSet = new Set(arr || []); if (mode === 'atlas') paint(); },
    applyArchiveState(state) {
      const changed = state.visibleIds.length !== visibleIds.size || state.visibleIds.some(id => !visibleIds.has(id));
      if (!changed) return;
      visibleIds = new Set(state.visibleIds);
      secretUnlocked = visibleIds.has('unlisted-1081');
      if (!visibleIds.has(hoveredId)) hoveredId = '';
      if (!visibleIds.has(focusedDomId)) focusedDomId = '';
      if (!visibleIds.has('letters') && dustEchoEl) dustEchoEl.hidden = true;
      for (const id of pendingIgnitions) if (!visibleIds.has(id)) pendingIgnitions.delete(id);
      for (const id of ignitions.keys()) if (!visibleIds.has(id)) ignitions.delete(id);
      if (searchFilter) for (const id of searchFilter) if (!visibleIds.has(id)) searchFilter.delete(id);
      buildDomNodes();
      if (mode === 'atlas') { paint(); wake(); }
    },
    igniteNode(id) {
      if (!visibleIds.has(id) || still) return;
      if (mode === 'atlas') { ignitions.set(id, t); wake(); }
      else pendingIgnitions.add(id);
    },
    setSecretUnlocked(on) {
      secretUnlocked = !!on;
      if (mode === 'atlas') { paint(); wake(); }
    },
    setSearchFilter(ids) {
      searchFilter = ids ? new Set(ids.filter(id => visibleIds.has(id))) : null;
      if (searchFilter && mode === 'atlas' && tgtZ < 0.34) tgtZ = 0.38;
      paint();
      wake();
    },
    setDocAtmosphere(meta) {
      if (!meta) return;
      if (typeof meta.hue === 'number') tgtDocHue = meta.hue;
      if (typeof meta.gravitySplit === 'boolean') gravityForced = meta.gravitySplit;
      if (mode !== 'atlas') {
        readingFramesLeft = still ? 0 : 8;
        cachedSkyMode = '';
      }
      wake();
    },
    setGravitySplit(on) { gravityForced = !!on; wake(); },
    setEpochShift(idx) { if (epochs.length && epochs[idx]) this.setTau(epochs[idx].tau, true); },
    setTau(val, animate = true) {
      tgtTau = clamp(val, 0, 1);
      if (!animate || still) {
        tau = tgtTau;
        cachedSkyTau = -99;
        if (cb.phaseChange) cb.phaseChange(tau);
        paint();
      } else {
        wake();
      }
    },
    getTau() { return tau; },
    getCamera() { return { x: camX, y: camY, z: camZ, tau }; },
    enterCosmos() {
      markGesture();
      tgtX = 0; tgtY = 0; tgtZ = 0.24; tgtTau = 0.14;
      chime(440, 0, 0.055);
      chime(659.26, 0.14, 0.045);
      wake();
    },
    focusZone(zoneKey) {
      markGesture();
      const map = {
        entry: { x: 0, y: 0, z: 0, tau: 0.06 },
        core: { x: 0, y: -0.02, z: 0.28, tau: 0.30 },
        one: { x: -0.22, y: -0.04, z: 0.32, tau: 0.18 },
        eclipse: { x: 0, y: 0.04, z: 0.30, tau: 0.43 },
        two: { x: 0.22, y: 0.02, z: 0.32, tau: 0.72 },
        else: { x: 0, y: 0.04, z: 0.30, tau: 0.95 },
      };
      const z = map[zoneKey] || map.entry;
      tgtX = z.x; tgtY = z.y; tgtZ = z.z; tgtTau = z.tau;
      if (still) { camX = tgtX; camY = tgtY; camZ = tgtZ; tau = tgtTau; cachedSkyTau = -99; paint(); }
      wake();
    },
    focusNode(id, dive = false) {
      const n = findFocusNode(id);
      if (!n) return;
      tgtX = clamp(n.wx * 0.92, -1.35, 1.35);
      tgtY = clamp(n.wy * 0.92, -0.88, 0.88);
      tgtZ = dive ? 1.04 : 0.56;
      if (dive) diveBoost = 1;
      tgtTau = n.tau;
      if (still) { camX = tgtX; camY = tgtY; camZ = tgtZ; tau = tgtTau; cachedSkyTau = -99; paint(); }
      wake();
    },
    restoreFromReading(fromZoomOut = false) {
      if (fromZoomOut && !still) {
        camZ = Math.max(camZ, 0.82);
        diveBoost = 0.85;
      }
      tgtX = typeof savedCam.tx === 'number' ? savedCam.tx : savedCam.x;
      tgtY = typeof savedCam.ty === 'number' ? savedCam.ty : savedCam.y;
      tgtZ = typeof savedCam.tz === 'number' ? savedCam.tz : savedCam.z;
      tgtTau = savedCam.tau;
      gravityForced = false;
      if (still) { camX = tgtX; camY = tgtY; camZ = tgtZ; tau = tgtTau; cachedSkyTau = -99; paint(); }
      wake();
    },
    startPrologue,
    finishPrologue,
    prologueState() {
      return {
        active: prologueActive,
        done: prologueDone,
        t: Math.round(prologueT * 1000) / 1000,
        progress: prologueActive ? Math.round(clamp(prologueT / PROLOGUE_DUR, 0, 1) * 1000) / 1000 : 1,
      };
    },
    triggerWarpPulse(fromId, toId) {
      if (mode !== 'atlas') return;
      const a = findFocusNode(fromId), b = findFocusNode(toId);
      if (!a || !b || still) return;
      const zoom = mix(0.68, 2.15, clamp(camZ, 0, 1.15) ** 1.04);
      const unit = worldScale();
      const pa = projectNode(a, zoom, unit);
      const pb = projectNode(b, zoom, unit);
      warpPulse = { x1: pa.sx, y1: pa.sy, x2: pb.sx, y2: pb.sy, t0: t, dur: 0.65 };
      chime(587.33, 0, 0.05);
      chime(880, 0.12, 0.038);
      wake();
    },
    setActiveId(id) { activeId = id || ''; },
    setMemoryAwakened(on) {
      memAwakened = !!on;
      NEBULA_PORTAL.deck = memAwakened ? '窗栓是从里面拨开的 · 风还在吹' : '轻点星云 · 推入核心封存档';
      whisperLastKey = '';
      if (mode === 'atlas') wake();
    },
    setSnowLevel(level) {
      const next = Math.round(clamp(level, 0, 5));
      if (next === snowLevel) return;
      snowLevel = next;
      document.body.style.setProperty('--snow-level', next >= 2 ? String((next - 1) * 0.095) : '0');
      document.body.dataset.snow = next >= 2 ? 'on' : 'off';
      if (mode === 'atlas') { paint(); wake(); }
    },
    nudgeCamera(dx, dy) {
      markGesture();
      tgtX = clamp(tgtX + dx, -1.45, 1.45);
      tgtY = clamp(tgtY + dy, -0.95, 0.95);
      if (tgtZ < 0.25) tgtZ = 0.36;
      wake();
    },
    activate(on) { if (on) this.setMode('atlas'); wake(); },
    suspend(b) {
      suspended = !!b;
      if (suspended) resetGesture();
      lastTs = 0;
      wake();
    },
    paused() { return still; },
    paperRustle() {
      if (!enabled || !audio || audio.state !== 'running' || !masterMix || !pinkNoiseBuf) return;
      const now = audio.currentTime;
      try {
        const src = audio.createBufferSource();
        src.buffer = pinkNoiseBuf;
        const flt = audio.createBiquadFilter();
        flt.type = 'bandpass'; flt.frequency.value = 920; flt.Q.value = 1.2;
        const g = audio.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.022, now + 0.024);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
        src.connect(flt); flt.connect(g); g.connect(masterMix);
        trackSource(src);
        src.start(now, Math.random() * 0.8, 0.16);
        chime(659.26, 0.04, 0.018);
      } catch (_) {}
    },
    setAudioScene(m, docId, offIdx) {
      curAudioMode = m || 'atlas';
      curAudioDoc = docId || '';
      curAudioOffset = Math.max(0, Number(offIdx) || 0);
      transitionAudioSpace(false);
    },
    setRadioTune(freq, isLocked) {
      curRadioFreq = Number(freq) || 1078.0;
      curRadioLocked = !!isLocked;
      if (activeRoom && activeRoom.updateRadio) activeRoom.updateRadio(curRadioFreq, curRadioLocked);
    },
    triggerDawnChord() {
      if (!enabled || !audio || audio.state !== 'running' || !masterMix) return;
      const now = audio.currentTime;
      try {
        // 0ms: 35ms copper latch mechanical click
        if (radioNoiseBuf) {
          const clk = audio.createBufferSource();
          clk.buffer = radioNoiseBuf;
          const cf = audio.createBiquadFilter(); cf.type = 'bandpass'; cf.frequency.value = 1650; cf.Q.value = 2.4;
          const cg = audio.createGain();
          cg.gain.setValueAtTime(0.0001, now);
          cg.gain.linearRampToValueAtTime(0.028, now + 0.005);
          cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.035);
          clk.connect(cf); cf.connect(cg); cg.connect(masterMix);
          trackSource(clk);
          clk.start(now, 0.1, 0.04);
        }
        // Staged Dadd9 dawn chord sweeping lowpass 420 -> 1600Hz peaking ~1150ms, decaying 4200ms
        const filt = audio.createBiquadFilter();
        filt.type = 'lowpass';
        filt.frequency.setValueAtTime(420, now + 0.12);
        filt.frequency.linearRampToValueAtTime(1600, now + 1.15);
        filt.frequency.exponentialRampToValueAtTime(520, now + 4.3);
        const cg2 = audio.createGain(); cg2.gain.value = 1.0;
        filt.connect(cg2); cg2.connect(masterMix);
        if (reverbSend) cg2.connect(reverbSend);
        const layers = [
          [146.83, 0.12, 0.030, 'triangle'], // D3
          [220.00, 0.12, 0.024, 'sine'],     // A3
          [369.99, 0.32, 0.026, 'sine'],     // F#4
          [329.63, 0.32, 0.022, 'triangle'], // E4
          [493.88, 0.65, 0.020, 'sine'],     // B4
        ];
        layers.forEach(([freq, lag, vol, type]) => {
          scheduleTone(filt, now + lag, freq, 4.2 - lag, vol, type, 0.24);
        });
      } catch (_) {}
    },
    audioState() {
      return {
        enabled,
        running: !!(audio && audio.state === 'running'),
        space: desiredSceneKey,
        activeSpace: activeSceneKey,
        docId: curAudioDoc,
        offsetIdx: curAudioOffset,
        radioLocked: curRadioLocked,
        activeSources: audioSources.size,
        roomCount: (activeRoom ? 1 : 0) + fadingRooms.length,
      };
    },
    radioCue(freq, isLocked) {
      if (!enabled || !audio || audio.state !== 'running' || !masterMix) return;
      const now = audio.currentTime;
      try {
        if (isLocked) {
          chime(329.63, 0, 0.026);
          chime(493.88, 0.09, 0.020);
          return;
        }
        if (!radioNoiseBuf) return;
        const src = audio.createBufferSource();
        src.buffer = radioNoiseBuf;
        const flt = audio.createBiquadFilter();
        flt.type = 'bandpass';
        const dist = Math.min(1, Math.abs(freq - 1081.4) / 2.2);
        flt.frequency.value = 680 + dist * 920;
        flt.Q.value = 1.8;
        const g = audio.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.014 * (0.45 + dist * 0.55), now + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.068);
        src.connect(flt); flt.connect(g); g.connect(masterMix);
        trackSource(src);
        src.start(now, Math.random() * 0.8, 0.072);
      } catch (_) {}
    },
    // Read-only diagnostics for automated hit-test, sanctuary & overlap audits
    debugSnapshot() {
      return {
        mode,
        tau,
        camX,
        camY,
        camZ,
        heroStrength: lastHeroStrength,
        hoveredId,
        nebulaHovered,
        drawnCloudCount: lastDrawnCloudCount,
        goldEye: lastGoldEye.active ? { x: lastGoldEye.x, y: lastGoldEye.y } : null,
        nebulaCenter: {
          cx: Math.round(lastSanctuary.cx * 10) / 10,
          cy: Math.round(lastSanctuary.cy * 10) / 10,
          rx: Math.round(Math.max(48, lastSpan * 0.17) * 10) / 10,
          ry: Math.round(Math.max(66, lastSpan * 0.25) * 10) / 10,
        },
        prologue: this.prologueState(),
        secretUnlocked,
        readingSleepReady,
        sanctuary: { ...lastSanctuary },
        whisperRect: lastWhisperRect ? { ...lastWhisperRect } : null,
        nodes: lastProjList.map(p => ({
          id: p.node.id,
          title: p.node.displayTitle,
          group: p.node.group,
          sx: Math.round(p.sx * 10) / 10,
          sy: Math.round(p.sy * 10) / 10,
          vis: Math.round(p.vis * 1000) / 1000,
          inSanc: !!p.inSanc,
          showLabel: !!p.showLabel,
          labelRect: p.labelRect ? {
            x0: Math.round(p.labelRect.x0 * 10) / 10,
            y0: Math.round(p.labelRect.y0 * 10) / 10,
            x1: Math.round(p.labelRect.x1 * 10) / 10,
            y1: Math.round(p.labelRect.y1 * 10) / 10,
          } : null,
        })),
      };
    },
  };
})();
