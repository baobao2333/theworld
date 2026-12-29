/* Loose sheets tucked in Ning's letters. Only copies go back to her. */
window.renderMailSheet = function (detail, mailId, archive, openMail, search) {
  'use strict';
  const state = archive.getState();
  const breakfast = mailId === 'mail-breakfast';
  const draft = breakfast ? 'breakfast' : 'keycard';
  const card = document.createElement('section');
  card.className = 'keycard';
  card.setAttribute('aria-label', breakfast ? '早点铺签领单' : '重新分装');
  detail.append(card);

  if (breakfast && state.evidence.includes('breakfast:checked')) {
    card.innerHTML = '<p>七十一年，两张单子的桌边换了个人。第一份带给跑完早操的小满，后一份交到七十八岁的小满手里。</p>' +
      '<button type="button" class="desk-action" data-enclosed-mail="mail-breakfast-back">账本里还有一张字条 ›</button>';
    return;
  }
  if (!breakfast && state.evidence.includes('keys:checked')) {
    const sent = archive.getMails().some(mail => mail.id === 'mail-sleeve');
    card.innerHTML = '<p>一把开后门，挂在闻笙的柜台里。两把开阁楼，单看齿纹分不清谁来过。</p>' +
      '<p>第二段。过扣子罐时，她停了半秒。到了二一一二年，公证员喊她「包包」，她应了一声，船契上却落了一个「宁」。</p>' +
      (sent ? '<button type="button" class="desk-action" data-read-sleeve>拆开宁的回信 ›</button>' :
        '<p>两张旧纸套都保留原名。另给宁抄一句庭上的话，寄出去就不能改了。</p>' +
        '<div class="sleeve-lines"><button type="button" data-sleeve="machine">「我把缝纫机停下来。」</button>' +
        '<button type="button" data-sleeve="jar">「过扣子罐，停半秒。」</button>' +
        '<button type="button" data-sleeve="answer">「认不出来。」</button></div>');
    card.addEventListener('click', e => {
      const button = e.target.closest('button');
      if (!button) return;
      if (button.dataset.sleeve) archive.recordEvidence('sleeve:' + button.dataset.sleeve);
      openMail('mail-sleeve');
    });
    return;
  }

  const fields = breakfast ? [
    ['坐在店里的人', /^(?:引航员)?乔岑$/, '左满舵是电台里的名字。翻到第十周的第二天，谁来兑现了这场赌？'],
    ['打算带给谁', /^(?:乔岑的?(?:闺女|女儿))?乔?小满$/, '他抬头看钟的时候，谁快跑完操了？往下翻几年，找找跟着他学开船的孩子叫什么。'],
    ['坐在店里的人', /^宁$/, '十二号那份赊到十七号才来领。报出外号的人，和当晚猜中船的人，还是同一个吗？'],
    ['谁接过了桶', /^乔?小满$/, '跟着桶走到乔家老楼楼下。是谁下来的？'],
    ['两回相同的三个字', /^饼单包$/, '找老板揭开桶盖的那一刻。两次开口的人不同，第一句话的开头却一样。']
  ] : [
    ['最初代管人全名', /^(?:戏服铺(?:老板|店主)?)?闻笙(?:女士|师傅|师父)?$/, '找出当年写下这本手记的人，别填借钥匙的人。'],
    ['开哪扇门', /^(?:北榆)?(?:夜航|店铺|铺子|店里)?的?后门(?:备用)?(?:钥匙)?$/, '往后翻到立秋那天，看她过街开了哪扇门。'],
    ['楼上哪间屋', /^(?:北榆)?(?:夜航)?的?(?:二楼|2楼|楼上)?的?阁楼(?:的?木?门)?$/, '证物乙里换过锁。开闭日志记的是哪一间？'],
    ['宁走的第几段', /^(?:第?[2二贰两](?:段|盘|段录音|盘带子)?|后一段|下段)$/, '抄下艾朵在庭上认出的段号。两个包包，只有一位的名字带方括号。'],
    ['在什么旁停了半秒', /^(?:装(?:着|有)?)?(?:扣子|[钮纽]扣)(?:的)?(?:铁|玻璃)?罐子?(?:旁边?|前)?$/, '那半秒，在瓷砖和门帘之间。抄下她经过的那样东西。'],
    ['落笔签「宁」的文书', /^(?:沧连船厂的?)?(?:双体测量|测量|测绘|购|买)?船(?:契[约书]?|舶?(?:买卖|转让|过户)?(?:合同|契约|协议|转让单))(?:买受人一?栏)?$/, '庭审卷还有一份续卷。雨夹雪那天，公证员喊了一声「包包」，她把哪张纸挪到自己跟前？']
  ];
  const entry = i => '<label>' + fields[i][0] +
    '<input type="text" maxlength="24" autocomplete="off" data-key-field="' + i + '"></label>';
  const group = (title, ...indexes) => '<fieldset><legend>' + title + '</legend>' +
    indexes.map(entry).join('') + '</fieldset>';
  const rows = breakfast ?
    group('2097 · 猜船第十周', 0, 1) + group('2168 · 海图 H-113', 2, 3) + group('老板揭开桶盖时', 4) :
    group('第三个铜钩 · 一把', 0, 1) + group('长信供电争议 · 证物乙 · 两把', 2) +
    group('试走录音 · 两张同名的纸套', 3, 4) + group('两个名字 · 同一位买受人', 5);
  const hint = breakfast ? '先搜「左满舵」，去听第十周的水下录音。再搜「H-113」，看看十一月十七日的早点铺。' :
    '搜「第三个铜钩」，看看那年立秋。再搜「长信供电」，留意庭审附件和续卷。';
  card.innerHTML = '<div class="desk-actions"><button type="button" class="desk-action" data-key-search>去检索原卷 ›</button>' +
    '<small>随写随存。点「信箱」回这张散页。</small></div>' +
    '<form>' + rows +
    '<div class="desk-actions"><details><summary>找不到出处？</summary>' +
    '<p>' + hint + '</p></details>' +
    '<button class="folio-submit" type="submit">核对散页</button></div>' +
    '<p role="status" class="folio-feedback"></p></form>';
  const inputs = Array.from(card.querySelectorAll('input'));
  const feedback = card.querySelector('[role="status"]');
  card.querySelector('[data-key-search]').onclick = search;
  inputs.forEach((input, i) => { input.value = state.folioDrafts[draft]?.[i] || ''; });
  card.addEventListener('input', e => {
    e.target.removeAttribute('aria-invalid');
    feedback.textContent = '';
    archive.saveFolioDraft(draft, inputs.map(el => el.value));
  });
  card.querySelector('form').onsubmit = e => {
    e.preventDefault();
    const values = inputs.map(el => el.value.normalize('NFKC').replace(/[\s，,。.!！、·「」【】“”《》]/g, ''));
    const first = values.findIndex((value, i) => !fields[i][1].test(value));
    if (first >= 0) {
      const [label, , hint] = fields[first];
      const part = inputs[first].closest('fieldset').querySelector('legend').textContent;
      feedback.textContent = part + ' · ' + label + '　' + (values[first] ? hint : '这一栏还空着。');
      inputs[first].setAttribute('aria-invalid', 'true');
      feedback.scrollIntoView({ block: 'nearest' });
      return;
    }
    archive.recordEvidence(breakfast ? 'breakfast:checked' : 'keys:checked');
    if (breakfast) openMail('mail-breakfast-back');
    else detail.querySelector('.keycard')?.scrollIntoView({ block: 'nearest' });
  };
};
