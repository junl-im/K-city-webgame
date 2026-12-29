/* 토몽이맞고 v5 — 수 추천 · 족보 진행 칩 · 광박/피박 경고 · 무르기 1회 · 찰싹 타격 연출 · 오디오 밸런스 */
(function () {
  'use strict';
  if (window.__tomongiV5) return;
  window.__tomongiV5 = true;
  window.__v5Stats = { shakes: 0, rings: 0, heavy: 0, sfx: 0, undo: 0 };
  function stat(key) { try { window.__v5Stats[key] = (window.__v5Stats[key] || 0) + 1; } catch (e) { /* v18: 통계 기록 베스트에포트 — 지표 실패가 게임을 막지 않는다 */ } }

  var SAVE_KEY = 'gomfox-flower-matgo-v01';
  var SETTINGS_KEY = 'tomongi-matgo-v5-settings';
  var META_KEY = 'tomongi-matgo-v5-meta';
  var ROOT = document.getElementById('app');
  if (!ROOT) return;

  function now() { return Date.now(); }
  // v18: function safe(fn, fallback) 는 v18.js 의 공통 window.safe 하나로 통합
  function reducedMotion() {
    return safe(function () { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }, false);
  }
  function readSave() {
    return safe(function () {
      var raw = localStorage.getItem(SAVE_KEY);
      return raw ? JSON.parse(raw) : null;
    }, null);
  }
  function readJSON(key) {
    return safe(function () { return JSON.parse(localStorage.getItem(key) || '{}') || {}; }, {});
  }
  function writeJSON(key, value) {
    safe(function () { localStorage.setItem(key, JSON.stringify(value)); });
  }

  // ---------------------------------------------------------------- settings / meta
  var settings = readJSON(SETTINGS_KEY);
  if (typeof settings.hint !== 'boolean') settings.hint = true;
  function saveSettings() { writeJSON(SETTINGS_KEY, settings); }

  var meta = readJSON(META_KEY);
  function saveMeta() { writeJSON(META_KEY, meta); }

  // ---------------------------------------------------------------- card metadata
  var TYPE = {};       // id -> 'bright' | 'animal' | 'ribbon' | 'junk' | 'doubleJunk' | 'tripleJunk'
  var TAGS = {};       // id -> { hongdan, cheongdan, chodan, godori, rainBright, gookjin, bonus }
  var MONTH = {};
  function def(id, type, flags) {
    TYPE[id] = type; MONTH[id] = parseInt(id.slice(1, 3), 10);
    TAGS[id] = flags || {};
  }
  // bright
  ['m01-01', 'm03-01', 'm08-01', '11-01'.replace('11', 'm11'), 'm12-01'].forEach(function (id) {
    def(id, 'bright', { rainBright: id === 'm12-01' });
  });
  // animals
  [['m02-01', { godori: true }], ['m04-01', { godori: true }], ['m05-01', {}], ['m06-01', {}], ['m07-01', {}], ['m08-02', { godori: true }], ['m09-01', { gookjin: true }], ['m10-01', {}], ['m12-02', {}]].forEach(function (a) { def(a[0], 'animal', a[1]); });
  // ribbons
  [['m01-02', { hongdan: true }], ['m02-02', { hongdan: true }], ['m03-02', { hongdan: true }],
   ['m04-02', { chodan: true }], ['m05-02', { chodan: true }], ['m07-02', { chodan: true }],
   ['m06-02', { cheongdan: true }], ['m09-02', { cheongdan: true }], ['m10-02', { cheongdan: true }],
   ['m12-03', {}]].forEach(function (a) { def(a[0], 'ribbon', a[1]); });
  // double junk
  def('m11-02', 'doubleJunk'); def('m12-04', 'doubleJunk');
  // bonus pee cards
  def('bonus-pee-1', 'doubleJunk', { bonus: true }); MONTH['bonus-pee-1'] = 0;
  def('bonus-pee-2', 'doubleJunk', { bonus: true }); MONTH['bonus-pee-2'] = 0;
  def('bonus-double-pee-1', 'tripleJunk', { bonus: true }); MONTH['bonus-double-pee-1'] = 0;
  // remaining junk
  for (var m = 1; m <= 12; m++) {
    for (var n = 1; n <= 4; n++) {
      var id = 'm' + (m < 10 ? '0' : '') + m + '-' + '0' + n;
      if (!TYPE[id]) def(id, 'junk');
    }
  }
  var SETS = [
    { key: 'hongdan', label: '홍단', ids: ['m01-02', 'm02-02', 'm03-02'] },
    { key: 'cheongdan', label: '청단', ids: ['m06-02', 'm09-02', 'm10-02'] },
    { key: 'chodan', label: '초단', ids: ['m04-02', 'm05-02', 'm07-02'] },
    { key: 'godori', label: '고도리', ids: ['m02-01', 'm04-01', 'm08-02'] }
  ];

  function setProgress(captured) {
    var have = Object.create(null);
    (captured || []).forEach(function (id) { have[id] = true; });
    var out = {};
    SETS.forEach(function (set) {
      var c = 0;
      set.ids.forEach(function (cid) { if (have[cid]) c++; });
      out[set.key] = c;
    });
    return out;
  }

  function scoreCaptured(captured, gookjinAsDoubleJunk) {
    var bright = 0, animal = 0, ribbon = 0, junk = 0, rainBright = false;
    (captured || []).forEach(function (id) {
      var t = TYPE[id]; if (!t) return;
      var tg = TAGS[id] || {};
      if (gookjinAsDoubleJunk && tg.gookjin) { junk += 2; return; }
      if (t === 'bright') { bright++; if (tg.rainBright) rainBright = true; }
      else if (t === 'animal') animal++;
      else if (t === 'ribbon') ribbon++;
      else if (t === 'doubleJunk') junk += 2;
      else if (t === 'tripleJunk') junk += 3;
      else junk++;
    });
    var total = 0;
    if (bright >= 5) total += 15;
    else if (bright === 4) total += 4;
    else if (bright === 3) total += rainBright ? 2 : 3;
    if (animal >= 5) total += animal - 4;
    if (ribbon >= 5) total += ribbon - 4;
    if (junk >= 10) total += junk - 9;
    var prog = setProgress(captured);
    if (prog.godori === 3) total += 5;
    ['hongdan', 'cheongdan', 'chodan'].forEach(function (k) { if (prog[k] === 3) total += 3; });
    return total;
  }

  function recommendationFor(game) {
    if (!game || game.phase !== 'playing' || game.currentPlayer !== 'human') return null;
    var hand = (game.humanHand || []).slice();
    if (game.humanPendingShakeMonth) {
      hand = hand.filter(function (id) { return MONTH[id] === game.humanPendingShakeMonth; });
    }
    if (!hand.length) return null;
    var captured = game.humanCaptured || [];
    var floor = game.floorCards || [];
    var base = scoreCaptured(captured, game.humanGookjinAsDoubleJunk);
    var best = null, bestVal = -Infinity;
    hand.forEach(function (id) {
      var m = MONTH[id];
      var t = TYPE[id];
      var val = 0;
      var add = [id];
      if (m === 0) {
        // bonus card: double/triple junk + steal one opponent pee card
        val += 3.0 + (t === 'tripleJunk' ? 0.8 : 0);
      } else {
        var sameFloor = floor.filter(function (fid) { return MONTH[fid] === m && fid !== id; });
        if (sameFloor.length) {
          if (sameFloor.length === 1) add.push(sameFloor[0]);
          else {
            // two choices: capture the more valuable one, with a small bonus for the choice flexibility
            var v0 = scoreCaptured(captured.concat([id, sameFloor[0]]), game.humanGookjinAsDoubleJunk);
            var v1 = scoreCaptured(captured.concat([id, sameFloor[1]]), game.humanGookjinAsDoubleJunk);
            add.push(v0 >= v1 ? sameFloor[0] : sameFloor[1]);
            val += 0.45;
          }
          val += 1.4; // matching floor cards is reliably productive
        } else {
          var visibleSame = (game.humanHand || []).concat(floor, game.humanCaptured || [], game.computerCaptured || [])
            .filter(function (cid) { return MONTH[cid] === m; }).length;
          if (visibleSame >= 4) val -= 0.9; // dead month: keep as discard fodder later
          else val -= 0.25;
        }
      }
      var after = scoreCaptured(captured.concat(add), game.humanGookjinAsDoubleJunk);
      val += (after - base);
      var prog = setProgress(captured.concat(add));
      if (prog.hongdan === 2) val += 0.7;
      if (prog.cheongdan === 2) val += 0.7;
      if (prog.chodan === 2) val += 0.7;
      if (prog.godori === 2) val += 1.1;
      if (TAGS[id] && TAGS[id].bonus) val += 0.4;
      if (val > bestVal) { bestVal = val; best = id; }
    });
    return best;
  }

  // ---------------------------------------------------------------- audio layer
  var ASSETS = { coin: 'assets/v5/v5-coin.mp3', heavy: 'assets/v5/v5-heavy.mp3' };
  var lastAssetAt = {};
  var activeAudios = [];
  var unlockCtx = null;

  function unlockAudio() {
    safe(function () {
      if (unlockCtx === null) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (AC) unlockCtx = new AC();
      }
      if (unlockCtx && unlockCtx.state === 'suspended') {
        var p = unlockCtx.resume();
        if (p && typeof p.catch === 'function') p.catch(function () { /* v18: 자동재생 정책으로 거부된 resume() 프라미스 무시 */ });
      }
    });
  }
  ['pointerdown', 'touchstart', 'click', 'keydown'].forEach(function (evt) {
    document.addEventListener(evt, unlockAudio, { passive: true, capture: true });
  });

  function soundPrefs() {
    var s = readSave() || {};
    return {
      on: s.sound !== false && !s.muteAll,
      vol: Math.max(0, Math.min(1, typeof s.soundVolume === 'number' ? s.soundVolume : 0.8))
    };
  }
  function playAsset(name, opts) {
    opts = opts || {};
    safe(function () {
      var prefs = soundPrefs();
      if (!prefs.on || prefs.vol <= 0) return;
      var t = now();
      if (t - (lastAssetAt[name] || 0) < (opts.cooldown || 90)) return;
      var path = ASSETS[name]; if (!path) return;
      lastAssetAt[name] = t;
      stat('sfx');
      var audio = new Audio(path);
      audio.preload = 'auto';
      var duck = window.__v5Duck ? 0.62 : 1;
      audio.volume = Math.max(0, Math.min(1, (opts.gain == null ? 0.55 : opts.gain) * prefs.vol * duck));
      if (name === 'heavy') stat('heavy');
      var p = audio.play();
      if (p && typeof p.catch === 'function') p.catch(function () { /* v18: 제스처 전 재생 거부(NotAllowedError) 무시 */ });
      activeAudios.push(audio);
      if (activeAudios.length > 4) {
        var old = activeAudios.shift();
        try { old.pause(); } catch (e) { /* v18: 이미 해제된 오디오의 pause() 예외 무시 */ }
      }
      function drop() { var i = activeAudios.indexOf(audio); if (i >= 0) activeAudios.splice(i, 1); }
      audio.addEventListener('ended', drop);
      audio.addEventListener('error', drop);
    });
  }

  // Voice ducking: voicePlayer plays through HTMLAudioElement with a data: URI.
  var duckTimer = null;
  safe(function () {
    var proto = window.HTMLMediaElement && HTMLMediaElement.prototype;
    if (!proto || proto.__v5PlayHooked) return;
    var nativePlay = proto.play;
    proto.__v5PlayHooked = true;
    proto.play = function () {
      var self = this;
      safe(function () {
        var src = String(self.currentSrc || self.src || '');
        if (src.indexOf('data:audio') === 0) {
          window.__v5Duck = true;
          clearTimeout(duckTimer);
          var clear = function () {
            clearTimeout(duckTimer);
            duckTimer = setTimeout(function () { window.__v5Duck = false; }, 160);
          };
          if (!self.__v5DuckHooked) {
            self.__v5DuckHooked = true;
            ['ended', 'pause', 'error', 'emptied'].forEach(function (ev) { self.addEventListener(ev, clear); });
          }
          duckTimer = setTimeout(function () { window.__v5Duck = false; }, 5000);
        }
      });
      var p = nativePlay.apply(this, arguments);
      if (p && typeof p.catch === 'function') p.catch(function () { /* v18: 제스처 전 재생 거부(NotAllowedError) 무시 */ });
      return p;
    };
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { window.__v5Duck = false; activeAudios.slice().forEach(function (a) { try { a.pause(); } catch (e) { /* v18: 화면 숨김 시 오디오 정지 — 이미 멈춘 소스 예외 무시 */ } }); activeAudios = []; }
  });

  // ---------------------------------------------------------------- toast
  function toast(text) {
    safe(function () {
      var el = document.createElement('div');
      el.className = 'v5-toast';
      el.setAttribute('role', 'status');
      el.textContent = text;
      document.body.appendChild(el);
      setTimeout(function () { el.classList.add('is-out'); }, 1300);
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 1700);
    });
  }

  // ---------------------------------------------------------------- undo snapshot
  var undo = { raw: null, uuid: null, turn: null, at: 0 };
  var SNAPSHOT_ACTIONS = { play: 1, pickmatch: 1, 'draw-choice': 1, 'triple-ordinary': 1, 'triple-shake-card': 1, 'triple-bomb': 1, bomb: 1, flip: 1, 'triple-shake': 1 };

  function maybeSnapshot(action) {
    var s = readSave(); if (!s || !s.game || s.screen !== 'game') return;
    var g = s.game;
    if (s.autoMode === true) return;
    if (g.phase !== 'playing' || g.currentPlayer !== 'human') return;
    if (meta.undoUsedUuid === g.gameUuid) return;
    if (undo.raw && undo.uuid === g.gameUuid && undo.turn === g.turnNumber) return; // follow-up choice of the same turn
    var clean = JSON.parse(JSON.stringify(s));
    clean.pendingDrawChoice = null;
    clean.pendingGookjinChoice = false;
    undo.raw = JSON.stringify(clean);
    undo.uuid = g.gameUuid;
    undo.turn = g.turnNumber;
    undo.at = now();
  }

  function undoState() {
    if (!undo.raw) return null;
    var s = readSave(); if (!s || !s.game || s.screen !== 'game') return null;
    var g = s.game;
    if (g.gameUuid !== undo.uuid) return null;
    if (meta.undoUsedUuid === g.gameUuid) return null;
    if (s.autoMode === true) return null;
    if (g.phase !== 'playing' || g.currentPlayer !== 'computer') return null;
    if (g.turnNumber !== undo.turn + 1) return null;
    if (now() - undo.at > 8000) return null;
    return { gameUuid: g.gameUuid };
  }

  function doUndo() {
    if (!undoState()) return;
    stat('undo');
    meta.undoUsedUuid = undo.uuid;
    saveMeta();
    try { sessionStorage.setItem('tomongi-matgo-v5-toast', '무르기 완료! 방금 낸 패를 되돌렸어요'); } catch (e) { /* v18: 저장소 차단·쿼터 초과 시 토스트 예약만 생략 */ }
    try {
      localStorage.setItem(SAVE_KEY, undo.raw);
      undo.raw = null;
      setTimeout(function () {
        try { location.reload(); } catch (e) { /* v18: 일부 웹뷰에서 reload 차단 시 무시(무르기 상태는 이미 저장됨) */ }
      }, 30);
    } catch (e) {
      /* v18: 저장소 차단·쿼터 초과 — 무르기가 조용히 실패하지 않도록 안내 */
      safe(function () { toast('무르기를 저장하지 못했어요. 저장 공간을 확인해 주세요'); });
    }
  }

  // ---------------------------------------------------------------- FX layer
  var fxLayer = null;
  function getFxLayer() {
    if (fxLayer && fxLayer.parentNode) return fxLayer;
    fxLayer = document.getElementById('v5-fx-layer');
    if (!fxLayer) {
      fxLayer = document.createElement('div');
      fxLayer.id = 'v5-fx-layer';
      fxLayer.setAttribute('aria-hidden', 'true');
      document.body.appendChild(fxLayer);
    }
    return fxLayer;
  }
  var lastHeavyFx = 0;
  function shakeScene(scene, amp, duration) {
    if (!scene || reducedMotion()) return;
    stat('shakes');
    safe(function () {
      scene.animate([
        { transform: 'translate3d(0,0,0)' },
        { transform: 'translate3d(' + (-amp) + 'px,' + (amp * 0.62).toFixed(2) + 'px,0)', offset: 0.18 },
        { transform: 'translate3d(' + (amp * 0.85).toFixed(2) + 'px,' + (-amp * 0.5).toFixed(2) + 'px,0)', offset: 0.4 },
        { transform: 'translate3d(' + (-amp * 0.5).toFixed(2) + 'px,' + (amp * 0.25).toFixed(2) + 'px,0)', offset: 0.62 },
        { transform: 'translate3d(' + (amp * 0.2).toFixed(2) + 'px,0,0)', offset: 0.82 },
        { transform: 'translate3d(0,0,0)' }
      ], { duration: duration || 190, easing: 'cubic-bezier(.18,.9,.3,1)' });
    });
  }

  function spawnShockRing(x, y, kind, extraClass) {
    safe(function () {
      var ring = document.createElement('div');
      ring.className = 'v5-shock-ring v5-shock-ring--' + kind + (extraClass ? ' ' + extraClass : '');
      ring.setAttribute('aria-hidden', 'true');
      ring.style.left = Math.round(x) + 'px';
      ring.style.top = Math.round(y) + 'px';
      getFxLayer().appendChild(ring);
      stat('rings');
      setTimeout(function () { if (ring.parentNode) ring.parentNode.removeChild(ring); }, 760);
    });
  }

  function processFx() {
    // enhanced card-slap landing ring + micro-shake
    var slaps = ROOT.querySelectorAll('.slap-fx:not([data-v5fx])');
    for (var i = 0; i < slaps.length; i++) {
      var fx = slaps[i];
      fx.dataset.v5fx = '1';
      var scene = ROOT.querySelector('.scene--game');
      if (!scene) continue;
      var x = parseFloat(fx.style.left) || window.innerWidth / 2;
      var y = parseFloat(fx.style.top) || window.innerHeight / 2;
      var heavy = fx.classList.contains('slap-fx--heavy');
      var match = fx.dataset.slap === 'match' || fx.classList.contains('slap-fx--match');
      spawnShockRing(x, y, match ? 'match' : 'land', heavy ? 'is-heavy' : '');
      shakeScene(scene, match ? (heavy ? 5.2 : 3.2) : 1.6, match ? 190 : 130);
    }
    var banners = ROOT.querySelectorAll('.cutin-banner:not([data-v5fx])');
    for (var j = 0; j < banners.length; j++) {
      var b = banners[j];
      b.dataset.v5fx = '1';
      var kind = b.dataset.cutin || 'go';
      var scene2 = ROOT.querySelector('.scene--game');
      if (!scene2) continue;
      var dramatic = ['jjok', 'ppeok', 'sweep', 'ttadak', 'bomb', 'shake', 'go-high'].indexOf(kind) >= 0;
      var cx = window.innerWidth / 2;
      var cy = window.innerHeight * 0.44;
      spawnShockRing(cx, cy, 'cutin', 'v5-kind-' + kind);
      var amp = kind === 'bomb' || kind === 'sweep' ? 7 : kind === 'go-high' ? 5.4 : kind === 'shake' ? 4.4 : kind === 'ppeok' ? 3.4 : 2.6;
      shakeScene(scene2, amp, kind === 'bomb' || kind === 'sweep' ? 240 : 185);
      if (['bomb', 'sweep', 'ppeok', 'shake', 'go-high'].indexOf(kind) >= 0) {
        var t = now();
        if (t - lastHeavyFx > 120) {
          lastHeavyFx = t;
          var gain = kind === 'bomb' || kind === 'sweep' ? 0.72 : kind === 'ppeok' ? 0.5 : 0.45;
          playAsset('heavy', { gain: gain, cooldown: 110 });
        }
      }
    }
  }

  // ---------------------------------------------------------------- game UI enhancements
  var mutating = false;

  function scoreOfGame(game, who) {
    var captured = who === 'human' ? game.humanCaptured : game.computerCaptured;
    var total = scoreCaptured(captured, who === 'human' ? game.humanGookjinAsDoubleJunk : game.computerGookjinAsDoubleJunk);
    var extra = (who === 'human' ? game.humanMissionPoints : game.computerMissionPoints) || 0;
    return { total: Math.max(0, total + extra), captured: captured || [] };
  }

  function computeRisks(game) {
    var list = [];
    var my = scoreOfGame(game, 'human');
    var opp = scoreOfGame(game, 'computer');
    var myBright = 0, oppBright = 0, myJunk = 0, oppJunk = 0, oppAnimal = 0;
    (my.captured || []).forEach(function (id) {
      var t = TYPE[id]; if (!t) return;
      if (t === 'bright') myBright++;
      if (t === 'doubleJunk') myJunk += 2; else if (t === 'tripleJunk') myJunk += 3; else if (t === 'junk' || (t === 'animal' && TAGS[id] && TAGS[id].gookjin && game.humanGookjinAsDoubleJunk)) myJunk += (TAGS[id] && TAGS[id].gookjin && game.humanGookjinAsDoubleJunk) ? 2 : 1;
    });
    (opp.captured || []).forEach(function (id) {
      var t = TYPE[id]; if (!t) return;
      if (t === 'bright') oppBright++;
      if (t === 'animal') oppAnimal++;
      if (t === 'doubleJunk') oppJunk += 2; else if (t === 'tripleJunk') oppJunk += 3; else if (t === 'junk') oppJunk += 1; else if (t === 'animal' && TAGS[id] && TAGS[id].gookjin && game.computerGookjinAsDoubleJunk) oppJunk += 2;
    });
    if (oppBright === 4 || (oppBright >= 2 && myBright === 0)) list.push({ key: 'gwang', label: '광박 주의' });
    if (oppJunk >= 8 && myJunk >= 1 && myJunk <= 7) list.push({ key: 'pi', label: '피박 주의' });
    if (oppAnimal >= 5) list.push({ key: 'meong', label: '멍따 주의' });
    return list;
  }

  function ensureJokboBar(scene, game) {
    var ws = scene.querySelector('.hand-workspace');
    if (!ws) return;
    var prog = setProgress(game.humanCaptured);
    var sig = SETS.map(function (s) { return prog[s.key]; }).join('|');
    var bar = ws.querySelector(':scope > .v5-jokbo-bar');
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'v5-jokbo-bar';
      bar.setAttribute('role', 'status');
      bar.setAttribute('aria-label', '내 족보 진행');
      ws.appendChild(bar);
    }
    if (bar.dataset.sig === sig) return;
    bar.dataset.sig = sig;
    var html = '';
    SETS.forEach(function (set) {
      var c = prog[set.key];
      var done = c >= 3;
      html += '<span class="v5-jokbo-chip' + (done ? ' is-done' : '') + '" data-set="' + set.key + '" data-count="' + c + '" aria-label="' + set.label + ' ' + c + '/3' + (done ? ' 완성' : '') + '"><i>' + set.label + '</i><b>' + c + '/3</b></span>';
    });
    bar.innerHTML = html;
  }

  function ensureRiskBadges(scene, game) {
    var row = scene.querySelector('.mission-status-row');
    if (!row) return;
    var risks = computeRisks(game);
    var sig = risks.map(function (r) { return r.key; }).join(',');
    var wrap = row.querySelector(':scope > .v5-risk-badges');
    if (!risks.length) { if (wrap) wrap.remove(); row.removeAttribute('data-v5-risk'); return; }
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.className = 'v5-risk-badges';
      wrap.setAttribute('role', 'status');
      wrap.setAttribute('aria-live', 'polite');
      row.appendChild(wrap);
    }
    row.dataset.v5Risk = sig;
    if (wrap.dataset.sig === sig) return;
    wrap.dataset.sig = sig;
    wrap.innerHTML = risks.map(function (r) {
      return '<span class="v5-risk-badge v5-risk-badge--' + r.key + '" data-risk="' + r.key + '"><i class="v6-ic v6-ic--risk-' + r.key + '" aria-hidden="true"></i>' + r.label + '</span>';
    }).join('');
  }

  function ensureRecHint(scene, game) {
    var sig = [settings.hint ? '1' : '0', game.phase, game.currentPlayer, game.turnNumber || 0,
      (game.humanHand || []).join(','), (game.humanFloor || game.floorCards || []).join(','),
      (game.humanCaptured || []).length, (game.computerCaptured || []).length,
      game.humanGookjinAsDoubleJunk ? '1' : '0', game.humanPendingShakeMonth || '',
      scene.classList.contains('is-resolving') ? 'r' : '', ROOT.querySelector('.modal-shade') ? 'm' : ''
    ].join('|');
    if (scene.dataset.v5RecSig === sig) return;
    scene.dataset.v5RecSig = sig;
    var cards = scene.querySelectorAll('.my-hand button[data-action="play"]');
    for (var i = 0; i < cards.length; i++) {
      var c = cards[i];
      c.classList.remove('v5-rec-card');
      c.removeAttribute('data-v5-rec');
      var star = c.querySelector('.v5-rec-star');
      if (star) star.remove();
    }
    if (!settings.hint) return;
    if (game.phase !== 'playing' || game.currentPlayer !== 'human') return;
    if (scene.classList.contains('is-resolving') || ROOT.querySelector('.modal-shade')) return;
    var rec = recommendationFor(game);
    if (!rec) return;
    var target = scene.querySelector('.my-hand [data-card="' + rec + '"]');
    if (!target) return;
    target.classList.add('v5-rec-card');
    target.setAttribute('data-v5-rec', '1');
    // v6: 추천 마크는 카드 밖(손패 상위 오버레이 레이어)에 플로팅으로 그려요 — v6.js
  }

  function ensureUndoChip(scene) {
    var valid = !!undoState();
    var existing = ROOT.querySelectorAll('.v5-undo-chip');
    if (!valid) {
      for (var i = 0; i < existing.length; i++) existing[i].remove();
      return;
    }
    for (var j = 0; j < existing.length; j++) {
      if (!scene.contains(existing[j])) existing[j].remove();
    }
    var desktop = window.innerWidth >= 651;
    var host = desktop ? scene.querySelector('.hand-workspace') : scene.querySelector('.player-controls');
    if (!host) return;
    if (host.querySelector('.v5-undo-chip')) return;
    var old = ROOT.querySelectorAll('.v5-undo-chip');
    for (var k = 0; k < old.length; k++) old[k].remove();
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'v5-undo-chip' + (desktop ? ' v5-undo-chip--desktop' : '');
    btn.setAttribute('data-v5-action', 'undo');
    btn.setAttribute('aria-label', '방금 낸 패 무르기, 판당 1회');
    btn.innerHTML = '<span class="v5-undo-icon v6-ic v6-ic--undo" aria-hidden="true"></span><span class="v5-undo-label">무르기</span><small class="v5-undo-sub">1회</small>';
    host.appendChild(btn);
  }

  function ensureAudioSetting() {
    var box = ROOT.querySelector('.modal-box.audio-settings');
    if (!box) return;
    var host = box.querySelector('.v4m-body') || box;
    if (host.querySelector('.v5-setting-row')) { updateHintToggle(host); return; }
    var row = document.createElement('div');
    row.className = 'v5-setting-row';
    row.innerHTML = '<div class="v5-setting-copy"><strong>수 추천 힌트</strong><small>가장 점수 기대가 높은 내 패 1장을 금빛 추천 마크로 알려줘요</small></div>' +
      '<button type="button" class="v5-toggle-btn" data-v5-action="toggle-hint" role="switch" aria-checked="' + (settings.hint ? 'true' : 'false') + '">' + (settings.hint ? '켜짐' : '꺼짐') + '</button>';
    host.appendChild(row);
  }
  function updateHintToggle(scope) {
    var btns = (scope || document).querySelectorAll('.v5-toggle-btn[data-v5-action="toggle-hint"]');
    for (var i = 0; i < btns.length; i++) {
      btns[i].setAttribute('aria-checked', settings.hint ? 'true' : 'false');
      btns[i].textContent = settings.hint ? '켜짐' : '꺼짐';
      btns[i].classList.toggle('is-on', !!settings.hint);
    }
  }

  function syncResultScores(game) {
    safe(function () {
      var box = ROOT.querySelector('.result-box');
      if (!box) return;
      var finalScore = game && game.settlement ? game.settlement.finalScore : null;
      if (typeof finalScore !== 'number') return;
      var winner = box.querySelector('.result-duel__player.is-winner');
      if (!winner) return;
      var strong = winner.querySelector('strong');
      if (!strong) return;
      var baseText = (strong.textContent || '').replace(/[^0-9]/g, '');
      var base = baseText ? parseInt(baseText, 10) : null;
      if (!strong.querySelector('.v5-base-exact') && base !== null && base !== finalScore) {
        // Safety net in case the bundle patch is not present; patched builds already show finalScore.
        strong.innerHTML = finalScore + '<small>점</small>';
      }
      if (base !== null && base !== finalScore && !winner.querySelector('.v5-base-score')) {
        var note = document.createElement('small');
        note.className = 'v5-base-score';
        note.textContent = '기본 ' + base + '점';
        winner.appendChild(note);
      }
      box.dataset.v5ScoreSynced = '1';
    });
  }

  function enhanceGame(scene, save, game) {
    // tension vignette
    var mineScore = game ? scoreOfGame(game, 'human').total : 0;
    var oppScore = game ? scoreOfGame(game, 'computer').total : 0;
    var tension = !!game && game.phase === 'playing' && ((game.humanGoCount || 0) >= 3 || oppScore >= 5);
    scene.classList.toggle('v5-tension', tension);
    if (tension) {
      scene.classList.toggle('v5-tension--coral', oppScore >= 5 && oppScore >= mineScore);
      scene.dataset.v5Tension = (game.humanGoCount || 0) >= 3 ? 'go' : 'score';
    } else {
      scene.classList.remove('v5-tension--coral');
      delete scene.dataset.v5Tension;
    }
    if (game && game.phase === 'playing') {
      ensureJokboBar(scene, game);
      ensureRiskBadges(scene, game);
      ensureRecHint(scene, game);
      ensureUndoChip(scene);
    } else {
      var bar = scene.querySelector('.v5-jokbo-bar'); if (bar) bar.remove();
      var rb = scene.querySelector('.v5-risk-badges'); if (rb) rb.remove();
      var undoEls = ROOT.querySelectorAll('.v5-undo-chip'); for (var u = 0; u < undoEls.length; u++) undoEls[u].remove();
      var recs = scene.querySelectorAll('.v5-rec-card'); for (var r = 0; r < recs.length; r++) { recs[r].classList.remove('v5-rec-card'); recs[r].removeAttribute('data-v5-rec'); var st = recs[r].querySelector('.v5-rec-star'); if (st) st.remove(); }
      scene.removeAttribute('data-v5-rec-sig');
    }
    if (game && game.phase === 'round-ended') {
      syncResultScores(game);
      var box = ROOT.querySelector('.result-box--win');
      if (box && game.gameUuid && meta.coinWinUuid !== game.gameUuid) {
        meta.coinWinUuid = game.gameUuid; saveMeta();
        setTimeout(function () { playAsset('coin', { gain: 0.62, cooldown: 50 }); }, 160);
      }
    }
  }

  function ensureHomeEnhancements(scene) {
    if (!scene || !scene.classList.contains('scene--home')) return;
    var pills = scene.querySelector('.home-reward-pills');
    if (pills && !pills.querySelector('.v5-info-btn')) {
      var info = document.createElement('button');
      info.type = 'button';
      info.className = 'v5-info-btn';
      info.setAttribute('data-v5-action', 'creator-info');
      info.setAttribute('aria-label', '제작자 정보');
      info.innerHTML = '<span class="v6-ic v6-ic--info" aria-hidden="true"></span>';
      pills.insertBefore(info, pills.firstChild);
    }
  }

  var creatorShade = null;
  function getCreatorShade() {
    if (!creatorShade) creatorShade = document.getElementById('v5-creator-shade');
    return creatorShade;
  }
  function openCreator() {
    var shade = getCreatorShade(); if (!shade) return;
    shade.hidden = false;
    document.documentElement.classList.add('v5-creator-open');
    var closeBtn = shade.querySelector('.v5-creator-close');
    if (closeBtn) { try { closeBtn.focus({ preventScroll: true }); } catch (e) { /* v18: 구형 웹뷰의 focus(options) 미지원 무시 */ } }
  }
  function closeCreator() {
    var shade = getCreatorShade(); if (!shade) return;
    shade.hidden = true;
    document.documentElement.classList.remove('v5-creator-open');
  }

  function cleanupGameExtras() {
    var undoEls = ROOT.querySelectorAll('.v5-undo-chip'); for (var u = 0; u < undoEls.length; u++) undoEls[u].remove();
  }

  function enhance() {
    if (mutating) return;
    mutating = true;
    try {
      var save = readSave();
      var game = save && save.game;
      var scene = ROOT.querySelector('.scene');
      var atHome = !!(scene && scene.classList.contains('scene--home'));
      document.documentElement.classList.toggle('v5-in-game', !!(scene && scene.classList.contains('scene--game')));
      document.documentElement.classList.toggle('v5-at-home', atHome);
      if (atHome) ensureHomeEnhancements(scene);
      ensureAudioSetting();
      if (scene && scene.classList.contains('scene--game')) enhanceGame(scene, save, game);
      else cleanupGameExtras();
      processFx();
    } catch (e) { /* v18: 화면 강화 루프 베스트에포트 — 한 요소 실패가 게임을 멈추지 않게 */ }
    mutating = false;
  }

  var scheduled = false;
  function schedule() {
    if (scheduled || mutating) return;
    scheduled = true;
    requestAnimationFrame(function () { scheduled = false; enhance(); });
  }

  // ---------------------------------------------------------------- click capture: snapshot + v5 actions
  document.addEventListener('click', function (e) {
    var target = e.target && e.target.closest ? e.target : null;
    if (!target) return;
    var v5btn = target.closest('[data-v5-action]');
    if (v5btn) {
      e.preventDefault();
      e.stopPropagation();
      var act = v5btn.getAttribute('data-v5-action');
      if (act === 'undo') { doUndo(); return; }
      if (act === 'creator-info') { openCreator(); return; }
      if (act === 'creator-close') { closeCreator(); return; }
      if (act === 'toggle-hint') {
        settings.hint = !settings.hint;
        saveSettings();
        updateHintToggle(document);
        var sc = ROOT.querySelector('.scene--game');
        if (sc) { sc.removeAttribute('data-v5-rec-sig'); }
        enhance();
        if (settings.hint) toast('수 추천 힌트를 켰어요');
        else toast('수 추천 힌트를 껐어요');
        return;
      }
      return;
    }
    var actEl = target.closest('[data-action]');
    if (actEl && ROOT.contains(actEl)) {
      var action = actEl.getAttribute('data-action');
      if (SNAPSHOT_ACTIONS[action]) maybeSnapshot(action);
      if (action === 'attend-claim' || action === 'claim-mission' || action === 'claim-all') {
        setTimeout(function () { playAsset('coin', { gain: 0.5, cooldown: 300 }); }, 280);
      }
    }
  }, true);

  // creator modal: backdrop tap + Escape
  document.addEventListener('click', function (e) {
    var shade = getCreatorShade();
    if (!shade || shade.hidden) return;
    if (e.target === shade) closeCreator();
  }, true);
  document.addEventListener('keydown', function (e) {
    var shade = getCreatorShade();
    if (!shade || shade.hidden) return;
    if (e.key === 'Escape') { closeCreator(); e.preventDefault(); e.stopPropagation(); }
  }, true);
  window.addEventListener('popstate', function () {
    var shade = getCreatorShade();
    if (shade && !shade.hidden) closeCreator();
  });

  // also catch keyboard activation (Enter/Space on focused card button fires click normally).
  // ---------------------------------------------------------------- boot
  try {
    var pendingToast = sessionStorage.getItem('tomongi-matgo-v5-toast');
    if (pendingToast) { sessionStorage.removeItem('tomongi-matgo-v5-toast'); setTimeout(function () { toast(pendingToast); }, 450); }
  } catch (e) { /* v18: 저장소 차단 시 이전 화면 토스트 표시만 생략 */ }

  // v18: #app childList 감시는 공유 디스패처(v18.js)의 단일 MutationObserver 로 통합
  window.__tomongiObs.subscribeRootChild(schedule);
  window.addEventListener('resize', schedule);
  setInterval(function () { if (!document.hidden) enhance(); }, 230);
  schedule();
  setTimeout(enhance, 180);
  setTimeout(enhance, 520);
  setTimeout(enhance, 1100);
})();
