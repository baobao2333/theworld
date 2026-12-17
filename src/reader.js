(function () {
  'use strict';
  const id = n => document.getElementById(n);
  const list = q => Array.from(document.querySelectorAll(q));
  const key = 'theworld.aido.read.v1';
  const pages = list('main > section');
  const works = list('#matches .item');
  const anchors = ['hub','one','two','else'];
  const routes = new Set(pages.map(p => p.id));
  const scene = window.Aido;
  const pref = id('prefs'), toc = id('toc'), query = id('query'), filter = id('filter');
  const state = {theme:'dark', size:18, read:[], last:'', y:0};
  let current = '', selected = 0, matches = [], timer = 0, locked = false;
  try { Object.assign(state, JSON.parse(localStorage.getItem(key) || '{}')); } catch (_) {}
  function rememberPosition(){
    try { history.replaceState({y:window.scrollY},'',location.href); } catch (_) {}
  }
  function save() {
    try { localStorage.setItem(key, JSON.stringify(state)); } catch (_) {}
  }
  function appearance() {
    document.body.classList.toggle('dark', state.theme === 'dark');
    document.documentElement.style.setProperty('--read', state.size + 'px');
    list('[data-size]').forEach(b => b.classList.toggle('active', Number(b.dataset.size) === state.size));
    list('[data-theme]').forEach(b => b.classList.toggle('active', b.dataset.theme === state.theme));
  }
  function settings(open) {
    pref.hidden = !open;
    id('set').setAttribute('aria-expanded', String(open));
  }
  function menu(open) {
    toc.hidden = !open;
    id('menu').setAttribute('aria-expanded', String(open));
    id('menu').setAttribute('aria-label', open ? '关闭菜单' : '打开菜单');
    document.documentElement.classList.toggle('menu-open', open);
    document.querySelector('main').toggleAttribute('inert', open);
    if (open) {
      settings(false);
      toc.querySelector('a').focus({preventScroll:true});
    }
    scene.suspend(open);
  }
  function updateHome() {
    works.forEach(a => a.classList.toggle('seen', state.read.includes(a.hash.slice(1))));
    const start = id('start');
    if (!routes.has(state.last) || !id(state.last).classList.contains('work')) return;
    const next = id(state.last).querySelector('[rel="next"]');
    let target = state.last;
    if (state.read.includes(target) && next) target = next.hash.slice(1);
    start.href = '#' + target;
    start.title = '继续阅读《' + id(target).querySelector('h1').textContent + '》';
    start.setAttribute('aria-label',start.title);
  }
  // Keep the complete index in the document. The shelf exposes a single selection.
  const searchText = works.map(a => (a.textContent + ' ' + id(a.hash.slice(1)).textContent).toLowerCase().replace(/\s/g,''));
  function leaf(delta) {
    const count = matches.length;
    selected = count ? (selected + delta + count) % count : 0;
    works.forEach(a => { a.classList.toggle('shown', matches[selected] === a); });
    id('emptyList').hidden = !!count;
    id('before').disabled = id('after').disabled = count < 2;
    const number = n => String(n).padStart(2,'0');
    id('count').textContent = number(count ? selected+1 : 0) + '  /  ' + number(count);
  }
  function search(reset) {
    const q = query.value.toLowerCase().trim().split(/\s+/);
    const f = filter.value;
    const old = reset ? null : matches[selected];
    matches = works.filter((a,i) => (f === 'all' || f === a.dataset.cat || (f === 'new' && !a.classList.contains('seen'))) && q.every(t=>searchText[i].includes(t)));
    selected = Math.max(matches.indexOf(old),0);
    leaf(0);
  }
  function jump(where, y, smooth) {
    if (!toc.hidden) menu(false);
    settings(false);
    const anchor = anchors.indexOf(where);
    const home = anchor >= 0 || !routes.has(where);
    const previous = current;
    current = home ? 'hub' : where;
    const page = id(current);
    locked = true;
    document.documentElement.classList.toggle('at-home', home);
    pages.forEach(p => p.classList.toggle('current',p === page));
    document.title = home ? '艾朵中心页' : page.querySelector('h1').textContent + ' · 艾朵中心页';
    if (page.classList.contains('work')) {
      state.last = current;
      state.y = y || 0;
      save();
    }
    updateHome();
    if (current === 'catalog') search(false);
    const top = typeof y === 'number' ? y : (anchor > 0 ? id(where).offsetTop : 0);
    const animate = smooth && home && previous === 'hub' && !scene.paused();
    window.scrollTo({top:top,left:0,behavior:animate?'smooth':'auto'});
    scene.activate(home);
    if (previous && previous !== current) {
      page.tabIndex = -1;
      page.focus({preventScroll:true});
    }
    requestAnimationFrame(() => {locked = false; measure();});
  }
  function measure() {
    if (locked) return;
    const h = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const page = id(current);
    const reading = page.classList.contains('work');
    id('progress').style.width = reading ? Math.min(100,window.scrollY*100/h)+'%' : '0';
    if (reading) {
      state.y = window.scrollY;
      if (page.querySelector('.endmark').getBoundingClientRect().top < innerHeight && !state.read.includes(current)) {
        state.read.push(current);
        save();
      }
    }
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!locked) rememberPosition();
      save();
    },160);
  }
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  document.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b === id('menu')) { menu(toc.hidden); return; }
    if (e.target === toc) { menu(false); return; }
    if (b === id('set')) {settings(pref.hidden);return;}
    if (!pref.contains(e.target)) settings(false);
    if (b && b.dataset.size) state.size = Number(b.dataset.size);
    if (b && b.dataset.theme) state.theme = b.dataset.theme;
    if (b && pref.contains(b)) {appearance();save();measure();}
    if (b === id('before')) leaf(-1);
    if (b === id('after')) leaf(1);
    const a = e.target.closest('a[href^="#"]');
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const where = a.hash.slice(1);
    const dest = a.id === 'start' && state.last === where && !state.read.includes(where) ? state.y : undefined;
    rememberPosition();
    if (location.hash !== a.hash) {
      try {history.pushState({},'',a.hash);} catch (_) {location.hash=a.hash;}
    }
    jump(where,dest,true);
  });
  document.addEventListener('keydown',e => {
    if (e.key === 'Tab' && !toc.hidden) {
      const links = [id('menu'),...toc.querySelectorAll('a')];
      const i = links.indexOf(document.activeElement);
      e.preventDefault();
      links[(i+links.length+(e.shiftKey?-1:1))%links.length].focus({preventScroll:true});
      return;
    }
    if (e.key === 'Escape') {
      if (!toc.hidden) {menu(false);id('menu').focus();}
      settings(false);
    }
    if (current === 'catalog' && toc.hidden && e.target !== filter) {
      if (e.target === query) {
        if (e.key === 'Enter' && matches.length) matches[selected].click();
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        leaf(e.key === 'ArrowLeft' ? -1 : 1);
      }
    }
    if (current === 'hub' && toc.hidden && ['ArrowUp','ArrowDown','PageDown','PageUp'].includes(e.key)) {
      e.preventDefault();
      const i = Math.round(window.scrollY/id('one').offsetHeight);
      const k = Math.min(3,Math.max(0,i+(e.key.endsWith('Up')?-1:1)));
      window.scrollTo({top:k*id('one').offsetHeight,behavior:scene.paused()?'auto':'smooth'});
    }
  });
  let touch;
  id('shelf').addEventListener('touchstart',e => {touch=e.touches[0];},{passive:true});
  id('shelf').addEventListener('touchend',e => {
    if (!touch) return;
    const diff = e.changedTouches[0].clientX-touch.clientX;
    if (Math.abs(diff)>50 && Math.abs(diff)>Math.abs(e.changedTouches[0].clientY-touch.clientY)) {
      e.preventDefault();leaf(diff>0?-1:1);
    }
    touch=null;
  },{passive:false});
  window.addEventListener('popstate',e => jump(location.hash.slice(1), e.state ? e.state.y : undefined));
  window.addEventListener('scroll',measure,{passive:true});
  window.addEventListener('pagehide',save);
  query.addEventListener('input',()=>search(true));
  filter.addEventListener('change',()=>search(true));
  appearance();
  jump(location.hash.slice(1),history.state ? history.state.y : undefined);
})();
