/* Unified 4D Memory Astrolabe Canvas Engine (x, y, z + time phase tau).
 * - Single global Canvas2D + single requestAnimationFrame loop (zero dual-canvas seams)
 * - Activates ALL 3 point clouds in #stardata (Aido portrait <-> Dream window <-> Long letter)
 * - Native Canvas semantic resonance threads (desktop & mobile)
 * - XK-31017 white-seam dual-gravity horizon drift
 * - 200-letter curved dust stream arc & 5 darkroom vertical light-slits
 * - GPU-transformed anti-collision DOM projection layer (zero layout thrash)
 * - Adaptive particle budget, light/dark paper atmosphere, reduced-motion & Toy safe
 */
window.Aido = (function () {
  'use strict';
  const el = id => document.getElementById(id);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.documentElement;
  const body = document.body;
  const canvas = el('worldCanvas');
  const ctx = canvas ? canvas.getContext('2d', { alpha: true }) : null;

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
  let raf = 0, lastTs = 0, t = 0;
  let frameMsEma = 16.6, qualityScale = 1.0;
  let still = reduced.matches, suspended = false, lightMode = false;
  let mode = 'atlas'; // 'atlas' | 'reading' | 'index' | 'timeline'
  let gravityForced = false;
  let userHasMoved = false;

  try {
    if (!still) still = localStorage.getItem('aido.still') === 'yes';
  } catch (_) {}

  // 4D Camera state & smoothed targets
  let camX = 0, camY = 0, camZ = 0, tau = 0.06;
  let tgtX = 0, tgtY = 0, tgtZ = 0, tgtTau = 0.06;
  let velX = 0, velY = 0; // inertial pan velocity
  let savedCam = { x: 0, y: 0, z: 0.42, tau: 0.14 };

  // Ambient reading tint state
  let ambientDim = 1, tgtAmbientDim = 1;
  let docHue = 222, tgtDocHue = 222;
  let docHume = 0.5, tgtDocHume = 0.5;
  let docTauHint = 0.06;
  let docArchetype = '';

  // Pointer, hold-to-gather, gaze, ripple & echo
  let px = 0, py = 0, aimX = 0, aimY = 0;
  let mouseX = -1e4, mouseY = -1e4, lastMx = -1e4, lastMy = -1e4;
  let pressed = false, pressId = -1, holdTimer = 0, skipTap = false;
  let gazeGather = false, gazeTimer = 0;
  let holdX = 0, holdY = 0, holdVis = 0;
  let gather = 0.34, gatherVel = 0;
  let rippleTime = -10, rippleX = 0, rippleY = 0;
  let echoTime = -10, echoX = 0, echoY = 0, echoTimer = 0;
  let warpPulse = null; // { x1,y1,x2,y2,t0,dur }

  // World data & interactive state
  let nodes = [];
  let nodeById = new Map();
  let linksList = []; // unique undirected edges [{a,b,core}]
  let epochs = [];
  let letters = [];
  let readSet = new Set();
  let searchFilter = null; // Set<string> | null
  let hoveredId = '';
  let activeId = '';
  let focusedDomId = '';
  let hoveredDustIdx = -1;
  let atlasNodesEl = el('atlasNodes');
  let dustEchoEl = el('dustEcho');
  let dustEchoNum = el('dustEchoNum');
  let dustEchoLine = el('dustEchoLine');
  let whiteSeamEl = el('whiteSeamLine');
  let heroOverlayEl = el('heroOverlay');
  let worldWhisperEl = el('worldWhisper');
  let worldHintEl = el('worldHint');
  let echoEls = {};
  let echoLastOp = {};

  // Callbacks to reader.js
  const cb = {
    selectNode: null,
    phaseChange: null,
    gesture: null,
    dustLetter: null,
  };

  // Optional Web Audio pentatonic chimes (off by default)
  let audio = null, bus = null, audible = false;
  function chime(note, lag = 0, strength = 0.075) {
    if (!audible || !audio || audio.state !== 'running') return;
    const now = audio.currentTime + lag;
    for (const partial of [1, 2, 3.003]) {
      const osc = audio.createOscillator(), g = audio.createGain();
      const vol = strength / (partial * partial);
      osc.frequency.value = note * partial;
      g.gain.setValueAtTime(0.00001, now);
      g.gain.exponentialRampToValueAtTime(vol, now + 0.05);
      g.gain.exponentialRampToValueAtTime(0.00001, now + 3.1 / partial);
      osc.connect(g);
      g.connect(bus);
      osc.start(now);
      osc.stop(now + 3.3);
    }
  }
  function silence() {
    audible = false;
    if (audio && audio.state === 'running') audio.suspend().catch(() => {});
    const btn = el('song');
    if (btn) {
      btn.setAttribute('aria-pressed', 'false');
      btn.setAttribute('aria-label', '开启星光音效');
    }
  }
  const songBtn = el('song');
  if (songBtn) {
    if (!window.AudioContext && !window.webkitAudioContext) songBtn.hidden = true;
    songBtn.addEventListener('click', async () => {
      if (audible) { silence(); return; }
      try {
        if (!audio) {
          const Synth = window.AudioContext || window.webkitAudioContext;
          audio = new Synth();
          bus = audio.createGain();
          bus.gain.value = 0.48;
          bus.connect(audio.destination);
        }
        await audio.resume();
        audible = true;
        songBtn.setAttribute('aria-pressed', 'true');
        songBtn.setAttribute('aria-label', '关闭星光音效');
        [293.66, 440, 587.33, 659.26].forEach((f, i) => chime(f, i * 0.14, 0.062));
      } catch (_) {
        silence();
        songBtn.hidden = true;
      }
    });
  }

  // Soft radial light sprites (dark cosmos vs light collector parchment ink)
  function glowDisk(rgb, soft) {
    const s = document.createElement('canvas');
    s.width = s.height = 48;
    const g = s.getContext('2d');
    const grad = g.createRadialGradient(24, 24, 0, 24, 24, 24);
    const stops = soft
      ? [[0, 0.85], [0.16, 0.62], [0.35, 0.22], [0.65, 0.06], [1, 0]]
      : [[0, 1], [0.12, 0.96], [0.22, 0.72], [0.35, 0.24], [0.58, 0.07], [1, 0]];
    for (const [r, a] of stops) grad.addColorStop(r, 'rgba(' + rgb + ',' + a + ')');
    g.fillStyle = grad;
    g.fillRect(0, 0, 48, 48);
    return s;
  }
  const darkSprites = [
    '232,240,255', // 0: crisp starlight white
    '146,202,255', // 1: moonlight blue
    '246,184,222', // 2: petal rose
    '255,112,170', // 3: rose iris
    '255,208,128', // 4: amber gold iris
  ].map(c => glowDisk(c, false));
  const lightSprites = [
    '54,64,92',    // 0: slate ink
    '48,96,136',   // 1: prussian blue
    '152,72,110',  // 2: muted rose
    '158,64,104',  // 3: deep rose
    '154,110,46',  // 4: antique gold
  ].map(c => glowDisk(c, true));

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
      items.push({
        u, v,
        glow: raw[j + 2] / 99,
        tint: raw[j + 3],
        ang: Math.atan2(v, u),
        origIdx: i,
      });
    }
    // Lock iris/core indices 0..53 on portrait; sort rest by angle so morph swirls harmoniously
    if (idx === 0) {
      const tail = items.slice(54).sort((a, b) => a.ang - b.ang);
      return items.slice(0, 54).concat(tail);
    }
    return items.sort((a, b) => a.ang - b.ang);
  }

  let clouds = [[], [], []];
  let totalPoints = 0;
  let particles = [];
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
        size: tier === 1 ? (2.4 + rand() * 2.0 + sparkle * 4.2) : (1.9 + rand() * 2.2 + sparkle * 5.2),
        power: tier === 1 ? (0.48 + 0.34 * rand() + sparkle * 0.35) : (0.28 + 0.32 * rand() + sparkle * 0.45),
      });
    }
  })();

  // Deep-field 3D parallax stars
  for (let i = 0; i < 320; i++) {
    const b = rand() ** 6;
    bgStars.push({
      x: (rand() - 0.5) * 2.8,
      y: (rand() - 0.5) * 2.0,
      z: 0.15 + rand() * 1.15,
      size: 1.5 + rand() * 2.4 + b * 4.8,
      alpha: 0.16 + rand() * 0.36 + b * 0.42,
      phase: rand() * TAU,
      tint: rand() < 0.3 ? 1 : rand() < 0.15 ? 2 : rand() < 0.08 ? 4 : 0,
    });
  }

  // Drifting ambient cosmic motes (respond to dual-gravity white seam!)
  for (let i = 0; i < 120; i++) {
    ambientMotes.push({
      x: rand(),
      y: rand(),
      r: 1.4 + rand() * 2.4 + (rand() ** 5) * 3.0,
      a: 0.12 + rand() * 0.28,
      vx: (rand() - 0.5) * 0.004,
      vy: -0.0022 - rand() * 0.0055,
      phase: rand() * TAU,
      depth: 0.2 + rand() * 0.8,
      tint: rand() < 0.28 ? 1 : rand() < 0.16 ? 2 : rand() < 0.12 ? 4 : 0,
    });
  }

  // 200-letter shimmering dust arc coordinates (u in [0,1])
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
    const rounded = op < 0.01 ? 0 : Math.round(op * 100) / 100;
    if (echoLastOp[name] !== rounded) {
      node.style.opacity = String(rounded);
      echoLastOp[name] = rounded;
    }
    if (rounded > 0) {
      node.style.transform = 'translate3d(' + tx.toFixed(1) + 'px,' + ty.toFixed(1) + 'px,0) scale(' + scale.toFixed(3) + ')';
    }
  }

  function size() {
    if (!canvas || !ctx) return;
    w = Math.max(1, window.innerWidth);
    h = Math.max(1, window.innerHeight);
    small = w <= 760 || w < h * 0.85;
    dpr = Math.min(window.devicePixelRatio || 1, small ? 1.5 : 1.75);
    canvas.width = Math.ceil(w * dpr);
    canvas.height = Math.ceil(h * dpr);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function stamp(x, y, diameter, alpha, tint) {
    if (alpha <= 0.006 || x < -diameter || x > w + diameter || y < -diameter || y > h + diameter) return;
    const spr = lightMode ? lightSprites[tint] : darkSprites[tint];
    const r = diameter * 0.5;
    ctx.globalAlpha = alpha > 1 ? 1 : alpha;
    ctx.drawImage(spr, x - r, y - r, diameter, diameter);
  }

  // Atmospheric RGB palettes along 4D time phase tau
  function atmosphereRGB(curTau) {
    if (lightMode) {
      // Collector warm ivory parchment subtly shifting with epoch
      const seam = clamp(1 - Math.abs(curTau - 0.72) / 0.16, 0, 1);
      const r = Math.round(mix(243, 236, seam));
      const g = Math.round(mix(238, 241, seam));
      const b = Math.round(mix(226, 244, seam));
      return { bg: [r, g, b], n1: [110, 140, 178], n2: [188, 138, 144] };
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
      // 2089 Eclipse Abyss — quiet hushed obsidian
      const k = (curTau - 0.36) / 0.14;
      const dip = Math.sin(k * Math.PI);
      return {
        bg: [Math.round(mix(7, 4, dip)), Math.round(mix(9, 5, dip)), Math.round(mix(24, 14, dip))],
        n1: [76, 98, 156],
        n2: [168, 128, 118],
      };
    }
    if (curTau < 0.80) {
      // Deep voyage -> 31017 White Seam (cool silver-cyan above, rose-gold below)
      const k = (curTau - 0.50) / 0.30;
      const seam = Math.sin(clamp((curTau - 0.58) / 0.24, 0, 1) * Math.PI);
      return {
        bg: [Math.round(mix(5, 8, seam)), Math.round(mix(8, 14, seam)), Math.round(mix(22, 32, seam))],
        n1: [Math.round(mix(82, 124, k)), Math.round(mix(142, 198, seam)), Math.round(mix(222, 248, seam))],
        n2: [Math.round(mix(194, 226, seam)), Math.round(mix(152, 168, k)), Math.round(mix(162, 198, seam))],
      };
    }
    if (curTau < 0.90) {
      // 40353 Homecoming Dawn
      const k = (curTau - 0.80) / 0.10;
      return {
        bg: [Math.round(mix(8, 11, k)), Math.round(mix(11, 10, k)), Math.round(mix(24, 24, k))],
        n1: [Math.round(mix(110, 186, k)), Math.round(mix(168, 142, k)), Math.round(mix(232, 178, k))],
        n2: [Math.round(mix(228, 240, k)), Math.round(mix(188, 196, k)), Math.round(mix(150, 142, k))],
      };
    }
    // Time-Outside Elsewhere darkroom void
    return { bg: [6, 5, 14], n1: [112, 92, 148], n2: [204, 154, 108] };
  }

  function worldScale() {
    return Math.min(w, h * 1.18) * 0.56;
  }

  function projectNode(node, zoom, unit) {
    const depthK = 0.84 + node.wz * 0.34;
    const sx = w * 0.5 + (node.wx - camX) * unit * zoom * depthK + px * (16 * node.wz - 6);
    const sy = h * 0.48 + (node.wy - camY) * unit * zoom * depthK + py * (12 * node.wz - 4);
    return { sx, sy, depthK };
  }

  function dustPointAt(u) {
    const p0x = w * 0.12, p0y = h * 0.62;
    const p1x = w * 0.50, p1y = h * 0.74;
    const p2x = w * 0.88, p2y = h * 0.42;
    const inv = 1 - u;
    return {
      x: inv * inv * p0x + 2 * inv * u * p1x + u * u * p2x,
      y: inv * inv * p0y + 2 * inv * u * p1y + u * u * p2y,
    };
  }

  function findFocusNode(id) {
    return id ? nodeById.get(id) : null;
  }

  // Paint frame
  function paint() {
    if (!ctx || !w || !h) return;

    const atAtlas = mode === 'atlas';
    const seamVis = gravityForced
      ? 0.85
      : (atAtlas ? clamp(1 - Math.abs(tau - 0.72) / 0.14, 0, 1) * smoothstep(0.14, 0.34, camZ) : 0);
    const inAbyss = atAtlas ? clamp(1 - Math.abs(tau - 0.43) / 0.11, 0, 1) : 0;
    const speedScale = 1 - inAbyss * 0.68;
    const pal = atmosphereRGB(tau);
    const dim = ambientDim;

    // 1. Seamless base sky gradient + atmospheric nebulae
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = `rgb(${pal.bg[0]},${pal.bg[1]},${pal.bg[2]})`;
    ctx.fillRect(0, 0, w, h);

    const n1x = w * (0.28 + 0.08 * Math.sin(t * 0.09 + tau * 4.2) - camX * 0.12);
    const n1y = h * (0.30 + 0.07 * Math.cos(t * 0.08 + tau * 3.1) - camY * 0.12);
    const g1 = ctx.createRadialGradient(n1x, n1y, 0, n1x, n1y, Math.max(w, h) * 0.64);
    const nebA = (lightMode ? 0.075 : 0.13) * (1 - inAbyss * 0.5) * mix(0.55, 1, dim);
    g1.addColorStop(0, `rgba(${pal.n1[0]},${pal.n1[1]},${pal.n1[2]},${nebA.toFixed(3)})`);
    g1.addColorStop(1, `rgba(${pal.bg[0]},${pal.bg[1]},${pal.bg[2]},0)`);
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, w, h);

    const n2x = w * (0.74 + 0.07 * Math.cos(t * 0.07 - tau * 3.6) - camX * 0.1);
    const n2y = h * (0.64 + 0.06 * Math.sin(t * 0.1 + tau * 2.5) - camY * 0.1);
    const g2 = ctx.createRadialGradient(n2x, n2y, 0, n2x, n2y, Math.max(w, h) * 0.58);
    g2.addColorStop(0, `rgba(${pal.n2[0]},${pal.n2[1]},${pal.n2[2]},${(nebA * 0.72).toFixed(3)})`);
    g2.addColorStop(1, `rgba(${pal.bg[0]},${pal.bg[1]},${pal.bg[2]},0)`);
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, w, h);

    // Subtle reading-mode ambient hue aura tinted to active artifact
    if (!atAtlas && !lightMode) {
      const ra = ctx.createRadialGradient(w * 0.5, h * 0.42, 0, w * 0.5, h * 0.42, Math.max(w, h) * 0.72);
      ra.addColorStop(0, `hsla(${Math.round(docHue)}, 42%, 30%, 0.11)`);
      ra.addColorStop(1, 'rgba(5,7,20,0)');
      ctx.fillStyle = ra;
      ctx.fillRect(0, 0, w, h);
    }

    // 5 faint vertical light-slits when drifting into "Elsewhere" (tau > 0.85)
    const elseVis = atAtlas ? smoothstep(0.84, 0.94, tau) * smoothstep(0.14, 0.36, camZ) : 0;
    if (elseVis > 0.01 && !lightMode) {
      for (let i = 0; i < 5; i++) {
        const sx = w * (0.16 + i * 0.17) - camX * w * 0.18;
        const grad = ctx.createLinearGradient(sx, h * 0.12, sx, h * 0.88);
        grad.addColorStop(0, 'rgba(231,199,140,0)');
        grad.addColorStop(0.5, `rgba(255,232,188,${(elseVis * 0.08).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(231,199,140,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(sx - 18, h * 0.12, 36, h * 0.76);
        ctx.fillStyle = `rgba(255,244,218,${(elseVis * 0.28).toFixed(3)})`;
        ctx.fillRect(sx - 0.5, h * 0.18, 1, h * 0.64);
      }
    }

    // Core 12-star subtle astrolabe rings (visible in atlas when near z >= 0.16)
    const zoom = mix(0.68, 2.2, clamp(camZ, 0, 1.15) ** 1.04);
    const unit = worldScale();
    const coreRingAlpha = atAtlas ? smoothstep(0.12, 0.36, camZ) * (lightMode ? 0.16 : 0.12) * dim : 0;
    if (coreRingAlpha > 0.01) {
      const cx = w * 0.5 - camX * unit * zoom * 0.96;
      const cy = h * 0.48 - camY * unit * zoom * 0.96;
      const rMain = 0.34 * unit * zoom;
      ctx.strokeStyle = lightMode
        ? `rgba(154,110,46,${coreRingAlpha.toFixed(3)})`
        : `rgba(231,199,140,${coreRingAlpha.toFixed(3)})`;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.arc(cx, cy, rMain, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = coreRingAlpha * 0.55;
      ctx.setLineDash([2, 8]);
      ctx.beginPath();
      ctx.arc(cx, cy, rMain * 1.48, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }

    // Composite mode for stars
    ctx.globalCompositeOperation = lightMode ? 'source-over' : 'lighter';

    // 2. Deep-field 3D parallax stars
    const bgCount = Math.round(bgStars.length * qualityScale);
    for (let i = 0; i < bgCount; i++) {
      const s = bgStars[i];
      const scaleZ = 0.45 + s.z * 0.55 * mix(0.85, 1.25, camZ);
      const sx = ((w * 0.5 + (s.x - camX * s.z * 0.36) * w * 0.52 * scaleZ + px * 16 * s.z) % w + w) % w;
      const sy = ((h * 0.5 + (s.y - camY * s.z * 0.36) * h * 0.56 * scaleZ + py * 12 * s.z) % h + h) % h;
      const tw = still ? 0.9 : (0.72 + 0.28 * Math.sin(t * 0.68 + s.phase));
      stamp(sx, sy, s.size * (atAtlas ? 1 : 0.85), s.alpha * tw * dim * (lightMode ? 0.42 : 1), s.tint);
    }

    // 3. Ambient cosmic motes (reverse gravity above/below XK-31017 white seam!)
    const dualGrav = seamVis > 0.25;
    const moteCount = Math.round(ambientMotes.length * qualityScale);
    for (let i = 0; i < moteCount; i++) {
      const m = ambientMotes[i];
      const dirY = dualGrav ? (m.y < 0.5 ? -1 : 1) * Math.abs(m.vy) * 1.55 : m.vy;
      let mx = (((m.x + t * m.vx * speedScale - camX * 0.08 * m.depth) % 1) + 1) % 1 * w;
      let my = (((m.y + t * dirY * speedScale - camY * 0.08 * m.depth) % 1) + 1) % 1 * h;
      if (!still && mouseX >= 0 && atAtlas) {
        const dx = mx - mouseX, dy = my - mouseY, d2 = dx * dx + dy * dy;
        if (d2 < 22000 && d2 > 1) {
          const push = (1 - d2 / 22000) * 16 * m.depth;
          const d = Math.sqrt(d2);
          mx += (dx / d) * push;
          my += (dy / d) * push;
        }
      }
      const tw = still ? 0.85 : (0.65 + 0.35 * Math.sin(t * (0.7 + m.depth * 0.5) + m.phase));
      stamp(mx, my, m.r * (lightMode ? 1.5 : 2.1), m.a * tw * dim * (lightMode ? 0.36 : 0.9), m.tint);
    }

    // 4. All 3 morphing 4,000-pt clouds from stars.json (portrait <-> window <-> letter)
    if (totalPoints > 0) {
      let cA = 0, cB = 0, morph = 0;
      if (atAtlas) {
        if (camZ < 0.16 || tau < 0.20) {
          cA = 0; cB = 0; morph = 0;
        } else if (tau < 0.34) {
          cA = 0; cB = 1; morph = smoothstep(0.20, 0.34, tau);
        } else if (tau < 0.44) {
          cA = 1; cB = 1; morph = 0;
        } else if (tau < 0.58) {
          cA = 1; cB = 2; morph = smoothstep(0.44, 0.58, tau);
        } else if (tau < 0.72) {
          cA = 2; cB = 2; morph = 0;
        } else if (tau < 0.86) {
          cA = 2; cB = 0; morph = smoothstep(0.72, 0.86, tau);
        } else {
          cA = 0; cB = 0; morph = 0;
        }
        // Hovering landmark stories gently recalls their corresponding constellation shape
        if (hoveredId === 'window' || hoveredId === 'doors') { cA = 1; cB = 1; morph = 0; }
        else if (hoveredId === 'letters' || hoveredId === 'pocket') { cA = 2; cB = 2; morph = 0; }
      }

      const heroStrength = atAtlas ? mix(1.0, 0.28, smoothstep(0.10, 0.38, camZ)) : (lightMode ? 0.05 : 0.09);
      const count = Math.round(totalPoints * (small ? 0.72 : 1) * qualityScale);
      const g = still ? 0.84 : gather;
      const breathe = 0.5 + 0.5 * Math.sin(t * 0.52 - 0.8);
      const span = small
        ? Math.min(w * 1.18, h * 0.78) * mix(1, 1.38, smoothstep(0.1, 0.5, camZ))
        : Math.min(1080, Math.min(w * 0.78, h * 1.04)) * mix(1, 1.32, smoothstep(0.1, 0.5, camZ));
      const baseCx = w * 0.5 + px * 7 - camX * (atAtlas ? 160 : 40);
      const baseCy = h * (small ? 0.41 : 0.43) + py * 5 + (still ? 0 : Math.sin(t * 0.72) * 3) - camY * (atAtlas ? 110 : 30);
      const curl = (1 - g) * (0.14 + 0.08 * breathe) * Math.sin(t * 0.4);
      const cos = Math.cos(curl), sin = Math.sin(curl);
      const ridge1 = span * (t - rippleTime) * 0.58;
      const ridge2 = span * (t - echoTime) * 0.46;
      const density = clamp(0.62 + span / 1550, 0.62, 1.12);
      const arrA = clouds[cA], arrB = clouds[cB];

      for (let i = 0; i < count; i++) {
        const p = particles[i];
        const a = arrA[i], b = arrB[i];
        const u = morph ? mix(a.u, b.u, morph) : a.u;
        const v = morph ? mix(a.v, b.v, morph) : a.v;
        const glow = morph ? mix(a.glow, b.glow, morph) : a.glow;
        const tint = morph > 0.5 ? b.tint : a.tint;

        let baseSpread;
        if (p.isCore && cA === 0 && morph < 0.25) baseSpread = 0;
        else if (p.isIris && cA === 0 && morph < 0.25) baseSpread = (1 - g) * 0.003;
        else if (p.tier === 1) baseSpread = mix(0.011 + 0.004 * breathe, 0.0008, g);
        else if (p.tier === 2) baseSpread = mix(0.038 + 0.014 * breathe, 0.003, g);
        else baseSpread = mix(0.086 + 0.024 * breathe, 0.015, g);

        if (atAtlas && camZ > 0.16) baseSpread += smoothstep(0.16, 0.58, camZ) * 0.11;

        const phi = p.phase + t * p.speed;
        const wave = Math.sin(phi), orbit = Math.cos(phi);
        const parallax = (p.isIris ? 4 : 11) * (p.depth - 0.5);
        const wobble = span * (p.tier <= 1 ? 0.0014 : 0.0042) * (1 - 0.85 * g);

        let x = baseCx + span * (u + baseSpread * (p.dx * cos - p.dy * sin)) + (still ? 0 : wave * wobble) + px * parallax;
        let y = baseCy + span * (v + baseSpread * (p.dy * cos + p.dx * sin)) + (still ? 0 : orbit * wobble) + py * parallax;

        if (!still && mouseX >= 0 && atAtlas) {
          const dx = x - mouseX, dy = y - mouseY, d2 = dx * dx + dy * dy;
          const push = (p.tier <= 1 ? 0.18 : 0.44) * (1 - g * 0.9) * Math.max(0, 1 - d2 / 9200) ** 2;
          x += dx * push;
          y += dy * push;
        }

        let ring = 0;
        if (!still && ridge1 >= 0 && ridge1 < span * 0.95) {
          const dx = x - rippleX, dy = y - rippleY, d = Math.sqrt(dx * dx + dy * dy);
          const r1 = Math.max(0, 1 - Math.abs(d - ridge1) / (span * 0.095)) ** 2 * (1 - ridge1 / (span * 0.95));
          ring += r1;
          const push = r1 * span * 0.025 / (d + 1);
          x += dx * push;
          y += dy * push;
        }
        if (!still && ridge2 >= 0 && ridge2 < span * 0.68) {
          const dx = x - echoX, dy = y - echoY, d = Math.sqrt(dx * dx + dy * dy);
          const r2 = Math.max(0, 1 - Math.abs(d - ridge2) / (span * 0.08)) ** 2 * (1 - ridge2 / (span * 0.68)) * 0.72;
          ring += r2;
          const push = r2 * span * 0.015 / (d + 1);
          x += dx * push;
          y += dy * push;
        }

        const twinkle = still ? 0.94 : (0.82 + 0.14 * wave + 0.06 * Math.sin(p.phase * 4.5 + t * 1.6));
        const tierBoost = p.tier === 1 ? mix(1.16, 1.38, g) : (p.tier === 2 ? mix(0.66, 1.0, g) : mix(0.42, 0.56, g));
        let intensity = (0.3 + 0.88 * glow) * p.power * twinkle * tierBoost;
        if (p.isCore && cA === 0 && morph < 0.25) intensity = 1.0;
        else if (p.isIris && cA === 0 && morph < 0.25) intensity = mix(intensity, 0.9, 0.5);
        intensity = (intensity + 0.45 * ring) * heroStrength * (lightMode ? 0.48 : 1);

        const baseSize = p.isCore && cA === 0 && morph < 0.25 ? 16 : (p.isIris ? 4.4 + p.size * 0.3 : p.size * (0.78 + 0.42 * glow));
        const diameter = baseSize * density * (1 + ring * 0.82);

        if (p.isCore && cA === 0 && morph < 0.25) {
          stamp(x, y, diameter * 4.2, intensity * 0.19, tint);
        }
        stamp(x, y, diameter, intensity, tint);
      }
    }

    // 5. Shimmering 200-letter curved dust stream arc (tau ~ 0.34..0.88)
    const dustVis = atAtlas ? smoothstep(0.32, 0.45, tau) * (1 - smoothstep(0.84, 0.93, tau)) * smoothstep(0.14, 0.34, camZ) : 0;
    if (dustVis > 0.02) {
      for (let i = 0; i < dustArcPts.length; i++) {
        const dp = dustArcPts[i];
        const pt = dustPointAt(dp.u);
        const y = pt.y + (dp.jitter + Math.sin(t * 0.6 + dp.phase) * 0.004) * h;
        const isHi = i === hoveredDustIdx;
        stamp(pt.x, y, dp.r * (isHi ? 6.5 : 2.5), (isHi ? 1.0 : 0.44) * dustVis * (lightMode ? 0.5 : 1), isHi ? 4 : dp.tint);
      }
    }

    // 6. Compute projected 62-node 4D positions & phase visibility
    const projMap = new Map();
    const entryFade = smoothstep(0.0, 0.26, camZ);
    const activeFocus = atAtlas ? (hoveredId || focusedDomId) : '';
    const focusNode = findFocusNode(activeFocus);
    const focusLinks = focusNode ? new Set(focusNode.links || []) : null;

    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const pr = projectNode(n, zoom, unit);
      const dTau = Math.abs(n.tau - tau);
      let phaseVis = 1 - smoothstep(0.09, 0.34, dTau);
      if (n.group === 'core') phaseVis = Math.max(0.46, phaseVis);
      else phaseVis = Math.max(0.17, phaseVis);

      // Entry view shows quiet inviting constellations in outer ring while keeping Aido portrait majestic
      let vis = atAtlas ? mix(n.group === 'core' ? 0.34 : 0.22, phaseVis, entryFade) : 0.08;
      const isSrc = n.id === activeFocus;
      const isLinked = focusLinks && focusLinks.has(n.id);
      const isHit = !searchFilter || searchFilter.has(n.id);

      if (atAtlas) {
        if (searchFilter) {
          vis = isHit ? 1.0 : 0.07;
        } else if (activeFocus) {
          vis = (isSrc || isLinked) ? 1.0 : vis * 0.42;
        }
      } else {
        vis = 0.08;
      }

      projMap.set(n.id, { sx: pr.sx, sy: pr.sy, depthK: pr.depthK, vis, isSrc, isLinked, isHit, node: n });
    }

    // 7. Native Canvas Semantic Resonance Threads (ALWAYS active on desktop & mobile!)
    ctx.globalCompositeOperation = lightMode ? 'source-over' : 'lighter';
    const baseLineAlpha = atAtlas ? (lightMode ? 0.08 : 0.075) * mix(0.35, 1, entryFade) * dim : (lightMode ? 0.03 : 0.035);
    for (let i = 0; i < linksList.length; i++) {
      const e = linksList[i];
      const pa = projMap.get(e.a), pb = projMap.get(e.b);
      if (!pa || !pb) continue;
      const touchesFocus = atAtlas && activeFocus && (e.a === activeFocus || e.b === activeFocus);
      const bothMatch = atAtlas && searchFilter && pa.isHit && pb.isHit;
      let aLine = baseLineAlpha;
      if (touchesFocus) aLine = lightMode ? 0.56 : 0.62;
      else if (bothMatch) aLine = lightMode ? 0.36 : 0.4;
      else if (atAtlas && searchFilter) aLine = 0.015;
      else aLine *= Math.min(pa.vis, pb.vis) * (atAtlas ? 1.45 : 1.0);
      if (!atAtlas) aLine = Math.min(aLine, 0.055);
      if (aLine < 0.012) continue;

      const mx = (pa.sx + pb.sx) * 0.5;
      const my = (pa.sy + pb.sy) * 0.5 - Math.hypot(pb.sx - pa.sx, pb.sy - pa.sy) * 0.14;

      ctx.strokeStyle = touchesFocus
        ? (lightMode ? `rgba(154,110,46,${aLine.toFixed(3)})` : `rgba(242,208,140,${aLine.toFixed(3)})`)
        : (e.core
          ? (lightMode ? `rgba(158,64,104,${(aLine * 1.2).toFixed(3)})` : `rgba(242,183,218,${(aLine * 1.25).toFixed(3)})`)
          : (lightMode ? `rgba(48,96,136,${aLine.toFixed(3)})` : `rgba(159,209,250,${aLine.toFixed(3)})`));
      ctx.lineWidth = touchesFocus ? 1.25 : 0.7;
      ctx.beginPath();
      ctx.moveTo(pa.sx, pa.sy);
      ctx.quadraticCurveTo(mx, my, pb.sx, pb.sy);
      ctx.stroke();

      // Traveling luminous spark along active resonance threads (atlas mode only!)
      if (atAtlas && touchesFocus && !still && !lightMode) {
        const u = (t * 0.38 + i * 0.21) % 1;
        const inv = 1 - u;
        const sx = inv * inv * pa.sx + 2 * inv * u * mx + u * u * pb.sx;
        const sy = inv * inv * pa.sy + 2 * inv * u * my + u * u * pb.sy;
        stamp(sx, sy, 9.5, 0.92, 4);
      }
    }

    // 8. Warp pulse arc when jumping between memories via .resonance-threads
    if (warpPulse && !still) {
      const p = (t - warpPulse.t0) / warpPulse.dur;
      if (p >= 0 && p <= 1) {
        const mx = (warpPulse.x1 + warpPulse.x2) * 0.5;
        const my = (warpPulse.y1 + warpPulse.y2) * 0.5 - 60;
        const inv = 1 - p;
        const sx = inv * inv * warpPulse.x1 + 2 * inv * p * mx + p * p * warpPulse.x2;
        const sy = inv * inv * warpPulse.y1 + 2 * inv * p * my + p * p * warpPulse.y2;
        stamp(sx, sy, 26, Math.sin(p * Math.PI) * 0.95, 4);
      } else if (p > 1) {
        warpPulse = null;
      }
    }

    // 9. Draw luminous star cores for all 62 works
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const p = projMap.get(n.id);
      if (!p) continue;
      const isRead = readSet.has(n.id);
      const tint = p.isSrc ? 4 : n.group === 'core' ? 2 : n.group === 'else' ? 4 : isRead ? 4 : 1;
      const size = (n.group === 'core' ? 15 : n.tier === 'primary' ? 13 : 9.5) * mix(0.82, 1.28, p.vis) * (p.isSrc ? 1.45 : 1) * (atAtlas ? 1 : 0.65);
      const haloA = atAtlas ? p.vis * (p.isSrc ? 0.45 : 0.24) * (lightMode ? 0.4 : 1) : 0.04;
      const coreA = atAtlas ? p.vis * (lightMode ? 0.72 : 0.95) : 0.14;
      stamp(p.sx, p.sy, size * 2.2, haloA, tint);
      stamp(p.sx, p.sy, size, coreA, p.isSrc ? 0 : tint);
      if (isRead && atAtlas && p.vis > 0.25 && !lightMode) {
        ctx.strokeStyle = `rgba(231,199,140,${(p.vis * 0.34).toFixed(3)})`;
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, size * 0.65, 0, TAU);
        ctx.stroke();
      }
    }

    // 10. Shooting meteor occasionally in atlas dark sky
    if (!still && atAtlas && !lightMode && meteor) {
      const prog = (t - meteor.t0) / meteor.dur;
      if (prog >= 0 && prog <= 1) {
        const mx = meteor.x + meteor.vx * prog;
        const my = meteor.y + meteor.vy * prog;
        const alpha = Math.sin(prog * Math.PI) * 0.52;
        const grad = ctx.createLinearGradient(mx, my, mx - meteor.vx * 0.2, my - meteor.vy * 0.2);
        grad.addColorStop(0, `rgba(255,248,236,${alpha.toFixed(3)})`);
        grad.addColorStop(1, 'rgba(159,209,250,0)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(mx, my);
        ctx.lineTo(mx - meteor.vx * 0.2, my - meteor.vy * 0.2);
        ctx.stroke();
      } else if (prog > 1) {
        meteor = null;
      }
    }

    // 11. Subtle hold-to-gather ring
    if (!still && holdVis > 0.02 && atAtlas) {
      ctx.globalCompositeOperation = 'source-over';
      const r = mix(46, 18, gather);
      ctx.strokeStyle = lightMode
        ? `rgba(154,110,46,${(holdVis * 0.42).toFixed(3)})`
        : `rgba(238,204,255,${(holdVis * 0.38).toFixed(3)})`;
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.arc(holdX, holdY, r, 0, TAU);
      ctx.stroke();
    }

    ctx.globalAlpha = 1;

    // 12. Update feathered echo backdrop & overlay fades (no layout reads!)
    updateAtlasDOM(projMap, entryFade, seamVis, atAtlas);
  }

  function updateAtlasDOM(projMap, entryFade, seamVis, atAtlas) {
    if (heroOverlayEl) {
      const heroOp = atAtlas ? clamp(1 - entryFade * 1.45, 0, 1) : 0;
      heroOverlayEl.style.opacity = heroOp.toFixed(3);
      heroOverlayEl.style.transform = `translate3d(0,${(entryFade * -34).toFixed(1)}px,0)`;
      heroOverlayEl.style.pointerEvents = heroOp > 0.2 ? '' : 'none';
    }
    if (worldWhisperEl) {
      const wOp = atAtlas ? smoothstep(0.18, 0.36, camZ) * (1 - smoothstep(0.24, 0.34, tau)) : 0;
      worldWhisperEl.style.opacity = (wOp * 0.92).toFixed(3);
      worldWhisperEl.style.transform = `translate3d(0,${((1 - wOp) * 14).toFixed(1)}px,0)`;
    }
    if (whiteSeamEl) {
      whiteSeamEl.style.opacity = seamVis.toFixed(3);
      whiteSeamEl.style.transform = `translateY(-50%) scaleX(${mix(0.32, 1, seamVis).toFixed(3)})`;
    }

    // Cross-fading atmospheric artwork echoes matched to time phase tau
    const baseArt = atAtlas ? smoothstep(0.14, 0.36, camZ) : 0;
    setEcho('crescent', baseArt * clamp(1 - Math.abs(tau - 0.14) / 0.14, 0, 1) * 0.56, px * -18, py * -14, 1.0);
    setEcho('corridor', baseArt * clamp(1 - Math.abs(tau - 0.18) / 0.11, 0, 1) * 0.24, -camX * 42, -camY * 24, 1.04);
    setEcho('tailor', baseArt * clamp(1 - Math.abs(tau - 0.27) / 0.10, 0, 1) * 0.24, -camX * 42, -camY * 24, 1.04);
    setEcho('rain', baseArt * clamp(1 - Math.abs(tau - 0.36) / 0.10, 0, 1) * 0.24, -camX * 42, -camY * 24, 1.04);
    setEcho('seam', baseArt * clamp(1 - Math.abs(tau - 0.72) / 0.16, 0, 1) * 0.34, -camX * 30, -camY * 18, 1.03);
    setEcho('rooftop', baseArt * smoothstep(0.84, 0.96, tau) * 0.30, px * 12, py * 10, 1.02);

    // Update GPU-positioned anti-collision DOM star nodes
    if (!atlasNodesEl) return;
    if (!atAtlas) {
      atlasNodesEl.style.opacity = '0';
      atlasNodesEl.style.pointerEvents = 'none';
      return;
    }
    atlasNodesEl.style.opacity = '1';

    const maxLabels = small ? 6 : 14;
    const focusId = hoveredId || focusedDomId;
    const focusSet = focusId ? new Set(findFocusNode(focusId)?.links || []) : null;

    // Sort priority for collision-free label reveal
    const ranked = [];
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const p = projMap.get(n.id);
      if (!p) continue;
      if (p.sx < -40 || p.sx > w + 40 || p.sy < -40 || p.sy > h + 40) {
        n._inFrame = false;
        continue;
      }
      n._inFrame = true;
      const distCenter = Math.hypot((p.sx - w * 0.5) / w, (p.sy - h * 0.48) / h);
      let prio = p.vis * 2.0 - distCenter * 1.1;
      if (n.id === focusId) prio += 100;
      else if (searchFilter && p.isHit) prio += 30;
      else if (focusSet && focusSet.has(n.id)) prio += 18;
      else if (n.group === 'core') prio += 2.2;
      else if (n.tier === 'primary') prio += 1.2;
      ranked.push({ n, p, prio });
    }
    ranked.sort((a, b) => b.prio - a.prio);

    const occupied = [];
    let labelCount = 0;
    const padX = small ? 16 : 26;
    const padYTop = small ? 62 : 70;
    const padYBot = small ? 128 : 110;
    const maxLblW = small ? 178 : 240;

    for (let i = 0; i < ranked.length; i++) {
      const { n, p } = ranked[i];
      const mandatory = n.id === focusId || (searchFilter && p.isHit && labelCount < 14);
      const showLblAllowed = (camZ > 0.14 || mandatory) &&
        p.sy > padYTop && p.sy < h - padYBot && p.sx > padX && p.sx < w - padX &&
        (mandatory || (focusSet && focusSet.has(n.id) && labelCount < maxLabels + 6) || (labelCount < maxLabels && p.vis > 0.42));

      let showLabel = false;
      const lbl = n.displayTitle;
      const estW = Math.min(maxLblW, Math.max(54, lbl.length * (n.tier === 'primary' ? 15 : 13.5) + 22));
      const estHalf = estW * 0.5;
      const renderX = showLblAllowed ? clamp(p.sx, estHalf + padX, Math.max(estHalf + padX, w - estHalf - padX)) : p.sx;

      if (showLblAllowed) {
        const estH = lbl.length > (small ? 11 : 15) ? 54 : 38;
        const x0 = renderX - estHalf, x1 = renderX + estHalf;
        const y0 = p.sy - 12, y1 = p.sy + estH;
        let collides = false;
        if (n.id !== focusId) {
          for (let j = 0; j < occupied.length; j++) {
            const o = occupied[j];
            if (x0 < o[2] && x1 > o[0] && y0 < o[3] && y1 > o[1]) { collides = true; break; }
          }
        }
        if (!collides) {
          occupied.push([x0, y0, x1, y1]);
          showLabel = true;
          labelCount++;
        }
      }

      const dom = n._el;
      if (!dom) continue;
      const scale = clamp(0.84 + p.vis * 0.22 + (n.id === focusId ? 0.1 : 0), 0.72, 1.18);
      dom.style.transform = `translate3d(${renderX.toFixed(1)}px,${p.sy.toFixed(1)}px,0) translate(-50%,-10px) scale(${scale.toFixed(3)})`;
      dom.style.opacity = clamp(p.vis * (showLabel ? 1 : 0.85), 0, 1).toFixed(2);
      dom.classList.toggle('show-label', showLabel);
      dom.classList.toggle('show-meta', showLabel && (n.id === focusId || p.vis > 0.62 || n.group === 'core'));
      dom.classList.toggle('is-clickable', p.vis > 0.16 && !(searchFilter && !p.isHit));
      dom.classList.toggle('is-dimmed', !!searchFilter && !p.isHit);
      dom.classList.toggle('is-source', n.id === focusId);
      dom.classList.toggle('is-lit', n.id === focusId || !!(focusSet && focusSet.has(n.id)));
      dom.classList.toggle('is-seen', readSet.has(n.id));
    }

    // Hide offscreen nodes without layout thrash
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (!n._inFrame && n._el) {
        n._el.style.opacity = '0';
        n._el.classList.remove('is-clickable', 'show-label');
      }
    }
  }

  function syncCssVars() {
    root.style.setProperty('--tau', tau.toFixed(3));
    root.style.setProperty('--cam-depth', clamp(camZ, 0, 1.2).toFixed(3));
    root.style.setProperty('--node-hue', String(Math.round(docHue)));
    root.style.setProperty('--hume-ratio', docHume.toFixed(3));
  }

  function tick(ts) {
    raf = 0;
    if (suspended || document.hidden) return;
    const rawDt = !lastTs ? 16.6 : (ts - lastTs);
    lastTs = ts;
    const dt = Math.min(0.05, Math.max(0, rawDt / 1000));

    // Adaptive particle budget smoothing
    if (!still && rawDt > 4 && rawDt < 120) {
      frameMsEma = frameMsEma * 0.92 + rawDt * 0.08;
      if (frameMsEma > 30 && qualityScale > 0.52) qualityScale = Math.max(0.52, qualityScale - 0.04);
      else if (frameMsEma < 18.5 && qualityScale < 1.0) qualityScale = Math.min(1.0, qualityScale + 0.02);
    }

    if (!still) {
      t += dt;
      if (mode === 'atlas' && !lightMode && t > nextMeteor && !meteor) {
        meteor = { x: w * (0.14 + rand() * 0.68), y: h * (0.06 + rand() * 0.28), vx: 210 + rand() * 140, vy: 82 + rand() * 68, t0: t, dur: 0.95 + rand() * 0.45 };
        nextMeteor = t + 8 + rand() * 10;
      }
    }

    // Apply inertial pan drift
    if (!dragging && (Math.abs(velX) > 0.0002 || Math.abs(velY) > 0.0002)) {
      tgtX = clamp(tgtX + velX * dt * 60, -1.35, 1.35);
      tgtY = clamp(tgtY + velY * dt * 60, -0.88, 0.88);
      const damp = Math.exp(-dt * 5.6);
      velX *= damp;
      velY *= damp;
    }

    // Smooth 4D camera glide
    const cLerp = still ? 1 : (1 - Math.exp(-dt * 7.2));
    const prevTau = tau;
    camX = mix(camX, tgtX, cLerp);
    camY = mix(camY, tgtY, cLerp);
    camZ = mix(camZ, tgtZ, cLerp);
    tau = mix(tau, tgtTau, still ? 1 : (1 - Math.exp(-dt * 8.0)));
    ambientDim = mix(ambientDim, tgtAmbientDim, cLerp);
    docHue = mix(docHue, tgtDocHue, still ? 1 : (1 - Math.exp(-dt * 4.5)));
    docHume = mix(docHume, tgtDocHume, still ? 1 : (1 - Math.exp(-dt * 4.5)));

    if (Math.abs(tau - prevTau) > 0.0008 && cb.phaseChange) cb.phaseChange(tau);

    // Critically damped spring gather
    const targetG = (pressed || gazeGather) ? 1 : 0.34;
    if (still) {
      gather = 0.84;
      gatherVel = 0;
    } else if (dt > 0) {
      const k = targetG > 0.5 ? 26 : 16;
      const d = targetG > 0.5 ? 9.5 : 7.5;
      gatherVel += ((targetG - gather) * k - gatherVel * d) * dt;
      gather = clamp(gather + gatherVel * dt, 0, 1);
    }

    holdVis = still ? 0 : mix(holdVis, pressed ? 1 : 0, 1 - Math.exp(-dt * 10));
    px = still ? 0 : mix(px, aimX, 1 - Math.exp(-dt * 5.5));
    py = still ? 0 : mix(py, aimY, 1 - Math.exp(-dt * 5.5));

    syncCssVars();
    paint();

    if (!still || Math.abs(camX - tgtX) > 0.002 || Math.abs(camY - tgtY) > 0.002 || Math.abs(camZ - tgtZ) > 0.002 || Math.abs(tau - tgtTau) > 0.002) {
      wake();
    }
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

  // Build spatial DOM projection nodes
  function buildDomNodes() {
    if (!atlasNodesEl) return;
    const frag = document.createDocumentFragment();
    atlasNodesEl.innerHTML = '';
    nodes.forEach(n => {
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
      const wh = document.createElement('span');
      wh.className = 'wn-whisper';
      wh.textContent = n.deck || '';
      a.appendChild(dot);
      a.appendChild(meta);
      a.appendChild(ttl);
      a.appendChild(wh);

      a.addEventListener('mouseenter', () => {
        hoveredId = n.id;
        wake();
      });
      a.addEventListener('mouseleave', () => {
        if (hoveredId === n.id) hoveredId = '';
        wake();
      });
      a.addEventListener('focus', () => {
        focusedDomId = n.id;
        if (mode === 'atlas') {
          tgtX = clamp(n.wx * 0.92, -1.2, 1.2);
          tgtY = clamp(n.wy * 0.92, -0.8, 0.8);
          tgtZ = Math.max(tgtZ, 0.42);
          tgtTau = n.tau;
          wake();
        }
      });
      a.addEventListener('blur', () => {
        if (focusedDomId === n.id) focusedDomId = '';
      });
      a.addEventListener('click', e => {
        e.preventDefault();
        e.stopPropagation();
        markGesture();
        if (cb.selectNode) cb.selectNode(n.id, true);
      });

      n._el = a;
      frag.appendChild(a);
    });
    atlasNodesEl.appendChild(frag);
  }

  // Hit-test closest canvas star dot or dust stream arc
  function hitTestStar(cx, cy) {
    const zoom = mix(0.68, 2.2, clamp(camZ, 0, 1.15) ** 1.04);
    const unit = worldScale();
    let best = null, bestD = small ? 28 : 22;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (searchFilter && !searchFilter.has(n.id)) continue;
      const pr = projectNode(n, zoom, unit);
      const d = Math.hypot(cx - pr.sx, cy - pr.sy);
      if (d < bestD) { bestD = d; best = n; }
    }
    return best;
  }

  function hitTestDust(cx, cy) {
    const dustVis = mode === 'atlas' && tau > 0.32 && tau < 0.88 && camZ > 0.16;
    if (!dustVis) return -1;
    let best = -1, bestD = 26;
    for (let i = 0; i < dustArcPts.length; i += 2) {
      const pt = dustPointAt(dustArcPts[i].u);
      const d = Math.hypot(cx - pt.x, cy - pt.y);
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  // Gestures: drag pan, pinch zoom, wheel z-depth / Shift+wheel tau, hold-to-gather, tap ripple & echo
  let dragging = false, dragMoved = false, dragStartX = 0, dragStartY = 0, dragLastX = 0, dragLastY = 0;
  let activePointers = new Map();
  let lastPinchDist = 0;

  function isInteractiveTarget(target) {
    return target && target.closest && target.closest('.world-hud, .phase-thread, #worldSearch, #drawer, #toc, #lightbox, #prefs, .hero-actions, .world-node, a, button, input');
  }

  const hubEl = () => el('hub');

  window.addEventListener('pointerdown', e => {
    if (mode !== 'atlas' || suspended) return;
    if (isInteractiveTarget(e.target)) return;
    const hb = hubEl();
    if (!hb || !hb.contains(e.target)) return;

    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointers.size === 2) {
      clearTimeout(holdTimer);
      pressed = false;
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
    holdX = e.clientX;
    holdY = e.clientY;
    if (hb) hb.classList.add('is-dragging');

    if (!still) {
      clearTimeout(holdTimer);
      holdTimer = setTimeout(() => {
        if (dragging && !dragMoved && !still && mode === 'atlas') {
          pressed = true;
          skipTap = true;
          markGesture();
          chime(329.63, 0, 0.07);
          chime(493.88, 0.14, 0.065);
          chime(739.99, 0.26, 0.055);
          wake();
        }
      }, 175);
    }
  }, { passive: true });

  window.addEventListener('pointermove', e => {
    if (suspended) return;
    mouseX = e.clientX;
    mouseY = e.clientY;

    if (mode !== 'atlas') {
      aimX = clamp((mouseX - w * 0.5) / Math.max(1, w) * 2, -1, 1);
      aimY = clamp((mouseY - h * 0.5) / Math.max(1, h) * 2, -1, 1);
      return;
    }

    if (activePointers.has(e.pointerId)) {
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
    if (activePointers.size === 2) {
      const pts = Array.from(activePointers.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (lastPinchDist > 0) {
        const delta = (dist - lastPinchDist) / Math.max(160, Math.min(w, h) * 0.5);
        tgtZ = clamp(tgtZ + delta * 0.85, 0, 1.05);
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
        if (pressed) { pressed = false; }
        markGesture();
        const zoom = mix(0.68, 2.2, clamp(camZ, 0, 1.15) ** 1.04);
        const unit = Math.max(120, worldScale() * zoom);
        const stepX = -dx / unit;
        const stepY = -dy / unit;
        tgtX = clamp(tgtX + stepX, -1.35, 1.35);
        tgtY = clamp(tgtY + stepY, -0.88, 0.88);
        if (tgtZ < 0.22) tgtZ = clamp(tgtZ + Math.hypot(dx, dy) * 0.0022, 0, 0.45);
        velX = stepX * 0.72;
        velY = stepY * 0.72;
        wake();
      }
      return;
    }

    aimX = clamp((mouseX - w * 0.5) / Math.max(1, w) * 2, -1, 1);
    aimY = clamp((mouseY - h * 0.5) / Math.max(1, h) * 2, -1, 1);

    // Check 200-letter dust stream hover
    const dustIdx = hitTestDust(e.clientX, e.clientY);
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

    // Silent gaze-gather near Hero entry
    const moved = Math.hypot(mouseX - lastMx, mouseY - lastMy);
    lastMx = mouseX; lastMy = mouseY;
    if (moved > 26) {
      gazeGather = false;
      clearTimeout(gazeTimer);
      if (!still && camZ < 0.22) {
        gazeTimer = setTimeout(() => {
          if (mode === 'atlas' && !suspended && !still && camZ < 0.22 && mouseX >= 0) {
            gazeGather = true;
            wake();
          }
        }, 1200);
      }
    }

    // Canvas hover fallback for tiny dots without labels
    if (e.pointerType === 'mouse' && !isInteractiveTarget(e.target)) {
      const hit = hitTestStar(e.clientX, e.clientY);
      const nextH = hit ? hit.id : '';
      if (nextH !== hoveredId) {
        hoveredId = nextH;
        const hb = hubEl();
        if (hb) hb.style.cursor = nextH ? 'pointer' : (dragging ? 'grabbing' : 'grab');
        wake();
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
    if (!wasDragged && !skipTap && mode === 'atlas' && !isInteractiveTarget(e.target)) {
      // 1) Dust ribbon tap opens #letters
      const dIdx = hitTestDust(e.clientX, e.clientY);
      if (dIdx >= 0 && cb.dustLetter) {
        markGesture();
        cb.dustLetter();
        return;
      }
      // 2) Star dot tap: on mobile 1st tap previews & wakes resonance threads, 2nd dives!
      const hit = hitTestStar(e.clientX, e.clientY);
      if (hit) {
        markGesture();
        if (small && hoveredId !== hit.id) {
          hoveredId = hit.id;
          tgtX = clamp(hit.wx * 0.9, -1.2, 1.2);
          tgtY = clamp(hit.wy * 0.9, -0.8, 0.8);
          wake();
          return;
        }
        if (cb.selectNode) cb.selectNode(hit.id, true);
        return;
      }
      // 3) Empty sky tap: luminous ripple + delayed answering echo ripple (0.64s)
      if (!still) {
        rippleX = e.clientX;
        rippleY = e.clientY;
        rippleTime = t;
        clearTimeout(echoTimer);
        echoTimer = setTimeout(() => {
          if (mode !== 'atlas' || suspended || still) return;
          echoX = mix(w * 0.5, e.clientX, 0.22);
          echoY = mix(h * 0.44, e.clientY, 0.22);
          echoTime = t;
          chime(880, 0, 0.036);
          chime(1174.66, 0.12, 0.024);
          wake();
        }, 640);
      }
      const notes = [440, 493.88, 587.33, 659.26, 739.99, 880];
      chime(notes[Math.floor(clamp(e.clientX / Math.max(1, w), 0, 0.99) * notes.length)], 0, 0.07);
      wake();
    }
  }
  window.addEventListener('pointerup', endPointer, { passive: true });
  window.addEventListener('pointercancel', endPointer, { passive: true });
  window.addEventListener('blur', () => {
    clearTimeout(holdTimer);
    pressed = false;
    dragging = false;
    activePointers.clear();
  });
  document.addEventListener('pointerleave', () => {
    clearTimeout(gazeTimer);
    gazeGather = false;
    aimX = 0; aimY = 0; mouseX = -1e4; mouseY = -1e4;
  }, { passive: true });

  // Wheel: z-depth zoom in atlas; Shift+Wheel or horizontal trackpad slides 4D time phase tau!
  window.addEventListener('wheel', e => {
    if (mode !== 'atlas' || suspended) return;
    if (e.target && e.target.closest && e.target.closest('#worldSearch, #drawer, #toc, #prefs')) return;
    e.preventDefault();
    markGesture();
    if (e.shiftKey || (Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.15 && Math.abs(e.deltaX) > 6)) {
      const delta = (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY);
      tgtTau = clamp(tgtTau + delta * 0.00055, 0, 1);
    } else {
      const zoomStep = -e.deltaY * 0.00072;
      const nextZ = clamp(tgtZ + zoomStep, 0, 1.05);
      // Slight pull-in drift toward cursor on zoom-in so navigation feels spatial
      if (zoomStep > 0 && nextZ > 0.16 && tgtZ < nextZ) {
        const cx = (e.clientX - w * 0.5) / Math.max(1, worldScale());
        const cy = (e.clientY - h * 0.48) / Math.max(1, worldScale());
        tgtX = clamp(tgtX + cx * zoomStep * 0.35, -1.25, 1.25);
        tgtY = clamp(tgtY + cy * zoomStep * 0.35, -0.82, 0.82);
      }
      tgtZ = nextZ;
      // Gently glide tau forward from hero into Window era on first zoom-in
      if (tgtZ > 0.18 && tgtTau < 0.12 && tau < 0.12) tgtTau = 0.14;
    }
    wake();
  }, { passive: false });

  // Motion toggle & reduced-motion listener
  function applyMotion() {
    root.classList.toggle('still', still);
    const btn = el('motion');
    if (btn) {
      btn.setAttribute('aria-pressed', String(still));
      btn.title = still ? '开启动画' : '暂停动画';
      btn.setAttribute('aria-label', btn.title);
    }
    if (still) {
      pressed = false;
      gazeGather = false;
      rippleTime = -10;
      echoTime = -10;
      px = py = 0;
    }
    lastTs = 0;
    paint();
    wake();
  }
  const motionBtn = el('motion');
  if (motionBtn) {
    motionBtn.addEventListener('click', () => {
      still = !still;
      try { localStorage.setItem('aido.still', still ? 'yes' : 'no'); } catch (_) {}
      applyMotion();
    });
  }
  const onReduce = () => { still = reduced.matches; applyMotion(); };
  if (reduced.addEventListener) reduced.addEventListener('change', onReduce);
  else if (reduced.addListener) reduced.addListener(onReduce);

  window.addEventListener('resize', () => { size(); paint(); wake(); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { pressed = false; dragging = false; if (audible) silence(); }
    lastTs = 0;
    wake();
  });

  // Init size & initial render immediately so frame 1 is never blank
  cacheEchoEls();
  size();
  applyMotion();

  return {
    initWorld(workNodes, epochDefs, letterMilestones) {
      nodes = Array.isArray(workNodes) ? workNodes.slice() : [];
      epochs = Array.isArray(epochDefs) ? epochDefs.slice() : [];
      letters = Array.isArray(letterMilestones) ? letterMilestones.slice() : [];
      nodeById = new Map(nodes.map(n => [n.id, n]));

      // Deduplicate undirected constellation links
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
    setCallbacks(handlers) {
      Object.assign(cb, handlers || {});
    },
    setMode(nextMode) {
      mode = nextMode;
      tgtAmbientDim = nextMode === 'atlas' ? 1.0 : nextMode === 'reading' ? 0.28 : 0.36;
      if (nextMode !== 'atlas') {
        clearTimeout(gazeTimer);
        gazeGather = false;
        pressed = false;
        if (dustEchoEl) dustEchoEl.hidden = true;
      }
      if (still) { ambientDim = tgtAmbientDim; paint(); }
      wake();
    },
    setThemeLight(isLight) {
      lightMode = !!isLight;
      paint();
      wake();
    },
    setReadSet(arr) {
      readSet = new Set(arr || []);
      paint();
    },
    setSearchFilter(ids) {
      searchFilter = ids ? new Set(ids) : null;
      if (searchFilter && mode === 'atlas' && tgtZ < 0.34) tgtZ = 0.38;
      paint();
      wake();
    },
    setDocAtmosphere(meta) {
      if (!meta) return;
      if (typeof meta.hue === 'number') tgtDocHue = meta.hue;
      if (typeof meta.hume === 'number') tgtDocHume = clamp(meta.hume, 0, 1);
      if (typeof meta.tau === 'number') docTauHint = clamp(meta.tau, 0, 1);
      if (typeof meta.gravitySplit === 'boolean') gravityForced = meta.gravitySplit;
      docArchetype = meta.archetype || '';
      wake();
    },
    setGravitySplit(on) {
      gravityForced = !!on;
      wake();
    },
    setEpochShift(idx) {
      if (epochs.length && epochs[idx]) {
        this.setTau(epochs[idx].tau, true);
      }
    },
    setTau(val, animate = true) {
      tgtTau = clamp(val, 0, 1);
      if (!animate || still) {
        tau = tgtTau;
        syncCssVars();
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
      tgtX = 0; tgtY = 0; tgtZ = 0.42; tgtTau = 0.14;
      chime(440, 0, 0.055);
      chime(659.26, 0.14, 0.045);
      wake();
    },
    focusZone(zoneKey) {
      markGesture();
      const map = {
        entry: { x: 0, y: 0, z: 0, tau: 0.06 },
        core: { x: 0, y: -0.02, z: 0.46, tau: 0.30 },
        one: { x: -0.22, y: -0.04, z: 0.48, tau: 0.18 },
        eclipse: { x: 0, y: 0.04, z: 0.48, tau: 0.43 },
        two: { x: 0.20, y: 0.02, z: 0.48, tau: 0.72 },
        else: { x: 0, y: 0.04, z: 0.46, tau: 0.95 },
      };
      const z = map[zoneKey] || map.entry;
      tgtX = z.x; tgtY = z.y; tgtZ = z.z; tgtTau = z.tau;
      if (still) { camX = tgtX; camY = tgtY; camZ = tgtZ; tau = tgtTau; paint(); }
      wake();
    },
    focusNode(id, dive = false) {
      const n = findFocusNode(id);
      if (!n) return;
      if (mode === 'atlas') savedCam = { x: tgtX, y: tgtY, z: Math.max(0.38, tgtZ), tau: tgtTau };
      tgtX = clamp(n.wx * 0.95, -1.25, 1.25);
      tgtY = clamp(n.wy * 0.95, -0.85, 0.85);
      tgtZ = dive ? 0.96 : 0.56;
      tgtTau = n.tau;
      if (still) { camX = tgtX; camY = tgtY; camZ = tgtZ; tau = tgtTau; paint(); }
      wake();
    },
    restoreFromReading() {
      tgtX = savedCam.x;
      tgtY = savedCam.y;
      tgtZ = Math.max(0.36, savedCam.z);
      tgtTau = savedCam.tau;
      gravityForced = false;
      if (still) { camX = tgtX; camY = tgtY; camZ = tgtZ; tau = tgtTau; paint(); }
      wake();
    },
    triggerWarpPulse(fromId, toId) {
      const a = findFocusNode(fromId), b = findFocusNode(toId);
      if (!a || !b || still) return;
      const zoom = mix(0.68, 2.2, clamp(camZ, 0, 1.15) ** 1.04);
      const unit = worldScale();
      const pa = projectNode(a, zoom, unit);
      const pb = projectNode(b, zoom, unit);
      warpPulse = { x1: pa.sx, y1: pa.sy, x2: pb.sx, y2: pb.sy, t0: t, dur: 0.65 };
      chime(587.33, 0, 0.05);
      chime(880, 0.12, 0.038);
      wake();
    },
    setActiveId(id) {
      activeId = id || '';
      wake();
    },
    nudgeCamera(dx, dy) {
      markGesture();
      tgtX = clamp(tgtX + dx, -1.35, 1.35);
      tgtY = clamp(tgtY + dy, -0.88, 0.88);
      if (tgtZ < 0.25) tgtZ = 0.36;
      wake();
    },
    activate(on) {
      if (on) { this.setMode('atlas'); }
      wake();
    },
    suspend(b) {
      suspended = !!b;
      if (suspended) { pressed = false; dragging = false; }
      lastTs = 0;
      wake();
    },
    paused() { return still; },
  };
})();
