/* 토몽이맞고 v23 — 선패 결정 공개 리빌 + 상대 말풍선/고민 칩 겹침 수정
 *
 * 1) 선패 결정 공개 (opening reveal)
 *    - app.js 는 뒷면 패 12장 중 한 장을 누르면 BI() 에서 R.phase="reveal" 로 바꾸고
 *      .opening-reveal 을 그린 뒤 `zA = setTimeout(mo, it=900)` 로 900ms 뒤 배분(deal) 화면으로 넘긴다.
 *      그 900ms 동안 카드는 .55s(+상대 .15s 지연) 플립 애니메이션이라 두 패가 다 보이는 시간이 ~0.2s 뿐이고,
 *      공개 화면의 '바로 진행'(opening-skip) 버튼이 하단 패 줄과 같은 자리에 나타나 빠른 두 번째 탭에 그대로 눌린다.
 *    - v23 해법 (app.js 는 손대지 않고 그 위에 얹는다):
 *      · window.setTimeout 훅 — 바닥 공개 직후 app.js 가 거는 900ms 타이머만 1750ms 로 늘린다.
 *        (d === 900 && 아직 안 걸었음 && 화면에 .opening-reveal 이 있음 — 이 조건은 BI() 한 곳에서만 성립)
 *      · 공개 화면이 그려지면 카드 두 장을 .v23-flip(앞면 .hwatu + 뒷면 .v23-flip__back) 스테이지로 감싼다
 *        -> v23.css 가 뒷면 -> 앞면 3D 플립(내 패 60ms, 상대 패 280ms 시작 · 420ms)을 굴린다.
 *      · 플립이 끝난 자리에 비교 바 삽입: '내 패 N월 vs 상대 M월 -> 내가 선!/상대가 선!'
 *        (월은 .hwatu--month-NN 에서, 승자는 .opening-reveal__choice.is-winner 에서 읽는다)
 *      · 공개가 끝날 때까지 '바로 진행' 잠금(.scene--opening.v23-reveal-lock) + 캡처 단계 클릭 차단
 *        -> 빠른 두 번째 탭·자동 진행·속도 1x/1.5x 설정과 무관하게 최소 공개 시간이 지켜진다.
 * 2) 상대 말풍선(.v14-bubble)이 뜬 동안 HUD 의 '고민 중…' 칩(.v10-opp-think)을 숨긴다
 *    (html.v23-bubble-on — v23.css 가 칩을 visibility:hidden 으로만 숨겨 자리·HUD 폭은 그대로).
 *
 * - 새 MutationObserver 0 (v18 공유 디스패처 subscribeRoot 구독) · HTML 주입 0 · 저장소 0 · 네트워크 0 · try/catch 0 (window.safe)
 * - 새 이미지 0 · 벡터 태그 0 · 저장값 무손실 · 60fps
 */
(function () {
  'use strict';
  if (window.__tomongiV23) return;
  window.__tomongiV23 = true;

  var ROOT = document.getElementById('app');
  if (!ROOT) return;

  var APP_REVEAL_TIMER = 900;     // app.js BI(): zA = setTimeout(mo, it) — it = 900
  var REVEAL_HOLD_MS = 1750;      // 뒷면 탭 후 선패 공개 총 유지 시간 (고정 · 속도 설정과 무관)
  var REVEAL_LOCK_MS = 1750;      // 그동안 '바로 진행'(opening-skip) 잠금 — 공개가 끝날 때까지

  var nativeST = window.setTimeout;

  var STATS = window.__v23Stats = {
    reveals: 0, enhanced: 0, timerStretched: 0, skipBlocked: 0, lockApplied: 0,
    flips: 0, compares: 0,
    bubbleOn: 0, bubbleOff: 0, ticks: 0,
    lastHold: 0, lastMineMonth: 0, lastOppMonth: 0, lastWinner: ''
  };
  var STATE = window.__v23State = {
    armed: false, revealAt: 0, lockUntil: 0, revealNode: null,
    opening: false, playing: false, bubbleOn: false
  };

  function now() {
    return (window.performance && window.performance.now) ? window.performance.now() : Date.now();
  }
  function revealNow() {
    return window.safe(function () { return ROOT.querySelector('.scene--opening .opening-reveal'); }, null);
  }

  /* ---------------------------------------------------------------- 1-a. app.js 공개 타이머 연장 */
  window.setTimeout = function (fn, delay) {
    var args = Array.prototype.slice.call(arguments, 2);
    var d = Number(delay);
    if (d === APP_REVEAL_TIMER && !STATE.armed && revealNow()) {
      STATE.armed = true;
      STATE.revealAt = now();
      STATE.lockUntil = STATE.revealAt + REVEAL_LOCK_MS;
      STATE.lastHold = REVEAL_HOLD_MS;
      d = REVEAL_HOLD_MS;
      STATS.timerStretched++;
    }
    return nativeST.apply(window, [fn, d].concat(args));
  };

  /* ---------------------------------------------------------------- 1-b. '바로 진행' 빠른 탭 차단 */
  document.addEventListener('click', function (ev) {
    var t = window.safe(function () {
      return ev.target && ev.target.closest ? ev.target.closest('[data-action="opening-skip"]') : null;
    }, null);
    if (!t) return;
    if (!revealNow()) return;
    if (now() < STATE.lockUntil) {
      ev.preventDefault();
      ev.stopPropagation();
      ev.stopImmediatePropagation();
      STATS.skipBlocked++;
    }
  }, true);

  /* ---------------------------------------------------------------- 1-c. 공개 화면 강화 */
  function span(cls, text) {
    var el = document.createElement('span');
    el.className = cls;
    if (text != null) el.textContent = text;
    return el;
  }

  function monthOf(choice) {
    var card = choice ? choice.querySelector('.hwatu') : null;
    var cls = card && typeof card.className === 'string' ? card.className : '';
    var m = /hwatu--month-(\d{1,2})/.exec(cls);
    return m ? parseInt(m[1], 10) : 0;
  }

  function makeFlip(choice, side) {
    var card = choice.querySelector('.hwatu');
    if (!card) return;
    var parent = card.parentNode;
    if (!parent || (parent.className && String(parent.className).indexOf('v23-flip') >= 0)) return;
    var wrap = span('v23-flip v23-flip--' + side, null);
    var back = span('hwatu hwatu--back v23-flip__back', null);
    back.setAttribute('aria-hidden', 'true');
    back.appendChild(span('hwatu__face', null));
    parent.insertBefore(wrap, card);
    wrap.appendChild(card);
    wrap.appendChild(back);
    STATS.flips++;
  }

  function buildCompare(reveal, mine, opp) {
    var stage = reveal.parentNode;
    if (!stage || stage.querySelector('.v23-compare')) return;
    var mMonth = monthOf(mine);
    var oMonth = monthOf(opp);
    var meWin = (' ' + mine.className + ' ').indexOf(' is-winner ') >= 0;
    var oppWin = (' ' + opp.className + ' ').indexOf(' is-winner ') >= 0;
    if (!meWin && !oppWin) return;
    var mTxt = mMonth ? (mMonth + '\uC6D4') : '?';   // N월
    var oTxt = oMonth ? (oMonth + '\uC6D4') : '?';   // M월
    var result = meWin ? '\uB0B4\uAC00 \uC120!' : '\uC0C1\uB300\uAC00 \uC120!';   // 내가 선! / 상대가 선!
    var box = document.createElement('div');
    box.className = 'v23-compare ' + (meWin ? 'is-me' : 'is-opp');
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', '\uB0B4 \uD328 ' + mTxt + ' \uB300 \uC0C1\uB300 ' + oTxt + ', ' + result);
    var c1 = span('v23-compare__cell v23-compare__cell--me', null);
    c1.appendChild(span('v23-compare__tag', '\uB0B4 \uD328'));      // 내 패
    c1.appendChild(span('v23-compare__month', mTxt));
    var c2 = span('v23-compare__cell v23-compare__cell--opp', null);
    c2.appendChild(span('v23-compare__tag', '\uC0C1\uB300'));       // 상대
    c2.appendChild(span('v23-compare__month', oTxt));
    var arrow = span('v23-compare__arrow', String.fromCharCode(8594));
    arrow.setAttribute('aria-hidden', 'true');
    var res = span('v23-compare__result', result);
    box.appendChild(c1);
    box.appendChild(span('v23-compare__vs', 'vs'));
    box.appendChild(c2);
    box.appendChild(arrow);
    box.appendChild(res);
    var winner = stage.querySelector('.opening-winner');
    if (winner && winner.parentNode === stage) stage.insertBefore(box, winner);
    else stage.appendChild(box);
    STATS.compares++;
    STATS.lastMineMonth = mMonth;
    STATS.lastOppMonth = oMonth;
    STATS.lastWinner = meWin ? 'human' : 'computer';
  }

  function enhanceReveal(reveal) {
    reveal.dataset.v23Done = '1';
    STATE.revealNode = reveal;
    var t = now();
    if (!STATE.armed) {
      STATE.armed = true;
      STATE.revealAt = t;
      STATE.lockUntil = STATE.revealAt + REVEAL_LOCK_MS;
    }
    var scene = window.safe(function () { return reveal.closest('.scene--opening'); }, null);
    if (scene && t < STATE.lockUntil && !scene.classList.contains('v23-reveal-lock')) {
      scene.classList.add('v23-reveal-lock');
      STATS.lockApplied++;
    }
    var choices = reveal.querySelectorAll('.opening-reveal__choice');
    if (choices.length >= 2) {
      makeFlip(choices[0], 'me');
      makeFlip(choices[1], 'opp');
      buildCompare(reveal, choices[0], choices[1]);
    }
    STATS.reveals++;
    STATS.enhanced++;
  }

  /* ---------------------------------------------------------------- 2. 말풍선 <-> 고민 칩 */
  function checkBubble() {
    var on = window.safe(function () {
      var b = document.getElementById('v14-bubble');
      return !!(b && b.isConnected);
    }, false);
    if (on !== STATE.bubbleOn) {
      STATE.bubbleOn = on;
      document.documentElement.classList.toggle('v23-bubble-on', on);
      STATS[on ? 'bubbleOn' : 'bubbleOff']++;
    }
  }

  /* ---------------------------------------------------------------- 3. 공유 디스패처 + 가벼운 감시 */
  function pass() {
    var openingEl = window.safe(function () { return ROOT.querySelector('.scene--opening'); }, null);
    var gameEl = window.safe(function () { return ROOT.querySelector('.scene--game'); }, null);
    STATE.opening = !!openingEl;
    STATE.playing = !!gameEl;
    var rv = openingEl ? window.safe(function () { return openingEl.querySelector('.opening-reveal'); }, null) : null;
    if (rv) {
      if (rv.dataset.v23Done !== '1') enhanceReveal(rv);
      else if (STATE.revealNode !== rv) STATE.revealNode = rv;
    } else if (STATE.armed) {
      STATE.armed = false;
      STATE.revealNode = null;
      STATE.lockUntil = 0;
    }
    checkBubble();
  }

  function tick() {
    STATS.ticks++;
    if (STATE.playing) checkBubble();
    if (STATE.opening && !STATE.revealNode) {
      var rv = revealNow();
      if (rv && rv.dataset.v23Done !== '1') enhanceReveal(rv);
    }
    requestAnimationFrame(tick);
  }

  window.__tomongiObs.subscribeRoot(pass);
  window.addEventListener('resize', pass);
  window.addEventListener('load', pass);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) pass(); });
  pass();
  requestAnimationFrame(tick);
})();
