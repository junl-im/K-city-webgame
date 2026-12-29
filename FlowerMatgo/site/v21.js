/* 토몽이맞고 v21 — 최신화 패치: Odometer 롤링 · 비중복 족보/특수 팝업 큐 · 버튼 눌림 텐션 0.96 · 작은 타격 손맛
 *
 *   1) Odometer 롤링 점수·머니 카운터
 *      - 내 점수(.player-status strong) · 상대 점수(.score-badge strong) · 지갑(.game-wallet b / .result-wallet b)
 *      - 정산 미리보기(.preview-pill__base / .preview-pill__final — 고·스톱 배수 반영) · 고 횟수(.go-count)
 *      - 고/스톱 모달(.decision-score strong / .decision-preview__head strong)
 *      값이 바뀌면 이전에 보이던 값에서 새 값까지 숫자가 부드럽게 굴러 오른다 (ease-out cubic, 380~640ms).
 *      숫자마다 콤마 표기는 원래 표기를 따르고, tabular-nums(.v21-odo)로 자릿수 폭을 고정한다.
 *      앱은 상태가 바뀔 때마다 #app 을 통째로 다시 그리므로, 다시 그려진 노드에도 진행 중인 롤 값을 이어서 쓴다.
 *      라운드(gameUuid)가 바뀌거나 게임 화면을 벗어나면 기준값을 초기화하고 새 판은 굴리지 않는다.
 *
 *   2) 비중복 족보·특수 팝업 큐
 *      쪽·따닥·뻑·쓸·폭탄·흔들기·고 현판(.cutin-banner)과 족보 완성 알림(.score-set)이 연달아 발생하면
 *      한 번에 하나만 보여 주고 나머지는 큐에 세워 두었다가 앞의 것이 끝난 뒤 150ms 간격으로 이어 보여 준다.
 *      - 앞의 현판이 새 현판 때문에 앱에 의해 조기에 지워지면, 지워지기 직전 모습을 복제해 남은 시간만큼
 *        제자리(body)에 이어 보여 주고 새 현판은 큐에 넣는다(같은 순간 두 현판이 겹치지 않는다).
 *      - 앱 고 현판(cA) -> v7 고 컷인(v7-go-cutin)으로 16ms 만에 같은 문구로 교체되는 정상 흐름은
 *        중복으로 세지 않고 교체로 처리한다.
 *      - 큐에 있는 현판은 원본 요소를 DOM 에서 잠시 떼어 두었다가, 차례가 되면 복제해서 원래 자리(#app 또는 body)에
 *        다시 붙인다 — v5/v8 의 기존 장식(충격 링·꽃잎·효과음)이 그대로 다시 적용된다.
 *      - 결과 모달이 뜨면 대기 중인 현판은 버린다. 라운드 전환이나 화면 이탈 시에도 큐를 비운다.
 *
 *   3) 버튼 눌림 텐션 0.96
 *      모든 액션 버튼(고·스톱·패 메뉴·설정·칩)은 누르는 순간 individual `scale: .96` 으로 즉시 반응한다
 *      (.v21-press + :active). 손패 화투패(.hwatu)는 기존의 켜올림 리프트를 그대로 둔다.
 *
 *   4) 패 낼 때·먹을 때 작은 손맛
 *      착지/획득 임팩트(.turn-impact)가 생길 때 그 자리에 가벼운 히트 플래시·링·스파크 4~6개를 #v21-fx 에 얹는다(≤340ms).
 *
 *   5) 결과 화면 승패 연출 정리
 *      결과 박스에 data-v21-outcome(win/lose/draw)을 세우고, 승리 메달 금빛 펄스 링·패배 쿨톤 정리를 v21.css 로 얹는다.
 *      무승부 결과의 긴 안내 문구가 오른쪽 메달에 가리던 겹침을 v21.css 에서 정리한다.
 *
 *   - 새 이미지 0 · SVG 0 · 저장값 읽기/쓰기 0 · 네트워크 0 · 새 MutationObserver 0 (v18 공유 디스패처 구독)
 *   - window.safe 사용 · DOM 주입 없음(createElement / textContent / cloneNode) · 기존 파일 수정 0
 */
(function () {
  'use strict';
  if (window.__tomongiV21) return;
  window.__tomongiV21 = true;

  var ROOT = document.getElementById('app');
  if (!ROOT) return;

  var REDUCED_Q = '(prefers-reduced-motion: reduce)';
  var LIVES = { cutin: 1060, set: 1240 };          // 현판 CSS 애니메이션 1.06s · 족보 알림 1.28s(앱 제거 1320ms) 보다 약간 짧게
  var REDUCED_LIVES = { cutin: 750, set: 900 };
  var GAP = 150;                                   // 앞 팝업이 끝난 뒤 다음 팝업까지의 간격(ms). 앱 자체 제거(1180/1320ms)보다 뒤에 시작된다
  var REDUCED_GAP = 80;
  var HIT_MS = 320;
  var QUEUE_MAX = 5;

  var STATS = window.__v21Stats = {
    odoRolls: 0, odoFrames: 0, odoDone: 0, odoSkips: 0,
    queued: 0, shownQueued: 0, rescued: 0, replacedGo: 0, dropped: 0, endedEarly: 0,
    maxLiveCutin: 0, maxLiveSet: 0, overlapViolations: 0,
    presses: 0, hits: 0, sparks: 0, leftoverSweeps: 0, resultOutcomes: 0
  };
  var STATE = window.__v21State = {
    log: [], last: {}, shown: {}, written: {}, targetText: {}, rolls: {},
    queue: [], active: null, uuid: null, outcome: null, box: null,
    pressEl: null, pressAt: 0, hitEvents: []
  };

  function now() {
    return (window.performance && window.performance.now) ? window.performance.now() : Date.now();
  }
  function reducedMotion() {
    return safe(function () { return !!(window.matchMedia && window.matchMedia(REDUCED_Q).matches); }, false);
  }
  function log(kind, data) {
    var e = { t: Math.round(now()), k: kind };
    if (data) for (var k in data) if (Object.prototype.hasOwnProperty.call(data, k)) e[k] = data[k];
    STATE.log.push(e);
    if (STATE.log.length > 240) STATE.log.shift();
  }
  function lifeOf(type) {
    var r = reducedMotion();
    if (type === 'set') return r ? REDUCED_LIVES.set : LIVES.set;
    return r ? REDUCED_LIVES.cutin : LIVES.cutin;
  }
  function gapNow() { return reducedMotion() ? REDUCED_GAP : GAP; }

  // ============================================================================ 1. Odometer
  function fmtNum(n, comma) {
    var s = String(Math.round(Number(n) || 0));
    if (!comma) return s;
    return s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  var NUM_RE = /\d[\d,]*\d|\d/g;
  function parseNums(text) {
    var nums = [], commas = [], m;
    NUM_RE.lastIndex = 0;
    while ((m = NUM_RE.exec(text))) {
      nums.push(parseInt(m[0].replace(/,/g, ''), 10));
      commas.push(m[0].indexOf(',') >= 0);
    }
    return { nums: nums, commas: commas };
  }
  function templateOf(text) { return text.replace(NUM_RE, '\u00A7'); }
  function buildText(template, nums, commas) {
    var parts = template.split('\u00A7'), out = parts[0];
    for (var i = 1; i < parts.length; i++) {
      out += fmtNum(nums[i - 1], commas && commas[i - 1]) + parts[i];
    }
    return out;
  }
  function sameNums(a, b) {
    if (!a || !b || a.length !== b.length) return false;
    for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
    return true;
  }

  var ODO = [
    { key: 'human', sel: '.scene--game .player-status strong', dur: 460 },
    { key: 'opp', sel: '.scene--game .score-badge strong', dur: 460 },
    { key: 'wallet', sel: '.scene--game .game-wallet b, .scene--game .result-wallet b', dur: 640, shared: true },
    { key: 'pbase', sel: '.scene--game .preview-pill__base', dur: 380, shared: true },
    { key: 'pfinal', sel: '.scene--game .preview-pill__final', dur: 480 },
    { key: 'go', sel: '.scene--game .go-count', dur: 360, shared: true },
    { key: 'dscore', sel: '.scene--game .decision-score strong', dur: 380 },
    { key: 'dhead', sel: '.scene--game .decision-preview__head strong', dur: 420, shared: true }
  ];

  function odoCollect() {
    var slots = {};
    for (var i = 0; i < ODO.length; i++) {
      var spec = ODO[i];
      var els = ROOT.querySelectorAll(spec.sel);
      for (var j = 0; j < els.length; j++) {
        var el = els[j];
        if (el.classList && !el.classList.contains('v21-odo')) el.classList.add('v21-odo');
        var w = document.createTreeWalker(el, 4, null, false), n;
        while ((n = w.nextNode())) {
          var t = n.nodeValue || '';
          if (!/\d/.test(t)) continue;
          var tpl = templateOf(t);
          var id = spec.shared ? spec.key : spec.key + '|' + tpl;
          var cn = parseNums(t);
          if (!cn.nums.length) continue;
          if (!slots[id]) slots[id] = { id: id, spec: spec, nodes: [], text: t, nums: cn.nums, commas: cn.commas };
          slots[id].nodes.push({ node: n, tpl: tpl, commas: cn.commas });
        }
      }
    }
    return slots;
  }

  /* 숫자 롤 한 패스 — 바뀐 값이 있으면 롤을 시작하고, 진행 중인 롤 값을 모든 노드에 쓴다. 반환값: 아직 굴리는 중인가 */
  function odoPass() {
    var scene = ROOT.querySelector('.scene--game');
    if (!scene) {
      if (STATE.uuid !== null) { resetOdo(); }
      return false;
    }
    var uuid = scene.getAttribute('data-game-uuid') || '';
    if (uuid !== STATE.uuid) {
      STATE.uuid = uuid;
      STATE.last = {}; STATE.shown = {}; STATE.written = {}; STATE.targetText = {}; STATE.rolls = {};
    }
    var t = now();
    var slots = odoCollect();
    var rolling = false;
    for (var id in slots) {
      if (!Object.prototype.hasOwnProperty.call(slots, id)) continue;
      var s = slots[id];
      var roll = STATE.rolls[id];
      var fresh = STATE.written[id] !== s.text;
      if (fresh) {
        var known = STATE.last[id];
        if (!known) {
          STATE.last[id] = s.nums.slice(); STATE.shown[id] = s.nums.slice();
          STATE.targetText[id] = s.text; STATE.written[id] = s.text;
        } else if (!sameNums(s.nums, known)) {
          var from = (STATE.shown[id] || known).slice();
          STATE.last[id] = s.nums.slice(); STATE.targetText[id] = s.text;
          if (reducedMotion() || sameNums(from, s.nums)) {
            STATE.shown[id] = s.nums.slice(); delete STATE.rolls[id];
            STATE.written[id] = s.text;
            STATS.odoSkips++;
          } else {
            STATE.rolls[id] = { id: id, from: from, to: s.nums.slice(), start: t, dur: s.spec.dur };
            STATS.odoRolls++;
            log('odo', { id: id, from: from, to: s.nums.slice(), dur: s.spec.dur });
          }
        } else {
          STATE.targetText[id] = s.text; STATE.written[id] = s.text;
        }
      }
      roll = STATE.rolls[id];
      if (!roll) continue;
      var p = (t - roll.start) / roll.dur;
      if (p < 0) p = 0;
      if (p > 1) p = 1;
      var e = 1 - Math.pow(1 - p, 3);
      var disp = [];
      for (var k = 0; k < roll.to.length; k++) disp.push(Math.round(roll.from[k] + (roll.to[k] - roll.from[k]) * e));
      for (var x = 0; x < s.nodes.length; x++) {
        var nd = s.nodes[x];
        var txt = buildText(nd.tpl, disp, nd.commas);
        if (nd.node.nodeValue !== txt) nd.node.nodeValue = txt;
      }
      STATE.shown[id] = disp;
      STATE.written[id] = buildText(s.nodes[0].tpl, disp, s.nodes[0].commas);
      if (p >= 1) {
        STATE.shown[id] = roll.to.slice();
        STATE.written[id] = STATE.targetText[id];
        delete STATE.rolls[id];
        STATS.odoDone++;
      } else {
        STATS.odoFrames++;
        rolling = true;
      }
    }
    return rolling;
  }
  function resetOdo() {
    STATE.uuid = null; STATE.last = {}; STATE.shown = {}; STATE.written = {}; STATE.targetText = {}; STATE.rolls = {};
  }
  function hasRolls() {
    for (var k in STATE.rolls) if (Object.prototype.hasOwnProperty.call(STATE.rolls, k)) return true;
    return false;
  }

  // ============================================================================ 2. 팝업 큐 (현판 + 족보 완성 알림)
  function normTxt(el) {
    return String((el && el.textContent) || '').replace(/\s+/g, ' ').trim();
  }
  function bannerText(el) {
    var t = el.querySelector ? el.querySelector('.cutin-banner__text') : null;
    return normTxt(t || el);
  }
  function isGoBanner(el) {
    if (!el || !el.classList) return false;
    var cd = (el.dataset && el.dataset.cutin) || '';
    return cd === 'go' || cd === 'go-high' || el.classList.contains('cutin-banner--go') || el.classList.contains('cutin-banner--go-high');
  }
  function classifyBanner(el) {
    if (!el || el.nodeType !== 1 || !el.classList || !el.classList.contains('cutin-banner')) return null;
    if (el.dataset && el.dataset.v21Own === '1') return null;
    if (!el.dataset || !el.dataset.cutin) return null;              // 계측용 표식(자식 없는 .cutin-banner)은 무시
    if (!el.querySelector || !el.querySelector('.cutin-banner__text')) return null;
    return 'cutin';
  }
  function classifySet(el) {
    if (!el || el.nodeType !== 1 || !el.classList || !el.classList.contains('score-set')) return null;
    if (el.dataset && el.dataset.v21Own === '1') return null;
    return 'set';
  }

  function liveCount(sel) {
    var els = document.querySelectorAll(sel), n = 0;
    for (var i = 0; i < els.length; i++) {
      if (els[i].dataset && els[i].dataset.v21Parked === '1') continue;
      var r = els[i].getBoundingClientRect();
      if (r.width > 2 && r.height > 2) n++;
    }
    return n;
  }
  function auditLive() {
    var c = liveCount('.cutin-banner');
    var s = liveCount('.score-set');
    if (c > STATS.maxLiveCutin) STATS.maxLiveCutin = c;
    if (s > STATS.maxLiveSet) STATS.maxLiveSet = s;
    if (c > 1 || s > 1) { STATS.overlapViolations++; log('overlap', { cutin: c, set: s }); }
  }

  function normalizeActive(t) {
    var a = STATE.active;
    if (!a) return null;
    if (t - a.startedAt >= a.life) { endActive(t, 'life'); return null; }
    if (!a.el || !a.el.isConnected) { endActive(t, 'gone'); return null; }
    return a;
  }

  function endActive(t, why) {
    var a = STATE.active;
    if (!a) return;
    STATE.active = null;
    if (a.own && a.el && a.el.parentNode) safe(function () { a.el.parentNode.removeChild(a.el); });
    if (why === 'gone' && t - a.startedAt < a.life - 60) STATS.endedEarly++;
    log('popup-end', { type: a.type, txt: a.txt || '', why: why, lived: Math.round(t - a.startedAt) });
    if (STATE.queue.length) {
      if (pumpTimer) { clearTimeout(pumpTimer); pumpTimer = 0; pumpAt = 0; }
      schedulePump(gapNow());
    }
  }

  var pumpTimer = 0, pumpAt = 0;
  function schedulePump(delay) {
    var when = now() + Math.max(0, delay);
    if (pumpTimer && pumpAt <= when) return;
    if (pumpTimer) clearTimeout(pumpTimer);
    pumpAt = when;
    pumpTimer = setTimeout(function () { pumpTimer = 0; pumpAt = 0; safe(pumpRun); }, Math.max(0, delay));
    kick();
  }

  function pumpRun() {
    var t = now();
    if (STATE.active) {
      if (normalizeActive(t)) return;              // 아직 보이는 중
      if (STATE.queue.length) schedulePump(gapNow()); // 방금 끝났으면 간격을 두고 다음
      return;
    }
    if (!STATE.queue.length) return;
    var item = STATE.queue.shift();
    showQueued(item, t);
  }

  function startActive(el, type, t) {
    STATE.active = {
      el: el, type: type, startedAt: t, life: lifeOf(type),
      own: !!(el.dataset && el.dataset.v21Own === '1'),
      v7: !!(el.classList && el.classList.contains('v7-go-cutin')),
      txt: type === 'cutin' ? bannerText(el) : normTxt(el)
    };
    log('popup-show', { type: type, txt: STATE.active.txt, queued: 0, v7: STATE.active.v7 });
    schedulePump(STATE.active.life + 8);
  }

  function park(el, type, t) {
    if (STATE.queue.length >= QUEUE_MAX) { STATS.dropped++; log('popup-drop', { type: type, txt: type === 'cutin' ? bannerText(el) : normTxt(el) }); if (el.parentNode) el.parentNode.removeChild(el); return; }
    var item = { node: el, type: type, at: t, v7: !!(el.classList && el.classList.contains('v7-go-cutin')), txt: type === 'cutin' ? bannerText(el) : normTxt(el) };
    if (el.parentNode) el.parentNode.removeChild(el);
    el.dataset.v21Parked = '1';
    STATE.queue.push(item);
    STATS.queued++;
    log('popup-queue', { type: type, txt: item.txt, depth: STATE.queue.length });
  }

  /* 앞의 현판이 새 현판 때문에 조기에 지워졌을 때 — 남은 시간만큼 정적으로 이어 보여 줄 복제본 */
  function rescueActive(a, t) {
    if (!a || !a.el || (a.el.dataset && a.el.dataset.v21Own === '1')) return;
    var clone = a.el.cloneNode(true);
    clone.classList.add('v21-rescued');
    clone.setAttribute('data-v21-own', '1');
    clone.dataset.v21Rescue = '1';
    delete clone.dataset.v21Parked;
    document.body.appendChild(clone);
    a.el = clone;
    a.own = true;
    STATS.rescued++;
    log('popup-rescue', { type: a.type, txt: a.txt });
  }

  function dropQueuedAppGo(keepText) {
    for (var i = STATE.queue.length - 1; i >= 0; i--) {
      var it = STATE.queue[i];
      if (it.type === 'cutin' && !it.v7 && isGoBanner(it.node) && (!keepText || it.txt === keepText)) {
        STATE.queue.splice(i, 1);
        STATS.dropped++;
        log('popup-drop', { type: it.type, txt: it.txt, why: 'app-go-superseded' });
      }
    }
  }

  function displayHostFor(type, v7) {
    if (type === 'cutin' && !v7) {
      var sc = ROOT.querySelector('.scene--game');
      if (sc) return ROOT;
    }
    return document.body;
  }

  function placeSet(clone) {
    var human = clone.classList.contains('score-set--human');
    var anchor = ROOT.querySelector(human ? '.scene--game .player-status' : '.scene--game .opponent-hud');
    if (!anchor) return false;
    var r = anchor.getBoundingClientRect();
    var vw = window.innerWidth;
    var left = Math.max(100, Math.min(vw - 100, r.left + r.width / 2));
    var top = human ? r.top - 34 : r.bottom + 22;
    clone.style.left = left + 'px';
    clone.style.top = top + 'px';
    return true;
  }

  function showQueued(item, t) {
    if (item.type === 'set') {
      if (!ROOT.querySelector('.scene--game')) { STATS.dropped++; return; }
      var sc = item.node.cloneNode(true);
      sc.setAttribute('data-v21-own', '1');
      sc.removeAttribute('data-v21-parked');
      if (!placeSet(sc)) { STATS.dropped++; return; }
      ROOT.appendChild(sc);
      STATS.shownQueued++;
      STATE.active = { el: sc, type: 'set', startedAt: t, life: lifeOf('set'), own: true, v7: false, txt: item.txt };
      log('popup-show', { type: 'set', txt: item.txt, queued: 1 });
      schedulePump(STATE.active.life + 8);
      return;
    }
    var clone = item.node.cloneNode(true);
    clone.setAttribute('data-v21-own', '1');
    clone.removeAttribute('data-v21-parked');
    clone.removeAttribute('data-v8cut');
    clone.removeAttribute('data-v5fx');
    if (reducedMotion()) clone.classList.add('cutin-banner--reduced');
    var host = displayHostFor('cutin', item.v7);
    host.appendChild(clone);
    STATS.shownQueued++;
    STATE.active = { el: clone, type: 'cutin', startedAt: t, life: lifeOf('cutin'), own: true, v7: item.v7, txt: item.txt };
    log('popup-show', { type: 'cutin', txt: item.txt, queued: 1, v7: item.v7 });
    schedulePump(STATE.active.life + 8);
  }

  /* 한 변이 묶음 처리: 지워진 것 먼저 보고, 새로 붙은 것을 본다 */
  function ingest(added, removed) {
    var t = now();
    var a0 = STATE.active;

    // 1) 활성 팝업이 이번 묶음에서 조기에 지워졌는가 (정규화 전에 판정 — normalizeActive 가 'gone'으로 끝내 버리면 복제 구제를 못 한다)
    var activeRemoved = false;
    if (a0 && removed.length) {
      for (var i = 0; i < removed.length; i++) if (removed[i] === a0.el) { activeRemoved = true; break; }
    }
    if (activeRemoved && t - a0.startedAt >= a0.life) { endActive(t, 'life'); activeRemoved = false; }
    if (!activeRemoved) normalizeActive(t);

    // 2) 새로 붙은 팝업 (DOM 순서대로)
    var banners = [], sets = [];
    for (var j = 0; j < added.length; j++) {
      var typ = classifyBanner(added[j]);
      if (typ) { banners.push(added[j]); continue; }
      if (classifySet(added[j])) sets.push(added[j]);
    }

    // 결과 모달이 떠 있으면 대기 중인 팝업은 버린다 (판 종료 후 옛 현판이 흐르지 않게)
    if (ROOT.querySelector('.modal-shade--result') && STATE.queue.length) {
      STATS.dropped += STATE.queue.length;
      log('popup-clear', { n: STATE.queue.length, why: 'result' });
      STATE.queue = [];
    }

    var addedAll = banners.concat(sets);
    if (!addedAll.length) {
      if (activeRemoved) endActive(t, 'gone');
      safe(auditLive);
      return;
    }

    for (var k = 0; k < addedAll.length; k++) {
      var el = addedAll[k];
      var type = classifyBanner(el) ? 'cutin' : 'set';
      var v7 = type === 'cutin' && el.classList.contains('v7-go-cutin');

      if (activeRemoved && STATE.active) {
        // 이번 묶음에서 앞 현판이 지워지고 새 현판이 왔다 -> 교체(같은 문구의 앱 고 -> v7 고)이거나, 조기 교체 -> 복제로 남은 시간만큼 잇고 새 것은 큐로
        activeRemoved = false;
        var a = STATE.active;
        if (type === 'cutin' && v7 && !a.v7 && a.type === 'cutin' && isGoBanner(a.el) && bannerText(el) === a.txt) {
          if (a.own && a.el && a.el.parentNode) safe(function () { a.el.parentNode.removeChild(a.el); });
          STATE.active = null;
          STATS.replacedGo++;
          log('popup-replace', { txt: a.txt });
          dropQueuedAppGo(bannerText(el));
          startActive(el, 'cutin', t);
          continue;
        }
        if (type === 'cutin' && v7) dropQueuedAppGo(bannerText(el));
        rescueActive(a, t);
        park(el, type, t);
        continue;
      }

      var a2 = normalizeActive(t);
      if (!a2) { startActive(el, type, t); continue; }
      if (type === 'cutin' && v7 && !a2.v7 && a2.type === 'cutin' && isGoBanner(a2.el) && bannerText(el) === a2.txt) {
        if (a2.own && a2.el && a2.el.parentNode) safe(function () { a2.el.parentNode.removeChild(a2.el); });
        STATE.active = null;
        STATS.replacedGo++;
        log('popup-replace', { txt: a2.txt });
        dropQueuedAppGo(bannerText(el));
        startActive(el, 'cutin', t);
        continue;
      }
      if (type === 'cutin' && v7) dropQueuedAppGo(bannerText(el));
      park(el, type, t);
    }
    safe(auditLive);
  }

  function ingestRecords(records, fromBody) {
    var added = [], removed = [];
    for (var i = 0; i < records.length; i++) {
      var m = records[i];
      if (!m || m.type !== 'childList') continue;
      var an = m.addedNodes || [], rn = m.removedNodes || [];
      var j;
      for (j = 0; j < an.length; j++) if (an[j] && an[j].nodeType === 1) added.push(an[j]);
      for (j = 0; j < rn.length; j++) if (rn[j] && rn[j].nodeType === 1) removed.push(rn[j]);
    }
    if (!added.length && !removed.length) return;
    safe(function () { ingest(added, removed); });
    if (added.length) {
      // 패 낼 때·먹을 때 작은 손맛
      for (var k = 0; k < added.length; k++) {
        var nd = added[k];
        if (nd.classList && nd.classList.contains('turn-impact')) safe(function () { onImpact(nd); });
      }
      kick();
    }
  }

  // ============================================================================ 4. 작은 타격 손맛 (히트 플래시·스파크)
  var FX = null;
  function fxLayer() {
    if (FX && FX.isConnected) return FX;
    FX = document.getElementById('v21-fx');
    if (!FX) {
      FX = document.createElement('div');
      FX.id = 'v21-fx';
      FX.setAttribute('aria-hidden', 'true');
      FX.setAttribute('data-v21-layer', '1');
      document.body.appendChild(FX);
    }
    return FX;
  }
  function dropNode(node) {
    if (!node || !node.parentNode) return false;
    node.parentNode.removeChild(node);
    return true;
  }
  function onImpact(el) {
    if (!el || el.__v21hit) return;
    el.__v21hit = true;
    var kind = 'land';
    var cls = String(el.className || '');
    var m = cls.match(/turn-impact--([a-z-]+)/);
    if (m) kind = m[1];
    var x = parseFloat(el.style.left), y = parseFloat(el.style.top);
    if (!isFinite(x) || !isFinite(y)) {
      var r = el.getBoundingClientRect();
      x = r.left + r.width / 2; y = r.top + r.height / 2;
    }
    spawnHit(x, y, kind);
  }
  function spawnHit(x, y, kind) {
    if (reducedMotion()) return;
    if (!isFinite(x) || !isFinite(y) || x <= 0 || y <= 0) return;
    var big = kind === 'bomb' || kind === 'sweep' || kind === 'ttadak' || kind === 'jjok' || kind === 'bright' || kind === 'double';
    var n = big ? 6 : 4;
    var host = document.createElement('div');
    host.className = 'v21-hit' + (big ? ' v21-hit--big' : '');
    host.setAttribute('data-v21-kind', kind);
    host.style.left = Math.round(x) + 'px';
    host.style.top = Math.round(y) + 'px';
    var flash = document.createElement('i'); flash.className = 'v21-hit__flash'; host.appendChild(flash);
    var ring = document.createElement('i'); ring.className = 'v21-hit__ring'; host.appendChild(ring);
    for (var i = 0; i < n; i++) {
      var sp = document.createElement('i'); sp.className = 'v21-hit__spark';
      var ang = (Math.PI * 2) * (i / n) + 0.42;
      var dist = big ? 26 : 17;
      sp.style.setProperty('--v21-dx', Math.round(Math.cos(ang) * dist) + 'px');
      sp.style.setProperty('--v21-dy', Math.round(Math.sin(ang) * dist * 0.82) + 'px');
      sp.style.setProperty('--v21-delay', (i * 12) + 'ms');
      host.appendChild(sp);
    }
    fxLayer().appendChild(host);
    host.__v21expire = now() + HIT_MS + 80;
    STATS.hits++; STATS.sparks += n;
    STATE.hitEvents.push({ t: Math.round(now()), x: Math.round(x), y: Math.round(y), kind: kind, sparks: n });
    if (STATE.hitEvents.length > 40) STATE.hitEvents.shift();
    setTimeout(function () { dropNode(host); }, HIT_MS + 40);
  }
  function sweepLeftovers() {
    if (FX && FX.isConnected) {
      var t = now(), kids = [].slice.call(FX.children);
      for (var i = 0; i < kids.length; i++) {
        var k = kids[i];
        if (k.__v21expire && t > k.__v21expire + 200) { if (dropNode(k)) STATS.leftoverSweeps++; }
      }
    }
  }

  // ============================================================================ 5. 결과 화면 승패 연출 정리
  function syncResult() {
    var box = ROOT.querySelector('.scene--game .result-box');
    if (!box) { if (STATE.box) STATE.box = null; return; }
    if (box === STATE.box && box.getAttribute('data-v21-outcome')) return;
    STATE.box = box;
    var out = 'none';
    if (box.classList.contains('result-box--win')) out = 'win';
    else if (box.classList.contains('result-box--lose')) out = 'lose';
    else if (box.classList.contains('result-box--draw')) out = 'draw';
    box.setAttribute('data-v21-outcome', out);
    if (out !== 'none') {
      STATE.outcome = out;
      STATS.resultOutcomes++;
      log('result', { outcome: out });
    }
  }

  // ============================================================================ 3. 버튼 눌림 텐션 0.96
  function pressTarget(node) {
    if (!node || !node.closest) return null;
    var el = node.closest('button, [role="button"], a.btn');
    if (!el) return null;
    if (el.disabled) return null;
    if (el.classList && el.classList.contains('hwatu')) return null;   // 손패 화투패는 기존 리프트 유지
    if (el.closest && el.closest('.hwatu')) return null;
    return el;
  }
  function onDown(ev) {
    var el = pressTarget(ev.target);
    if (!el) return;
    if (STATE.pressEl && STATE.pressEl !== el && STATE.pressEl.classList) STATE.pressEl.classList.remove('v21-press');
    el.classList.add('v21-press');
    STATE.pressEl = el;
    STATE.pressAt = now();
    STATS.presses++;
    log('press', { action: el.getAttribute('data-action') || '', cls: String(el.className || '').slice(0, 56) });
  }
  function onUp() {
    var el = STATE.pressEl;
    if (!el) return;
    STATE.pressEl = null;
    var wait = Math.max(0, 80 - (now() - STATE.pressAt));
    setTimeout(function () {
      if (el && el.classList) el.classList.remove('v21-press');
      if (STATE.pressEl === el) STATE.pressEl = null;
    }, wait);
  }
  document.addEventListener('pointerdown', function (ev) { safe(function () { onDown(ev); }); }, true);
  document.addEventListener('pointerup', function () { safe(onUp); }, true);
  document.addEventListener('pointercancel', function () { safe(onUp); }, true);

  // ============================================================================ 공용 rAF 티커
  var rafId = 0;
  function kick() {
    if (rafId) return;
    rafId = requestAnimationFrame(tick);
  }
  function tick() {
    rafId = 0;
    var busy = false;
    safe(function () { if (odoPass()) busy = true; });
    safe(function () { syncResult(); });
    safe(function () {
      var t = now();
      var a = normalizeActive(t);
      if (a) busy = true;
      if (!a && STATE.queue.length) { if (!pumpTimer) schedulePump(gapNow()); busy = true; }
    });
    safe(sweepLeftovers);
    if (busy) kick();
  }

  // v18 공유 디스패처 구독 (새 MutationObserver 0개)
  window.__tomongiObs.subscribeRootChild(function (records) { ingestRecords(records, false); });
  window.__tomongiObs.subscribeBodyAdd(function (records) { ingestRecords(records, true); });

  window.addEventListener('resize', function () { safe(auditLive); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) kick(); });
  if (document.fonts && document.fonts.ready && document.fonts.ready.then) {
    safe(function () { document.fonts.ready.then(function () { kick(); }); });
  }
  safe(function () { fxLayer(); });
  kick();
  setTimeout(kick, 120);
  setTimeout(kick, 500);
})();
