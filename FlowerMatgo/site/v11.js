/* 토몽이맞고 v11 — 특수 행동 칩(폭탄·흔들기·더미 뒤집기·국진) 슬림 토큰 재설계
   1) 전용 3D 아이콘 주입: 폭탄·국진은 신규 webp(assets/v11), 흔들기는 기존 rani-shake-bell-v1.webp,
      더미 뒤집기는 app.js가 넣은 v6 회전 화살표(.v6-ic--flip)를 그대로 쓴다.
   2) 국진 칩의 이모지(술병) 글자를 3D 국진 아이콘으로 교체 — 유니코드 임시 아이콘 0.
   3) 칩 줄이 넘칠 때(4칩 등) 가로 스크롤 페이드 상태 클래스(v11-scroll / -start / -end) 관리.
   동작(판 로직·연출·VFX)은 app.js ~ v10.js 그대로. 0 SVG · 0 유니코드 임시 아이콘. */
(function () {
  'use strict';
  if (window.__tomongiV11) return;
  window.__tomongiV11 = true;

  var ROOT = document.getElementById('app');
  if (!ROOT) return;

  var STATS = window.__v11Stats = { chipsDecorated: 0, iconsAdded: 0, gookjinCleaned: 0, scrollOverflowSeen: 0 };
  var STATE = window.__v11State = { chips: [], overflow: false, boxes: 0 };

  // v18: function safe(fn, fallback) 는 v18.js 의 공통 window.safe 하나로 통합
  function stat(k, n) { try { STATS[k] = (STATS[k] || 0) + (n || 1); } catch (e) { /* v18: 통계 기록 베스트에포트 */ } }

  var ICON_CLASS = { bomb: 'v11-chip-ic--bomb', shake: 'v11-chip-ic--shake', gookjin: 'v11-chip-ic--gookjin' };

  function makeIcon(action) {
    var ic = document.createElement('span');
    ic.className = 'v11-chip-ic ' + ICON_CLASS[action];
    ic.setAttribute('aria-hidden', 'true');
    return ic;
  }

  /* 국진: 술병 이모지가 붙은 "국진: 열댓/쌍피" 를 [국진 3D 아이콘] + "국진: 열댓/쌍피" 로 바꾼다 */
  function decorateGookjin(chip) {
    if (chip.getAttribute('data-v11-icon') === 'gookjin') return false;
    var txt = chip.textContent || '';
    var m = txt.search(/[\uAC00-\uD7A3]/);
    var label = (m >= 0 ? txt.slice(m) : txt).trim();
    if (!label) return false;
    chip.textContent = '';
    chip.appendChild(makeIcon('gookjin'));
    chip.appendChild(document.createTextNode(label));
    chip.setAttribute('data-v11-icon', 'gookjin');
    chip.setAttribute('data-v11-chip', 'gookjin');
    stat('iconsAdded'); stat('gookjinCleaned');
    return true;
  }

  function decorateIcon(chip, action) {
    if (chip.getAttribute('data-v11-icon') === action) return false;
    if (chip.querySelector(':scope > .v11-chip-ic')) {
      chip.setAttribute('data-v11-icon', action);
      chip.setAttribute('data-v11-chip', action);
      return false;
    }
    chip.insertBefore(makeIcon(action), chip.firstChild);
    chip.setAttribute('data-v11-icon', action);
    chip.setAttribute('data-v11-chip', action);
    stat('iconsAdded');
    return true;
  }

  function trimLeadSpace(chip) {
    // app.js가 넣은 아이콘 뒤 공백 텍스트는 flex gap과 겹치므로 다듬는다
    for (var i = 0; i < chip.childNodes.length; i++) {
      var n = chip.childNodes[i];
      if (n.nodeType === 3) {
        if (/^\s+$/.test(n.nodeValue) && i > 0) { n.nodeValue = ''; break; }
        if (/^\s+\S/.test(n.nodeValue)) { n.nodeValue = n.nodeValue.replace(/^\s+/, ''); break; }
      }
    }
  }

  function decorateChip(chip) {
    var action = chip.getAttribute('data-action');
    if (!action) return false;
    if (action === 'bomb' || action === 'shake') return decorateIcon(chip, action);
    if (action === 'gookjin') return decorateGookjin(chip);
    if (action === 'flip') {
      if (chip.getAttribute('data-v11-icon') === 'flip') return false;
      var ic = chip.querySelector('.v6-ic--flip');
      if (!ic) return false;
      ic.setAttribute('data-v11-flip', '1');
      trimLeadSpace(chip);
      chip.setAttribute('data-v11-icon', 'flip');
      chip.setAttribute('data-v11-chip', 'flip');
      stat('iconsAdded');
      return true;
    }
    return false;
  }

  function decorateAll() {
    var chips = ROOT.querySelectorAll('.scene--game .special-controls .action-chip');
    var list = [];
    var changed = 0;
    for (var i = 0; i < chips.length; i++) {
      if (decorateChip(chips[i])) changed += 1;
      list.push((chips[i].getAttribute('data-action') || '') + ':' + (chips[i].innerText || '').replace(/\s+/g, ' ').trim());
    }
    STATE.chips = list;
    if (changed) stat('chipsDecorated', changed);
    return changed;
  }

  /* 넘침(4칩 등)일 때만 양끝 페이드 — 스크롤 위치에 따라 시작/끝 페이드 전환 */
  function markOverflow() {
    var boxes = ROOT.querySelectorAll('.scene--game .special-controls');
    var overflow = false;
    for (var i = 0; i < boxes.length; i++) {
      var box = boxes[i];
      var max = box.scrollWidth - box.clientWidth;
      var has = max > 1;
      var atEnd = has && box.scrollLeft >= max - 1;
      var atStart = box.scrollLeft <= 1;
      box.classList.toggle('v11-scroll', has);
      box.classList.toggle('v11-scroll-start', has && !atStart);
      box.classList.toggle('v11-scroll-end', has && atEnd);
      box.setAttribute('data-v11-overflow', has ? '1' : '0');
      if (has) {
        overflow = true;
        if (box.getAttribute('data-v11-seen') !== '1') { box.setAttribute('data-v11-seen', '1'); stat('scrollOverflowSeen'); }
      }
    }
    STATE.overflow = overflow;
    STATE.boxes = boxes.length;
  }

  // ================================================================ enhance loop
  var mutating = false;
  function enhance() {
    if (mutating) return;
    mutating = true;
    try {
      decorateAll();
      markOverflow();
    } catch (e) { /* v18: 족보·배수 칩 강화 루프 베스트에포트 — 한 요소 실패가 게임을 멈추지 않게 */ }
    mutating = false;
  }

  var scheduled = false;
  function schedule() {
    if (scheduled || mutating) return;
    scheduled = true;
    requestAnimationFrame(function () { scheduled = false; enhance(); });
  }

  // v18: #app childList 감시는 공유 디스패처(v18.js)의 단일 MutationObserver 로 통합
  window.__tomongiObs.subscribeRootChild(schedule);
  window.addEventListener('resize', schedule);
  ROOT.addEventListener('scroll', function () { safe(markOverflow); }, true);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) schedule(); });
  setInterval(function () { if (!document.hidden) enhance(); }, 200);
  schedule();
  setTimeout(enhance, 90);
  setTimeout(enhance, 380);
  setTimeout(enhance, 900);
})();
