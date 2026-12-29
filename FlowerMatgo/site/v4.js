/* 토몽이맞고 v4 — 팝업 한 화면 핏 구조화(고정 헤더 · 스크롤 본문 · 고정 CTA) + 승리 콘페티 */
(function () {
  'use strict';
  if (window.__tomongiV4) return;
  window.__tomongiV4 = true;

  var scrollMemo = new Map();
  var scheduled = false;

  function make(tag, cls) {
    var el = document.createElement(tag);
    if (cls) el.className = cls;
    return el;
  }

  function boxKey(box) {
    var h = box.querySelector('h2');
    return (box.className || '') + '::' + (h ? (h.textContent || '').trim().slice(0, 30) : '');
  }

  function isMajorBtn(el) {
    return !!(el && el.matches && el.matches('.btn--primary, .btn--warm, .attend-claim-btn, .claim-all-btn'));
  }

  function enhanceBox(box) {
    if (!box || box.dataset.v4 === '1') return;
    box.dataset.v4 = '1';
    var key = boxKey(box);
    var prevScroll = scrollMemo.get(key) || 0;

    var kids = Array.prototype.slice.call(box.children);
    if (!kids.length) return;

    var head = make('div', 'v4m-head');
    var bodyWrap = make('div', 'v4m-body-wrap');
    var body = make('div', 'v4m-body');
    var foot = make('div', 'v4m-foot');
    bodyWrap.appendChild(body);

    var used = new Set();
    var isResult = box.classList.contains('result-box');
    var isExit = box.classList.contains('flower-exit-box');
    var isMissionDialog = box.classList.contains('mission-dialog');
    var isDecision = box.matches('.modal-box--choice, .modal-box--match') || isMissionDialog || box.classList.contains('modal-box');
    var headSel = '.gallery-heading, .help-heading';
    var footGroupSel = '.missions-actions, .result-actions, .flower-exit-actions, .choice-actions, .decision-cancel, .triple-secondary';

    function takeHead(el) { used.add(el); head.appendChild(el); }
    function takeFoot(el) { used.add(el); foot.appendChild(el); }
    var footTimers = [];

    var heading = null;
    for (var i = 0; i < kids.length; i++) {
      if (kids[i].matches && kids[i].matches(headSel)) { heading = kids[i]; break; }
    }

    if (heading) {
      takeHead(heading);
      // trailing button groups and standalone buttons at the very end (keep DOM order)
      var trail = [];
      for (var j = kids.length - 1; j >= 0; j--) {
        var el = kids[j];
        if (used.has(el)) continue;
        if (el.matches(footGroupSel)) { trail.push(el); continue; }
        if (el.tagName === 'BUTTON' || el.classList.contains('decision-timer')) { trail.push(el); continue; }
        break;
      }
      trail.reverse().forEach(takeFoot);
    } else if (isResult) {
      head.classList.add('v4m-head--center', 'v4m-head--ribbon');
      var ribbon = box.querySelector(':scope > .result-ribbon');
      if (ribbon) takeHead(ribbon);
      var ra = box.querySelector(':scope > .result-actions');
      if (ra) takeFoot(ra);
    } else if (isExit) {
      head.classList.add('v4m-head--center');
      var eh = box.querySelector(':scope > h2');
      if (eh) takeHead(eh);
      var ea = box.querySelector(':scope > .flower-exit-actions');
      if (ea) takeFoot(ea);
    } else {
      // decision-style dialogs: kicker + h2 -> centered head; footer groups + timer + trailing buttons
      head.classList.add('v4m-head--center');
      var kicker = box.querySelector(':scope > .decision-kicker');
      if (kicker) takeHead(kicker);
      var h2 = box.querySelector(':scope > h2');
      if (h2) takeHead(h2);
      var hasGroup = false;
      for (var k = 0; k < kids.length; k++) {
        var c = kids[k];
        if (used.has(c)) continue;
        if (c.matches(footGroupSel)) { takeFoot(c); hasGroup = true; continue; }
        if (c.classList.contains('decision-timer')) { footTimers.push(c); takeFoot(c); continue; }
      }
      if (!hasGroup) {
        var trail2 = [];
        for (var m = kids.length - 1; m >= 0; m--) {
          var t = kids[m];
          if (used.has(t)) continue;
          if (t.tagName === 'BUTTON') { trail2.push(t); continue; }
          break;
        }
        trail2.reverse().forEach(takeFoot);
      }
    }

    // remaining children -> body
    for (var b = 0; b < kids.length; b++) {
      if (!used.has(kids[b])) body.appendChild(kids[b]);
    }

    // --- footer post-processing ---
    var directButtons = Array.prototype.slice.call(foot.children).filter(function (c) { return c.tagName === 'BUTTON'; });
    var onlyButtons = directButtons.length > 0 && directButtons.length === foot.children.length;
    if (onlyButtons) {
      var major = directButtons.filter(isMajorBtn);
      var minor = directButtons.filter(function (b) { return !isMajorBtn(b); });
      if (minor.length >= 2) {
        var row = make('div', 'v4m-foot-row');
        minor.forEach(function (b) { row.appendChild(b); });
        foot.insertBefore(row, foot.firstChild);
        major.forEach(function (b) { foot.appendChild(b); });
      } else if (major.length && minor.length) {
        major.forEach(function (b) { foot.appendChild(b); });
        minor.forEach(function (b) { foot.appendChild(b); });
      }
    }

    // result actions: [다음 판 치기 | 그만치기] one tidy row, ghost (충전) on its own row
    var raEl = foot.querySelector('.result-actions');
    if (raEl) {
      var rKids = Array.prototype.slice.call(raEl.children);
      var primary = null, quiet = null, rest = [];
      rKids.forEach(function (c) {
        if (!primary && c.matches('.btn--primary, .btn--warm')) primary = c;
        else if (!quiet && c.matches('.btn--quiet')) quiet = c;
        else rest.push(c);
      });
      if (primary && quiet) {
        var rrow = make('div', 'v4m-result-row');
        rrow.appendChild(primary);
        rrow.appendChild(quiet);
        raEl.appendChild(rrow);
        rest.forEach(function (c) { raEl.appendChild(c); });
      }
    }
    // timers pinned above action buttons
    footTimers.forEach(function (t) { if (t.parentNode === foot && foot.firstChild !== t) foot.insertBefore(t, foot.firstChild); });

    // assemble
    var frag = document.createDocumentFragment();
    frag.appendChild(head);
    frag.appendChild(bodyWrap);
    if (foot.children.length) frag.appendChild(foot);
    box.appendChild(frag);

    // 승리 골드 콘페티
    if (isResult && box.classList.contains('result-box--win')) {
      var conf = make('div', 'v4m-confetti');
      conf.setAttribute('aria-hidden', 'true');
      var kinds = ['petal', 'blossom', 'sparkle', 'bead'];
      for (var n = 0; n < 24; n++) {
        var it = document.createElement('i');
        it.className = 'v6-petal v6-petal--' + kinds[n % kinds.length];
        it.style.setProperty('--x', ((n * 37 + 7) % 94 + 3) + '%');
        it.style.setProperty('--d', ((n % 7) * 0.24) + 's');
        it.style.setProperty('--dr', ((n % 2 ? 1 : -1) * (60 + (n * 23) % 140)) + 'deg');
        it.style.setProperty('--sz', (10 + (n * 5) % 11) + 'px');
        it.style.setProperty('--fall', (460 + (n * 37) % 300) + 'px');
        conf.appendChild(it);
      }
      box.appendChild(conf);
    }

    // scroll fade hint + scroll memo
    var update = function () {
      var more = body.scrollHeight - body.scrollTop - body.clientHeight > 4;
      bodyWrap.classList.toggle('has-more', more);
    };
    body.addEventListener('scroll', function () {
      scrollMemo.set(key, body.scrollTop);
      update();
    }, { passive: true });
    requestAnimationFrame(function () {
      if (prevScroll > 0) body.scrollTop = prevScroll;
      update();
    });
  }

  function enhance() {
    var shades = document.querySelectorAll('.modal-shade');
    var anyBox = false;
    for (var i = 0; i < shades.length; i++) {
      var shade = shades[i];
      if (!shade.querySelector('.modal-box')) continue;
      anyBox = true;
      if (shade.dataset.v4 === '1') continue;
      shade.dataset.v4 = '1';
      var box = shade.querySelector('.modal-box');
      if (box) {
        try { enhanceBox(box); } catch (e) { /* never break the game */ }
      }
    }
    document.documentElement.classList.toggle('v4-has-modal', anyBox);
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(function () {
      scheduled = false;
      enhance();
    });
  }

  // v18: #app childList 감시는 공유 디스패처(v18.js)의 단일 MutationObserver 로 통합
  if (document.getElementById('app') && window.__tomongiObs) {
    window.__tomongiObs.subscribeRootChild(schedule);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', schedule);
  else schedule();
  window.addEventListener('resize', schedule);
})();
