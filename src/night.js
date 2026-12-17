/* Interactive 3-tier Aido constellation sky with narrative tap-echo & spring gather. */
window.Aido = (function () {
  'use strict';
  const el = id => document.getElementById(id);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.documentElement;
  const hero = el('hero');
  const canvas = el('stars');
  const sky = canvas.getContext('2d');
  const gatherBtn = el('gatherBtn');
  const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const TAU = Math.PI * 2;

  let seed = 20220707;
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  let running = false, suspended = false, inView = true, still = reduced.matches;
  let w = 0, h = 0, small = false, raf = 0, t0 = 0, t = 0;
  let baseX = 0, baseY = 0, figureWidth = 0;
  let px = 0, py = 0, aimX = 0, aimY = 0, mouseX = -1e4, mouseY = -1e4, touchEnd = 0;
  let pressed = false, lockedGather = false, pressId = -1, holdTimer = 0, skipTap = false;
  let gazeGather = false, gazeTimer = 0, lastMx = -1e4, lastMy = -1e4;
  let gather = 0.28, gatherVel = 0;
  let holdX = 0, holdY = 0, holdVis = 0;

  // Primary ripple + delayed answering echo ripple ("有人在另一边回应你")
  let rippleTime = -10, rippleX = 0, rippleY = 0;
  let echoTime = -10, echoX = 0, echoY = 0, echoTimer = 0;

  try {
    if (!still) still = localStorage.getItem('aido.still') === 'yes';
  } catch (_) {}

  // Optional Web Audio pentatonic starlight chimes (off by default)
  let audio = null, bus = null, audible = false;
  function chime(note, lag = 0, strength = 0.085) {
    if (!audible || !audio || audio.state !== 'running') return;
    const now = audio.currentTime + lag;
    for (const partial of [1, 2, 3.003]) {
      const osc = audio.createOscillator(), g = audio.createGain();
      const vol = strength / (partial * partial);
      osc.frequency.value = note * partial;
      g.gain.setValueAtTime(0.00001, now);
      g.gain.exponentialRampToValueAtTime(vol, now + 0.05);
      g.gain.exponentialRampToValueAtTime(0.00001, now + 3.4 / partial);
      osc.connect(g);
      g.connect(bus);
      osc.start(now);
      osc.stop(now + 3.6);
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
          bus.gain.value = 0.52;
          bus.connect(audio.destination);
        }
        await audio.resume();
        audible = true;
        songBtn.setAttribute('aria-pressed', 'true');
        songBtn.setAttribute('aria-label', '关闭星光音效');
        [293.66, 440, 587.33, 659.26].forEach((f, i) => chime(f, i * 0.16, 0.068));
      } catch (_) {
        silence();
        songBtn.hidden = true;
      }
    });
  }

  // Soft radial light disks for additive starlight rendering
  function glowDisk(rgb) {
    const s = document.createElement('canvas');
    s.width = s.height = 48;
    const g = s.getContext('2d');
    const grad = g.createRadialGradient(24, 24, 0, 24, 24, 24);
    for (const [rad, alpha] of [[0, 1], [0.11, 0.98], [0.2, 0.78], [0.32, 0.24], [0.52, 0.075], [1, 0]]) {
      grad.addColorStop(rad, 'rgba(' + rgb + ',' + alpha + ')');
    }
    g.fillStyle = grad;
    g.fillRect(0, 0, 48, 48);
    return s;
  }
  const palette = [
    '224,238,255', // 0: crisp starlight white
    '138,196,255', // 1: moonlight blue
    '252,184,224', // 2: petal pink
    '255,108,166', // 3: rose eye
    '255,204,122', // 4: amber eye
  ].map(glowDisk);

  const cloud = Int16Array.from(JSON.parse(el('stardata').textContent)[0]);
  const totalPoints = cloud.length / 4;
  const particles = [];
  const background = [];

  for (let i = 0; i < totalPoints; i++) {
    const a = rand() * TAU;
    const dist = 0.14 + 0.86 * (rand() ** 1.5);
    const tier = i < 54 ? 0 : (i < 1454 ? 1 : (i < 3154 ? 2 : 3));
    const sparkle = rand() ** 6;
    particles.push({
      tier,
      dx: Math.cos(a) * dist,
      dy: Math.sin(a) * dist,
      phase: rand() * TAU,
      speed: 0.36 + rand() * 0.62,
      depth: rand(),
      size: tier === 1
        ? (2.45 + rand() * 2.1 + sparkle * 4.4)
        : (2.0 + rand() * 2.3 + sparkle * 5.8),
      power: tier === 1
        ? (0.48 + 0.36 * rand() + sparkle * 0.35)
        : (0.28 + 0.34 * rand() + sparkle * 0.48),
    });
  }

  for (let i = 0; i < 420; i++) {
    const b = rand() ** 7;
    background.push({
      x: rand(),
      y: rand(),
      size: 2.2 + rand() * 2.6 + b * 5.0,
      light: 0.18 + rand() * 0.38 + b * 0.48,
      phase: rand() * TAU,
      color: rand() < 0.35 ? 1 : rand() < 0.16 ? 2 : 0,
    });
  }

  function stamp(x, y, diameter, alpha, tint) {
    if (alpha <= 0.008) return;
    const r = diameter * 0.5;
    sky.globalAlpha = Math.min(1, alpha);
    sky.drawImage(palette[tint], x - r, y - r, diameter, diameter);
  }

  function size() {
    if (!hero) return;
    w = root.clientWidth;
    h = hero.offsetHeight || window.innerHeight;
    small = w <= 720 || w < h * 0.85;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.ceil(w * dpr);
    canvas.height = Math.ceil(h * dpr);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    sky.setTransform(dpr, 0, 0, dpr, 0, 0);
    sky.globalCompositeOperation = 'lighter';

    baseX = w * 0.5;
    baseY = small ? h * 0.40 : h * 0.42;
    figureWidth = small
      ? Math.min(w * 1.14, h * 0.78)
      : Math.min(1080, Math.min(w * 0.76, h * 1.02));
  }

  function syncGatherUI() {
    if (!gatherBtn) return;
    const active = pressed || lockedGather;
    gatherBtn.setAttribute('aria-pressed', String(active));
    const lbl = gatherBtn.querySelector('.gather-label');
    if (lbl) lbl.textContent = lockedGather ? '星光已聚拢 · 点击散回夜空' : (pressed ? '正在聚拢星光…' : '按住星光，看看她');
  }

  function paint() {
    if (!w || !h) return;
    sky.clearRect(0, 0, w, h);

    // Scroll parallax retreat as user enters the Hub body
    const scrollFrac = clamp(window.scrollY / Math.max(1, h), 0, 1.2);
    const skyFade = clamp(1 - scrollFrac * 0.92, 0, 1);
    if (skyFade <= 0.01) return;

    const bgCount = Math.min(background.length, Math.round(120 + (w * h) / 4800));
    for (let i = 0; i < bgCount; i++) {
      const s = background[i];
      const glimmer = Math.sin(t * 0.68 + s.phase);
      stamp(
        s.x * w + px * s.size * 1.4,
        s.y * h + py * s.size * 1.2 - scrollFrac * 42 * (0.4 + s.size * 0.08),
        s.size,
        s.light * (0.78 + 0.22 * glimmer) * skyFade,
        s.color
      );
    }

    const g = still ? 0.82 : gather;
    const breathe = 0.5 + 0.5 * Math.sin(t * 0.54 - 0.8);
    const span = figureWidth;
    // Keep ALL Tier-0 & Tier-1 contour stars even on compact mobile screens
    const count = small ? Math.min(totalPoints, 2950) : totalPoints;
    const density = clamp(0.62 + span / 1550, 0.62, 1.12);
    const tx = baseX + px * 7;
    const ty = baseY + py * 5 + (still ? 0 : Math.sin(t * 0.75) * 3.2) - scrollFrac * 68;
    const curl = (1 - g) * (0.14 + 0.08 * breathe) * Math.sin(t * 0.42);
    const cos = Math.cos(curl), sin = Math.sin(curl);

    const ridge1 = span * (t - rippleTime) * 0.56;
    const ridge2 = span * (t - echoTime) * 0.44;

    for (let i = 0; i < count; i++) {
      const p = particles[i], j = i * 4;
      const isCore = i < 2;
      const isIris = i < 54;
      const phi = p.phase + t * p.speed;
      const wave = Math.sin(phi), orbit = Math.cos(phi);

      // 3-tier scatter: contour stars stay unmistakably recognizable even when idle
      let baseSpread;
      if (isCore) baseSpread = 0;
      else if (isIris) baseSpread = (1 - g) * 0.0025;
      else if (p.tier === 1) baseSpread = mix(0.0095 + 0.004 * breathe, 0.0007, g);
      else if (p.tier === 2) baseSpread = mix(0.036 + 0.014 * breathe, 0.0028, g);
      else baseSpread = mix(0.082 + 0.022 * breathe, 0.014, g);

      const u = cloud[j] / 1536 - 0.5;
      const v = (cloud[j + 1] - 512) / 1536;
      const parallax = (isIris ? 4 : 11) * (p.depth - 0.5);
      const wobble = span * (p.tier <= 1 ? 0.0014 : 0.0042) * (1 - 0.85 * g);

      let x = tx + span * (u + baseSpread * (p.dx * cos - p.dy * sin)) + (still ? 0 : wave * wobble) + px * parallax;
      let y = ty + span * (v + baseSpread * (p.dy * cos + p.dx * sin)) + (still ? 0 : orbit * wobble) + py * parallax;

      // Gentle cursor parting when idle (doesn't distort gathered portrait)
      if (!still && mouseX >= 0) {
        const dx = x - mouseX, dy = y - mouseY, d2 = dx * dx + dy * dy;
        const push = (p.tier <= 1 ? 0.18 : 0.46) * (1 - g * 0.92) * Math.max(0, 1 - d2 / 9200) ** 2;
        x += dx * push;
        y += dy * push;
      }

      // Primary tap ripple + answering deep-sky echo ripple
      let ring = 0;
      if (!still && ridge1 >= 0 && ridge1 < span * 0.95) {
        const dx = x - rippleX, dy = y - rippleY, d = Math.sqrt(dx * dx + dy * dy);
        const r1 = Math.max(0, 1 - Math.abs(d - ridge1) / (span * 0.095)) ** 2 * (1 - ridge1 / (span * 0.95));
        ring += r1;
        const push = r1 * span * 0.026 / (d + 1);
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

      const glow = cloud[j + 2] / 99;
      const tint = cloud[j + 3];
      const twinkle = still ? 0.94 : (0.82 + 0.14 * wave + 0.07 * Math.sin(p.phase * 5 + t * 1.7));
      const tierBoost = p.tier === 1 ? mix(1.18, 1.38, g) : (p.tier === 2 ? mix(0.66, 1.02, g) : mix(0.42, 0.58, g));
      let intensity = (0.3 + 0.88 * glow) * p.power * twinkle * tierBoost;
      if (isCore) intensity = 1.0;
      else if (isIris) intensity = mix(intensity, 0.9, 0.5);
      intensity = (intensity + 0.46 * ring) * skyFade;

      const baseSize = isCore ? 16 : (isIris ? 4.5 + p.size * 0.32 : p.size * (0.78 + 0.44 * glow));
      const diameter = baseSize * density * (1 + ring * 0.85);

      if (isCore || (p.tier === 1 && p.size > 6.8)) {
        stamp(x, y, diameter * (isCore ? 4.4 : 3.2), intensity * (isCore ? 0.19 : 0.055), tint);
      }
      stamp(x, y, diameter, intensity, tint);
    }

    // Subtle tactile ring while holding pointer on the starfield
    if (!still && holdVis > 0.02) {
      sky.globalCompositeOperation = 'source-over';
      const r = mix(46, 18, g);
      sky.strokeStyle = 'rgba(236, 198, 255,' + (holdVis * 0.34 * skyFade).toFixed(3) + ')';
      sky.lineWidth = 1.2;
      sky.beginPath();
      sky.arc(holdX, holdY, r, 0, TAU);
      sky.stroke();
      sky.globalCompositeOperation = 'lighter';
    }

    sky.globalAlpha = 1;
  }

  function tick(time) {
    raf = 0;
    if (!running || suspended || !inView || document.hidden) return;
    const dt = !t0 ? 0 : Math.min(0.05, (time - t0) / 1000);
    t0 = time;
    if (!still) t += dt;
    if (touchEnd && t > touchEnd && !pressed) { leave(); touchEnd = 0; }

    // Critically damped spring for silky gather motion (gentle resting presence 0.28, full 1.0 on press or 1.2s gaze)
    const targetG = (pressed || lockedGather || gazeGather) ? 1 : 0.28;
    if (still) {
      gather = 0.82;
      gatherVel = 0;
    } else if (dt > 0) {
      const stiffness = targetG ? 26 : 16;
      const damping = targetG ? 9.5 : 7.5;
      const force = (targetG - gather) * stiffness - gatherVel * damping;
      gatherVel += force * dt;
      gather = clamp(gather + gatherVel * dt, 0, 1);
      if (Math.abs(targetG - gather) < 0.001 && Math.abs(gatherVel) < 0.002) {
        gather = targetG;
        gatherVel = 0;
      }
    }

    const decay = 1 - Math.exp(-dt * 6);
    holdVis = still ? 0 : mix(holdVis, pressed ? 1 : 0, 1 - Math.exp(-dt * 10));
    px = still ? 0 : mix(px, aimX, decay);
    py = still ? 0 : mix(py, aimY, decay);

    paint();
    if (!still) wake();
  }

  function wake() {
    if (!raf && running && inView && !document.hidden && !suspended) {
      raf = requestAnimationFrame(tick);
    }
  }

  function move(e) {
    if (!running || suspended || still || !inView) return;
    const rect = hero.getBoundingClientRect();
    if (e.clientY > rect.bottom) return;
    mouseX = e.clientX;
    mouseY = e.clientY - rect.top;
    if (pressed) { holdX = mouseX; holdY = mouseY; }
    // Silent 1.2s gaze-gather: pausing softly in the night sky lets her portrait emerge unprompted
    const moved = Math.hypot(mouseX - lastMx, mouseY - lastMy);
    lastMx = mouseX; lastMy = mouseY;
    if (moved > 26) {
      gazeGather = false;
      clearTimeout(gazeTimer);
      gazeTimer = setTimeout(() => {
        if (running && !suspended && !still && inView && mouseX >= 0) gazeGather = true;
      }, 1200);
    }
    aimX = clamp((mouseX - baseX) / Math.max(1, figureWidth) * 2, -1, 1);
    aimY = clamp((mouseY - baseY) / Math.max(1, figureWidth) * 2.4, -1, 1);
    if (e.pointerType === 'touch') touchEnd = t + 1.25;
  }

  function leave() {
    clearTimeout(gazeTimer);
    gazeGather = false;
    aimX = 0; aimY = 0; mouseX = -1e4; mouseY = -1e4;
  }

  function startPress(e) {
    if (!running || suspended || !inView || !e.isPrimary || e.button !== 0) return;
    if (!hero.contains(e.target) || e.target.closest('a,button,nav,header')) return;
    skipTap = false;
    if (still) return;
    const rect = hero.getBoundingClientRect();
    pressId = e.pointerId;
    holdX = e.clientX;
    holdY = e.clientY - rect.top;
    move(e);
    clearTimeout(holdTimer);
    holdTimer = setTimeout(() => {
      if (!running || suspended || still) return;
      pressed = true;
      skipTap = true;
      syncGatherUI();
      chime(329.63, 0, 0.08);
      chime(493.88, 0.14, 0.075);
      chime(739.99, 0.26, 0.065);
    }, 170);
  }

  function release(e) {
    if (e && e.pointerId !== pressId) return;
    clearTimeout(holdTimer);
    if (pressed) {
      pressed = false;
      syncGatherUI();
      chime(659.26, 0, 0.06);
    }
    pressId = -1;
  }

  function tap(e) {
    if (!running || suspended || !inView) return;
    if (!hero.contains(e.target) || e.target.closest('a,button,nav,header')) return;
    if (skipTap) { skipTap = false; return; }
    const rect = hero.getBoundingClientRect();
    const cx = e.clientX;
    const cy = e.clientY - rect.top;
    if (!still) {
      move(e);
      rippleX = cx;
      rippleY = cy;
      rippleTime = t;
      // Answering echo from deep within the constellation ("有人在另一边回应你")
      clearTimeout(echoTimer);
      echoTimer = setTimeout(() => {
        if (!running || suspended || still || !inView) return;
        echoX = mix(baseX, cx, 0.22);
        echoY = mix(baseY, cy, 0.22);
        echoTime = t;
        chime(880, 0, 0.036);
        chime(1174.66, 0.13, 0.024);
      }, 640);
    }
    const notes = [440, 493.88, 587.33, 659.26, 739.99, 880];
    chime(notes[Math.floor(clamp(cx / Math.max(1, w), 0, 0.99) * notes.length)], 0, 0.075);
  }

  if (gatherBtn) {
    gatherBtn.addEventListener('click', () => {
      lockedGather = !lockedGather;
      syncGatherUI();
      if (lockedGather) {
        chime(329.63, 0, 0.075);
        chime(493.88, 0.14, 0.065);
        chime(739.99, 0.28, 0.055);
      } else {
        chime(587.33, 0, 0.05);
      }
      wake();
    });
  }

  function applyMotion() {
    root.classList.toggle('still', still);
    const btn = el('motion');
    if (btn) {
      btn.setAttribute('aria-pressed', String(still));
      btn.title = still ? '开启动画' : '暂停动画';
      btn.setAttribute('aria-label', btn.title);
    }
    if (still) {
      release();
      leave();
      rippleTime = -10;
      echoTime = -10;
      px = py = 0;
    }
    t0 = 0;
    if (running) { paint(); wake(); }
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

  function checkScroll() {
    if (!running || !hero) return;
    const visible = window.scrollY < (h || window.innerHeight) * 1.12;
    if (visible !== inView) {
      inView = visible;
      if (inView) { t0 = 0; wake(); }
    } else if (visible && still) {
      paint();
    }
  }

  window.addEventListener('pointerdown', startPress, { passive: true });
  window.addEventListener('pointerup', release, { passive: true });
  window.addEventListener('pointercancel', release, { passive: true });
  window.addEventListener('blur', () => release());
  window.addEventListener('pointermove', move, { passive: true });
  document.addEventListener('pointerleave', leave, { passive: true });
  document.addEventListener('click', tap);
  window.addEventListener('scroll', checkScroll, { passive: true });
  window.addEventListener('resize', () => { if (running) { size(); paint(); wake(); } });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { release(); leave(); if (audible) silence(); }
    t0 = 0;
    wake();
  });

  applyMotion();

  // Persistent living Star-River sky evolving continuously across 40,000 years
  const cosmos = el('cosmosBg');
  let gravitySplit = false;
  let epochShift = 0;
  if (cosmos) {
    const cg = cosmos.getContext('2d');
    let cw = 0, ch = 0, craf = 0, ct = 0, ct0 = 0;
    let cmx = -1e4, cmy = -1e4;
    const motes = [];
    for (let i = 0; i < 165; i++) {
      const b = rand() ** 4;
      motes.push({
        x: rand(),
        y: rand(),
        r: 1.2 + rand() * 2.1 + b * 3.6,
        a: 0.14 + rand() * 0.34 + b * 0.36,
        vx: (rand() - 0.5) * 0.0035,
        vy: -0.0018 - rand() * 0.0052,
        phase: rand() * TAU,
        depth: 0.2 + rand() * 0.8,
        tint: rand() < 0.28 ? 1 : rand() < 0.16 ? 2 : rand() < 0.12 ? 4 : 0,
      });
    }
    let meteor = null, nextMeteor = 4 + rand() * 6;

    function resizeCosmos() {
      cw = root.clientWidth;
      ch = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      cosmos.width = Math.ceil(cw * dpr);
      cosmos.height = Math.ceil(ch * dpr);
      cosmos.style.width = cw + 'px';
      cosmos.style.height = ch + 'px';
      cg.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function drawCosmos() {
      if (!cw || !ch) return;
      const onHome = root.classList.contains('at-home');
      const heroH = hero ? hero.offsetHeight : ch;
      const scrollRatio = onHome ? clamp((window.scrollY - heroH * 0.28) / Math.max(1, heroH * 0.62), 0, 1) : 0.36;
      const dark = onHome || document.body.classList.contains('dark');
      cg.clearRect(0, 0, cw, ch);
      if (!dark || scrollRatio <= 0.01) return;

      const docFrac = clamp(window.scrollY / Math.max(1, document.documentElement.scrollHeight - ch), 0, 1);
      // Sky evolves smoothly: Prussian moon-blue -> warm lantern -> 2089 eclipse obsidian -> 31017 silver seam -> dawn rose
      const inAbyss = onHome ? clamp(1 - Math.abs(docFrac - 0.56) * 5.2, 0, 1) : 0;
      const dualGrav = gravitySplit || (onHome && docFrac > 0.62 && docFrac < 0.84);
      const speedScale = 1 - inAbyss * 0.72;

      cg.globalCompositeOperation = 'source-over';
      const n1x = cw * (0.24 + 0.08 * Math.sin(ct * 0.1 + epochShift));
      const n1y = ch * (0.30 + 0.06 * Math.cos(ct * 0.09 + epochShift));
      const g1 = cg.createRadialGradient(n1x, n1y, 0, n1x, n1y, Math.max(cw, ch) * 0.58);
      const dawn = clamp((docFrac - 0.65) * 2.6, 0, 1);
      const r1 = Math.round(mix(88, 178, dawn));
      const gr1 = Math.round(mix(124, 136, dawn));
      const b1 = Math.round(mix(216, 178, dawn));
      const nebA = (0.095 * (1 - inAbyss * 0.62)) * scrollRatio;
      g1.addColorStop(0, `rgba(${r1},${gr1},${b1},${nebA.toFixed(3)})`);
      g1.addColorStop(1, 'rgba(5,7,20,0)');
      cg.fillStyle = g1;
      cg.fillRect(0, 0, cw, ch);

      const n2x = cw * (0.76 + 0.06 * Math.cos(ct * 0.08 - epochShift));
      const n2y = ch * (0.64 + 0.07 * Math.sin(ct * 0.1));
      const g2 = cg.createRadialGradient(n2x, n2y, 0, n2x, n2y, Math.max(cw, ch) * 0.54);
      g2.addColorStop(0, `rgba(222,168,148,${(0.062 * (1 - inAbyss * 0.45) * scrollRatio).toFixed(3)})`);
      g2.addColorStop(1, 'rgba(5,7,20,0)');
      cg.fillStyle = g2;
      cg.fillRect(0, 0, cw, ch);

      cg.globalCompositeOperation = 'lighter';
      const scrollOff = window.scrollY * 0.00016;
      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        const dirY = dualGrav ? (m.y < 0.5 ? 1 : -1) * Math.abs(m.vy) * 1.4 : m.vy;
        let x = ((m.x + ct * m.vx * speedScale + epochShift * 0.04 * m.depth) % 1 + 1) % 1 * cw;
        let y = ((m.y + ct * dirY * speedScale - scrollOff * m.depth) % 1 + 1) % 1 * ch;
        if (!still && cmx >= 0) {
          const dx = x - cmx, dy = y - cmy, d2 = dx * dx + dy * dy;
          if (d2 < 24000 && d2 > 1) {
            const push = (1 - d2 / 24000) * 18 * m.depth;
            const d = Math.sqrt(d2);
            x += (dx / d) * push;
            y += (dy / d) * push;
          }
        }
        const tw = still ? 0.85 : (0.66 + 0.34 * Math.sin(ct * (0.65 + m.depth * 0.55) + m.phase));
        const d = m.r * (onHome ? 2.15 : 1.65);
        cg.globalAlpha = clamp(m.a * tw * scrollRatio, 0, 0.92);
        cg.drawImage(palette[m.tint], x - d * 0.5, y - d * 0.5, d, d);
      }

      if (!still && onHome && scrollRatio > 0.38 && meteor) {
        const prog = (ct - meteor.t0) / meteor.dur;
        if (prog >= 0 && prog <= 1) {
          const mx = meteor.x + meteor.vx * prog;
          const my = meteor.y + meteor.vy * prog;
          const alpha = Math.sin(prog * Math.PI) * 0.58 * scrollRatio;
          const grad = cg.createLinearGradient(mx, my, mx - meteor.vx * 0.18, my - meteor.vy * 0.18);
          grad.addColorStop(0, `rgba(255,248,236,${alpha.toFixed(3)})`);
          grad.addColorStop(1, 'rgba(180,210,255,0)');
          cg.strokeStyle = grad;
          cg.lineWidth = 1.15;
          cg.beginPath();
          cg.moveTo(mx, my);
          cg.lineTo(mx - meteor.vx * 0.18, my - meteor.vy * 0.18);
          cg.stroke();
        } else if (prog > 1) {
          meteor = null;
        }
      }
      cg.globalAlpha = 1;
    }

    function cosmosTick(now) {
      craf = 0;
      if (document.hidden || suspended) return;
      const dt = !ct0 ? 0 : Math.min(0.05, (now - ct0) / 1000);
      ct0 = now;
      if (!still) {
        ct += dt;
        if (ct > nextMeteor && !meteor) {
          meteor = { x: cw * (0.18 + rand() * 0.68), y: ch * (0.06 + rand() * 0.3), vx: 210 + rand() * 140, vy: 90 + rand() * 68, t0: ct, dur: 0.95 + rand() * 0.45 };
          nextMeteor = ct + 7 + rand() * 10;
        }
      }
      drawCosmos();
      if (!still) craf = requestAnimationFrame(cosmosTick);
    }

    function wakeCosmos() {
      if (!craf && !document.hidden && !suspended) craf = requestAnimationFrame(cosmosTick);
    }

    window.addEventListener('pointermove', e => { cmx = e.clientX; cmy = e.clientY; }, { passive: true });
    document.addEventListener('pointerleave', () => { cmx = -1e4; cmy = -1e4; }, { passive: true });
    window.addEventListener('resize', () => { resizeCosmos(); drawCosmos(); });
    window.addEventListener('scroll', () => { if (still) drawCosmos(); else wakeCosmos(); }, { passive: true });
    document.addEventListener('visibilitychange', () => { ct0 = 0; wakeCosmos(); });
    resizeCosmos();
    drawCosmos();
    wakeCosmos();
  }

  return {
    setGravitySplit(on) { gravitySplit = !!on; },
    setEpochShift(idx) { epochShift = Number(idx || 0) * 0.45; },
    activate(on) {
      if (on && !running) {
        running = true;
        t0 = 0;
        size();
        inView = window.scrollY < (h || window.innerHeight) * 1.12;
        paint();
      } else if (!on) {
        running = false;
        release();
        leave();
        clearTimeout(echoTimer);
        rippleTime = -10;
        echoTime = -10;
        if (audible) silence();
      }
      wake();
    },
    suspend(b) {
      suspended = b;
      if (b) release();
      t0 = 0;
      wake();
    },
    paused() {
      return still;
    },
  };
})();
