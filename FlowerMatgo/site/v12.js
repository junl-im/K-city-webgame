/* 토몽이맞고 v12 — 판 확인 바 재배치 · 흔들기 전용 3D 방울 토큰 · 인게임 즉시 속도 토글
   1) 고·스톱 "판 확인" 바(.decision-review): 상단 고정 -> 내 정보 행(.player-status) 안 오른쪽 슬롯으로 이동.
      특수 행동 칩(폭탄·흔들기·국진)과 같은 자리(같은 44px 행, 우측 정렬)라
      보유 냥·타이틀·도감·도움말과 어떤 해상도에서도 겹치지 않는다.
   2) 인게임 즉시 속도 토글(1× </-> 1.5×): 판 도중 언제든 한 번에 전환.
      · 모바일(≤650px): 상단 상대 HUD 줄 오른쪽 끝(잔여 패 '8장' 배지 오른쪽) 44×44 슬림 토큰
      · 데스크톱(≥651px): 헤더 타이틀 옆(.game-title) 인라인. 타이틀 문구와 지갑 사이 빈 공간
      버튼은 v10.js의 data-v10-action="speed-toggle" 핸들러를 그대로 탄다
      (setSpeed -> localStorage 'tomongi-matgo-v10-speed' + html.v10-speed-fast).
      app.js는 이 키를 매 연출·AI 딜레이에서 즉시 읽으므로(__v10sc) 전환이 바로 반영된다.
   3) 흔들기 전용 3D 방울 토큰(assets/v12/shake-token.webp)은 v12.css가 교체.
   동작(판 로직·연출·VFX)은 app.js ~ v11.js 그대로. 0 SVG · 0 유니코드 임시 아이콘. */
(function () {
  'use strict';
  if (window.__tomongiV12) return;
  window.__tomongiV12 = true;

  var ROOT = document.getElementById('app');
  if (!ROOT) return;

  var SPEED_KEY = 'tomongi-matgo-v10-speed';
  var STATS = window.__v12Stats = { reviewMoved: 0, speedMounts: 0, speedMoves: 0, modalHides: 0, speedSyncs: 0 };
  var STATE = window.__v12State = { reviewInRow: false, speedMount: null, speedHidden: false, speedValue: 1 };

  // v18: function safe(fn, fallback) 는 v18.js 의 공통 window.safe 하나로 통합
  function isDesktop() {
    return !!(window.matchMedia && window.matchMedia('(min-width: 651px)').matches);
  }

  // ================================================================ 1. 판 확인 바 -> 내 정보 행
  function moveReviewBar() {
    var scene = ROOT.querySelector('.scene--game');
    if (!scene) { STATE.reviewInRow = false; return; }
    var row = scene.querySelector('.player-status');
    var bar = scene.querySelector('.decision-review');
    if (!row || !bar) { STATE.reviewInRow = false; return; }
    if (bar.parentNode !== row) {
      row.appendChild(bar);
      STATS.reviewMoved += 1;
    }
    STATE.reviewInRow = bar.parentNode === row;
  }

  // ================================================================ 2. 인게임 속도 토글
  function buildSpeedButton() {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'v12-ingame-speed';
    btn.setAttribute('data-v10-action', 'speed-toggle');
    btn.setAttribute('data-v12-speed-box', '1');
    btn.setAttribute('aria-pressed', 'false');
    btn.setAttribute('aria-label', '\uC778\uAC8C\uC784 \uC9C4\uD589 \uC18D\uB3C4 \uBC14\uAFB8\uAE30 \u00B7 \uD604\uC7AC 1\u00D7 \uBCF4\uD1B5');
    btn.innerHTML =
      '<span class="v12-speed-cap" aria-hidden="true">\uC18D\uB3C4</span>' +
      '<span class="v12-speed-val">1\u00D7</span>';
    return btn;
  }

  function readSpeed() {
    var s = safe(function () { return parseFloat(localStorage.getItem(SPEED_KEY)); }, 1);
    s = s === 1.5 ? 1.5 : 1;
    var st = window.__v10State;
    if (st && typeof st.speed === 'number') s = st.speed === 1.5 ? 1.5 : 1;
    return s;
  }

  function syncSpeed(box) {
    var s = readSpeed();
    STATE.speedValue = s;
    var val = box.querySelector('.v12-speed-val');
    var label = s === 1.5 ? '1.5\u00D7 \uBE60\uB974\uAC8C' : '1\u00D7 \uBCF4\uD1B5';
    var short = s === 1.5 ? '1.5\u00D7' : '1\u00D7';
    if (val && val.textContent !== short) val.textContent = short;
    box.classList.toggle('is-fast', s === 1.5);
    box.classList.toggle('is-on', s === 1.5);
    var pressed = s === 1.5 ? 'true' : 'false';
    if (box.getAttribute('aria-pressed') !== pressed) box.setAttribute('aria-pressed', pressed);
    var wantAria = '\uC778\uAC8C\uC784 \uC9C4\uD589 \uC18D\uB3C4 \uBC14\uAFB8\uAE30 \u00B7 \uD604\uC7AC ' + label;
    if (box.getAttribute('aria-label') !== wantAria) box.setAttribute('aria-label', wantAria);
    if (box.getAttribute('data-v12-speed') !== String(s)) {
      box.setAttribute('data-v12-speed', String(s));
      STATS.speedSyncs += 1;
    }
  }

  function ensureSpeed(scene) {
    var desktop = isDesktop();
    var host = desktop ? scene.querySelector('.game-title') : scene.querySelector('.opponent-hud');
    if (!host) { STATE.speedMount = null; return; }
    var box = scene.querySelector('.v12-ingame-speed');
    if (!box) {
      box = buildSpeedButton();
      host.appendChild(box);
      STATS.speedMounts += 1;
    } else if (box.parentNode !== host) {
      host.appendChild(box);
      STATS.speedMoves += 1;
    }
    var hide = !!scene.querySelector('.modal-shade');
    if (box.hidden !== hide) {
      box.hidden = hide;
      if (hide) STATS.modalHides += 1;
    }
    box.setAttribute('data-v12-mount', desktop ? 'title' : 'hud');
    STATE.speedMount = desktop ? 'title' : 'hud';
    STATE.speedHidden = hide;
    syncSpeed(box);
  }

  // ================================================================ enhance loop
  var mutating = false;
  function enhance() {
    if (mutating) return;
    mutating = true;
    try {
      var scene = ROOT.querySelector('.scene--game');
      if (scene) {
        moveReviewBar();
        ensureSpeed(scene);
      } else {
        STATE.reviewInRow = false;
        STATE.speedMount = null;
        STATE.speedHidden = false;
      }
    } catch (e) { /* v18: 리뷰 이동·속도 토글 강화 루프 베스트에포트 — 한 요소 실패가 게임을 멈추지 않게 */ }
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
  if (window.matchMedia) {
    try {
      var mq = window.matchMedia('(min-width: 651px)');
      if (mq.addEventListener) mq.addEventListener('change', schedule);
      else if (mq.addListener) mq.addListener(schedule);
    } catch (e) { /* v18: 구형 웹뷰의 matchMedia change 리스너 미지원 — resize 이벤트로 대체 */ }
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) schedule(); });
  // v10.js 클릭 핸들러(setSpeed)가 즉시 값을 바꾸므로 다음 tick에 한 번 더 맞춘다
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('[data-v10-action="speed-toggle"], [data-v10-action="speed"]') : null;
    if (!t) return;
    setTimeout(schedule, 0);
  }, true);
  setInterval(function () { if (!document.hidden) enhance(); }, 200);
  schedule();
  setTimeout(enhance, 60);
  setTimeout(enhance, 180);
  setTimeout(enhance, 420);
  setTimeout(enhance, 900);
})();
