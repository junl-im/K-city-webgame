/* 토몽이맞고 v22 — 바닥패 거대화 수정(4열 기준 고정) + 부분 줄 중앙 정렬
 *
 * 실기기 10395 제보: "남은 패 1" 인 판에서 바닥패 1~2묶음이 2~2.5배로 거대해짐.
 * 원인: v20.js plansFor(n) 이 4장 이하일 때 [[n, 1]] 을 돌려줘
 *       열 수를 카드 수에 맞춰 줄이고, 카드 폭을 그 열 수 기준으로 다시 계산했다
 *       (390x844: 1~2장 132px · 3장 104px vs 정상 4열 77px).
 *
 * v22 해법 (v20.css/v20.js 는 손대지 않고 그 위에 얹는다):
 *   - 4장 이하(1·2·3·4묶음)는 항상 4열 그리드로 두고, 카드 폭은 '8장 4x2' 기준 폭
 *     (가로 4열 제한 + 세로 2줄 제한 중 작은 값, v20 과 같은 공식/상수)으로 고정한다.
 *   - v20 이 적용해 둔 CSS 변수(--v20-cols/--v20-cw/--v20-ch/--v20-colw/--v20-rowh)를
 *     같은 값 체계로 다시 써 넣고, 실제 렌더 rect 로 잘림 0 을 재검증(1px 씩 감소 재시도).
 *   - 마지막 줄에 카드가 4열을 다 못 채우면(5·6·7묶음, 9~11묶음 등) 그 줄을 가운데로 모은다.
 *     1·2·3묶음은 한 줄 전체가 가운데 정렬된다. (grid-column-start + --v22-shift 반열 보정)
 *   - v20 의 재계산(타이머·ResizeObserver)이 덮어쓰면 같은 프레임 rAF 또는 가벼운 감시로 다시 적용.
 *   - 폰 폭(<=650px)에서만. 새 MutationObserver 0 · try/catch 0(window.safe) · 저장소 0 · 네트워크 0 · HTML 주입 0.
 */
(function () {
  'use strict';
  if (window.__tomongiV22) return;
  window.__tomongiV22 = true;

  var ROOT = document.getElementById('app');
  if (!ROOT) return;

  var RATIO = 340 / 248;   // .hwatu aspect-ratio: 248 / 340 (v20 과 동일)
  var PILE_PAD_X = 10;     // .floor-pile 좌우 패딩 5px x 2
  var PILE_PAD_Y = 14;     // .floor-pile 상하 패딩 7px x 2
  var MIN_CW = 20;
  var MAX_CW = 132;
  var SAFE = 0.75;
  var MAX_RETRY = 60;
  var PHONE_MAX = 650;

  window.__v22Stats = {
    passes: 0, fourCol: 0, centered: 0, retries: 0,
    lastCw: 0, lastCh: 0, lastUnits: 0, lastClip: 0, lastTail: 0, lastShift: 0, lastCols: 0
  };

  function sceneNow() {
    var scene = ROOT.querySelector('.scene--game');
    if (!scene) return null;
    var floor = scene.querySelector('.floor-area');
    var row = scene.querySelector('.field-row');
    if (!floor || !row || !floor.isConnected) return null;
    return { scene: scene, floor: floor, row: row };
  }

  function readUnits(floor) {
    var units = [];
    for (var i = 0; i < floor.children.length; i++) {
      var el = floor.children[i];
      if (!el.classList) continue;
      if (el.classList.contains('hwatu') || el.classList.contains('floor-pile')) units.push(el);
    }
    return units;
  }

  function clearFour(floor) {
    if (!floor.dataset.v22Four) return;
    delete floor.dataset.v22Four;
  }

  /* 4열 기준 값으로 v20 변수 체계를 덮어쓴다.
     v20 의 dataset.v20Applied('적용 완료' 표식)는 applyFour 가 아니라 호출부에서 v20 이 기대하는 값으로 채운다 ->
     v20 의 다음 fit 이 "이미 같은 값 적용됨"으로 판단해 덮어쓰지 않는다(spoof). */
  function applyFour(floor, cw, ch, gapX, gapY, hasPile) {
    var colw = cw + (hasPile ? PILE_PAD_X : 0);
    var rowh = ch + (hasPile ? PILE_PAD_Y : 0);
    var key = '4|' + cw + '|' + ch;
    floor.style.setProperty('--v20-cols', '4');
    floor.style.setProperty('--v20-cw', cw + 'px');
    floor.style.setProperty('--v20-ch', ch + 'px');
    floor.style.setProperty('--v20-colw', colw + 'px');
    floor.style.setProperty('--v20-rowh', rowh + 'px');
    floor.style.setProperty('--v20-gap-x', gapX + 'px');
    floor.style.setProperty('--v20-gap-y', gapY + 'px');
    floor.dataset.v20Cols = '4';
    floor.dataset.v20Rows = '1';
    floor.dataset.v20Cw = cw + 'px';
    floor.dataset.v20Plan = key;
    floor.dataset.v22Four = key;
  }

  function animating(el) {
    if (!el.getAnimations) return false;
    var list = el.getAnimations();
    for (var i = 0; i < list.length; i++) {
      if (list[i].playState === 'running') return true;
    }
    return false;
  }

  /* v20.js measure() 와 같은 실측: floor 패딩 박스 밖으로 나간 픽셀 최대값 */
  function measure(floor) {
    var fr = floor.getBoundingClientRect();
    var cs = getComputedStyle(floor);
    var bl = parseFloat(cs.borderLeftWidth) || 0, br = parseFloat(cs.borderRightWidth) || 0;
    var bt = parseFloat(cs.borderTopWidth) || 0, bb = parseFloat(cs.borderBottomWidth) || 0;
    var pl = parseFloat(cs.paddingLeft) || 0, pr = parseFloat(cs.paddingRight) || 0;
    var pt = parseFloat(cs.paddingTop) || 0, pb = parseFloat(cs.paddingBottom) || 0;
    var L = fr.left + bl + pl, T = fr.top + bt + pt, R = fr.right - br - pr, B = fr.bottom - bb - pb;
    var cards = floor.querySelectorAll('.hwatu');
    var n = 0, minT = 1e9, maxB = -1e9, minL = 1e9, maxR = -1e9;
    for (var i = 0; i < cards.length; i++) {
      var c = cards[i];
      var r = c.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      if (animating(c)) continue;
      n++;
      if (r.top < minT) minT = r.top;
      if (r.bottom > maxB) maxB = r.bottom;
      if (r.left < minL) minL = r.left;
      if (r.right > maxR) maxR = r.right;
    }
    if (!n) return { n: 0, clip: 0 };
    var clip = Math.max(0, T - minT, maxB - B, L - minL, maxR - R);
    return { n: n, clip: clip };
  }

  /* 마지막 부분 줄 가운데 정렬 — 4열 고정 그리드에서 1열부터 놓인 부분 줄을
     (cols - r) * (열폭 + 간격) / 2 만큼 오른쪽으로 민다.
     (grid-column-start 를 쓰지 않아 v20 그리드 계산과 충돌하지 않는다.
      시프트 CSS 는 [data-v20-cols] 가 1~3 이 아닐 때만 적용되므로 v20 측정에 끼어들지 않는다.) */
  function centerTail(floor, units, n, cols, gapX) {
    var r = n % cols;
    var colw = 0;
    window.safe(function () {
      var tracks = getComputedStyle(floor).gridTemplateColumns;
      if (tracks) colw = parseFloat(tracks.split(' ')[0]) || 0;
    });
    if (!colw) colw = parseFloat(floor.style.getPropertyValue('--v20-colw')) || 0;
    var shift = r ? ((cols - r) * (colw + gapX)) / 2 : 0;
    var sig = r ? ('tail:' + r + '@' + cols + ':' + Math.round(shift * 100) + ':' + Math.round(colw * 100)) : 'full';
    if (floor.dataset.v22Center === sig) return;   /* 이미 같은 정렬 — DOM 쓰기 없음 */
    var i, el;
    for (i = 0; i < units.length; i++) {
      el = units[i];
      if (el.dataset.v22T) delete el.dataset.v22T;
      if (el.style.getPropertyValue('--v22-shift')) el.style.removeProperty('--v22-shift');
    }
    if (r) {
      for (i = n - r; i < n; i++) {
        el = units[i];
        el.dataset.v22T = '1';
        if (shift > 0) el.style.setProperty('--v22-shift', shift.toFixed(2) + 'px');
      }
    }
    floor.dataset.v22Center = sig;
    window.__v22Stats.centered++;
    window.__v22Stats.lastTail = r;
    window.__v22Stats.lastShift = Math.round(shift * 100) / 100;
  }

  function floorPass() {
    window.safe(function () {
      var f = sceneNow();
      if (!f) return;
      var floor = f.floor, row = f.row;
      var units = readUnits(floor);
      var n = units.length;
      if (!n || window.innerWidth > PHONE_MAX) {
        clearFour(floor);
        if (floor.dataset.v22Center) delete floor.dataset.v22Center;
        return;
      }
      if (floor.dataset.v20Fit !== '1') return;   /* v20 이 아직 계산 전이면 다음 차례에 */

      var cs = getComputedStyle(floor);
      var gapX = parseFloat(cs.columnGap) || 0;
      var gapY = parseFloat(cs.rowGap) || 0;
      var piles = 0;
      for (var i = 0; i < units.length; i++) if (units[i].classList.contains('floor-pile')) piles++;
      var hasPile = piles > 0;

      var cols;

      if (n <= 4) {
        var fr = floor.getBoundingClientRect();
        var rr = row.getBoundingClientRect();
        var bl = parseFloat(cs.borderLeftWidth) || 0, br = parseFloat(cs.borderRightWidth) || 0;
        var bt = parseFloat(cs.borderTopWidth) || 0, bb = parseFloat(cs.borderBottomWidth) || 0;
        var pl = parseFloat(cs.paddingLeft) || 0, pr = parseFloat(cs.paddingRight) || 0;
        var pt = parseFloat(cs.paddingTop) || 0, pb = parseFloat(cs.paddingBottom) || 0;
        var rcs = getComputedStyle(row);
        var rowVPad = (parseFloat(rcs.paddingTop) || 0) + (parseFloat(rcs.paddingBottom) || 0);
        var availW = fr.width - bl - br - pl - pr;
        var availH = Math.min(fr.height - bt - bb - pt - pb, rr.height - rowVPad - pt - pb);
        if (availW < 60 || availH < 40) return;

        /* v22 4열 기준 정상 폭: 가로 4열 한도 + 세로 2줄(8장 4x2) 한도 중 작은 쪽 (v20 과 같은 공식·상수) */
        var byW = (availW - SAFE - 3 * gapX) / 4 - (hasPile ? PILE_PAD_X : 0);
        var byH = ((availH - SAFE - gapY) / 2 - (hasPile ? PILE_PAD_Y : 0)) / RATIO;
        var cw = Math.floor(Math.min(MAX_CW, byW, byH));
        if (cw < 1) return;
        cols = 4;
        var ch = Math.round(cw * RATIO * 100) / 100;

        var boxKey = '4:' + Math.round(availW * 10) + ':' + Math.round(availH * 10) + ':' + n + ':' + piles
          + ':' + Math.round(gapX * 100) + ':' + Math.round(gapY * 100);
        if (floor.__v22BoxKey === boxKey && floor.__v22Settled) {
          var settled = parseInt(floor.__v22Settled, 10);
          if (settled >= MIN_CW && settled <= cw) cw = settled;
        }
        ch = Math.round(cw * RATIO * 100) / 100;

        /* v20 이 n<=4 에서 기대하는 '자기 계획' 값 (n열 x 1줄) — 그대로 v20Applied 에 심어 v20 덮어쓰기를 막는다 */
        var v20ByW = (availW - SAFE - (n - 1) * gapX) / n - (hasPile ? PILE_PAD_X : 0);
        var v20ByH = ((availH - SAFE) / 1 - (hasPile ? PILE_PAD_Y : 0)) / RATIO;
        var v20Cw = Math.floor(Math.min(MAX_CW, v20ByW, v20ByH));
        var v20BoxKey = n + ':' + Math.round(availW * 10) + ':' + Math.round(availH * 10) + ':' + n + ':' + piles;
        if (floor.dataset.v20BoxKey === v20BoxKey && floor.dataset.v20Settled) {
          var v20s = parseInt(floor.dataset.v20Settled, 10);
          if (v20s >= MIN_CW && v20s <= v20Cw) v20Cw = v20s;
        }
        var v20Val = n + '|' + v20Cw + '|' + (Math.round(v20Cw * RATIO * 100) / 100);

        var wantKey = '4|' + cw + '|' + ch;
        var needWrite = floor.style.getPropertyValue('--v20-cols') !== '4'
          || floor.style.getPropertyValue('--v20-cw') !== cw + 'px'
          || floor.dataset.v22Four !== wantKey
          || floor.dataset.v20Applied !== v20Val;
        if (needWrite) {
          applyFour(floor, cw, ch, gapX, gapY, hasPile);
          floor.dataset.v20Applied = v20Val;   /* v20 fit 이 "이미 적용됨"으로 보고 건너뛰게 하는 표식 */
          centerTail(floor, units, n, cols, gapX);   /* 가운데 정렬을 먼저 끝낸 뒤 실측해야 부채꼴 더미가 가장자리에 걸리지 않는다 */

          var m = measure(floor);
          var tries = 0;
          while (m && m.n > 0 && m.clip > 0.05 && tries < MAX_RETRY && cw > MIN_CW) {
            window.__v22Stats.retries++;
            tries++;
            cw -= 1;
            ch = Math.round(cw * RATIO * 100) / 100;
            applyFour(floor, cw, ch, gapX, gapY, hasPile);
            floor.dataset.v20Applied = v20Val;
            centerTail(floor, units, n, cols, gapX);
            m = measure(floor);
          }
          floor.__v22BoxKey = boxKey;
          floor.__v22Settled = String(cw);
          window.__v22Stats.fourCol++;
          window.__v22Stats.lastCw = cw;
          window.__v22Stats.lastCh = ch;
          window.__v22Stats.lastClip = m ? Math.round(m.clip * 100) / 100 : 0;
        }
        window.__v22Stats.lastUnits = n;
        window.__v22Stats.lastCols = 4;
      } else {
        cols = parseInt(floor.dataset.v20Cols || '0', 10) || 0;
        if (!cols) return;
        window.__v22Stats.lastCols = cols;
        window.__v22Stats.lastUnits = n;
      }

      centerTail(floor, units, n, cols, gapX);
      floor.__v22LastApplied = floor.dataset.v20Applied || '';
      window.__v22Stats.passes++;
    });
  }

  /* ResizeObserver — v20 처럼 floor/row 박스 변화를 같은 프레임에 따라간다 */
  var ro = null, roFloor = null, roRow = null;
  function ensureRO(f) {
    if (!window.ResizeObserver) return;
    if (!ro) {
      ro = window.safe(function () { return new ResizeObserver(function () { schedule(); }); }, null);
      if (!ro) return;
    }
    window.safe(function () {
      if (roFloor !== f.floor) { if (roFloor) ro.unobserve(roFloor); roFloor = f.floor; ro.observe(roFloor); }
      if (roRow !== f.row) { if (roRow) ro.unobserve(roRow); roRow = f.row; ro.observe(roRow); }
    });
  }

  var scheduled = false;
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(function () {
      scheduled = false;
      floorPass();
      var f = sceneNow();
      if (f) ensureRO(f);
    });
  }

  window.__tomongiObs.subscribeRoot(schedule);
  window.addEventListener('resize', schedule);
  window.addEventListener('orientationchange', schedule);
  window.addEventListener('load', schedule);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) schedule(); });
  if (window.visualViewport && window.visualViewport.addEventListener) {
    window.visualViewport.addEventListener('resize', schedule);
  }
  if (document.fonts && document.fonts.ready && document.fonts.ready.then) {
    window.safe(function () {
      document.fonts.ready.then(function () { schedule(); });
    });
  }
  schedule();
  setTimeout(schedule, 60);
  setTimeout(schedule, 120);
  setTimeout(schedule, 400);
  setTimeout(schedule, 1000);
  setTimeout(schedule, 1600);

  /* v20 이 뒤늦게 자기 계산으로 덮어쓴 경우를 잡는 가벼운 감시 (DOM 쓰기 없음) */
  setInterval(function () {
    var f = sceneNow();
    if (!f) return;
    var floor = f.floor;
    if (floor.dataset.v20Fit !== '1') return;
    var units = readUnits(floor);
    var n = units.length;
    if (!n || window.innerWidth > PHONE_MAX) return;
    if (n <= 4) {
      if (floor.style.getPropertyValue('--v20-cols') !== '4') schedule();
    } else if ((floor.dataset.v20Applied || '') !== floor.__v22LastApplied) {
      schedule();
    }
  }, 250);
})();
