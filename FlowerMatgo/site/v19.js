/* 토몽이맞고 v19 — 바닥패 세로 꼭 맞춤(8장 2줄 · 12장 3줄 잘림 0)
 *
 * v19 레이아웃 개편으로 바닥패(초록 담요 필드)의 세로 여유가 넓어졌다.
 * 화투패는 aspect-ratio(248 / 340)라 폭만 정하면 높이가 따라오므로,
 * '지금 실제로 쓸 수 있는 필드 폭·높이' 안에 8장(2줄)·12장(3줄)이 1px도 잘리지 않고
 * 가장 크게 들어가는 카드 폭을 계산해 --v19-cw 로 내려 준다.
 *
 *   - 새 MutationObserver 0개: v18 공유 디스패처(window.__tomongiObs.subscribeRoot) 구독 + resize
 *   - try/catch 0개: window.safe(v18.js) 사용
 *   - 계산 결과가 이전과 같으면 CSS 변수를 다시 쓰지 않는다 (dataset.v19Fit 키 비교)
 */
(function () {
  'use strict';
  if (window.__tomongiV19) return;
  window.__tomongiV19 = true;

  var ROOT = document.getElementById('app');
  if (!ROOT) return;

  window.__v19Stats = { fits: 0, changes: 0, lastCw: 0, lastRows: 0, lastUnits: 0 };

  var RATIO = 340 / 248;   // .hwatu aspect-ratio: 248 / 340
  var PILE_PAD_X = 10;     // .floor-pile 좌우 padding 5px × 2
  var PILE_PAD_Y = 14;     // .floor-pile 상하 padding 7px × 2
  var MIN_CW = 24;         // 이보다 작아지면 스크롤 허용(최후 수단)
  var MAX_CW = 132;

  /* 한 줄에 놓을 최대 장수 — 8장·12장은 4장씩(2줄·3줄), 많아지면 5~6장씩 */
  function colsFor(n) { return n <= 12 ? 4 : (n <= 20 ? 5 : 6); }

  function fitFloor() {
    safe(function () {
      var scene = ROOT.querySelector('.scene--game');
      if (!scene) return;
      var floor = scene.querySelector('.floor-area');
      var row = scene.querySelector('.field-row');
      if (!floor || !row || !floor.isConnected) return;
      var units = [];
      for (var i = 0; i < floor.children.length; i++) {
        var el = floor.children[i];
        if (el.classList && (el.classList.contains('hwatu') || el.classList.contains('floor-pile'))) {
          units.push(el.classList.contains('floor-pile'));
        }
      }
      var key = [units.length, floor.clientWidth, row.clientHeight, window.innerWidth, window.innerHeight].join('|');
      if (floor.dataset.v19Fit === key) return;
      floor.dataset.v19Fit = key;
      if (!units.length) {
        floor.style.removeProperty('--v19-cw');
        delete floor.dataset.v19Cw;
        return;
      }
      var cs = getComputedStyle(floor);
      var padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
      var padY = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
      var gapX = parseFloat(cs.columnGap) || 0;
      var gapY = parseFloat(cs.rowGap) || 0;
      var innerW = floor.clientWidth - padX;
      var innerH = row.clientHeight - padY;
      if (innerW < 40 || innerH < 20) return;
      var maxRows = Math.ceil(units.length / colsFor(units.length));
      var start = Math.min(MAX_CW, Math.floor(innerW), Math.floor(innerH / RATIO));
      var best = 0, bestRows = 0;
      for (var cw = start; cw >= MIN_CW; cw--) {
        var ch = cw * RATIO;
        var cur = 0, lines = 1, unitH = 0, ok = true;
        for (var j = 0; j < units.length; j++) {
          var uw = cw + (units[j] ? PILE_PAD_X : 0);
          var uh = ch + (units[j] ? PILE_PAD_Y : 0);
          if (uw > innerW + 0.5) { ok = false; break; }
          if (cur > 0 && cur + gapX + uw > innerW + 0.5) { lines++; cur = uw; }
          else { cur = (cur > 0 ? cur + gapX : 0) + uw; }
          if (uh > unitH) unitH = uh;
        }
        if (!ok || lines > maxRows) continue;
        if (lines * unitH + (lines - 1) * gapY > innerH) continue;
        best = cw; bestRows = lines; break;
      }
      window.__v19Stats.fits++;
      window.__v19Stats.lastUnits = units.length;
      if (best > 0) {
        var val = best + 'px';
        if (floor.dataset.v19Cw !== val) {
          floor.dataset.v19Cw = val;
          floor.style.setProperty('--v19-cw', val);
          window.__v19Stats.changes++;
        }
        floor.dataset.v19Rows = String(bestRows);
        window.__v19Stats.lastCw = best;
        window.__v19Stats.lastRows = bestRows;
      } else {
        floor.style.removeProperty('--v19-cw');
        delete floor.dataset.v19Cw;
        delete floor.dataset.v19Rows;
      }
    });
  }

  var scheduled = false;
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(function () { scheduled = false; fitFloor(); });
  }

  // v18 공유 디스패처의 root 구독(새 관찰자 0개) — 화면 전환·카드 변화 때마다 다시 맞춘다
  window.__tomongiObs.subscribeRoot(schedule);
  window.addEventListener('resize', schedule);
  window.addEventListener('orientationchange', schedule);
  window.addEventListener('load', schedule);
  schedule();
  setTimeout(schedule, 200);
  setTimeout(schedule, 600);
})();
