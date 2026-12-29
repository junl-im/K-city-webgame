/* 토몽이맞고 v16 — reduced-motion 대체 손맛 피드백(정적 한지 플래시) + HUD 고민 칩 1프레임 브리지
   · prefers-reduced-motion: reduce 에서는 v14/v15 의 비행·착지 링이 생략되어 피드백이 약하다.
     그 자리에 '움직임 없는' 정적 플래시(#v16-fx .v16-flash, 210ms ≤ 220ms, opacity만 옅어짐)를
     한지 테두리(#E2D6C2) / 먹기·짝(진홍 #B93228) / 보너스(한지 앰버 #C99A4E)로 얹는다.
       - 바닥에 새로 놓인 패 : 그 패 자리 한지 플래시
       - 먹어서 트레이로 들어간 패 : 새로 늘어난 패(1~2장) 또는 수집함 상자에 진홍 플래시
       - 보너스패(.turn-bonus-static) / 보너스 대기 칩(.bonus-pending-card) : 해당 자리 플래시
     일반 모드(prefers-reduced-motion: no-preference)에서는 아무것도 만들지 않는다.
   · 상대 턴 재렌더 순간 v10.js 의 '고민 중…' 칩(.v10-opp-think)이 1프레임 빠지는 동안
     상대 HUD 가 85px 좁아져 손패·말풍선이 1프레임 튀는 현상을, 같은 변이 틱에 칩을 먼저 채워 막는다.
   · 보너스 라벨(.turn-bonus-label)이 바닥패 위에 걸치면 위로 최소한만 비켜(여백 6px) 올리고,
     올릴 자리가 없으면 덱 아래로 내려 붙인다(좁은 화면에서 카드 글자를 가리지 않게).
   · 판 로직·점수·저장값은 건드리지 않는다. localStorage 접근 0. 새 요소는 #v16-fx 에만 만들고
     끝나면 전부 회수한다(잔류 DOM 0). 0 SVG · 0 유니코드 임시 아이콘 · 0 그라디언트. */
(function () {
  'use strict';
  if (window.__tomongiV16) return;
  window.__tomongiV16 = true;

  var ROOT = document.getElementById('app');
  if (!ROOT) return;

  var FLASH_MS = 210;        // ≤ 220ms
  var FLASH_CLEAN_MS = 218;  // 표시 210ms + 여유 8ms (DOM 수명도 ≤220ms)
  var DEDUPE_MS = 300;
  var DEDUPE_R2 = 26 * 26;
  var MAX_PER_TICK = 6;

  var STATS = window.__v16Stats = {
    flashes: 0, byKind: {}, cleaned: 0, leftoverSweeps: 0, dedupeSkips: 0, normalSkips: 0,
    checks: 0, reducedChecks: 0, bulkSkips: 0, thinkBridges: 0, thinkGuardCalls: 0,
    lastDur: FLASH_MS, lastKind: null, labelNudges: 0, labelFlips: 0
  };
  var STATE = window.__v16State = { events: [], prev: null, last: null, scheduled: false, mutating: false };

  // v18: function safe(fn, fallback) 는 v18.js 의 공통 window.safe 하나로 통합
  function stat(k, n) { STATS[k] = (STATS[k] || 0) + (n == null ? 1 : n); }
  function reducedMotion() {
    return safe(function () { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }, false);
  }

  // ================================================================ 정적 플래시 레이어
  var FX = null;
  function layer() {
    if (FX && FX.isConnected) return FX;
    FX = document.getElementById('v16-fx');
    if (!FX) {
      FX = document.createElement('div');
      FX.id = 'v16-fx';
      FX.setAttribute('data-v16-layer', '1');
      FX.setAttribute('aria-hidden', 'true');
      document.body.appendChild(FX);
    }
    return FX;
  }

  function dropNode(node) {
    if (!node || !node.parentNode) return false;
    node.parentNode.removeChild(node);
    stat('cleaned');
    return true;
  }

  function sweepLeftovers() {
    var fx = document.getElementById('v16-fx');
    if (!fx) return;
    var now = Date.now(), kids = [].slice.call(fx.children);
    for (var i = 0; i < kids.length; i++) {
      var k = kids[i];
      if (k.classList && k.classList.contains('v16-flash') && k.__v16expire && now > k.__v16expire + 300) {
        if (dropNode(k)) stat('leftoverSweeps');
      }
    }
  }

  // 한지 정적 플래시 — 좌표는 화면 안으로 클램프, 이동·확대 없음(opacity만 옅어짐)
  function flash(rect, kind, tag) {
    if (!reducedMotion()) { stat('normalSkips'); return null; }
    if (!rect || rect.width < 4 || rect.height < 4) return null;
    var now = Date.now();
    var cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
    var last = STATE.last;
    if (last && now - last.at < DEDUPE_MS) {
      var dx = last.x - cx, dy = last.y - cy;
      if (dx * dx + dy * dy <= DEDUPE_R2) { stat('dedupeSkips'); return null; }
    }
    var vw = window.innerWidth, vh = window.innerHeight;
    var l = Math.max(2, Math.min(vw - 8, rect.left - 2));
    var t = Math.max(2, Math.min(vh - 8, rect.top - 2));
    var r = Math.min(vw - 2, rect.right + 2);
    var b = Math.min(vh - 2, rect.bottom + 2);
    var w = Math.max(6, r - l), h = Math.max(6, b - t);
    var host = document.createElement('i');
    host.className = 'v16-flash' + (kind === 'capture' ? ' v16-flash--capture' : kind === 'bonus' ? ' v16-flash--bonus' : '');
    host.setAttribute('aria-hidden', 'true');
    host.setAttribute('data-v16-kind', kind || 'floor');
    host.setAttribute('data-v16-tag', tag || '');
    host.setAttribute('data-v16-dur', String(FLASH_MS));
    host.style.left = Math.round(l) + 'px';
    host.style.top = Math.round(t) + 'px';
    host.style.width = Math.round(w) + 'px';
    host.style.height = Math.round(h) + 'px';
    layer().appendChild(host);
    // 전역 모션 리셋 등으로 페이드가 사라졌으면(계산 duration < 100ms) 정적 opacity 폴백으로 보여 준다
    var animMs = safe(function () { return parseFloat(window.getComputedStyle(host).animationDuration) * 1000; }, 0) || 0;
    if (animMs < 100) {
      host.classList.add('v16-flash--static');
      host.style.opacity = '.92';
      STATS.staticFallbacks = (STATS.staticFallbacks || 0) + 1;
    }
    host.__v16expire = now + FLASH_CLEAN_MS + 20;
    STATE.last = { x: cx, y: cy, at: now };
    STATS.lastDur = FLASH_MS;
    STATS.lastKind = kind || 'floor';
    stat('flashes');
    var bk = kind || 'floor';
    STATS.byKind[bk] = (STATS.byKind[bk] || 0) + 1;
    STATE.events.push({ kind: bk, tag: tag || '', x: Math.round(cx), y: Math.round(cy), w: Math.round(w), h: Math.round(h), dur: FLASH_MS, at: now });
    if (STATE.events.length > 80) STATE.events.shift();
    setTimeout(function () { dropNode(host); }, FLASH_CLEAN_MS);
    return host;
  }

  // ================================================================ reduced-motion 상태 변화 감지 (읽기 전용)
  function collect(sel, keyAttr) {
    var out = [], els = ROOT.querySelectorAll(sel);
    for (var i = 0; i < els.length; i++) {
      var e = els[i], k = e.dataset ? (e.dataset[keyAttr] || '') : '';
      if (k) out.push({ k: k, el: e });
    }
    return out;
  }

  function snapshot() {
    var game = !!ROOT.querySelector('.scene--game');
    return {
      game: game,
      floor: collect('.floor-area [data-card]', 'card'),
      rackH: collect('.collection-rack--human [data-card]', 'card'),
      rackO: collect('.collection-rack--opponent [data-card]', 'card'),
      hand: collect('.my-hand [data-card]', 'card'),
      bonus: collect('.turn-bonus-static', 'bonusCard'),
      preview: collect('.bonus-pending-card', 'bonusPreview')
    };
  }

  function addedOf(prevList, curList) {
    var seen = {}, i, out = [];
    for (i = 0; i < prevList.length; i++) seen[prevList[i].k] = true;
    for (i = 0; i < curList.length; i++) if (!seen[curList[i].k]) { seen[curList[i].k] = true; out.push(curList[i]); }
    return out;
  }

  function rectOf(el) { return safe(function () { return el.getBoundingClientRect(); }, null); }

  function rmCheck() {
    if (!reducedMotion()) return;
    STATS.reducedChecks++;
    STATS.checks++;
    var cur = snapshot();
    var prev = STATE.prev;
    STATE.prev = cur;
    if (!cur.game || !prev || !prev.game) return;
    // 판이 새로 시작되거나 결과 화면 등으로 바뀐 큰 변화는 플래시하지 않는다
    var addFloor = addedOf(prev.floor, cur.floor);
    var addRH = addedOf(prev.rackH, cur.rackH);
    var addRO = addedOf(prev.rackO, cur.rackO);
    var addBonus = addedOf(prev.bonus, cur.bonus);
    var addPrev = addedOf(prev.preview, cur.preview);
    var addHand = addedOf(prev.hand, cur.hand);
    if (addFloor.length >= 5 || addHand.length >= 4 || addRH.length + addRO.length > 8) { stat('bulkSkips'); return; }

    var budget = MAX_PER_TICK, i, r, host;
    // 1) 바닥에 새로 놓인 패 — 한지 테두리
    for (i = 0; i < addFloor.length && budget > 0; i++) {
      r = rectOf(addFloor[i].el); host = flash(r, 'floor', 'floor:' + addFloor[i].k);
      if (host) budget--;
    }
    // 2) 먹은 패 — 1~2장은 그 패 자리에, 3장 이상은 수집함 상자에 진홍 플래시
    function rackFlash(adds, rackSel, tag) {
      if (!adds.length) return;
      if (adds.length <= 2) {
        for (var j = 0; j < adds.length && budget > 0; j++) {
          if (flash(rectOf(adds[j].el), 'capture', tag + ':' + adds[j].k)) budget--;
        }
      } else {
        var rack = ROOT.querySelector(rackSel);
        if (rack && flash(rectOf(rack), 'capture', tag + ':rack')) budget--;
      }
    }
    rackFlash(addRH, '.collection-rack--human', 'rackH');
    rackFlash(addRO, '.collection-rack--opponent', 'rackO');
    // 3) 보너스패 / 보너스 대기 칩 — 한지 앰버
    for (i = 0; i < addBonus.length && budget > 0; i++) {
      if (flash(rectOf(addBonus[i].el), 'bonus', 'bonusStatic:' + addBonus[i].k)) budget--;
    }
    for (i = 0; i < addPrev.length && budget > 0; i++) {
      if (flash(rectOf(addPrev[i].el), 'bonus', 'bonusPreview:' + addPrev[i].k)) budget--;
    }
  }

  // ================================================================ HUD '고민 중…' 칩 1프레임 브리지
  // v10.js 는 고민 칩을 rAF 로 다시 붙이므로, 화면이 재렌더된 직후 한 프레임 동안
  // .opponent-hud--thinking 에서 칩이 빠져 HUD 가 좁아지고 상대 손패·말풍선이 튄다.
  // 같은 변이 틱(마이크로태스크)에서 칩을 동일한 모양으로 먼저 채워 넣어 그 프레임을 없앤다.
  function hudGuard() {
    if (STATE.mutating) return false;
    STATS.thinkGuardCalls++;
    var hud = ROOT.querySelector('.scene--game .opponent-hud--thinking');
    if (!hud) return false;
    if (hud.querySelector('.v10-opp-think')) return false;
    STATE.mutating = true;
    try {
      var chip = document.createElement('span');
      chip.className = 'v10-opp-think v16-think-bridge';
      chip.setAttribute('role', 'status');
      chip.setAttribute('aria-label', '\uC0C1\uB300\uAC00 \uACE0\uBBFC \uC911\uC785\uB2C8\uB2E4');
      chip.innerHTML = '<i class="v10-opp-dot" aria-hidden="true"></i><span>\uACE0\uBBFC \uC911\u2026</span>';
      var badge = hud.querySelector('.score-badge');
      if (badge && badge.parentNode === hud && badge.nextSibling) hud.insertBefore(chip, badge.nextSibling);
      else hud.appendChild(chip);
      stat('thinkBridges');
      return true;
    } catch (e) { return false; } finally { STATE.mutating = false; }
  }

  // ================================================================ 보너스 라벨 미세 겹침 보정
  // app.js 는 라벨을 덱 위 10px(translate -100%)에 띄운다. 바닥패가 그 자리까지 올라와 있으면
  // 라벨이 카드 윗부분을 가리므로, 위로 최소한만(6px 여유) 올리고 자리가 없으면 덱 아래로 뒤집는다.
  function labelGuard() {
    var lab = ROOT.querySelector('.turn-bonus-label');
    if (!lab || !lab.isConnected) return false;
    var lr = safe(function () { return lab.getBoundingClientRect(); }, null);
    if (!lr || lr.width < 4) return false;
    var cards = ROOT.querySelectorAll('.floor-area [data-card]');
    var topMost = null;
    for (var i = 0; i < cards.length; i++) {
      var cr = rectOf(cards[i]);
      if (!cr || cr.width < 4) continue;
      var ox = Math.min(lr.right, cr.right) - Math.max(lr.left, cr.left);
      var oy = Math.min(lr.bottom, cr.bottom) - Math.max(lr.top, cr.top);
      if (ox > 1 && oy > 1 && (topMost === null || cr.top < topMost)) topMost = cr.top;
    }
    if (topMost === null) return false;
    var curTop = parseFloat(lab.style.top);
    if (!isFinite(curTop)) curTop = lr.bottom;
    var want = Math.round(topMost - 6);   // 라벨 아래끝이 가장 높은 카드 위 6px
    var topBar = ROOT.querySelector('.scene--game .game-top') || ROOT.querySelector('.game-top');
    var barBottom = topBar ? (safe(function () { return topBar.getBoundingClientRect().bottom; }, 0) || 0) : 0;
    if (want - lr.height >= barBottom + 4) {
      if (Math.abs(curTop - want) > 0.5) {
        lab.style.top = want + 'px';
        stat('labelNudges');
        return true;
      }
      return false;
    }
    // 위 공간이 없으면 덱(또는 바닥 영역) 아래로
    var deck = ROOT.querySelector('.deck-pile');
    var dr = deck ? safe(function () { return deck.getBoundingClientRect(); }, null) : null;
    if (!dr) return false;
    var below = Math.round(Math.min(window.innerHeight - lr.height - 6, dr.bottom + 10));
    if (below <= lr.bottom - 1) return false;
    lab.style.transform = 'translate(-50%, 0)';
    lab.style.top = below + 'px';
    stat('labelFlips');
    return true;
  }

  // ================================================================ 변이 관찰
  function scheduleRmCheck() {
    if (STATE.scheduled) return;
    STATE.scheduled = true;
    requestAnimationFrame(function () { STATE.scheduled = false; if (!document.hidden) { safe(rmCheck); safe(hudGuard); safe(labelGuard); } });
  }

  // v18: #app childList 감시는 공유 디스패처(v18.js)의 단일 MutationObserver 로 통합
  window.__tomongiObs.subscribeRootChild(function (muts) {
    if (STATE.mutating) return;
    // 1) HUD 칩은 같은 틱에 즉시(그리기 전에) 메우고, 보너스 라벨도 그리기 전에 비켜 둔다
    safe(hudGuard);
    if (ROOT.querySelector('.turn-bonus-label')) safe(labelGuard);
    // 2) reduced-motion 플래시는 다음 프레임 시작에 직전 스냅샷과 비교해 얹는다
    if (reducedMotion()) scheduleRmCheck();
  });

  // ================================================================ 유지 루프
  window.addEventListener('resize', function () { safe(sweepLeftovers); });
  setInterval(function () { if (!document.hidden) safe(sweepLeftovers); }, 250);
  function frame() {
    if (!document.hidden) { safe(hudGuard); if (ROOT.querySelector('.turn-bonus-label')) safe(labelGuard); }
    requestAnimationFrame(frame);
  }
  safe(function () { requestAnimationFrame(frame); });

  safe(function () {
    layer();
    STATE.prev = snapshot();
    // 미디어쿼리 전환(모션 최소화 켜짐/꺼짐)에 스냅샷 초기화
    safe(function () {
      var mq = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
      if (mq && mq.addEventListener) mq.addEventListener('change', function () { STATE.prev = snapshot(); });
    });
  });
})();
