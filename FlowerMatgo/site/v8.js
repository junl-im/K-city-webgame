/* 토몽이맞고 v8 — 상용 맞고 버튼(옻칠·황동 하드웨어) · 광박/피박/멍따 인장 스탬프 + 위험 구역 글로우 ·
   박 결과 패자 카드 인장 슬램 · 결과 점수/냥 롤업 · 카드 타격 버스트·꽃잎 · 특수 컷인 충격 명판 + 광선·꽃잎·히트플래시
   0 SVG · 0 unicode temp icons · Web Audio는 try/catch 가드 · prefers-reduced-motion 존중 */
(function () {
  'use strict';
  if (window.__tomongiV8) return;
  window.__tomongiV8 = true;

  var ROOT = document.getElementById('app');
  if (!ROOT) return;

  var SAVE_KEY = 'gomfox-flower-matgo-v01';
  var STATS = window.__v8Stats = {
    hwApplied: 0, stamps: 0, zoneMarks: 0, cardStamps: 0,
    rollUps: 0, rollSkips: 0, slapBursts: 0, tableShakes: 0,
    cutinDecorations: 0, sfx: 0
  };
  var STATE = window.__v8State = {
    lastRoll: null, rolls: [], rolledUuid: null,
    lastCutin: null, lastStampAt: 0, lastSlapAt: 0,
    zones: null, lastZoneSig: null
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
  function formatNum(v) {
    return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  // ================================================================ Web Audio (safe / guarded)
  var audioCtx = null;
  function audioPrefs() {
    var s = readSave() || {};
    return {
      on: s.sound !== false && !s.muteAll,
      vol: Math.max(0, Math.min(1, typeof s.soundVolume === 'number' ? s.soundVolume : 0.8))
    };
  }
  function getAudio() {
    if (audioCtx) return audioCtx;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { audioCtx = new AC(); } catch (e) { audioCtx = null; }
    return audioCtx;
  }
  function unlockV8Audio() {
    safe(function () {
      var p = audioPrefs();
      if (!p.on) return;
      var ctx = getAudio();
      if (ctx && ctx.state === 'suspended') {
        var pr = ctx.resume();
        if (pr && typeof pr.catch === 'function') pr.catch(function () { /* v18: 자동재생 정책으로 거부된 resume() 무시 */ });
      }
    });
  }
  ['pointerdown', 'touchstart', 'click', 'keydown'].forEach(function (evt) {
    document.addEventListener(evt, unlockV8Audio, { passive: true, capture: true });
  });
  function blip(freq, dur, type, gain, endFreq) {
    safe(function () {
      var prefs = audioPrefs();
      if (!prefs.on || prefs.vol <= 0) return;
      var ctx = getAudio();
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        var pr = ctx.resume();
        if (pr && typeof pr.catch === 'function') pr.catch(function () { /* v18: 자동재생 정책으로 거부된 resume() 무시 */ });
        return;
      }
      var t0 = ctx.currentTime;
      var osc = ctx.createOscillator();
      var g = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain * prefs.vol), t0 + Math.min(0.02, dur * 0.3));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(t0); osc.stop(t0 + dur + 0.03);
      stat('sfx');
    });
  }
  function sfxStamp() { blip(118, 0.2, 'sine', 0.1, 52); blip(330, 0.055, 'triangle', 0.042, 190); }
  function sfxCutin(kind) {
    var f = (kind === 'bomb' || kind === 'sweep') ? 88 : (kind === 'ppeok' ? 150 : 132);
    blip(f, 0.19, 'sine', 0.085, f * 0.55);
    blip(f * 2.4, 0.05, 'triangle', 0.04, f * 1.5);
  }
  function sfxTick(i) { blip(880 + (i % 3) * 110, 0.035, 'triangle', 0.028, 1320); }

  // ================================================================ 1. lacquer & brass hardware buttons
  var HW_SELECTOR = 'button.btn, button.decision-option, button.decision-review-button, button.double-offer__button,' +
    ' button.guide-pill, button.action-chip--auto, button.v5-undo-chip, button.v5-toggle-btn,' +
    ' button.sound-control, button.reward-pill';

  function roleOf(el) {
    var c = el.classList, act = el.getAttribute('data-action');
    if (c.contains('decision-option--go') || act === 'go') return 'crimson';
    if (c.contains('decision-option--stop') || act === 'stop') return 'jade';
    if (c.contains('double-offer__button') || act === 'next-double' || act === 'chongtong-go') return 'amber';
    if (c.contains('guide-pill') || (c.contains('btn--ghost') && c.contains('btn--guide-link'))) return 'celadon';
    if (c.contains('action-chip--auto') || c.contains('v5-undo-chip') || c.contains('v5-toggle-btn')) return 'brass';
    if (c.contains('btn--jewel') || c.contains('btn--primary') || c.contains('v5-creator-cta') || c.contains('attend-claim-btn') || c.contains('claim-all-btn')) return 'crimson';
    return 'ivory';
  }

  function applyButtons() {
    var scopes = [ROOT];
    var shade = document.getElementById('v5-creator-shade');
    if (shade) scopes.push(shade);
    for (var s = 0; s < scopes.length; s++) {
      var list = scopes[s].querySelectorAll(HW_SELECTOR);
      for (var i = 0; i < list.length; i++) {
        var el = list[i];
        if (el.classList.contains('v8-hw')) continue;
        var role = roleOf(el);
        el.classList.add('v8-hw', 'v8-hw--' + role);
        if (role === 'crimson') {
          el.classList.add('v8-hw--sheen');
        } else if (role !== 'jade' && role !== 'amber') {
          el.classList.add('v8-hw--sm');
        }
        el.dataset.v8Hw = role;
        stat('hwApplied');
      }
    }
  }

  // ================================================================ 2. 광박/피박/멍따 인장 스탬프 + 위험 구역 글로우
  var RISK_META = {
    gwang: { label: '광박', mult: '\u00D72', tilt: '-2.4deg', icon: 'v6-ic--risk-gwang' },
    pi: { label: '피박', mult: '\u00D72', tilt: '1.6deg', icon: 'v6-ic--risk-pi' },
    meong: { label: '멍따', mult: '\u00D72', tilt: '-1.2deg', icon: 'v6-ic--risk-meong' }
  };

  function stampRiskBadges(scene) {
    var badges = scene.querySelectorAll('.v5-risk-badge');
    for (var i = 0; i < badges.length; i++) {
      var b = badges[i];
      if (b.classList.contains('v8-stamp')) continue;
      var key = b.getAttribute('data-risk');
      var m = RISK_META[key];
      if (!m) continue;
      b.classList.add('v8-stamp');
      b.dataset.v8Stamp = key;
      b.style.setProperty('--v8-tilt', m.tilt);
      b.setAttribute('aria-label', m.label + ' 주의 \u00B7 ' + m.label + ' \u00D72 \u00B7 발동 시 ' + m.label.replace('박', '박') + ' 2배');
      b.innerHTML =
        '<span class="v8-stamp__face" data-v8-stamp="' + key + '">' +
          '<span class="v8-stamp__medal"><i class="v6-ic ' + m.icon + '" aria-hidden="true"></i></span>' +
          '<span class="v8-stamp__copy"><b class="v8-stamp__label">' + m.label + '</b> <em class="v8-stamp__mult">' + m.mult + '</em></span>' +
        '</span>';
      STATE.lastStampAt = Date.now();
      stat('stamps');
      sfxStamp();
    }
  }

  // 카드 분류 (v5.computeRisks와 동일 규칙 복제 — 양쪽 진영 위험 구역 계산용)
  var BRIGHT = { 'm01-01': 1, 'm03-01': 1, 'm08-01': 1, 'm11-01': 1, 'm12-01': 1 };
  var ANIMAL = { 'm02-01': 1, 'm04-01': 1, 'm05-01': 1, 'm06-01': 1, 'm07-01': 1, 'm08-02': 1, 'm09-01': 1, 'm10-01': 1, 'm12-02': 1 };
  var RIBBON = { 'm01-02': 1, 'm02-02': 1, 'm03-02': 1, 'm04-02': 1, 'm05-02': 1, 'm07-02': 1, 'm06-02': 1, 'm09-02': 1, 'm10-02': 1, 'm12-03': 1 };
  var JUNK_M = { 'm11-02': 2, 'm12-04': 2, 'bonus-pee-1': 2, 'bonus-pee-2': 2, 'bonus-double-pee-1': 3 };

  function sideCounts(captured, gookjinAsDoubleJunk) {
    var bright = 0, animal = 0, junk = 0;
    (captured || []).forEach(function (id) {
      if (BRIGHT[id]) { bright++; return; }
      if (ANIMAL[id]) {
        animal++;
        if (id === 'm09-01' && gookjinAsDoubleJunk) junk += 2;
        return;
      }
      if (RIBBON[id]) return;
      junk += JUNK_M[id] || 1;
    });
    return { bright: bright, animal: animal, junk: junk };
  }

  function computeSideRiskKeys(game) {
    var my = sideCounts(game.humanCaptured, !!game.humanGookjinAsDoubleJunk);
    var opp = sideCounts(game.computerCaptured, !!game.computerGookjinAsDoubleJunk);
    var human = [], computer = [];
    if (opp.bright === 4 || (opp.bright >= 2 && my.bright === 0)) human.push('gwang');
    if (opp.junk >= 8 && my.junk >= 1 && my.junk <= 7) human.push('pi');
    if (opp.animal >= 5) human.push('meong');
    if (my.bright === 4 || (my.bright >= 2 && opp.bright === 0)) computer.push('gwang');
    if (my.junk >= 8 && opp.junk >= 1 && opp.junk <= 7) computer.push('pi');
    if (my.animal >= 5) computer.push('meong');
    return { human: human, computer: computer };
  }

  var ZONE_SPEC = { gwang: { counter: '.capture-counter--bright', gi: 0 }, pi: { counter: '.capture-counter--junk', gi: 3 }, meong: { counter: '.capture-counter--animal', gi: 1 } };

  function applySideZones(rack, keys) {
    if (!rack) return;
    if (keys.length) {
      if (!rack.classList.contains('v8-vulnerable')) { rack.classList.add('v8-vulnerable'); stat('zoneMarks'); }
      rack.dataset.v8Risk = keys.join(',');
    } else {
      rack.classList.remove('v8-vulnerable');
      rack.removeAttribute('data-v8-risk');
    }
    var groups = rack.querySelectorAll('.collection-groups > .collection-group');
    ['gwang', 'pi', 'meong'].forEach(function (k) {
      var on = keys.indexOf(k) >= 0;
      var sp = ZONE_SPEC[k];
      var nodes = [rack.querySelector('.capture-counters > ' + sp.counter), groups[sp.gi]];
      for (var j = 0; j < nodes.length; j++) {
        var el = nodes[j];
        if (!el) continue;
        if (on) {
          if (!el.classList.contains('v8-risk-zone')) { el.classList.add('v8-risk-zone'); stat('zoneMarks'); }
          if (el.getAttribute('data-v8-zone') !== k) el.setAttribute('data-v8-zone', k);
        } else if (el.classList.contains('v8-risk-zone')) {
          el.classList.remove('v8-risk-zone');
          el.removeAttribute('data-v8-zone');
        }
      }
    });
  }

  function clearZoneMarks(scene) {
    var scope = scene || ROOT;
    var zs = scope.querySelectorAll('.v8-risk-zone');
    for (var i = 0; i < zs.length; i++) { zs[i].classList.remove('v8-risk-zone'); zs[i].removeAttribute('data-v8-zone'); }
    var vs = scope.querySelectorAll('.v8-vulnerable');
    for (var j = 0; j < vs.length; j++) { vs[j].classList.remove('v8-vulnerable'); vs[j].removeAttribute('data-v8-risk'); }
    STATE.zones = null; STATE.lastZoneSig = null;
  }

  function applyZoneHighlights(scene, game) {
    if (game.phase !== 'playing') { clearZoneMarks(scene); return; }
    var risks = computeSideRiskKeys(game);
    var sig = (game.gameUuid || '') + '|' + risks.human.join(',') + '|' + risks.computer.join(',');
    applySideZones(scene.querySelector('.collection-rack--human'), risks.human);
    applySideZones(scene.querySelector('.collection-rack--opponent'), risks.computer);
    STATE.zones = risks;
    STATE.lastZoneSig = sig;
  }

  // ================================================================ 3. 결과: 패자 카드 인장 슬램 + 점수/냥 롤업
  var cardStampTimers = [];
  function clearCardStampTimers() {
    for (var i = 0; i < cardStampTimers.length; i++) clearTimeout(cardStampTimers[i]);
    cardStampTimers = [];
  }
  function removeCardStamps() {
    clearCardStampTimers();
    var stacks = document.querySelectorAll('.v8-card-stamps');
    for (var i = 0; i < stacks.length; i++) stacks[i].remove();
  }

  var BAK_LABELS = { 'gwang-bak': ['광박', 'v6-ic--risk-gwang'], 'pi-bak': ['피박', 'v6-ic--risk-pi'], 'meong-bak': ['멍따', 'v6-ic--risk-meong'], 'go-bak': ['고박', 'v6-ic--spark'] };

  function positionCardStamps(box) {
    if (!box) return;
    var loser = box.querySelector('.result-duel__player:not(.is-winner)');
    if (!loser) return;
    var stack = loser.querySelector(':scope > .v8-card-stamps');
    var strong = loser.querySelector(':scope > strong');
    if (!stack || !strong) return;
    var lr = loser.getBoundingClientRect();
    var sr = strong.getBoundingClientRect();
    if (sr.height < 1) return;
    var top;
    if (strong.offsetParent === loser && strong.offsetHeight > 0) {
      // layout 기준 오프셋 — 모달 등장 트랜스폼에 영향받지 않는다
      top = Math.round((strong.offsetTop + strong.offsetHeight + 3) * 10) / 10;
    } else {
      top = Math.round((sr.bottom - lr.top + 3) * 10) / 10;
    }
    stack.style.top = top + 'px';
  }

  function applyCardStamps(box, baks) {
    var loser = box.querySelector('.result-duel__player:not(.is-winner)');
    if (!loser || !loser.querySelector(':scope > strong')) return false;
    var old = loser.querySelector(':scope > .v8-card-stamps');
    if (old) old.remove();
    var stack = document.createElement('div');
    stack.className = 'v8-card-stamps';
    stack.setAttribute('role', 'status');
    var aria = [];
    for (var i = 0; i < baks.length; i++) {
      var b = baks[i];
      var m = BAK_LABELS[b.code] || [b.label || '박', 'v6-ic--spark'];
      var mult = b.multiplier || 2;
      aria.push(m[0] + ' \u00D7' + mult);
      var s = document.createElement('span');
      s.className = 'v8-card-stamp';
      s.dataset.v8Stamp = b.code;
      s.innerHTML = '<i class="v6-ic ' + m[1] + '" aria-hidden="true"></i><b>' + m[0] + '</b> <em>\u00D7' + mult + '</em>';
      s.style.animationDelay = (i * 70) + 'ms';
      stack.appendChild(s);
    }
    stack.setAttribute('aria-label', '박 인장 ' + aria.join(', '));
    loser.appendChild(stack);
    positionCardStamps(box);
    box.dataset.v8CardStamp = '1';
    stat('cardStamps');
    sfxStamp();
    [80, 200, 420, 650, 900].forEach(function (dt) {
      cardStampTimers.push(setTimeout(function () {
        if (box.isConnected) positionCardStamps(box);
      }, dt));
    });
    return true;
  }

  function scheduleCardStamp(box, game, tries) {
    tries = tries || 0;
    if (!box || !box.isConnected) return;
    if (box.dataset.v8CardStamp === '1') return;
    var baks = (game && game.settlement && Array.isArray(game.settlement.baks)) ? game.settlement.baks : [];
    if (!baks.length || game.roundResult === 'nagari') { removeCardStamps(); box.dataset.v8CardStamp = 'none'; return; }
    var loser = box.querySelector('.result-duel__player:not(.is-winner)');
    if (!loser || !loser.querySelector(':scope > strong')) {
      if (tries < 14) cardStampTimers.push(setTimeout(function () { scheduleCardStamp(box, game, tries + 1); }, 70));
      return;
    }
    if (!loser.getBoundingClientRect().height) {
      if (tries < 14) cardStampTimers.push(setTimeout(function () { scheduleCardStamp(box, game, tries + 1); }, 70));
      return;
    }
    applyCardStamps(box, baks);
  }

  // ---- score / nyang roll-up ----
  var rollState = { raf: null, active: null };
  var ROLL_DUR = 450;

  function finishRoll(skipped) {
    if (!rollState.active) return;
    var a = rollState.active;
    rollState.active = null;
    if (rollState.raf) { try { cancelAnimationFrame(rollState.raf); } catch (e) { /* v18: 이미 끝난 rAF id 취소 예외 무시 */ } rollState.raf = null; }
    for (var i = 0; i < a.targets.length; i++) {
      var t = a.targets[i];
      if (t.overlay && t.overlay.parentNode) t.overlay.parentNode.removeChild(t.overlay);
      if (t.el) { t.el.classList.remove('v8-num-hidden'); t.el.removeAttribute('data-v8-rolling'); }
    }
    if (a.box) a.box.dataset.v8Rolled = '1';
    if (STATE.lastRoll) {
      STATE.lastRoll.done = true;
      STATE.lastRoll.skipped = !!skipped;
      for (var k = 0; k < STATE.lastRoll.targets.length; k++) STATE.lastRoll.targets[k].done = true;
    }
    if (skipped) stat('rollSkips');
  }

  function skipRollOnGesture() {
    if (rollState.active) finishRoll(true);
  }
  ['pointerdown', 'touchstart', 'click', 'keydown'].forEach(function (evt) {
    document.addEventListener(evt, skipRollOnGesture, { capture: true, passive: true });
  });

  function buildRollTarget(spec) {
    var el = spec.el, container = spec.container;
    var cs = getComputedStyle(el);
    var er = el.getBoundingClientRect(), cr = container.getBoundingClientRect();
    var ov = document.createElement('span');
    ov.className = 'v8-roll';
    ov.setAttribute('aria-hidden', 'true');
    ov.style.left = (er.left - cr.left) + 'px';
    ov.style.top = (er.top - cr.top) + 'px';
    ov.style.width = er.width + 'px';
    ov.style.height = er.height + 'px';
    ov.style.fontFamily = cs.fontFamily;
    ov.style.fontSize = cs.fontSize;
    ov.style.fontWeight = cs.fontWeight;
    ov.style.lineHeight = cs.lineHeight;
    ov.style.letterSpacing = cs.letterSpacing;
    ov.style.color = cs.color;
    var small = el.querySelector('small');
    var scs = small ? getComputedStyle(small) : null;
    ov.innerHTML = '<span class="v8-roll__num"></span>' + (spec.unit ? '<small class="v8-roll__unit"></small>' : '');
    var unitEl = ov.querySelector('.v8-roll__unit');
    if (unitEl) {
      unitEl.textContent = spec.unit;
      if (scs) { unitEl.style.fontSize = scs.fontSize; unitEl.style.marginLeft = scs.marginLeft; }
    }
    container.appendChild(ov);
    el.classList.add('v8-num-hidden');
    el.dataset.v8Rolling = '1';
    return { el: el, overlay: ov, numEl: ov.querySelector('.v8-roll__num'), spec: spec };
  }

  function maybeRollUp(box, game) {
    if (!game || game.phase !== 'round-ended' || game.roundResult === 'nagari') return;
    if (box.dataset.v8Rolled === '1') return;
    var uuid = String(game.gameUuid || '');
    if (STATE.rolledUuid === uuid) { box.dataset.v8Rolled = '1'; return; }
    if (!box.querySelector('.result-duel')) return;
    STATE.rolledUuid = uuid;
    if (rollState.active) finishRoll(false);

    var specs = [];
    var players = box.querySelectorAll('.result-duel__player');
    for (var i = 0; i < players.length; i++) {
      var p = players[i];
      var st = p.querySelector(':scope > strong');
      if (!st) continue;
      var sm = (st.textContent || '').trim().match(/([\d,]+)/);
      if (!sm) continue;
      var val = parseInt(sm[1].replace(/,/g, ''), 10);
      if (!isFinite(val) || val <= 0) continue;
      specs.push({ key: p.classList.contains('is-winner') ? 'score-winner' : 'score-loser', el: st, container: p, value: val, prefix: '', unit: '점' });
    }
    var prize = box.querySelector('.result-prize strong');
    if (prize) {
      var ptxt = (prize.textContent || '').trim();
      var pm = ptxt.match(/^([+\-\u2212]?)\s*([\d,]+)\s*(.*)$/);
      if (pm) {
        var pval = parseInt(pm[2].replace(/,/g, ''), 10);
        if (isFinite(pval) && pval > 0) {
          specs.push({ key: 'prize', el: prize, container: prize.parentElement, value: pval, prefix: pm[1] === '\u2212' ? '-' : pm[1], unit: (pm[3] || '').trim() });
        }
      }
    }
    if (!specs.length) { box.dataset.v8Rolled = '1'; return; }

    if (reducedMotion()) {
      box.dataset.v8Rolled = '1';
      STATE.lastRoll = { uuid: uuid, reduced: true, dur: 0, done: true, targets: specs.map(function (s) { return { key: s.key, from: 0, to: s.value, mid: null, done: true, reduced: true }; }) };
      STATE.rolls.push(STATE.lastRoll);
      return;
    }

    var targets = [];
    for (var k = 0; k < specs.length; k++) {
      var built = safe(function () { return buildRollTarget(specs[k]); }, null);
      if (built) targets.push(built);
    }
    if (!targets.length) { box.dataset.v8Rolled = '1'; return; }

    stat('rollUps');
    STATE.lastRoll = {
      uuid: uuid, at: Date.now(), dur: ROLL_DUR, done: false, skipped: false, reduced: false,
      targets: targets.map(function (t) { return { key: t.spec.key, from: 0, to: t.spec.value, first: null, mid: null, done: false }; })
    };
    STATE.rolls.push(STATE.lastRoll);
    if (STATE.rolls.length > 6) STATE.rolls.shift();
    rollState.active = { box: box, targets: targets, ticks: 0 };
    var t0 = null;
    var tick = function (now) {
      if (!rollState.active) return;
      if (t0 === null) t0 = now;
      var p = Math.min(1, (now - t0) / ROLL_DUR);
      var e = 1 - Math.pow(1 - p, 3);
      for (var ti = 0; ti < targets.length; ti++) {
        var tg = targets[ti];
        var v = Math.round(tg.spec.value * e);
        if (tg.numEl) tg.numEl.textContent = tg.spec.prefix + formatNum(v);
        var logT = STATE.lastRoll && STATE.lastRoll.targets[ti];
        if (logT && v > 0 && v < tg.spec.value) {
          if (logT.first === null) logT.first = v;
          logT.mid = v;
        }
      }
      if (p >= 0.25 && p < 0.9 && rollState.active && rollState.active.ticks < 3 && (p > 0.25 + rollState.active.ticks * 0.25)) {
        sfxTick(rollState.active.ticks);
        rollState.active.ticks++;
      }
      if (p < 1) {
        rollState.raf = requestAnimationFrame(tick);
      } else {
        finishRoll(false);
      }
    };
    rollState.raf = requestAnimationFrame(tick);
  }

  // ================================================================ 4. VFX: 카드 타격 버스트 · 특수 컷인 명판
  var fxLayer = null;
  function getFxLayer() {
    if (fxLayer && fxLayer.parentNode) return fxLayer;
    fxLayer = document.getElementById('v8-fx-layer');
    if (!fxLayer) {
      fxLayer = document.createElement('div');
      fxLayer.id = 'v8-fx-layer';
      fxLayer.setAttribute('aria-hidden', 'true');
      document.body.appendChild(fxLayer);
    }
    return fxLayer;
  }

  function petalMarkup(count, opts) {
    var out = '';
    var icons = ['petal', 'blossom', 'spark'];
    for (var i = 0; i < count; i++) {
      var a = (i / count) * Math.PI * 2 + (opts.twist || 0);
      var reach = opts.reach + (i % 3) * opts.spread;
      var dx = Math.cos(a) * reach;
      var dy = Math.sin(a) * reach * (opts.squash || 0.82) - (opts.lift || 8);
      var rot = (i % 2 ? 1 : -1) * (opts.rotBase + i * 20);
      var sz = opts.size + (i % 4) * 2;
      out += '<i class="v8-petal v6-ic v6-ic--' + icons[i % 3] + '" style="--dx:' + dx.toFixed(1) + 'px;--dy:' + dy.toFixed(1) + 'px;--rot:' + rot + 'deg;--d:' + (i * (opts.stagger || 16)) + 'ms;--sz:' + sz + 'px;--dur:' + (opts.dur || 680) + 'ms;--sz2:' + (opts.endScale || 0.86) + '"></i>';
    }
    return out;
  }

  function spawnSlapBurst(x, y, heavy, match) {
    safe(function () {
      var layer = getFxLayer();
      var el = document.createElement('div');
      el.className = 'v8-slap' + (match ? ' v8-slap--match' : '') + (heavy ? ' v8-slap--heavy' : '');
      el.style.left = Math.round(x) + 'px';
      el.style.top = Math.round(y) + 'px';
      var html = '<span class="v8-slap__flash"></span>' +
        '<span class="v8-slap__ring"></span>' +
        '<span class="v8-slap__ring v8-slap__ring--b"></span>' +
        (heavy ? '<span class="v8-slap__ring v8-slap__ring--c"></span>' : '');
      var nDust = heavy ? 7 : 5;
      for (var d = 0; d < nDust; d++) {
        var ang = d / nDust * Math.PI * 2 - Math.PI / 2;
        var rr = (heavy ? 34 : 24) + (d % 3) * 7;
        html += '<span class="v8-slap__dust" style="--dx:' + (Math.cos(ang) * rr).toFixed(0) + 'px;--dy:' + (Math.sin(ang) * rr * 0.55 - 6).toFixed(0) + 'px;--d:' + (d % 3 * 28) + 'ms"></span>';
      }
      html += petalMarkup(heavy ? 8 : 6, {
        twist: 0.42, reach: match ? 58 : 46, spread: 12, squash: 0.78, lift: 10,
        rotBase: 140, size: heavy ? 13 : 11, stagger: 16, dur: 660, endScale: 0.86
      });
      el.innerHTML = html;
      layer.appendChild(el);
      STATE.lastSlapAt = Date.now();
      stat('slapBursts');
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 920);
    });
  }

  function tableShake(amp) {
    if (reducedMotion()) return;
    var table = ROOT.querySelector('.scene--game .table-play') || ROOT.querySelector('.scene--game .floor-area');
    if (!table || typeof table.animate !== 'function') return;
    safe(function () {
      table.animate([
        { transform: 'translate3d(0,0,0)' },
        { transform: 'translate3d(' + (-amp) + 'px,' + (amp * 0.85).toFixed(2) + 'px,0)', offset: 0.22 },
        { transform: 'translate3d(' + (amp * 0.8).toFixed(2) + 'px,' + (-amp * 0.55).toFixed(2) + 'px,0)', offset: 0.48 },
        { transform: 'translate3d(' + (-amp * 0.4).toFixed(2) + 'px,' + (amp * 0.2).toFixed(2) + 'px,0)', offset: 0.72 },
        { transform: 'translate3d(0,0,0)' }
      ], { duration: 160, easing: 'ease-out' });
    });
    stat('tableShakes');
  }

  function processSlaps() {
    var slaps = ROOT.querySelectorAll('.slap-fx:not([data-v8fx])');
    for (var i = 0; i < slaps.length; i++) {
      var fx = slaps[i];
      fx.dataset.v8fx = '1';
      if (reducedMotion()) continue;
      var x = parseFloat(fx.style.left) || window.innerWidth / 2;
      var y = parseFloat(fx.style.top) || window.innerHeight / 2;
      var heavy = fx.classList.contains('slap-fx--heavy');
      var match = fx.classList.contains('slap-fx--match') || fx.dataset.slap === 'match';
      spawnSlapBurst(x, y, heavy, match);
      if (match || heavy) tableShake(heavy ? 2.4 : 1.7);
    }
  }

  function decorateCutin(el) {
    if (!el || el.dataset.v8cut) return;
    el.dataset.v8cut = '1';
    var kind = el.dataset.cutin || 'go';
    el.classList.add('v8-cutin-plaque', 'v8-cutin--' + kind);
    if (reducedMotion()) return;
    var rays = document.createElement('span');
    rays.className = 'v8-rays';
    rays.setAttribute('aria-hidden', 'true');
    el.insertBefore(rays, el.firstChild);
    var petals = document.createElement('span');
    petals.className = 'v8-petals';
    petals.setAttribute('aria-hidden', 'true');
    var minDim = Math.min(window.innerWidth, window.innerHeight);
    petals.innerHTML = petalMarkup(10, {
      twist: 0.35, reach: minDim * 0.3, spread: minDim * 0.06, squash: 0.86, lift: -minDim * 0.03,
      rotBase: 170, size: 14, stagger: 18, dur: 780, endScale: 0.84
    });
    el.appendChild(petals);
    var hit = document.createElement('span');
    hit.className = 'v8-hitflash';
    hit.setAttribute('aria-hidden', 'true');
    el.appendChild(hit);
    STATE.lastCutin = { kind: kind, at: Date.now() };
    stat('cutinDecorations');
    sfxCutin(kind);
    if (kind !== 'go' && kind !== 'go-high') tableShake((kind === 'bomb' || kind === 'sweep') ? 2.6 : 1.8);
  }

  function processCutins() {
    var els = [];
    var inApp = ROOT.querySelectorAll('.cutin-banner:not([data-v8cut])');
    for (var i = 0; i < inApp.length; i++) els.push(inApp[i]);
    var goEls = document.querySelectorAll('.cutin-banner.v7-go-cutin:not([data-v8cut])');
    for (var j = 0; j < goEls.length; j++) els.push(goEls[j]);
    for (var k = 0; k < els.length; k++) decorateCutin(els[k]);
  }

  // ================================================================ main enhance loop
  var mutating = false;

  function enhance() {
    if (mutating) return;
    mutating = true;
    try {
      applyButtons();
      processSlaps();
      processCutins();

      var save = readSave();
      var game = save && save.game;
      var screen = save && save.screen;
      var scene = ROOT.querySelector('.scene--game');

      if (screen === 'game' && game && scene) {
        if (game.phase === 'round-ended') {
          clearZoneMarks(scene);
          var box = ROOT.querySelector('.modal-shade--result .result-box') || ROOT.querySelector('.result-box');
          if (box) {
            maybeRollUp(box, game);
            if (box.dataset.v8CardStamp !== '1' && box.dataset.v8CardStamp !== 'none' && box.dataset.v8CardStamp !== 'pending') {
              box.dataset.v8CardStamp = 'pending';
              scheduleCardStamp(box, game, 0);
            }
          }
        } else {
          removeCardStamps();
          if (rollState.active) finishRoll(false);
          if (game.phase === 'playing') {
            stampRiskBadges(scene);
            applyZoneHighlights(scene, game);
          } else {
            clearZoneMarks(scene);
          }
        }
      } else {
        if (rollState.active) finishRoll(false);
        removeCardStamps();
        clearZoneMarks();
        if (screen !== 'game') STATE.rolledUuid = null;
      }
    } catch (e) { /* v18: 숫자 롤업·버튼 강화 루프 베스트에포트 — 한 요소 실패가 게임을 멈추지 않게 */ }
    mutating = false;
  }

  var scheduled = false;
  function schedule() {
    if (scheduled || mutating) return;
    scheduled = true;
    requestAnimationFrame(function () { scheduled = false; enhance(); });
  }

  // v18: #app childList 감시 + v7 고 컷인·박 칩 등 body 직속 레이어 감시를 공유 디스패처(v18.js) 하나로 통합
  window.__tomongiObs.subscribeRootChild(schedule);
  window.__tomongiObs.subscribeBodyAdd(function (muts) {
    for (var i = 0; i < muts.length; i++) {
      if (muts[i].addedNodes && muts[i].addedNodes.length) { schedule(); return; }
    }
  });
  window.addEventListener('resize', schedule);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) schedule(); });
  setInterval(function () { if (!document.hidden) enhance(); }, 220);
  schedule();
  setTimeout(enhance, 120);
  setTimeout(enhance, 420);
  setTimeout(enhance, 900);
})();
