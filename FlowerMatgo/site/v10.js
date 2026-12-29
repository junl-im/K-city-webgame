/* 토몽이맞고 v10 — 실전 손맛 리듬 + 특수 행동 칩 슬림 보정 + 막판 긴장
   1) 속도 토글(1× 보통 / 1.5× 빠르게): localStorage 'tomongi-matgo-v10-speed' 안전 저장(기존 저장값 보존),
      소리 설정 모달 세그먼트 + 로비 하단 퀵 알약. app.js가 같은 키를 읽어 상대 고민·카드 연출을 1.5×로 줄인다.
   2) 상대 턴 인디케이터: 상대 프로필 테두리 호박 글로우 + '고민 중…' 상태 점.
   3) 막판 긴장: 족보 1장 남음(홍단·청단·초단·고도리) 칩 펄스 · 3광+/피 9장(박 직전) 카운터 펄스 · 덱 4장 이하 림 글로우.
   동작(판 로직·연출·VFX)은 app.js ~ v9.js 그대로. 0 SVG · 0 유니코드 임시 아이콘. */
(function () {
  'use strict';
  if (window.__tomongiV10) return;
  window.__tomongiV10 = true;

  var ROOT = document.getElementById('app');
  if (!ROOT) return;

  var SAVE_KEY = 'gomfox-flower-matgo-v01';
  var SPEED_KEY = 'tomongi-matgo-v10-speed';

  var STATS = window.__v10Stats = {
    speedToggles: 0, oppTurnMarks: 0, jokboNear: 0, captureTension: 0, deckNear: 0
  };
  var STATE = window.__v10State = {
    speed: 1, turn: null, oppTurn: false, oppTurnCount: 0,
    jokboNear: [], captureTension: [], deckRemain: null, deckNear: false
  };

  // v18: function safe(fn, fallback) 는 v18.js 의 공통 window.safe 하나로 통합
  function stat(k) { try { STATS[k] = (STATS[k] || 0) + 1; } catch (e) { /* v18: 통계 기록 베스트에포트 */ } }
  function readSave() {
    return safe(function () {
      var raw = localStorage.getItem(SAVE_KEY);
      return raw ? JSON.parse(raw) : null;
    }, null);
  }

  // ================================================================ 1. 속도 토글 (1× / 1.5×)
  function normSpeed(v) { return parseFloat(v) === 1.5 ? 1.5 : 1; }
  function readSpeed() {
    return safe(function () { return normSpeed(localStorage.getItem(SPEED_KEY)); }, 1);
  }
  function speedLabel(s) { return s === 1.5 ? '1.5\u00D7 \uBE60\uB974\uAC8C' : '1\u00D7 \uBCF4\uD1B5'; }
  function speedKeyValue(s) { return s === 1.5 ? '1.5' : '1'; }
  function applySpeedClass() {
    var fast = STATE.speed === 1.5;
    document.documentElement.classList.toggle('v10-speed-fast', fast);
    document.documentElement.setAttribute('data-v10-speed', String(STATE.speed));
  }
  function setSpeed(v) {
    var s = normSpeed(v);
    STATE.speed = s;
    safe(function () { localStorage.setItem(SPEED_KEY, speedKeyValue(s)); });
    applySpeedClass();
    stat('speedToggles');
    syncSpeedUI(document);
  }
  STATE.speed = readSpeed();
  applySpeedClass();

  function syncSpeedUI(scope) {
    var root = scope || document;
    var opts = root.querySelectorAll('.v10-speed-opt');
    for (var i = 0; i < opts.length; i++) {
      var on = normSpeed(opts[i].getAttribute('data-speed')) === STATE.speed;
      opts[i].classList.toggle('is-on', on);
      opts[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    var quicks = root.querySelectorAll('.v10-speed-quick');
    for (var j = 0; j < quicks.length; j++) {
      var q = quicks[j];
      var val = q.querySelector('.v10-sq-val');
      if (val) val.textContent = speedLabel(STATE.speed);
      q.classList.toggle('is-fast', STATE.speed === 1.5);
      q.setAttribute('aria-pressed', STATE.speed === 1.5 ? 'true' : 'false');
      q.setAttribute('aria-label', '\uAC8C\uC784 \uC9C4\uD589 \uC18D\uB3C4 \uBC14\uAFB8\uAE30 \u00B7 \uD604\uC7AC ' + speedLabel(STATE.speed));
    }
  }

  function speedSegHtml() {
    return '<span class="v10-speed-cap" aria-hidden="true">\uC18D\uB3C4</span>' +
      '<button type="button" class="v10-speed-opt" data-v10-action="speed" data-speed="1" aria-pressed="' + (STATE.speed === 1 ? 'true' : 'false') + '">1\u00D7 \uBCF4\uD1B5</button>' +
      '<button type="button" class="v10-speed-opt" data-v10-action="speed" data-speed="1.5" aria-pressed="' + (STATE.speed === 1.5 ? 'true' : 'false') + '">1.5\u00D7 \uBE60\uB974\uAC8C</button>';
  }
  /* 소리 설정 모달: v4가 붙인 .v4m-foot(고정 하단)에 슬림 세그먼트를 나란히 얹는다.
     (.v4m-body에 행을 더하면 360x673 같은 짧은 화면에서 모달 본문이 스크롤되며 완료 버튼과 겹친다)
     v4가 모달을 감싸기 전(.v4m-foot 없음)에는 아무것도 하지 않고 다음 enhance에서 붙인다. */
  function ensureSpeedSetting() {
    var box = ROOT.querySelector('.modal-box.audio-settings');
    if (!box) return;
    var foot = box.querySelector('.v4m-foot');
    if (!foot) return;
    var stray = box.querySelectorAll('.v4m-body > .v10-setting-row, .v10-speed-row-fallback');
    for (var i = 0; i < stray.length; i++) stray[i].remove();
    var seg = foot.querySelector(':scope > .v10-speed-seg');
    if (!seg) {
      seg = document.createElement('div');
      seg.className = 'v10-speed-seg';
      seg.setAttribute('role', 'group');
      seg.setAttribute('aria-label', '\uAC8C\uC784 \uC9C4\uD589 \uC18D\uB3C4');
      seg.innerHTML = speedSegHtml();
      foot.insertBefore(seg, foot.firstChild);
    }
    if (!foot.classList.contains('v10-speed-foot')) foot.classList.add('v10-speed-foot');
    syncSpeedUI(foot);
  }

  function ensureQuickSpeed() {
    var footer = ROOT.querySelector('.scene--home .home-footer');
    if (!footer) return;
    var btn = footer.querySelector('.v10-speed-quick');
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sound-control v10-speed-quick';
      btn.setAttribute('data-v10-action', 'speed-toggle');
      btn.innerHTML = '<span class="v10-sq-cap">\uC18D\uB3C4</span><b class="v10-sq-val"></b>';
      var sound = footer.querySelector('.sound-control[data-action="audio-settings"]');
      if (sound && sound.parentNode === footer) {
        if (sound.nextSibling) footer.insertBefore(btn, sound.nextSibling);
        else footer.appendChild(btn);
      } else {
        footer.appendChild(btn);
      }
    }
    syncSpeedUI(document);
  }

  // 속도 버튼 클릭 (앱/v5 핸들러보다 먼저 잡는다)
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target : null;
    if (!t) return;
    var opt = t.closest('[data-v10-action="speed"]');
    if (opt) {
      e.preventDefault(); e.stopPropagation();
      setSpeed(opt.getAttribute('data-speed'));
      return;
    }
    var quick = t.closest('[data-v10-action="speed-toggle"]');
    if (quick) {
      e.preventDefault(); e.stopPropagation();
      setSpeed(STATE.speed === 1.5 ? 1 : 1.5);
      return;
    }
  }, true);

  // ================================================================ 2. 상대 턴 인디케이터
  function isOpponentTurn(game) {
    if (!game) return false;
    if (game.phase === 'playing') return game.currentPlayer === 'computer';
    if (game.phase === 'awaiting-go-stop' || game.phase === 'awaiting-chongtong') return game.pendingDecision === 'computer';
    return false;
  }

  function applyOpponentTurn(scene, oppTurn) {
    var hud = scene.querySelector('.opponent-hud');
    if (!hud) return;
    if (oppTurn) {
      if (!hud.classList.contains('v10-opp-turn')) {
        hud.classList.add('v10-opp-turn');
        STATE.oppTurnCount += 1;
        stat('oppTurnMarks');
      }
      if (!hud.querySelector('.v10-opp-think')) {
        var chip = document.createElement('span');
        chip.className = 'v10-opp-think';
        chip.setAttribute('role', 'status');
        chip.setAttribute('aria-label', '\uC0C1\uB300\uAC00 \uACE0\uBBFC \uC911\uC785\uB2C8\uB2E4');
        chip.innerHTML = '<i class="v10-opp-dot" aria-hidden="true"></i><span>\uACE0\uBBFC \uC911\u2026</span>';
        var badge = hud.querySelector('.score-badge');
        if (badge && badge.parentNode === hud && badge.nextSibling) hud.insertBefore(chip, badge.nextSibling);
        else hud.appendChild(chip);
      }
    } else {
      hud.classList.remove('v10-opp-turn');
      var olds = hud.querySelectorAll('.v10-opp-think');
      for (var i = 0; i < olds.length; i++) olds[i].remove();
    }
    scene.setAttribute('data-v10-turn', oppTurn ? 'computer' : 'human');
  }

  // ================================================================ 3. 막판 긴장
  var JOKBO_SETS = [
    { key: 'hongdan', label: '\uD64D\uB2E8', ids: ['m01-02', 'm02-02', 'm03-02'] },
    { key: 'cheongdan', label: '\uCCAD\uB2E8', ids: ['m06-02', 'm09-02', 'm10-02'] },
    { key: 'chodan', label: '\uCD08\uB2E8', ids: ['m04-02', 'm05-02', 'm07-02'] },
    { key: 'godori', label: '\uACE0\uB3C4\uB9AC', ids: ['m02-01', 'm04-01', 'm08-02'] }
  ];
  var BRIGHT = { 'm01-01': 1, 'm03-01': 1, 'm08-01': 1, 'm11-01': 1, 'm12-01': 1 };
  var ANIMAL = { 'm02-01': 1, 'm04-01': 1, 'm05-01': 1, 'm06-01': 1, 'm07-01': 1, 'm08-02': 1, 'm09-01': 1, 'm10-01': 1, 'm12-02': 1 };
  var RIBBON = { 'm01-02': 1, 'm02-02': 1, 'm03-02': 1, 'm04-02': 1, 'm05-02': 1, 'm07-02': 1, 'm06-02': 1, 'm09-02': 1, 'm10-02': 1, 'm12-03': 1 };
  var JUNK_M = { 'm11-02': 2, 'm12-04': 2, 'bonus-pee-1': 2, 'bonus-pee-2': 2, 'bonus-double-pee-1': 3 };

  function sideCounts(captured, gookjinAsDoubleJunk) {
    var bright = 0, junk = 0;
    (captured || []).forEach(function (id) {
      if (BRIGHT[id]) { bright += 1; return; }
      if (ANIMAL[id]) {
        if (id === 'm09-01' && gookjinAsDoubleJunk) junk += 2;
        return;
      }
      if (RIBBON[id]) return;
      junk += JUNK_M[id] || 1;
    });
    return { bright: bright, junk: junk };
  }

  function applyJokboTension(scene, game) {
    var bar = scene.querySelector('.v5-jokbo-bar');
    if (!bar) { STATE.jokboNear = []; return; }
    var cap = game.humanCaptured || [];
    var opp = game.computerCaptured || [];
    var near = {};
    for (var i = 0; i < JOKBO_SETS.length; i++) {
      var set = JOKBO_SETS[i];
      var missing = [];
      for (var k = 0; k < set.ids.length; k++) {
        if (cap.indexOf(set.ids[k]) < 0) missing.push(set.ids[k]);
      }
      // 한 장 남음 + 그 마지막 패가 상대 획득으로 이미 사라지지 않으면 완성 가능한 긴장 상태
      if (missing.length === 1 && opp.indexOf(missing[0]) < 0) near[set.key] = missing[0];
    }
    STATE.jokboNear = Object.keys(near);
    var chips = bar.querySelectorAll('.v5-jokbo-chip');
    for (var c = 0; c < chips.length; c++) {
      var chip = chips[c];
      var key = chip.getAttribute('data-set');
      var meta = null;
      for (var m = 0; m < JOKBO_SETS.length; m++) { if (JOKBO_SETS[m].key === key) { meta = JOKBO_SETS[m]; break; } }
      var label = meta ? meta.label : key;
      var count = chip.getAttribute('data-count');
      var done = chip.classList.contains('is-done');
      var on = !done && count === '2' && !!near[key];
      if (on) {
        if (!chip.classList.contains('v10-jokbo-near')) {
          chip.classList.add('v10-jokbo-near');
          stat('jokboNear');
        }
        chip.setAttribute('data-v10-near-card', near[key]);
        chip.setAttribute('aria-label', label + ' ' + count + '/3 \u00B7 1\uC7A5 \uB0A8\uC74C!');
      } else {
        if (chip.classList.contains('v10-jokbo-near')) chip.classList.remove('v10-jokbo-near');
        chip.removeAttribute('data-v10-near-card');
        var baseAria = label + ' ' + count + '/3' + (done ? ' \uC644\uC131' : '');
        if (chip.getAttribute('aria-label') !== baseAria) chip.setAttribute('aria-label', baseAria);
      }
    }
  }

  function markRack(rack, counts, side) {
    if (!rack) return;
    var specs = [
      { on: counts.bright >= 3, sel: '.capture-counter--bright', key: 'gwang', text: '\uAD11', n: counts.bright },
      { on: counts.junk >= 9, sel: '.capture-counter--junk', key: 'pi', text: '\uD53C', n: counts.junk }
    ];
    for (var i = 0; i < specs.length; i++) {
      var sp = specs[i];
      var el = rack.querySelector('.capture-counters > ' + sp.sel);
      if (!el) continue;
      if (sp.on) {
        if (!el.classList.contains('v10-tension')) {
          el.classList.add('v10-tension');
          stat('captureTension');
        }
        el.setAttribute('data-v10-tension', sp.key);
        el.setAttribute('data-v10-side', side);
        el.setAttribute('aria-label', (side === 'human' ? '\uB0B4 ' : '\uC0C1\uB300 ') + sp.text + ' ' + sp.n + '\uC7A5 \u00B7 \uBC15 \uC9C1\uC804');
      } else {
        if (el.classList.contains('v10-tension')) el.classList.remove('v10-tension');
        el.removeAttribute('data-v10-tension');
        el.removeAttribute('data-v10-side');
        el.removeAttribute('aria-label');
      }
    }
  }

  function applyCaptureTension(scene, game) {
    var human = sideCounts(game.humanCaptured, !!game.humanGookjinAsDoubleJunk);
    var comp = sideCounts(game.computerCaptured, !!game.computerGookjinAsDoubleJunk);
    markRack(scene.querySelector('.collection-rack--human'), human, 'human');
    markRack(scene.querySelector('.collection-rack--opponent'), comp, 'comp');
    var list = [];
    if (human.bright >= 3) list.push('human:gwang');
    if (human.junk >= 9) list.push('human:pi');
    if (comp.bright >= 3) list.push('comp:gwang');
    if (comp.junk >= 9) list.push('comp:pi');
    STATE.captureTension = list;
  }

  function applyDeckTension(scene, game) {
    var deck = scene.querySelector('.deck-pile');
    if (!deck) { STATE.deckNear = false; STATE.deckRemain = null; return; }
    var remain = (game.drawPile || []).length;
    var on = remain <= 4;
    STATE.deckRemain = remain;
    STATE.deckNear = on;
    if (on) {
      if (!deck.classList.contains('v10-deck-near')) stat('deckNear');
      deck.classList.add('v10-deck-near');
      deck.setAttribute('data-v10-remain', String(remain));
    } else {
      deck.classList.remove('v10-deck-near');
      deck.removeAttribute('data-v10-remain');
    }
  }

  function clearTension(scene) {
    if (scene) {
      var js = scene.querySelectorAll('.v10-jokbo-near');
      for (var i = 0; i < js.length; i++) { js[i].classList.remove('v10-jokbo-near'); js[i].removeAttribute('data-v10-near-card'); }
      var ts = scene.querySelectorAll('.v10-tension');
      for (var j = 0; j < ts.length; j++) { ts[j].classList.remove('v10-tension'); ts[j].removeAttribute('data-v10-tension'); ts[j].removeAttribute('data-v10-side'); ts[j].removeAttribute('aria-label'); }
      var ds = scene.querySelectorAll('.v10-deck-near');
      for (var k = 0; k < ds.length; k++) { ds[k].classList.remove('v10-deck-near'); ds[k].removeAttribute('data-v10-remain'); }
    }
    STATE.jokboNear = [];
    STATE.captureTension = [];
    STATE.deckNear = false;
    STATE.deckRemain = null;
  }

  // ================================================================ enhance loop
  var mutating = false;
  function enhance() {
    if (mutating) return;
    mutating = true;
    try {
      STATE.speed = safe(function () { return normSpeed(localStorage.getItem(SPEED_KEY)); }, STATE.speed);
      applySpeedClass();
      ensureQuickSpeed();
      ensureSpeedSetting();
      syncSpeedUI(document);

      var save = readSave();
      var game = save && save.game;
      var screen = save && save.screen;
      var scene = ROOT.querySelector('.scene--game');
      if (screen === 'game' && game && scene) {
        var oppTurn = isOpponentTurn(game);
        STATE.oppTurn = oppTurn;
        STATE.turn = oppTurn ? 'computer' : 'human';
        applyOpponentTurn(scene, oppTurn);
        if (game.phase === 'round-ended') {
          var hud = scene.querySelector('.opponent-hud');
          if (hud) {
            hud.classList.remove('v10-opp-turn');
            var olds = hud.querySelectorAll('.v10-opp-think');
            for (var h = 0; h < olds.length; h++) olds[h].remove();
          }
          clearTension(scene);
        } else {
          applyJokboTension(scene, game);
          applyCaptureTension(scene, game);
          applyDeckTension(scene, game);
        }
      } else {
        STATE.oppTurn = false;
        STATE.turn = null;
        clearTension(null);
      }
    } catch (e) { /* v18: 속도·자동치기 강화 루프 베스트에포트 — 한 요소 실패가 게임을 멈추지 않게 */ }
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
  document.addEventListener('visibilitychange', function () { if (!document.hidden) schedule(); });
  setInterval(function () { if (!document.hidden) enhance(); }, 200);
  schedule();
  setTimeout(enhance, 120);
  setTimeout(enhance, 420);
  setTimeout(enhance, 900);
})();
