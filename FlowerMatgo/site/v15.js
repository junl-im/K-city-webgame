/* 토몽이맞고 v15 — 착지 손맛 폴리시
   · 패 낼 때: 출발점에 작은 헤어라인 펄스 링 (.v15-ring--play)
   · 착지 시: 착지점에 미세 착지 링(.v15-ring) + 그림자 파동(.v15-shadow) — 짝 착지는 진홍 링(--pair)
   · 먹은 패 트레이 착지에도 작은 링 + 그림자 파동 (--collect)
   · 속도 배율(1×/1.5×)을 매번 다시 읽어 링 지속시간·타이밍을 비행 종료 시각에 맞춘다.
   · 겹침 방지: 같은 자리(≤26px)에 130ms 안에 링이 이어지면 새로 그리지 않는다 (연속 먹기 폭주 방지).
   · 판 로직·저장값·점수는 건드리지 않는다. localStorage 는 읽기만. 새 요소는 #v15-fx 에만 만들고
     애니메이션이 끝나면 전부 회수한다(잔류 DOM 0). 0 SVG · 0 유니코드 임시 아이콘 · 0 그라디언트. */
(function () {
  'use strict';
  if (window.__tomongiV15) return;
  window.__tomongiV15 = true;

  var ROOT = document.getElementById('app');
  if (!ROOT) return;

  var SPEED_KEY = 'tomongi-matgo-v10-speed';
  var OVERLAP_MS = 130;
  var OVERLAP_R2 = 26 * 26;

  var STATS = window.__v15Stats = {
    hits: 0, playPulses: 0, landRings: 0, pairRings: 0, collectRings: 0, shadows: 0,
    skippedOverlap: 0, cleaned: 0, leftoverSweeps: 0, reducedSkips: 0, noticeDodges: 0, bubbleNudges: 0,
    lastDur: 0, lastSpeed: 1
  };
  var STATE = window.__v15State = { active: [], events: [] };

  // v18: function safe(fn, fallback) 는 v18.js 의 공통 window.safe 하나로 통합
  function stat(k, n) { STATS[k] = (STATS[k] || 0) + (n == null ? 1 : n); }
  function reducedMotion() {
    return safe(function () { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }, false);
  }
  function readSpeed() {
    var v = safe(function () { return parseFloat(localStorage.getItem(SPEED_KEY)); }, 1);
    return v === 1.5 ? 1.5 : 1;
  }
  function sc(ms) {
    var s = readSpeed();
    return s === 1 ? ms : Math.max(40, Math.round(ms / s));
  }

  // ================================================================ FX 오버레이 레이어
  var FX = null;
  function layer() {
    if (FX && FX.isConnected) return FX;
    FX = document.getElementById('v15-fx');
    if (!FX) {
      FX = document.createElement('div');
      FX.id = 'v15-fx';
      FX.setAttribute('data-v15-layer', '1');
      FX.setAttribute('aria-hidden', 'true');
      document.body.appendChild(FX);
    }
    return FX;
  }

  // ================================================================ 겹침 방지 (같은 자리 연속 링 억제)
  function isOverlapping(x, y, now) {
    var act = STATE.active;
    for (var i = act.length - 1; i >= 0; i--) {
      var a = act[i];
      if (now - a.at > OVERLAP_MS) continue;
      var dx = a.x - x, dy = a.y - y;
      if (dx * dx + dy * dy <= OVERLAP_R2) return true;
    }
    return false;
  }
  function pruneActive(now) {
    var act = STATE.active;
    while (act.length && now - act[0].at > OVERLAP_MS + 400) act.shift();
  }

  // ================================================================ 착지 링 + 그림자 파동 생성
  function hit(cx, cy, size, kind, opt) {
    if (reducedMotion()) { stat('reducedSkips'); return null; }
    opt = opt || {};
    var now = Date.now();
    if (isOverlapping(cx, cy, now)) { stat('skippedOverlap'); return null; }
    var dur = sc(opt.dur || 360);
    var s = Math.max(10, Math.round(size));
    // 화면 밖으로 링이 잘리지 않도록 중심을 가장자리 안쪽으로 클램프(최대 스케일 1.16 포함)
    var m = s * 0.58 + 1;
    var vw = window.innerWidth, vh = window.innerHeight;
    cx = Math.min(vw - m, Math.max(m, cx));
    cy = Math.min(vh - m, Math.max(m, cy));
    var host = document.createElement('div');
    host.className = 'v15-hit';
    host.setAttribute('aria-hidden', 'true');
    host.setAttribute('data-v15-kind', kind);
    host.setAttribute('data-v15-dur', String(dur));
    host.style.left = Math.round(cx) + 'px';
    host.style.top = Math.round(cy) + 'px';
    var ringCls = 'v15-ring' + (kind === 'play' ? ' v15-ring--play' : kind === 'collect' ? ' v15-ring--collect' : '') + (opt.pair ? ' v15-ring--pair' : '');
    var html = '<i class="' + ringCls + '" style="width:' + s + 'px;height:' + s + 'px;--v15-dur:' + dur + 'ms"></i>';
    if (opt.shadow) {
      var sw = Math.max(12, Math.round(s * 0.94));
      var sh = Math.max(7, Math.round(s * 0.30));
      html += '<i class="v15-shadow" style="width:' + sw + 'px;height:' + sh + 'px;margin-top:' + Math.round(s * 0.30) + 'px;--v15-dur:' + dur + 'ms"></i>';
      stat('shadows');
    }
    host.innerHTML = html;
    layer().appendChild(host);
    STATE.active.push({ x: cx, y: cy, at: now });
    if (STATE.active.length > 24) STATE.active.shift();
    host.__v15expire = now + dur + 140;
    STATS.lastDur = dur;
    STATS.lastSpeed = readSpeed();
    stat('hits');
    if (kind === 'play') stat('playPulses');
    else if (kind === 'collect') stat('collectRings');
    else { stat('landRings'); if (opt.pair) stat('pairRings'); }
    STATE.events.push({ kind: kind, pair: !!opt.pair, x: Math.round(cx), y: Math.round(cy), size: s, dur: dur, speed: readSpeed(), at: now });
    if (STATE.events.length > 60) STATE.events.shift();
    setTimeout(function () { dropNode(host); }, dur + 90);
    return host;
  }

  function dropNode(node) {
    if (!node || !node.parentNode) return false;
    node.parentNode.removeChild(node);
    stat('cleaned');
    return true;
  }

  // 잔류 DOM 0 보증 — 만료 시각이 지난 링 호스트는 주기적으로 회수
  function sweepLeftovers() {
    var fx = document.getElementById('v15-fx');
    if (!fx) return;
    var now = Date.now();
    pruneActive(now);
    var kids = [].slice.call(fx.children);
    for (var i = 0; i < kids.length; i++) {
      var k = kids[i];
      if (k.classList && k.classList.contains('v15-hit') && k.__v15expire && now > k.__v15expire + 260) {
        if (dropNode(k)) stat('leftoverSweeps');
      }
    }
  }

  // ================================================================ 비행 관찰 (turn-flight)
  function flightTiming(el) {
    var an = safe(function () { return el.getAnimations ? el.getAnimations() : []; }, []) || [];
    for (var i = 0; i < an.length; i++) {
      var eff = an[i].effect;
      if (!eff || !eff.getComputedTiming) continue;
      var t = safe(function () { return eff.getComputedTiming(); }, null);
      if (!t) continue;
      var dur = typeof t.duration === 'number' ? t.duration : 0;
      var delay = typeof t.delay === 'number' ? t.delay : 0;
      if (dur > 0) return { dur: dur, delay: delay, end: delay + dur };
    }
    return null;
  }

  function onFlight(el) {
    if (!el || el.__v15flight) return;
    el.__v15flight = true;
    var cl = el.classList;
    if (cl.contains('turn-flight--draw')) return; // 더미 뒤집기(뒷면)는 착지 연출 대상이 아니다
    var isCollect = cl.contains('turn-flight--collect');
    var tm = flightTiming(el);
    var dur = tm ? tm.dur : (isCollect ? 350 : 320);
    var delay = tm ? tm.delay : 0;
    var endAt = Math.max(0, delay + dur);
    var r0 = safe(function () { return el.getBoundingClientRect(); }, null);

    if (isCollect) {
      // 트레이로 날아가는 먹은 패: 착지 직전 위치를 읽어 작은 착지 링 + 그림자 파동
      var cs = null;
      setTimeout(function () {
        if (!el.isConnected) return;
        var r = safe(function () { return el.getBoundingClientRect(); }, null);
        if (!r || r.width < 2) return;
        cs = { cx: r.left + r.width / 2, cy: r.top + r.height / 2, size: Math.max(r.width, r.height) * 0.95 };
      }, Math.max(0, endAt - 28));
      setTimeout(function () {
        if (!cs) return;
        hit(cs.cx, cs.cy, cs.size, 'collect', { shadow: true, dur: 340 });
      }, endAt);
      return;
    }

    // 패 낼 때: 출발점(손패/상대 손패/더미)에 작은 펄스 링 — 지금 바로
    if (r0 && r0.width >= 2) {
      hit(r0.left + r0.width / 2, r0.top + r0.height / 2, Math.max(r0.width, r0.height) * 0.84, 'play', { dur: 280 });
    }

    // 바닥 착지 직전(≈30ms 전)에 위치와 '짝 여부'를 샘플링
    var sample = null;
    setTimeout(function () {
      if (!el.isConnected) return;
      var r = safe(function () { return el.getBoundingClientRect(); }, null);
      if (!r) return;
      var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      sample = { cx: cx, cy: cy, w: r.width, h: r.height, pair: false };
      safe(function () {
        var els = document.elementsFromPoint(cx, cy);
        for (var i = 0; i < els.length; i++) {
          var n = els[i];
          if (n === el || el.contains(n)) continue;
          if (n.classList && n.classList.contains('hwatu') && n.closest('.floor-area')) { sample.pair = true; break; }
        }
      });
    }, Math.max(0, endAt - 30));

    // 착지 순간: 착지 링 + 그림자 파동 (짝이면 더 크고 진홍 링)
    setTimeout(function () {
      if (!sample) return;
      var strong = !!sample.pair;
      hit(sample.cx, sample.cy + sample.h * 0.05, Math.max(sample.w, sample.h) * (strong ? 1.16 : 1.02), 'land',
        { pair: strong, shadow: true, dur: strong ? 420 : 360 });
    }, endAt);
  }

  function scanAdded(node) {
    if (!node || node.nodeType !== 1 || !node.classList) return;
    if (node.classList.contains('turn-flight')) safe(function () { onFlight(node); });
    else if (node.classList.contains('turn-capture-notice')) safe(noticeGuard); // 칩이 그려지기 전 같은 틱에 비켜 둔다
  }

  // v18: #app childList 감시는 공유 디스패처(v18.js)의 단일 MutationObserver 로 통합
  window.__tomongiObs.subscribeRootChild(function (muts) {
    for (var i = 0; i < muts.length; i++) {
      var m = muts[i];
      if (m.type !== 'childList' || !m.addedNodes || !m.addedNodes.length) continue;
      for (var j = 0; j < m.addedNodes.length; j++) scanAdded(m.addedNodes[j]);
    }
    // HUD 레이아웃이 바뀌는 DOM 변경(고민 칩 추가/제거·재렌더)은 그리기 전 같은 틱에 말풍선/칩을 비켜 둔다
    safe(bubbleGuard);
    safe(noticeGuard);
  });

  // ================================================================ 획득 알림 칩 · 반응 말풍선 겹침 방지
  // v14 말풍선이 상대 트레이 위에 뜨는 동안 .turn-capture-notice('+N장 획득' 칩)가 같은 자리에
  // 겹치면, 칩을 말풍선 아래로 비켜 둔다 (칩의 translate 애니메이션 -14px 상승까지 여유).
  function noticeGuard() {
    var n = document.querySelector('.turn-capture-notice');
    if (!n) return;
    var b = document.getElementById('v14-bubble');
    if (!b) return;
    var cur = parseFloat(n.style.marginTop) || 0;
    var nr = safe(function () { return n.getBoundingClientRect(); }, null);
    var br = safe(function () { return b.getBoundingClientRect(); }, null);
    if (!nr || !br) return;
    var baseTop = nr.top - cur;
    var want = Math.ceil(br.bottom - baseTop + 20);
    if (want > cur + 1) {
      n.style.marginTop = want + 'px';
      n.setAttribute('data-v15-dodged', '1');
      stat('noticeDodges');
    }
  }

  // ================================================================ 말풍선 · 상대 손패 겹침 보정
  // 상대 손패가 다시 그려지며 폭이 바뀐 순간(한 프레임) 말풍선이 손패 위로 겹치면, 같은 프레임에 말풍선을 옆으로 비킨다.
  // (다음 프레임에 v14 trackBubble 이 새 레이아웃 기준으로 다시 배치한다)
  function bubbleGuard() {
    var b = document.getElementById('v14-bubble');
    if (!b) return;
    var hand = document.querySelector('.scene--game .opponent-hand');
    if (!hand) return;
    var br = safe(function () { return b.getBoundingClientRect(); }, null);
    var hr = safe(function () { return hand.getBoundingClientRect(); }, null);
    if (!br || !hr || hr.width < 2) return;
    if (br.left < hr.right && br.right > hr.left && br.top < hr.bottom && br.bottom > hr.top) {
      var w = br.right - br.left;
      var left = window.innerWidth <= 650 ? Math.max(4, hr.left - 6 - w) : Math.min(window.innerWidth - 6 - w, hr.right + 12);
      b.style.left = Math.round(left) + 'px';
      stat('bubbleNudges');
    }
  }

  // ================================================================ 유지 루프 (정리·리사이즈)
  function enhance() {
    try { sweepLeftovers(); safe(noticeGuard); } catch (e) { /* v18: 획득 칩·말풍선 정리 루프 베스트에포트 */ }
  }
  window.addEventListener('resize', function () { safe(enhance); });
  setInterval(function () { if (!document.hidden) safe(enhance); }, 250);
  function frame() {
    if (!document.hidden) { safe(noticeGuard); safe(bubbleGuard); }
    requestAnimationFrame(frame);
  }
  safe(function () { requestAnimationFrame(frame); });

  safe(function () { layer(); });
})();
