/* Two prints, one faulty transcription. No clearance credit for the reader's private note. */
window.createPostcardDesk = function (options) {
  'use strict';
  const { desk, archive, escapeHtml: esc, search, openMail } = options;
  const body = desk.querySelector('#bridgeBody');
  const task = desk.querySelector('#bridgeTask');
  const prints = [...desk.querySelectorAll('[data-bridge-print]')];
  const lines = archive.getPostcardLines();
  const places = { night: '夜景', fog: '雾中', aside: '另存' };
  const enclosures = { bowl: '「剩了大半碗。」', call: '「礼拜一，我是想你来的。」', plain: '只寄两张原样的复印件' };
  const slot = lines.length;
  let stage, notes, sent;

  const radio = (group, value, text, checked) =>
    '<label><input type="radio" name="' + group + '" value="' + value + '"' + (checked ? ' checked' : '') +
    '><span>' + esc(text) + '</span></label>';

  function directions(terms) {
    return '<details class="bridge-help"><summary>找不到原件？</summary><p>从这些卷名查起，已经填过的会留在桌上。</p>' +
      terms.map(term => '<button type="button" class="desk-action" data-bridge-search="' + esc(term) + '">' +
        esc(term) + ' ›</button>').join('') + '</details>';
  }

  function fragments() {
    task.textContent = '点桥看旧注。把抄下来的字放回片背，黑线下的字也算。没写在片上的，另存。';
    return '<div class="bridge-lines">' + lines.map(({ text }, i) =>
      '<div role="group" aria-label="' + esc(text) + '" class="bridge-row"><p>' + esc(text) + '</p><div>' +
      Object.entries(places).map(([key, label]) => radio('row' + i, key, label, notes[i] === key)).join('') +
      '</div></div>').join('') + '</div>';
  }

  function field(index) {
    return '<input type="text" class="bridge-number" inputmode="numeric" maxlength="24" autocomplete="off" ' +
      'data-entry="' + index + '" value="' + esc(notes[slot + index]) + '">';
  }

  function dates() {
    task.textContent = '矮窗下试袋口用的哪张？点选原片，校对旧注。';
    return '<div class="bridge-dates"><p>「卡片落到袋底。窗外那只手，摸到的都是粗布。」</p>' +
      '<div class="bridge-hand" role="group" aria-label="试袋口的人">' +
      '<label>窗外是 <input type="text" class="bridge-number" data-entry="1" value="' + esc(notes[slot + 1]) +
      '" maxlength="24" autocomplete="off" placeholder="姓名"> 的</label>' +
      radio('hand', 'left', '左手', notes[slot + 4] === 'left') + radio('hand', 'right', '右手', notes[slot + 4] === 'right') +
      '</div><blockquote>「她把这张卡翻过来给我看。等她替我试好那条歪背带，雨都停了。」<small>借伞人的口述 · 缺年款</small></blockquote>' +
      '<label>送包那天，日数册划到第 ' + field(2) + ' 格。</label>' +
      '<label>从看卡到取包，借伞人过了 ' + field(3) + ' 年。</label></div>';
  }

  function reply() {
    task.textContent = '两张明信片，隔了二十四年。点图切换近岸和全景。';
    return '<div class="bridge-response"><p>那天，一扇窗，两边都是艾朵的手。她把接信的右手收回来，试了试没人接的时候。</p>' +
      '<p>好多年前，她把这张卡翻给借伞人看，说「他这两天胃口倒好」。姑娘只应了声「嗯」。</p>' +
      '<p>「剩了大半碗」在另一张上。这回他吃了多少，谁也没写。</p>' +
      (sent ? '<p class="bridge-sent-note">已经寄出 · ' + esc(enclosures[sent]) + '</p>' :
        '<p class="bridge-question">给借伞人寄回两张复印件。要在信封里另外夹一句话吗？</p>' +
        '<div class="bridge-enclosures" role="group" aria-label="另附便条">' +
        Object.entries(enclosures).map(([key, label]) => radio('extra', key, label, false)).join('') + '</div>') +
      '</div>';
  }

  function record() {
    if (stage === 'sort') return '';
    const recap = Object.entries(places).map(([key, label]) => '<p><b>' + label + '</b>　' +
      lines.filter(line => line.place === key).map(line => '「' + esc(line.text) + '」').join(' ') + '</p>').join('');
    return '<details class="bridge-recap"><summary>重看核过的抄录</summary>' + recap +
      (stage === 'reply' ? '<p>试袋口的是雾中那张，夹在第一万五千格。送包那天又划过两格。' +
        '北榆只过了两天，借伞人那边从二一八六到了二二零六。</p>' : '') + '</details>';
  }

  function render() {
    const { evidence, folioDrafts } = archive.getState();
    const known = key => evidence.includes('postcards:' + key);
    notes = folioDrafts.postcards || Array(slot + 5).fill('');
    stage = known('filed') ? 'reply' : known('sorted') ? 'date' : 'sort';
    // A merge can bring in two sent notes. Match the first recorded choice, like the letter.
    const sentId = evidence.find(id => Object.keys(enclosures).some(key => id === 'postcards:' + key));
    sent = sentId?.slice('postcards:'.length);
    desk.dataset.step = stage;
    desk.classList.toggle('bridge-sent', !!sent);
    for (const print of prints) {
      const selected = stage === 'date' && notes[slot] === print.dataset.bridgePrint;
      print.setAttribute('aria-pressed', String(selected || (stage === 'reply' && !!sent)));
      print.setAttribute('aria-label', places[print.dataset.bridgePrint] +
        (stage === 'reply' ? ' · 放大近岸' : stage === 'date' ? ' · 选为试袋口的原片' : ' · 翻看旧注'));
    }
    const main = stage === 'sort' ? fragments() : stage === 'date' ? dates() : reply();
    const label = stage === 'sort' ? '核对片背' : stage === 'date' ? '核对旧注' : sent ? '拆开回信 ›' : '封好寄出';
    const help = stage === 'sort' ? directions(['雾崖那碗凉面', '借伞人']) :
      stage === 'date' ? directions(['收信人的口袋', '借伞人']) : '<small>' + (sent ? '借伞人已回信' : '可以改选，寄出后留底。') + '</small>';
    body.innerHTML = '<form>' + main + '<p role="status" class="bridge-feedback"></p>' +
      '<div class="bridge-foot">' + help + '<button type="submit" class="desk-action is-primary">' + label +
      '</button></div>' + record() + '</form>';
  }

  function hint(message) {
    const feedback = body.querySelector('.bridge-feedback');
    feedback.textContent = message;
    if (message) feedback.scrollIntoView({ block: 'nearest' });
  }
  function save() {
    hint('');
    archive.saveFolioDraft('postcards', notes);
  }
  desk.addEventListener('click', e => {
    if (e.target.closest('[data-bridge-letter]')) return openMail('mail-bridge');
    const lookup = e.target.closest('[data-bridge-search]');
    if (lookup) return search(lookup.dataset.bridgeSearch);
    const print = e.target.closest('[data-bridge-print]');
    if (!print) return;
    if (stage === 'date') {
      for (const item of prints) item.setAttribute('aria-pressed', String(item === print));
      notes[slot] = print.dataset.bridgePrint;
      save();
    } else {
      print.setAttribute('aria-pressed', String(print.getAttribute('aria-pressed') !== 'true'));
    }
  });
  body.addEventListener('input', ({ target }) => {
    if (target.name === 'extra') return hint('');
    if (target.name === 'hand') notes[slot + 4] = target.value;
    else if (target.dataset.entry) notes[slot + Number(target.dataset.entry)] = target.value;
    else notes[Number(target.name.slice(3))] = target.value;
    save();
  });

  function checkDates() {
    if (!notes[slot]) return '先在上面点选一张桥景。';
    const owner = notes[slot + 1].normalize('NFKC').replace(/\s/g, '').replace(/的?(左|右)?手$/, '');
    const hand = notes[slot + 4];
    const [day, years] = notes.slice(slot + 2, slot + 4).map(value =>
      value.normalize('NFKC').replace(/[\s,]/g, '').replace(/^第/, '').replace(/[日格年]$/, '').replaceAll('〇', '零'));
    if (!owner || !hand) return '试袋口的旧注还少一笔。找找是谁把针别在了袖口。';
    if (!day || !years) return '两边的日历走得不一样，还有数字没填。';
    if (notes[slot] !== 'fog') return '试完袋口，她合上册子前又读了一次小字。她念的是什么面？';
    if (!/^(?:艾朵(?:自己|本人)?|我|aido)$/i.test(owner) || hand !== 'left')
      return '一回是叠好的毛巾，一回是撤回的手。看看试口袋的手记里，谁把哪只手搁在了膝头。';
    if (!['15002', '一万五千零二', '一万五千零两', '一五零零二'].includes(day))
      return '送包那天，她从针线筐底翻出日数册。先看她划过几格，再看她在哪一格画了窗。';
    if (!['20', '二十', '二零', '廿'].includes(years))
      return '借走伞、归还伞、取走包。她敲过三次门，每次都报了自己那边的年份。';
    return '';
  }

  body.addEventListener('submit', e => {
    e.preventDefault();
    if (stage === 'sort') {
      if (lines.some((line, i) => !notes[i])) return hint('还有字条没安放。拿不准时，可以点桥看旧注。');
      const disputed = lines.find((line, i) => line.place !== notes[i]);
      if (disputed) return hint(disputed.hint);
      archive.recordEvidence('postcards:sorted');
    } else if (stage === 'date') {
      const problem = checkDates();
      if (problem) return hint(problem);
      archive.recordEvidence('postcards:filed');
    } else {
      if (!sent) {
        const pick = e.target.elements.extra.value;
        if (!pick) return hint('选一张便条，或只寄复印件。');
        archive.recordEvidence('postcards:' + pick);
      }
      return openMail('mail-bridge-back');
    }
    desk.scrollTop = 0;
    task.focus({ preventScroll: true });
  });
  return { render };
};
