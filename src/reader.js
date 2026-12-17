(function () {
  'use strict';
  const byId = id => document.getElementById(id);
  const all = query => Array.from(document.querySelectorAll(query));
  const key = 'theworld.aido.read.v1';
  const pages = all('main > section');
  const entries = all('#matches .item');
  const pref = byId('prefs');
  const mask = byId('mask');
  const routes = new Set(pages.map(x => x.id));
  let filter = 'all', current = '', zoomButton, timer, locked = false;
  let state = {theme:'light', size:18, read:[], last:'', y:0};
  try { Object.assign(state, JSON.parse(localStorage.getItem(key) || '{}')); } catch (_) {}
  function save() {
    try { localStorage.setItem(key, JSON.stringify(state)); } catch (_) {}
  }
  function settings() {
    document.body.classList.toggle('dark', state.theme === 'dark');
    document.documentElement.style.setProperty('--read', state.size + 'px');
    all('[data-size]').forEach(b => b.classList.toggle('active', Number(b.dataset.size) === state.size));
    all('[data-theme]').forEach(b => b.classList.toggle('active', b.dataset.theme === state.theme));
  }
  function toggleSettings(open) {
    pref.hidden = !open;
    byId('set').setAttribute('aria-expanded', String(open));
  }
  function updateHome() {
    all('.item').forEach(a => a.classList.toggle('seen', state.read.includes(a.hash.slice(1))));
    const start = byId('start');
    if (!routes.has(state.last)) return;
    const lastPage = byId(state.last);
    const next = lastPage.querySelector('[rel="next"]');
    let target = state.last;
    if (state.read.includes(target) && next) target = next.hash.slice(1);
    start.href = '#' + target;
    start.textContent = '继续阅读　→';
    start.title = byId(target).querySelector('h1').textContent;
  }
  const searchText = entries.map(a => (a.textContent + ' ' + byId(a.hash.slice(1)).textContent).toLowerCase().replace(/\s/g,''));
  function search() {
    const q = byId('query').value.toLowerCase().trim().split(/\s+/);
    let count = 0;
    entries.forEach((a,i) => {
      const match = (filter === 'all' || filter === a.dataset.cat || (filter === 'new' && !a.classList.contains('seen'))) && q.every(t => searchText[i].includes(t));
      a.style.display = match ? '' : 'none';
      if (match) count++;
    });
    all('#filter button').forEach(b => b.classList.toggle('active', filter === b.dataset.f));
    byId('count').textContent = count ? '共 ' + count + ' 篇　 /　 已读 ' + state.read.length + ' 篇' : '没找到相符的篇目。换个词，或试试「全部」。';
  }
  function closeArt() {
    if (mask.hidden) return;
    mask.hidden = true;
    document.body.style.overflow = '';
    mask.querySelector('img').removeAttribute('src');
    zoomButton.focus({preventScroll:true});
  }
  function jump(id, y) {
    locked = true;
    closeArt();
    toggleSettings(false);
    const anchor = ['one','two','else'].includes(id);
    current = anchor || !routes.has(id) ? 'hub' : id;
    const page = byId(current);
    pages.forEach(p => p.classList.toggle('current', p === page));
    const title = page.querySelector('h1').textContent;
    document.title = current === 'hub' ? title : title + ' · 艾朵中心页';
    const work = page.classList.contains('work');
    if (work) {
      state.last = current; state.y = y || 0;
      save();
    }
    updateHome();
    if (current === 'catalog') search();
    if (typeof y === 'number') window.scrollTo(0,y);
    else if (anchor) window.scrollTo(0,byId(id).getBoundingClientRect().top + window.scrollY - 52);
    else window.scrollTo(0,0);
    requestAnimationFrame(() => {locked = false; measure();});
  }
  function measure() {
    if (locked) return;
    const h = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const page = byId(current);
    const isWork = page.classList.contains('work');
    byId('progress').style.width = isWork ? Math.min(100, window.scrollY * 100 / h) + '%' : '0';
    if (isWork) {
      state.y = window.scrollY;
      if (page.querySelector('.endmark').getBoundingClientRect().top < innerHeight && !state.read.includes(current)) {
        state.read.push(current);
        save();
      }
    }
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!locked) history.replaceState({y:window.scrollY},'',location.href);
      save();
    },140);
  }
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  document.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b === byId('set')) {toggleSettings(pref.hidden);return;}
    if (!pref.contains(e.target)) toggleSettings(false);
    if (b && b.dataset.size) state.size = Number(b.dataset.size);
    if (b && b.dataset.theme) state.theme = b.dataset.theme;
    if (b && b.dataset.f) {filter = b.dataset.f;search();}
    if (b && pref.contains(b)) {settings();save();measure();}
    if (b && b.classList.contains('imagebtn')) {
      zoomButton = b;
      const img = mask.querySelector('img');
      img.src = b.querySelector('img').src;
      img.classList.remove('full');
      document.body.style.overflow = 'hidden';
      mask.hidden = false;
      mask.scrollTop = mask.scrollLeft = 0;
      mask.querySelector('button').focus();
    }
    if (mask.contains(e.target)) {
      if (e.target.tagName === 'IMG') e.target.classList.toggle('full');
      else closeArt();
    }
    const a = e.target.closest('a[href^="#"]');
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const id = a.hash.slice(1);
    const dest = a.id === 'start' && state.last === id && !state.read.includes(id) ? state.y : undefined;
    history.replaceState({y:window.scrollY},'',location.href);
    if (location.hash !== a.hash) history.pushState({},'',a.hash);
    jump(id, dest);
  });
  document.addEventListener('keydown',e => {
    if (e.key === 'Escape') {closeArt();toggleSettings(false);}
    if (!mask.hidden && e.key === 'Tab') {e.preventDefault();mask.querySelector('button').focus();}
  });
  window.addEventListener('popstate',e => jump(location.hash.slice(1), e.state ? e.state.y : undefined));
  window.addEventListener('scroll',measure,{passive:true});
  window.addEventListener('pagehide',save);
  byId('query').addEventListener('input',search);
  settings();
  jump(location.hash.slice(1),history.state ? history.state.y : undefined);
})();
