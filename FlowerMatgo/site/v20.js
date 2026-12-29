/* 토몽이맞고 v20 - 바닥패 그리드 꼭 맞춤: 계산 + 실제 렌더 실측 이중 보증 (잘림 0.0px)
 *
 * v19 가 실기기에서 3+3+2 세 줄로 쌓이며 상하 약 30px 씩 잘린 원인 (413x732 에서 그대로 재현):
 *   1) floor.clientWidth 는 정수로 반올림된 값이다. 실제 폭 344.7px 을 345px 로 읽어
 *      innerW 341px 로 계산 -> 4 x 83 + 3 x 3 = 341px. 실제 내용 폭은 340.7px 라 넷째 장이
 *      다음 줄로 밀려 3줄이 되고, align-content:center + overflow:hidden 이 위아래를 반씩 잘랐다.
 *   2) 시뮬레이션만 하고 실제로 그려진 카드 위치를 재지 않았다.
 *   3) 높이는 row.clientHeight 로만 계산했고 실제 floor/row 가 넘쳤는지 확인하지 않았다.
 *
 * v20:
 *   - .floor-area 를 명시 그리드로 바꿔 줄 수를 계획대로 고정한다 (v20.css):
 *       grid-template-columns: repeat(var(--v20-cols), var(--v20-colw))
 *       grid-auto-rows: var(--v20-rowh)
 *   - 폭/높이는 getBoundingClientRect() 의 소수점 실제 치수에서 여유(SAFE)만 빼고 역산한다.
 *   - 적용 직후 실제 .hwatu 의 rect 를 재어 floor 패딩 박스 밖으로 나간 픽셀(상/하/좌/우)이
 *     0 보다 크면 카드 폭을 1px 줄여 다시 적용한다 (최대 60회). 전 카드 top>=floor.top, bottom<=floor.bottom.
 *   - 장수별 계획: 1~4장=1줄, 5~8장=4x2(고정), 9~12장=4x3(아주 짧은 화면만 6x2), 13~16장=6x3(아주 짧은 화면만 8x2).
 *   - ResizeObserver + 공유 MutationObserver 디스패처(v18) 구독 + resize/orientationchange/visualViewport/fonts.ready.
 *   - 새 MutationObserver 0개 - try/catch 0개(window.safe) - 저장소 읽기/쓰기 0 - 네트워크 요청 0 - HTML 주입 0 - 벡터 태그 0.
 *   - 폰 폭(<=650px)에서만 동작. 그보다 넓으면 v20 속성만 지워 v19 데스크톱 배치를 그대로 둔다.
 */
(function () {
  'use strict';
  if (window.__tomongiV20) return;
  window.__tomongiV20 = true;

  var ROOT = document.getElementById('app');
  if (!ROOT) return;

  var RATIO = 340 / 248;   // .hwatu aspect-ratio: 248 / 340
  var PILE_PAD_X = 10;     // .floor-pile 좌우 패딩 5px x 2
  var PILE_PAD_Y = 14;     // .floor-pile 상하 패딩 7px x 2
  var MIN_CW = 20;         // 이 밑으로는 더 줄이지 않는다
  var MAX_CW = 132;
  var SAFE = 0.75;         // 서브픽셀 반올림 안전 여유(px)
  var MAX_RETRY = 60;
  var PHONE_MAX = 650;
  var FALLBACK_CW = 36;    // 9장 이상에서 주 계획 카드가 이보다 작으면 보조 계획(6x2/8x2)으로

  window.__v20Stats = {
    fits: 0, changes: 0, retries: 0, verifyFails: 0, verifyPass: 0,
    lastCw: 0, lastCh: 0, lastCols: 0, lastRows: 0, lastUnits: 0, lastPiles: 0, lastClip: 0, lastPlan: ''
  };

  function sceneNow() {
    var scene = ROOT.querySelector('.scene--game');
    if (!scene) return null;
    var floor = scene.querySelector('.floor-area');
    var row = scene.querySelector('.field-row');
    if (!floor || !row || !floor.isConnected) return null;
    return { scene: scene, floor: floor, row: row };
  }

  /* 장수별 배치 계획 [열, 줄] 우선순위 */
  function plansFor(n) {
    if (n <= 0) return [];
    if (n <= 4) return [[n, 1]];
    if (n <= 8) return [[4, 2]];                                 /* 8장(5~8장)은 무조건 4열 x 2줄 */
    if (n <= 12) return [[4, 3], [6, 2]];                        /* 9~12장: 4x3, 아주 짧은 화면만 6x2 */
    if (n <= 16) return [[6, 3], [8, 2]];                        /* 13~16장: 6x3, 아주 짧은 화면만 8x2 */
    return [[6, Math.ceil(n / 6)], [8, Math.ceil(n / 8)]];
  }

  function readUnits(floor) {
    var units = [];
    for (var i = 0; i < floor.children.length; i++) {
      var el = floor.children[i];
      if (!el.classList) continue;
      if (el.classList.contains('hwatu')) units.push(false);
      else if (el.classList.contains('floor-pile')) units.push(true);
    }
    return units;
  }

  function clear(floor) {
    if (!floor.dataset.v20Fit) return;
    delete floor.dataset.v20Fit;
    delete floor.dataset.v20Plan;
    delete floor.dataset.v20Applied;
    delete floor.dataset.v20Cw;
    delete floor.dataset.v20Cols;
    delete floor.dataset.v20Rows;
    delete floor.dataset.v20BoxKey;
    delete floor.dataset.v20Settled;
    floor.style.removeProperty('--v20-cols');
    floor.style.removeProperty('--v20-cw');
    floor.style.removeProperty('--v20-ch');
    floor.style.removeProperty('--v20-colw');
    floor.style.removeProperty('--v20-rowh');
    floor.style.removeProperty('--v20-gap-x');
    floor.style.removeProperty('--v20-gap-y');
  }

  /* 그리드 변수 적용 - 같은 값이면 DOM 쓰기 없음 */
  function apply(floor, cols, cw, ch, gapX, gapY, hasPile) {
    var colw = cw + (hasPile ? PILE_PAD_X : 0);
    var rowh = ch + (hasPile ? PILE_PAD_Y : 0);
    var val = cols + '|' + cw + '|' + ch;
    floor.dataset.v20Plan = val;
    if (floor.dataset.v20Applied === val) return false;
    floor.dataset.v20Applied = val;
    floor.style.setProperty('--v20-cols', String(cols));
    floor.style.setProperty('--v20-cw', cw + 'px');
    floor.style.setProperty('--v20-ch', ch + 'px');
    floor.style.setProperty('--v20-colw', colw + 'px');
    floor.style.setProperty('--v20-rowh', rowh + 'px');
    floor.style.setProperty('--v20-gap-x', gapX + 'px');
    floor.style.setProperty('--v20-gap-y', gapY + 'px');
    floor.dataset.v20Cw = cw + 'px';
    floor.dataset.v20Cols = String(cols);
    window.__v20Stats.changes++;
    return true;
  }

  function animating(el) {
    if (!el.getAnimations) return false;
    var list = el.getAnimations();
    for (var i = 0; i < list.length; i++) {
      if (list[i].playState === 'running') return true;
    }
    return false;
  }

  /* 실제 렌더 실측 - floor 패딩 박스 안에 모든 바닥패가 들어오는지 (움직이는 중인 카드는 제외) */
  function measure(floor) {
    var fr = floor.getBoundingClientRect();
    var cs = getComputedStyle(floor);
    var bl = parseFloat(cs.borderLeftWidth) || 0, br = parseFloat(cs.borderRightWidth) || 0;
    var bt = parseFloat(cs.borderTopWidth) || 0, bb = parseFloat(cs.borderBottomWidth) || 0;
    var pl = parseFloat(cs.paddingLeft) || 0, pr = parseFloat(cs.paddingRight) || 0;
    var pt = parseFloat(cs.paddingTop) || 0, pb = parseFloat(cs.paddingBottom) || 0;
    var L = fr.left + bl + pl, T = fr.top + bt + pt, R = fr.right - br - pr, B = fr.bottom - bb - pb;
    var cards = floor.querySelectorAll('.hwatu');
    var n = 0, skipped = 0, minT = 1e9, maxB = -1e9, minL = 1e9, maxR = -1e9;
    for (var i = 0; i < cards.length; i++) {
      var c = cards[i];
      var r = c.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      if (animating(c)) { skipped++; continue; }
      n++;
      if (r.top < minT) minT = r.top;
      if (r.bottom > maxB) maxB = r.bottom;
      if (r.left < minL) minL = r.left;
      if (r.right > maxR) maxR = r.right;
    }
    if (!n) return { n: 0, skipped: skipped, clip: 0, clipT: 0, clipB: 0, clipL: 0, clipR: 0 };
    var clipT = Math.max(0, T - minT), clipB = Math.max(0, maxB - B);
    var clipL = Math.max(0, L - minL), clipR = Math.max(0, maxR - R);
    return {
      n: n, skipped: skipped, clipT: clipT, clipB: clipB, clipL: clipL, clipR: clipR,
      clip: Math.max(clipT, clipB, clipL, clipR)
    };
  }

  function fit() {
    safe(function () {
      var f = sceneNow();
      if (!f) return;
      var floor = f.floor, row = f.row;
      var units = readUnits(floor);
      if (!units.length || window.innerWidth > PHONE_MAX) {
        clear(floor);
        return;
      }
      var n = units.length;
      var piles = 0;
      for (var u = 0; u < n; u++) if (units[u]) piles++;
      var hasPile = piles > 0;

      /* grid + height:100% 규칙을 먼저 켜고 실제 박스를 잰다 */
      floor.dataset.v20Fit = '1';
      var cs = getComputedStyle(floor);
      var gapX = parseFloat(cs.columnGap) || 0;
      var gapY = parseFloat(cs.rowGap) || 0;
      var bl = parseFloat(cs.borderLeftWidth) || 0, br = parseFloat(cs.borderRightWidth) || 0;
      var bt = parseFloat(cs.borderTopWidth) || 0, bb = parseFloat(cs.borderBottomWidth) || 0;
      var pl = parseFloat(cs.paddingLeft) || 0, pr = parseFloat(cs.paddingRight) || 0;
      var pt = parseFloat(cs.paddingTop) || 0, pb = parseFloat(cs.paddingBottom) || 0;
      var fr = floor.getBoundingClientRect();
      var rr = row.getBoundingClientRect();
      var rcs = getComputedStyle(row);
      var rowVPad = (parseFloat(rcs.paddingTop) || 0) + (parseFloat(rcs.paddingBottom) || 0);
      var availW = fr.width - bl - br - pl - pr;
      var availH = Math.min(fr.height - bt - bb - pt - pb, rr.height - rowVPad - pt - pb);
      if (availW < 60 || availH < 40) return;

      var plans = plansFor(n);
      var chosen = null;
      for (var pi = 0; pi < plans.length; pi++) {
        var cols = Math.min(plans[pi][0], n);
        var rows = Math.max(plans[pi][1], Math.ceil(n / cols));
        /* 더미(.floor-pile)가 하나라도 있으면 모든 열 폭 = 카드 + 10px, 행 높이 = 카드 + 14px (v20.css) */
        var byW = (availW - SAFE - (cols - 1) * gapX) / cols - (hasPile ? PILE_PAD_X : 0);
        var byH = ((availH - SAFE - (rows - 1) * gapY) / rows - (hasPile ? PILE_PAD_Y : 0)) / RATIO;
        var cw = Math.floor(Math.min(MAX_CW, byW, byH));
        if (cw < 1) continue;
        chosen = { cols: cols, rows: rows, cw: cw };
        if (pi === 0 || cw >= FALLBACK_CW) break;
      }
      if (!chosen) {
        clear(floor);
        return;
      }

      var cw = chosen.cw;
      /* 같은 박스에서 이미 실측으로 확정한 폭이 있으면 그 값부터 시작(불필요한 재시도 방지) */
      var boxKey = chosen.cols + ':' + Math.round(availW * 10) + ':' + Math.round(availH * 10) + ':' + n + ':' + piles;
      if (floor.dataset.v20BoxKey === boxKey && floor.dataset.v20Settled) {
        var settled = parseInt(floor.dataset.v20Settled, 10);
        if (settled >= MIN_CW && settled <= cw) cw = settled;
      }
      var ch = Math.round(cw * RATIO * 100) / 100;
      apply(floor, chosen.cols, cw, ch, gapX, gapY, hasPile);

      /* 실측 보증: 1px 라도 넘치면 카드 폭을 1px 씩 줄여 다시 맞춘다 */
      var m = measure(floor);
      var tries = 0;
      while (m && m.n > 0 && m.clip > 0.05 && tries < MAX_RETRY && cw > MIN_CW) {
        window.__v20Stats.verifyFails++;
        window.__v20Stats.retries++;
        tries++;
        cw -= 1;
        ch = Math.round(cw * RATIO * 100) / 100;
        apply(floor, chosen.cols, cw, ch, gapX, gapY, hasPile);
        m = measure(floor);
      }
      floor.dataset.v20BoxKey = boxKey;
      floor.dataset.v20Settled = String(cw);
      if (m && m.n > 0 && m.clip <= 0.05) window.__v20Stats.verifyPass++;

      window.__v20Stats.fits++;
      window.__v20Stats.lastCw = cw;
      window.__v20Stats.lastCh = ch;
      window.__v20Stats.lastCols = chosen.cols;
      window.__v20Stats.lastRows = chosen.rows;
      window.__v20Stats.lastUnits = n;
      window.__v20Stats.lastPiles = piles;
      window.__v20Stats.lastClip = m ? Math.round(m.clip * 100) / 100 : 0;
      window.__v20Stats.lastPlan = chosen.cols + 'x' + chosen.rows;
      floor.dataset.v20Rows = String(chosen.rows);
      ensureRO(f);
    });
  }

  /* ResizeObserver - 실제 박스가 바뀔 때마다 다시 맞춘다 (폰트 로드, safe-area, 회전 등) */
  var ro = null, roFloor = null, roRow = null;
  function ensureRO(f) {
    if (!window.ResizeObserver) return;
    if (!ro) {
      ro = window.safe(function () {
        return new ResizeObserver(function () { schedule(); });
      }, null);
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
    requestAnimationFrame(function () { scheduled = false; fit(); });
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
  setTimeout(schedule, 120);
  setTimeout(schedule, 400);
  setTimeout(schedule, 1000);
})();
