/* 토몽이맞고 v9 — 슬림·세련 모던 맞고 버튼 레이어 (피망 뉴맞고 · 한게임 신맞고 스타일)
   v8.js가 부여한 역할(.v8-hw--crimson 등)을 이어받아 .v9-btn · .v9-btn--<role> · .v9-btn--sm 을 표시하고,
   원형 아이콘 버튼(.v9-icon) · 인장(.v9-stamp / .v9-stamp-face) · 결과 카드 인장(.v9-card-stamp) · 박 칩(.v9-chip)을 표시한다.
   무거운 3D 하드웨어(2.5px 에스프레소 베젤 · 5px 립 · 스페큘러 돔 · 셰인)는 .v8-hw--sheen 를 떼어 끈다.
   동작(스탬프 · 롤업 · 컷인 VFX · Web Audio)은 v8.js 그대로. 0 SVG · 0 유니코드 임시 아이콘. */
(function () {
  'use strict';
  if (window.__tomongiV9) return;
  window.__tomongiV9 = true;

  var ROOT = document.getElementById('app');
  if (!ROOT) return;

  var STATS = window.__v9Stats = {
    sleekButtons: 0, sleekIcons: 0, sleekStamps: 0, sleekCardStamps: 0, sleekChips: 0, sheenRemoved: 0
  };
  var STATE = window.__v9State = { roles: {}, readyAt: Date.now() };
  var ROLES = ['crimson', 'jade', 'amber', 'celadon', 'brass', 'ivory'];

  // v18: function safe(fn, fallback) 는 v18.js 의 공통 window.safe 하나로 통합
  function stat(k) { try { STATS[k] = (STATS[k] || 0) + 1; } catch (e) { /* v18: 통계 기록 베스트에포트 */ } }
  function normRole(role) { return ROLES.indexOf(role) >= 0 ? role : 'ivory'; }

  // ================================================================ 1. v8-hw -> v9-btn (역할별 슬림 버튼)
  function applySleekButtons() {
    var scopes = [ROOT];
    var shade = document.getElementById('v5-creator-shade');
    if (shade) scopes.push(shade);
    for (var s = 0; s < scopes.length; s++) {
      var list = scopes[s].querySelectorAll('.v8-hw');
      for (var i = 0; i < list.length; i++) {
        var el = list[i];
        var role = normRole(el.dataset.v8Hw || 'ivory');
        if (!el.classList.contains('v9-btn')) {
          el.classList.add('v9-btn', 'v9-btn--' + role);
          if (el.classList.contains('v8-hw--sm')) el.classList.add('v9-btn--sm');
          if (el.classList.contains('v8-hw--sheen')) { el.classList.remove('v8-hw--sheen'); stat('sheenRemoved'); }
          el.dataset.v9Btn = role;
          stat('sleekButtons');
        } else if (el.dataset.v9Btn !== role) {
          // 동적 버튼의 역할이 바뀌면 이전 역할 클래스를 정리하고 새 역할로
          if (el.dataset.v9Btn) el.classList.remove('v9-btn--' + el.dataset.v9Btn);
          el.classList.add('v9-btn--' + role);
          el.dataset.v9Btn = role;
        }
      }
    }
    // 크리에이터 모달 CTA(<a class="btn btn--primary v5-creator-cta">)는 v8.js 대상이 아니었다 -> v9에서 합류
    var cta = shade && shade.querySelector('.v5-creator-cta');
    if (cta && !cta.classList.contains('v9-btn')) {
      cta.classList.add('v9-btn', 'v9-btn--crimson');
      cta.dataset.v9Btn = 'crimson';
      stat('sleekButtons');
    }
  }

  // ================================================================ 2. 원형 아이콘 버튼 -> .v9-icon
  var ICON_SELECTOR = '#app .game-top .nav-round, #app .v5-info-btn, #app .gallery-close, #v5-creator-shade .gallery-close';
  function applySleekIcons() {
    var list = document.querySelectorAll(ICON_SELECTOR);
    for (var i = 0; i < list.length; i++) {
      if (!list[i].classList.contains('v9-icon')) {
        list[i].classList.add('v9-icon');
        stat('sleekIcons');
      }
    }
  }

  // ================================================================ 3. 인장 · 카드 인장 · 박 칩
  function applySleekStamps() {
    var faces = ROOT.querySelectorAll('.v8-stamp__face:not(.v9-stamp-face)');
    for (var i = 0; i < faces.length; i++) {
      var face = faces[i];
      face.classList.add('v9-stamp-face');
      var badge = face.closest ? face.closest('.v5-risk-badge') : null;
      if (badge) badge.classList.add('v9-stamp');
      stat('sleekStamps');
    }
  }

  function applySleekCardStamps() {
    var stamps = ROOT.querySelectorAll('.v8-card-stamp:not(.v9-card-stamp)');
    for (var i = 0; i < stamps.length; i++) {
      stamps[i].classList.add('v9-card-stamp');
      stat('sleekCardStamps');
    }
    var stacks = ROOT.querySelectorAll('.v8-card-stamps:not(.v9-card-stamps)');
    for (var j = 0; j < stacks.length; j++) stacks[j].classList.add('v9-card-stamps');
  }

  function applySleekChips() {
    var chips = document.querySelectorAll('.v7-bak-chip:not(.v9-chip)');
    for (var i = 0; i < chips.length; i++) {
      chips[i].classList.add('v9-chip');
      stat('sleekChips');
    }
  }

  // ================================================================ enhance loop
  var mutating = false;
  function enhance() {
    if (mutating) return;
    mutating = true;
    try {
      applySleekButtons();
      applySleekIcons();
      applySleekStamps();
      applySleekCardStamps();
      applySleekChips();
    } catch (e) { /* v18: 슬림 버튼·칩 강화 루프 베스트에포트 — 한 요소 실패가 게임을 멈추지 않게 */ }
    mutating = false;
  }

  var scheduled = false;
  function schedule() {
    if (scheduled || mutating) return;
    scheduled = true;
    requestAnimationFrame(function () { scheduled = false; enhance(); });
  }

  // v18: #app childList 감시 + v7 박 칩·컷인처럼 body 직속으로 붙는 레이어 감시를 공유 디스패처(v18.js) 하나로 통합
  window.__tomongiObs.subscribeRootChild(schedule);
  window.__tomongiObs.subscribeBodyAdd(function (muts) {
    for (var i = 0; i < muts.length; i++) {
      if (muts[i].addedNodes && muts[i].addedNodes.length) { schedule(); return; }
    }
  });
  window.addEventListener('resize', schedule);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) schedule(); });
  setInterval(function () { if (!document.hidden) enhance(); }, 200);
  schedule();
  setTimeout(enhance, 90);
  setTimeout(enhance, 360);
  setTimeout(enhance, 820);
})();
