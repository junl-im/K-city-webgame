/* 토몽이맞고 v7 — 고(Go) 배수 컷인 에스컬레이션(1고 · 2고 · 3고+) · 긴장 앰비언스/펄스 ·
   광박·피박·멍따 경고 배지 림 글로우 펄스 · 박/멍따 결과 번개 타격 + 옻칠 임팩트 칩 */
(function () {
  'use strict';
  if (window.__tomongiV7) return;
  window.__tomongiV7 = true;

  var ROOT = document.getElementById('app');
  if (!ROOT) return;

  var SAVE_KEY = 'gomfox-flower-matgo-v01';
  var STATS = window.__v7Stats = { goCutins: 0, cardShakes: 0, riskPulses: 0, bakFx: 0, strikes: 0, audioTier: 0, resets: 0 };
  var STATE = window.__v7State = {
    goTier: 0, goN: 0, side: null, goMult: 1,
    audioTier: 0, pulseRunning: false,
    bakKey: null, bakCodes: [],
    lastCutin: null, lastReset: null
  };

  // v18: function safe(fn, fallback) 는 v18.js 의 공통 window.safe 하나로 통합
  function stat(k) { try { STATS[k] = (STATS[k] || 0) + 1; } catch (e) { /* v18: 통계 기록 베스트에포트 */ } }
  function reducedMotion() {
    return safe(function () { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }, false);
  }
  function readSave() {
    return safe(function () {
      var raw = localStorage.getItem(SAVE_KEY);
      return raw ? JSON.parse(raw) : null;
    }, null);
  }

  // ---------------------------------------------------------------- Go cut-in builder
  var GO_SUB = {
    human: { low: '한 번 더 도전!', high: '배수가 켜졌다! 승부는 더 뜨겁게!' },
    computer: { low: '상대가 승부를 이어가요!', high: '상대의 배수가 켜졌다!' }
  };

  function buildGoCutin(n, side, tier, mult) {
    var reduced = reducedMotion();
    var rival = side === 'computer';
    var el = document.createElement('div');
    el.className = 'cutin-banner cutin-banner--go' +
      (tier >= 3 ? ' cutin-banner--go-high' : '') +
      (rival ? ' cutin-banner--rival' : '') +
      (reduced ? ' cutin-banner--reduced' : '') +
      ' v7-go-cutin v7-go-tier-' + tier;
    el.dataset.cutin = tier >= 3 ? 'go-high' : 'go';
    el.dataset.v7Go = String(n);
    el.dataset.v7Tier = String(tier);
    el.dataset.v7Side = side;
    el.dataset.v7Mult = String(mult);
    el.setAttribute('aria-hidden', 'true');

    var text = (rival ? '상대 ' : '') + n + '고!';
    var sub = (rival ? GO_SUB.computer : GO_SUB.human)[tier >= 3 ? 'high' : 'low'];
    var sparks = '';
    if (!reduced) {
      for (var i = 0; i < 10; i++) sparks += '<span class="cutin-banner__spark" style="--i:' + i + '"></span>';
    }
    var rings = tier >= 2 ? '<span class="v7-go-ring v7-go-ring--a"></span><span class="v7-go-ring v7-go-ring--b"></span>' : '';
    var bolts = '';
    if (tier >= 3 && !reduced) {
      for (var b = 1; b <= 6; b++) bolts += '<i class="v7-bolt v7-bolt--' + b + '"></i>';
    }
    var multBadge = '';
    if (tier >= 3) {
      multBadge = '<span class="v7-go-mult" data-v7-mult="' + mult + '" aria-label="정산 ' + mult + '배">' +
        '<span class="v7-go-mult__spark v6-ic v6-ic--spark" aria-hidden="true"></span><b>' + mult + '배!</b></span>';
    }

    el.innerHTML =
      '<span class="cutin-banner__glow"></span>' +
      (tier >= 3 && !reduced ? '<span class="v7-go-aura"></span>' : '') +
      (tier >= 3 && !reduced ? '<span class="v7-go-bolts" aria-hidden="true">' + bolts + '</span>' : '') +
      rings +
      '<span class="cutin-banner__ribbon">' +
        '<span class="v7-go-sheen" aria-hidden="true"></span>' +
        '<span class="cutin-banner__seal" aria-hidden="true">花</span>' +
        '<b class="cutin-banner__text">' + text + '</b>' +
        '<small class="cutin-banner__sub">' + sub + '</small>' +
        multBadge +
      '</span>' +
      '<span class="cutin-banner__stroke cutin-banner__stroke--top"></span>' +
      '<span class="cutin-banner__stroke cutin-banner__stroke--bottom"></span>' +
      sparks;
    return el;
  }

  var activeCutinEl = null;
  var cutinTimer = null;

  function removeGoCutin() {
    if (activeCutinEl && activeCutinEl.parentNode) activeCutinEl.parentNode.removeChild(activeCutinEl);
    activeCutinEl = null;
    clearTimeout(cutinTimer); cutinTimer = null;
  }

  /* 앱의 평문 중앙 고! 텍스트(.central-event)는 v7 컷인으로 대체 — 중복 표기 방지 */
  function markAppGoText() {
    var els = document.querySelectorAll('.game-foreground-event, .central-event');
    for (var i = 0; i < els.length; i++) {
      var e = els[i];
      if (e.classList.contains('turn-notice')) continue;
      var t = (e.textContent || '').replace(/\s+/g, ' ').trim();
      if (/^(상대 )?\d+고!$/.test(t)) {
        e.dataset.v7GoText = '1';
        if (e.dataset.v7GoText && e.classList.contains('game-foreground-event') && e.parentNode === ROOT) {
          // keep in DOM (app timer owns it) but CSS hides it
        }
      }
    }
  }

  function cardShake(amp, count) {
    if (reducedMotion()) return;
    var hand = ROOT.querySelector('.scene--game .my-hand');
    if (!hand || !hand.querySelectorAll) return;
    var cards = hand.querySelectorAll('.hwatu, .bomb-empty-card');
    if (!cards.length) return;
    for (var i = 0; i < cards.length; i++) {
      var el = cards[i];
      if (!el.animate) continue;
      var dir = i % 2 ? 1 : -1;
      safe(function () {
        el.animate([
          { transform: 'translate(0px, 0px)' },
          { transform: 'translate(' + (amp * dir).toFixed(2) + 'px,' + (amp * 0.55 * (dir > 0 ? 1 : -1)).toFixed(2) + 'px)' },
          { transform: 'translate(' + (-amp * 0.55 * dir).toFixed(2) + 'px,0px)' },
          { transform: 'translate(0px, 0px)' }
        ], { duration: 330, delay: Math.min(i, 8) * 14, easing: 'ease-out' });
      });
    }
    stat('cardShakes');
  }

  function fireGoCutin(n, side) {
    var tier = n >= 3 ? 3 : (n >= 2 ? 2 : 1);
    var mult = n >= 3 ? Math.pow(2, n - 2) : 1;
    // wipe any stale app cutin / our previous one
    removeGoCutin();
    var stale = document.querySelectorAll('.cutin-banner:not(.v7-go-cutin)');
    for (var s = 0; s < stale.length; s++) {
      if (stale[s].dataset.cutin === 'go' || stale[s].dataset.cutin === 'go-high') stale[s].remove();
    }
    var el = buildGoCutin(n, side, tier, mult);
    document.body.appendChild(el);   // #app re-render에도 살아남도록 body 자식으로
    activeCutinEl = el;
    STATE.lastCutin = { n: n, side: side, tier: tier, mult: mult, at: Date.now() };
    stat('goCutins');
    if (tier >= 2) cardShake(tier >= 3 ? 3.4 : 2.3, n);
    var life = reducedMotion() ? 750 : 1180;
    cutinTimer = setTimeout(function () {
      if (activeCutinEl === el && el.parentNode) el.parentNode.removeChild(el);
      if (activeCutinEl === el) activeCutinEl = null;
      cutinTimer = null;
    }, life);
  }

  // ---------------------------------------------------------------- Go tension (ambient + pulse)
  var ambientEl = null;
  var lastUuid = null, lastHuman = 0, lastComp = 0;

  function ensureAmbient(scene, tier, leader) {
    if (!scene || tier <= 0) {
      var olds = ROOT.querySelectorAll('.v7-go-ambient');
      for (var i = 0; i < olds.length; i++) olds[i].remove();
      ambientEl = null;
      return;
    }
    if (!ambientEl || !ambientEl.isConnected || ambientEl.parentNode !== scene) {
      var old2 = scene.querySelectorAll('.v7-go-ambient');
      for (var k = 0; k < old2.length; k++) old2[k].remove();
      ambientEl = document.createElement('div');
      ambientEl.setAttribute('aria-hidden', 'true');
      scene.appendChild(ambientEl);
    }
    var want = 'v7-go-ambient v7-go-ambient--' + tier + (leader === 'computer' ? ' v7-go-ambient--rival' : '');
    if (ambientEl.className !== want) ambientEl.className = want;
  }

  function applyGoTension(game) {
    var h = Math.max(0, game.humanGoCount || 0);
    var c = Math.max(0, game.computerGoCount || 0);
    var n = Math.max(h, c);
    var leader = c > h ? 'computer' : 'human';
    var tier = n <= 0 ? 0 : Math.min(3, n);
    var mult = n >= 3 ? Math.pow(2, n - 2) : 1;
    var scene = ROOT.querySelector('.scene--game');
    if (!scene) return;
    if (tier > 0) {
      scene.dataset.v7GoTier = String(tier);
      scene.dataset.v7GoCount = String(n);
      scene.dataset.v7GoLeader = leader;
      scene.dataset.v7GoMult = String(mult);
    } else {
      scene.removeAttribute('data-v7-go-tier');
      scene.removeAttribute('data-v7-go-count');
      scene.removeAttribute('data-v7-go-leader');
      scene.removeAttribute('data-v7-go-mult');
    }
    ensureAmbient(scene, tier, leader);
    if (STATE.goTier !== tier || STATE.goN !== n) {
      STATE.goTier = tier; STATE.goN = n; STATE.side = n ? leader : null; STATE.goMult = mult;
    }
    setPulseTier(tier);
    if (audio.tier > 0 && !audio.timer && !document.hidden) tryStartPulse();
  }

  function resetGo(reason) {
    var had = STATE.goTier > 0 || !!activeCutinEl || !!ambientEl || audio.tier > 0;
    removeGoCutin();
    if (ambientEl && ambientEl.parentNode) ambientEl.parentNode.removeChild(ambientEl);
    ambientEl = null;
    var olds = ROOT.querySelectorAll('.v7-go-ambient');
    for (var i = 0; i < olds.length; i++) olds[i].remove();
    var scenes = ROOT.querySelectorAll('.scene--game');
    for (var j = 0; j < scenes.length; j++) {
      scenes[j].removeAttribute('data-v7-go-tier');
      scenes[j].removeAttribute('data-v7-go-count');
      scenes[j].removeAttribute('data-v7-go-leader');
      scenes[j].removeAttribute('data-v7-go-mult');
    }
    setPulseTier(0);
    stopPulse();
    STATE.goTier = 0; STATE.goN = 0; STATE.side = null; STATE.goMult = 1;
    if (had) { stat('resets'); STATE.lastReset = reason || ''; }
  }

  // ---------------------------------------------------------------- tension pulse (Web Audio)
  var PULSE = {
    1: { interval: 900, freq: 98, gain: 0.05, cutoff: 460, tick: 0 },
    2: { interval: 640, freq: 116, gain: 0.062, cutoff: 760, tick: 0 },
    3: { interval: 420, freq: 136, gain: 0.078, cutoff: 1400, tick: 1 }
  };
  var audio = { ctx: null, timer: null, tier: 0, nodes: [] };

  function soundPrefs() {
    var s = readSave() || {};
    return {
      on: s.sound !== false && !s.muteAll,
      vol: Math.max(0, Math.min(1, typeof s.soundVolume === 'number' ? s.soundVolume : 0.8))
    };
  }
  function unlockAudio() {
    safe(function () {
      if (!soundPrefs().on) return;
      if (!audio.ctx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (AC) audio.ctx = new AC();
      }
      if (audio.ctx && audio.ctx.state === 'suspended') {
        var p = audio.ctx.resume();
        if (p && typeof p.catch === 'function') p.catch(function () { /* v18: 자동재생 정책으로 거부된 resume() 무시 */ });
      }
      if (audio.tier > 0 && !audio.timer) tryStartPulse();
    });
  }
  ['pointerdown', 'touchstart', 'click', 'keydown'].forEach(function (evt) {
    document.addEventListener(evt, unlockAudio, { passive: true, capture: true });
  });

  function playBeat(cfg, vol, beat) {
    var ctx = audio.ctx;
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      var rp = ctx.resume();
      if (rp && typeof rp.catch === 'function') rp.catch(function () { /* v18: 자동재생 정책으로 거부된 resume() 무시 */ });
      return;
    }
    var t0 = ctx.currentTime;
    var osc = ctx.createOscillator();
    var g = ctx.createGain();
    var filt = ctx.createBiquadFilter();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(cfg.freq * 1.85, t0);
    osc.frequency.exponentialRampToValueAtTime(cfg.freq, t0 + 0.075);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, cfg.gain * vol), t0 + 0.018);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.24);
    filt.type = 'lowpass';
    filt.frequency.value = cfg.cutoff;
    filt.Q.value = 0.8;
    osc.connect(g); g.connect(filt); filt.connect(ctx.destination);
    osc.start(t0); osc.stop(t0 + 0.27);
    audio.nodes.push(osc);
    // 3고+ : 한 박자 건너 높은 금빛 틱을 얹어 템포·긴장 상승
    if (cfg.tick && beat % 2 === 1) {
      var osc2 = ctx.createOscillator();
      var g2 = ctx.createGain();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(640, t0 + 0.012);
      osc2.frequency.exponentialRampToValueAtTime(500, t0 + 0.09);
      g2.gain.setValueAtTime(0.0001, t0 + 0.012);
      g2.gain.exponentialRampToValueAtTime(Math.max(0.0002, cfg.gain * vol * 0.42), t0 + 0.026);
      g2.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.15);
      osc2.connect(g2); g2.connect(ctx.destination);
      osc2.start(t0 + 0.012); osc2.stop(t0 + 0.17);
      audio.nodes.push(osc2);
    }
    if (audio.nodes.length > 24) audio.nodes.splice(0, audio.nodes.length - 24);
  }

  function tryStartPulse() {
    if (audio.timer || audio.tier <= 0) return;
    var prefs = soundPrefs();
    if (!prefs.on || prefs.vol <= 0) { STATE.pulseRunning = false; return; }
    if (!audio.ctx) { STATE.pulseRunning = false; return; }
    STATE.pulseRunning = true;
    var beat = 0;
    var step = function () {
      if (audio.tier <= 0 || document.hidden) {
        audio.timer = null; STATE.pulseRunning = false; return;
      }
      var cfg = PULSE[audio.tier] || PULSE[1];
      var p = soundPrefs();
      if (p.on && p.vol > 0) safe(function () { playBeat(cfg, p.vol, beat); });
      beat++;
      audio.timer = setTimeout(step, cfg.interval);
    };
    step();
  }

  function stopPulse() {
    if (audio.timer) { clearTimeout(audio.timer); audio.timer = null; }
    STATE.pulseRunning = false;
    for (var i = 0; i < audio.nodes.length; i++) { try { audio.nodes[i].stop(); } catch (e) { /* v18: 이미 종료된 오실레이터 stop() 예외 무시 */ } }
    audio.nodes = [];
  }

  function setPulseTier(tier) {
    tier = Math.max(0, Math.min(3, tier | 0));
    STATE.audioTier = tier;
    if (audio.tier === tier) return;
    audio.tier = tier;
    stat('audioTier');
    stopPulse();
    if (tier > 0 && !document.hidden) tryStartPulse();
  }

  // ---------------------------------------------------------------- risk badge pulse
  function applyRiskPulse() {
    var scene = ROOT.querySelector('.scene--game');
    if (!scene) return 0;
    var badges = scene.querySelectorAll('.v5-risk-badge');
    for (var i = 0; i < badges.length; i++) {
      if (!badges[i].classList.contains('v7-risk-pulse')) {
        badges[i].classList.add('v7-risk-pulse');
        stat('riskPulses');
      }
    }
    if (badges.length) scene.dataset.v7Risk = String(badges.length);
    else scene.removeAttribute('data-v7-risk');
    return badges.length;
  }

  // ---------------------------------------------------------------- result: bak lightning + chip
  var bakTimers = [];
  var bakChipEl = null;
  var bakBoxEl = null;
  function clearBakTimers() {
    for (var i = 0; i < bakTimers.length; i++) clearTimeout(bakTimers[i]);
    bakTimers = [];
  }
  function removeBakArtifacts() {
    var fxs = document.querySelectorAll('.v7-bak-fx');
    for (var i = 0; i < fxs.length; i++) fxs[i].remove();
    var chips = document.querySelectorAll('.v7-bak-chip');
    for (var k = 0; k < chips.length; k++) chips[k].remove();
    bakChipEl = null; bakBoxEl = null;
  }
  function clearBakLayer() {
    clearBakTimers();
    removeBakArtifacts();
  }

  function positionBakChip(box) {
    if (!bakChipEl || !box) return;
    var r = box.getBoundingClientRect();
    var ch = bakChipEl.offsetHeight || 29;
    if (r.top >= ch + 10) {
      if (bakChipEl.parentNode !== document.body) document.body.appendChild(bakChipEl);
      bakChipEl.classList.remove('v7-bak-chip--in');
      bakChipEl.style.left = Math.round((r.left + r.width / 2) * 100) / 100 + 'px';
      bakChipEl.style.top = Math.round((r.top - 6) * 100) / 100 + 'px';
    } else {
      // 상단 여백이 부족한 아주 짧은 화면 폴백: 모달 헤더 좌측에 내장
      var host = box.querySelector('.v4m-head') || box;
      if (bakChipEl.parentNode !== host) host.appendChild(bakChipEl);
      bakChipEl.classList.add('v7-bak-chip--in');
      bakChipEl.style.left = '';
      bakChipEl.style.top = '';
    }
  }

  var BAK_LABELS = { 'gwang-bak': '광박', 'pi-bak': '피박', 'meong-bak': '멍따', 'go-bak': '고박' };
  var BAK_ICONS = { 'gwang-bak': 'v6-ic--risk-gwang', 'pi-bak': 'v6-ic--risk-pi', 'meong-bak': 'v6-ic--risk-meong', 'go-bak': 'v6-ic--spark' };

  function handleResult(game) {
    var box = ROOT.querySelector('.modal-shade--result .result-box') || ROOT.querySelector('.result-box');
    if (!box) return;
    var baks = (game && game.settlement && Array.isArray(game.settlement.baks)) ? game.settlement.baks : [];
    if (!baks.length || game.roundResult === 'nagari') return;
    if (box.dataset.v7Bak) return;
    box.dataset.v7Bak = 'pending';
    var key = String(game.gameUuid || '') + '|' + baks.map(function (b) { return b.code; }).join(',');
    var tries = 0;
    var tryApply = function () {
      var live = ROOT.querySelector('.modal-shade--result .result-box') || ROOT.querySelector('.result-box');
      if (!live || !live.isConnected) return;
      if (!live.querySelector('.v4m-head') && !live.querySelector('.v4m-head--ribbon') && tries < 10) {
        tries++;
        bakTimers.push(setTimeout(tryApply, 60));
        return;
      }
      applyBakFx(live, baks, key);
    };
    bakTimers.push(setTimeout(tryApply, 110));
  }

  function applyBakFx(box, baks, key) {
    if (!box || box.dataset.v7Bak === '1') return;
    box.dataset.v7Bak = '1';
    var codes = baks.map(function (b) { return b.code; });
    var primary = baks[0];
    var label = BAK_LABELS[primary.code] || primary.label || '박';
    var mult = 1;
    for (var i = 0; i < baks.length; i++) mult *= (baks[i].multiplier || 2);
    var iconCls = BAK_ICONS[primary.code] || 'v6-ic--spark';
    var more = baks.length > 1 ? '+' + (baks.length - 1) : '';
    var reduced = reducedMotion();

    var chip = document.createElement('span');
    chip.className = 'v7-bak-chip';
    chip.setAttribute('data-v7-bak-chip', primary.code);
    chip.setAttribute('role', 'status');
    chip.setAttribute('aria-label', label + (more ? ' 외 ' + (baks.length - 1) : '') + ' 박 발동, ' + mult + '배');
    chip.innerHTML =
      '<span class="v6-ic ' + iconCls + '" aria-hidden="true"></span>' +
      '<span class="v7-bak-chip__text">' + label + more + '</span>' +
      '<span class="v7-bak-chip__mult">\u00D7' + mult + '</span>';
    document.body.appendChild(chip);
    bakChipEl = chip;
    bakBoxEl = box;
    positionBakChip(box);
    // v4 모달 래핑/높이 재계산으로 박스 위치가 흔들릴 수 있어 초반 재배치 예약
    [40, 120, 240, 420, 700].forEach(function (dt) {
      bakTimers.push(setTimeout(function () {
        if (bakChipEl && bakBoxEl && bakBoxEl.isConnected) positionBakChip(bakBoxEl);
      }, dt));
    });

    var fx = document.createElement('span');
    fx.className = 'v7-bak-fx' + (reduced ? ' v7-bak-fx--reduced' : '');
    fx.setAttribute('aria-hidden', 'true');
    fx.setAttribute('data-v7-bak', primary.code);
    fx.innerHTML =
      '<span class="v7-bak-flash"></span><span class="v7-bak-edge"></span>' +
      (reduced ? '' :
        '<i class="v7-bolt v7-bak-bolt v7-bak-bolt--tl"></i>' +
        '<i class="v7-bolt v7-bak-bolt v7-bak-bolt--tr"></i>');
    box.appendChild(fx);

    var spans = box.querySelectorAll('.result-bonuses span');
    for (var k = 0; k < spans.length; k++) spans[k].classList.add('v7-bak-glow');

    STATE.bakKey = key;
    STATE.bakCodes = codes;
    stat('bakFx');
    if (!reduced) stat('strikes');
    bakTimers.push(setTimeout(function () { if (fx.parentNode) fx.parentNode.removeChild(fx); }, reduced ? 900 : 1500));
  }

  // ---------------------------------------------------------------- main enhance loop
  var mutating = false;

  function enhance() {
    if (mutating) return;
    mutating = true;
    try {
      markAppGoText();
      var save = readSave();
      var game = save && save.game;
      var screen = save && save.screen;
      if (screen !== 'game' || !game) {
        if (lastUuid !== null || STATE.goTier > 0) resetGo('screen');
        lastUuid = null; lastHuman = 0; lastComp = 0;
        clearBakLayer();
      } else if (game.phase === 'round-ended') {
        resetGo('round-ended');
        lastUuid = game.gameUuid;
        lastHuman = Math.max(0, game.humanGoCount || 0);
        lastComp = Math.max(0, game.computerGoCount || 0);
        handleResult(game);
        if (bakChipEl && bakBoxEl && bakBoxEl.isConnected) positionBakChip(bakBoxEl);
      } else {
        var h = Math.max(0, game.humanGoCount || 0);
        var c = Math.max(0, game.computerGoCount || 0);
        if (lastUuid !== game.gameUuid) {
          if (lastUuid !== null) resetGo('new-round');
          lastUuid = game.gameUuid; lastHuman = h; lastComp = c;
          clearBakLayer();
          STATE.bakKey = null; STATE.bakCodes = [];
        } else {
          if (h > lastHuman) fireGoCutin(h, 'human');
          if (c > lastComp) fireGoCutin(c, 'computer');
          lastHuman = h; lastComp = c;
        }
        applyGoTension(game);
        applyRiskPulse();
        clearBakLayer();
      }
    } catch (e) { /* v18: 컷인·펄스 강화 루프 베스트에포트 — 한 요소 실패가 게임을 멈추지 않게 */ }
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
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { stopPulse(); }
    else schedule();
  });
  setInterval(function () { if (!document.hidden) enhance(); }, 220);
  schedule();
  setTimeout(enhance, 160);
  setTimeout(enhance, 480);
  setTimeout(enhance, 1000);
})();
