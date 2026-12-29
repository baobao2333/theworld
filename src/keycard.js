/* A loose sheet tucked in Ning's letter. Only the copy goes back to her. */
window.renderKeyCard = function (detail, archive, openMail, search) {
  'use strict';
  const state = archive.getState();
  const card = document.createElement('section');
  card.className = 'keycard';
  card.setAttribute('aria-label', '重新分装');
  detail.append(card);

  if (state.evidence.includes('keys:checked')) {
    const sent = archive.getMails().some(mail => mail.id === 'mail-sleeve');
    card.innerHTML = '<p>一把开后门，挂在闻笙的柜台里。两把开阁楼，单看齿纹分不清谁来过。</p>' +
      '<p>第二段。过扣子罐时，她停了半秒。</p>' +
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

  const fields = [
    ['最初代管人全名', /^(?:戏服铺(?:老板|店主)?)?闻笙(?:女士|师傅|师父)?$/, '找出当年写下这本手记的人，别填借钥匙的人。'],
    ['开哪扇门', /^(?:北榆)?(?:夜航|店铺|铺子|店里)?的?后门(?:备用)?(?:钥匙)?$/, '往后翻到立秋那天，看她过街开了哪扇门。'],
    ['楼上哪间屋', /^(?:北榆)?(?:夜航)?的?(?:二楼|2楼|楼上)?的?阁楼(?:的?木?门)?$/, '证物乙里换过锁。开闭日志记的是哪一间？'],
    ['宁走的第几段', /^(?:第?[2二贰两](?:段|盘|段录音|盘带子)?|后[一半]段|下段)$/, '抄下艾朵在庭上认出的段号。两个包包，只有一位的名字带方括号。'],
    ['在什么旁停了半秒', /^(?:装(?:着|有)?)?(?:扣子|[钮纽]扣)(?:的)?(?:铁|玻璃)?罐子?(?:旁边?|前)?$/, '那半秒，在瓷砖和门帘之间。抄下她经过的那样东西。']
  ];
  const entry = i => '<label>' + fields[i][0] +
    '<input type="text" maxlength="24" autocomplete="off" data-key-field="' + i + '"></label>';
  card.innerHTML = '<div class="desk-actions"><button type="button" class="desk-action" data-key-search>去检索原卷 ›</button>' +
    '<small>随写随存。点「信箱」回这张散页。</small></div>' +
    '<form><fieldset><legend>第三个铜钩 · 一把</legend>' + entry(0) + entry(1) + '</fieldset>' +
    '<fieldset><legend>长信供电争议 · 证物乙 · 两把</legend>' + entry(2) + '</fieldset>' +
    '<fieldset><legend>试走录音 · 两张同名的纸套</legend>' + entry(3) + entry(4) + '</fieldset>' +
    '<div class="desk-actions"><details><summary>找不到出处？</summary>' +
    '<p>搜「第三个铜钩」，看看那年立秋。再搜「长信供电」，往庭审附件里找。</p></details>' +
    '<button class="folio-submit" type="submit">核对散页</button></div>' +
    '<p role="status" class="folio-feedback"></p></form>';
  const inputs = Array.from(card.querySelectorAll('input'));
  const feedback = card.querySelector('[role="status"]');
  card.querySelector('[data-key-search]').onclick = search;
  inputs.forEach((input, i) => { input.value = state.folioDrafts.keycard?.[i] || ''; });
  card.addEventListener('input', e => {
    e.target.removeAttribute('aria-invalid');
    feedback.textContent = '';
    archive.saveFolioDraft('keycard', inputs.map(el => el.value));
  });
  card.querySelector('form').onsubmit = e => {
    e.preventDefault();
    const values = inputs.map(el => el.value.normalize('NFKC').replace(/[\s，,。.!！、·「」【】“”《》]/g, ''));
    const first = values.findIndex((value, i) => !fields[i][1].test(value));
    if (first >= 0) {
      const [label, , hint] = fields[first];
      feedback.textContent = label + '　' + (values[first] ? hint : '这一栏还空着。');
      inputs[first].setAttribute('aria-invalid', 'true');
      feedback.scrollIntoView({ block: 'nearest' });
      return;
    }
    archive.recordEvidence('keys:checked');
    detail.querySelector('.keycard')?.scrollIntoView({ block: 'nearest' });
  };
};
