/* 토몽이맞고 v14 — 찰진 패치기 물리(포물선 아크 + 미세 회전 착지 + 벚꽃잎/금가루 스파크 버스트 + 짝 바운스)
   · 상대 캐릭터 실시간 말풍선 리액션 (쪽·쓸·폭탄·흔들기·1/2/3고·상대 턴·스톱, 캐릭터별 대사 변주)

   - 판 로직·점수·저장값은 건드리지 않는다. localStorage 는 읽기만 하고(저장 호출을 가로채 변화만 감지),
     새 화면 요소는 #v14-fx 오버레이(aria 포함)에만 만들고 애니메이션이 끝나면 전부 회수한다.
   - 속도 배율(localStorage 'tomongi-matgo-v10-speed' 1×/1.5×)을 매 연출마다 다시 읽어
     스파크 버스트·바운스·텀블 지속시간을 자동 연동한다. (벡터 svg 태그 0 · 유니코드 임시 아이콘 0) */
(function () {
  'use strict';
  if (window.__tomongiV14) return;
  window.__tomongiV14 = true;

  var ROOT = document.getElementById('app');
  if (!ROOT) return;

  var SAVE_KEY = 'gomfox-flower-matgo-v01';
  var SPEED_KEY = 'tomongi-matgo-v10-speed';
  var BUBBLE_MS = 1600;

  var STATS = window.__v14Stats = {
    collectFlights: 0, collectBursts: 0, landBounces: 0, pairBounces: 0,
    bursts: 0, particles: 0, cleaned: 0, leftoverSweeps: 0,
    bubbles: 0, bubbleByEvent: {}, bubbleRemoved: 0, fitShrinks: 0,
    stateEvents: 0, ignoredEvents: 0, impacts: 0,
    lastBurstDur: 0, lastBounceDur: 0, lastSpeed: 1, lastBubbleDur: BUBBLE_MS
  };
  var STATE = window.__v14State = {
    prevGame: null, lastCap: null, lastCapAt: 0,
    bubbleEvent: null, bubbleText: null, bubbleAnimal: null, bubbleShownAt: 0, bubbleExpiresAt: 0,
    queue: null, lastReaction: null, lastReactionAt: 0, lastKeyAt: 0,
    activeBursts: 0, events: []
  };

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
  function readSave() {
    return safe(function () {
      var raw = localStorage.getItem(SAVE_KEY);
      return raw ? JSON.parse(raw) : null;
    }, null);
  }

  // ================================================================ FX 오버레이 레이어
  var FX = null;
  function layer() {
    if (FX && FX.isConnected) return FX;
    FX = document.getElementById('v14-fx');
    if (!FX) {
      FX = document.createElement('div');
      FX.id = 'v14-fx';
      FX.setAttribute('data-v14-layer', '1');
      document.body.appendChild(FX);
    }
    return FX;
  }

  // ================================================================ 스파크 버스트 (벚꽃잎 + 금가루)
  function burst(x, y, opt) {
    if (reducedMotion()) return null;
    opt = opt || {};
    var petals = opt.petals == null ? 5 : opt.petals;
    var sparks = opt.sparks == null ? 4 : opt.sparks;
    var total = petals + sparks;
    if (!total) return null;
    var dur = sc(opt.duration || 560);
    var host = document.createElement('div');
    host.className = 'v14-burst';
    host.setAttribute('aria-hidden', 'true');
    host.style.left = Math.round(x) + 'px';
    host.style.top = Math.round(y) + 'px';
    host.setAttribute('data-v14-dur', String(dur));
    var seed = (Date.now() % 1000) / 1000;
    var html = '';
    for (var i = 0; i < total; i++) {
      var isPetal = i < petals;
      var ang = (Math.PI * 2) * (i / total) + (seed - 0.5) * 0.9 + (isPetal ? 0.35 : -0.2);
      var dist = isPetal ? (17 + ((i * 7 + seed * 13) % 17)) : (13 + ((i * 5 + seed * 11) % 16));
      var dx = Math.round(Math.cos(ang) * dist);
      var dy = Math.round(Math.sin(ang) * dist * 0.82 - (isPetal ? 5 : 2));
      var rot = Math.round((((i * 53 + seed * 70) % 220) - 110));
      var delay = Math.round(((i * 11 + seed * 17) % 40));
      var size = isPetal ? (8 + (i % 3) * 2) : (6 + (i % 2) * 2);
      var h = isPetal ? Math.round(size * 1.38) : size;
      html += '<i class="' + (isPetal ? 'v14-petal' : 'v14-spark') + '" style="--v14-dx:' + dx + 'px;--v14-dy:' + dy + 'px;--v14-rot:' + rot + 'deg;--v14-delay:' + delay + 'ms;--v14-dur:' + dur + 'ms;width:' + size + 'px;height:' + h + 'px"></i>';
    }
    host.innerHTML = html;
    layer().appendChild(host);
    STATE.activeBursts += 1;
    stat('bursts'); stat('particles', total);
    host.__v14expire = Date.now() + dur + 140;
    STATS.lastBurstDur = dur;
    STATS.lastSpeed = readSpeed();
    setTimeout(function () { dropNode(host); }, dur + 120);
    return host;
  }

  function dropNode(node) {
    if (!node) return false;
    if (!node.parentNode) { if (node.__v14counted) return false; return false; }
    node.parentNode.removeChild(node);
    node.__v14counted = true;
    STATE.activeBursts = Math.max(0, STATE.activeBursts - 1);
    stat('cleaned');
    return true;
  }

  // 잔류 DOM 0 보증 — 만료 시각이 지난 버스트는 주기적으로 회수
  function sweepLeftovers() {
    var fx = document.getElementById('v14-fx');
    if (!fx) return;
    var now = Date.now();
    var kids = [].slice.call(fx.children);
    for (var i = 0; i < kids.length; i++) {
      var k = kids[i];
      if (k.classList && k.classList.contains('v14-burst') && k.__v14expire && now > k.__v14expire + 300) {
        dropNode(k);
        stat('leftoverSweeps');
      }
    }
  }

  // ================================================================ 착지 바운스 (카드/비행 패)
  function bounce(el, strong) {
    if (!el || typeof el.animate !== 'function' || reducedMotion()) return false;
    var d = sc(strong ? 300 : 220);
    STATS.lastBounceDur = d;
    STATS.lastSpeed = readSpeed();
    el.setAttribute('data-v14-bounce', strong ? 'pair' : 'land');
    try {
      el.animate([
        { translate: '0 0', scale: '1' },
        { translate: '0 -6px', scale: strong ? '1.06' : '1.03', offset: 0.4 },
        { translate: '0 1px', scale: '0.984', offset: 0.68 },
        { translate: '0 -1.5px', scale: '1.012', offset: 0.85 },
        { translate: '0 0', scale: '1' }
      ], { duration: d, easing: 'cubic-bezier(.22,.75,.3,1)' });
      return true;
    } catch (e) { return false; }
  }

  // ================================================================ 패치기 비행 연출 (turn-flight 관찰)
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
    if (!el || el.__v14flight) return;
    el.__v14flight = true;
    var isDraw = el.classList.contains('turn-flight--draw');
    var isCollect = el.classList.contains('turn-flight--collect');
    if (isDraw) return; // 더미 뒤집기(뒷면)는 바닥/트레이 이동이 아니다
    var tm = flightTiming(el);
    var dur = tm ? tm.dur : (isCollect ? 350 : 320);
    var delay = tm ? tm.delay : 0;
    var endAt = Math.max(0, delay + dur);

    if (isCollect) {
      stat('collectFlights');
      el.classList.add('v14-fly');
      el.style.setProperty('--v14-fdur', Math.round(dur) + 'ms');
      // 착지 직전에 현재 위치(=트레이 도착점)를 읽어 스파크 버스트
      setTimeout(function () {
        if (!el.isConnected) return;
        var r = safe(function () { return el.getBoundingClientRect(); }, null);
        if (!r) return;
        var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        stat('collectBursts');
        burst(cx, cy, { petals: 5, sparks: 4, duration: 600 });
      }, Math.max(0, endAt - 34));
      return;
    }

    // 손패/더미에서 바닥으로 착지하는 비행: 착지 직전 바닥에 짝이 있는지 샘플링
    var sample = null;
    setTimeout(function () {
      if (!el.isConnected) return;
      var r = safe(function () { return el.getBoundingClientRect(); }, null);
      if (!r) return;
      var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      sample = { cx: cx, cy: cy, pair: false };
      safe(function () {
        var els = document.elementsFromPoint(cx, cy);
        for (var i = 0; i < els.length; i++) {
          var n = els[i];
          if (n === el || el.contains(n)) continue;
          if (n.classList && n.classList.contains('hwatu') && n.closest('.floor-area')) { sample.pair = true; break; }
        }
      });
    }, Math.max(0, endAt - 30));

    setTimeout(function () {
      if (!sample) return;
      var strong = !!sample.pair;
      if (bounce(el, strong)) stat(strong ? 'pairBounces' : 'landBounces');
      if (strong) burst(sample.cx, sample.cy, { petals: 4, sparks: 3, duration: 520 });
      else burst(sample.cx, sample.cy, { petals: 2, sparks: 1, duration: 420 });
    }, endAt);
  }

  // ================================================================ 상대 캐릭터 말풍선 리액션
  var LINES = window.__v14Lines = {
    jjok_human: {
      bear: ['헉, 쪽?!', '어머, 쪽이네.'],
      fox: ['쪽이라니!', '쳇, 한 장만!'],
      cat: ['흠, 쪽인가.', '제법인데?'],
      redpanda: ['헉! 쪽이다!', '으앙, 쪽?!']
    },
    jjok_opp: {
      bear: ['어머나, 쪽!', '쪽이 났다!'],
      fox: ['쪽! 봤지?', '어머나, 쪽!'],
      cat: ['흠, 쪽이네.', '쪽, 가져간다.'],
      redpanda: ['쪽! 대박!', '어머나, 쪽!']
    },
    sweep_human: {
      bear: ['헉, 쓸었다!', '바닥이 텅텅!'],
      fox: ['쳇, 쓸었어?', '다 가져가네!'],
      cat: ['흠, 쓸었군.', '제법이잖아?'],
      redpanda: ['헉! 다 가져갔어!', '으악, 싹쓸이!']
    },
    sweep_opp: {
      bear: ['다 가져왔어~', '바닥 정리 끝!'],
      fox: ['싹쓸이야!', '다 내꺼야!'],
      cat: ['싹쓸이 끝.', '바닥은 내 거다.'],
      redpanda: ['싹쓸이 대박!', '다 쓸었다!']
    },
    bomb_human: {
      bear: ['헉, 폭탄?!', '어머나, 폭탄!'],
      fox: ['헉, 폭탄?!', '이런 폭탄을!'],
      cat: ['폭탄이라니.', '흠, 폭탄이야?'],
      redpanda: ['헉, 폭탄?!', '으악, 폭탄이다!']
    },
    bomb_opp: {
      bear: ['폭탄 받아!', '모두 가져와!'],
      fox: ['폭탄 받아라!', '한 방에 모아!'],
      cat: ['폭탄, 받아라.', '한 번에 모은다.'],
      redpanda: ['폭탄이야!', '다 내꺼야!']
    },
    shake_human: {
      bear: ['흔들기래!', '어머나, 흔들기?'],
      fox: ['오, 흔들기?', '흔들어 볼까?'],
      cat: ['흔들기라니.', '흠, 흔들기?'],
      redpanda: ['우와, 흔들기!', '어머나 흔들기!']
    },
    shake_opp: {
      bear: ['흔들어 볼까~', '흔들기!'],
      fox: ['흔들어 볼까?', '흔들기!'],
      cat: ['흔들어 주지.', '흔들기다.'],
      redpanda: ['흔들어 볼래!', '흔들기!']
    },
    go_human: {
      bear: ['오, {n}고야?', '{n}고라니…'],
      fox: ['오, {n}고?', '{n}고 무서워…'],
      cat: ['{n}고라…', '흠, {n}고?'],
      redpanda: ['오오, {n}고!', '{n}고 대박!']
    },
    go_human_big: {
      bear: ['{n}고? 미쳤어!', '{n}고라니…'],
      fox: ['{n}고 무서워…', '으악, {n}고!'],
      cat: ['{n}고? 흠.', '{n}고라…'],
      redpanda: ['{n}고 대박!', '{n}고? 미쳤어!']
    },
    go_opp: {
      bear: ['나 {n}고!', '한 번 더!'],
      fox: ['나 {n}고 할래!', '한 번 더!'],
      cat: ['{n}고 한다.', '한 번 더.'],
      redpanda: ['{n}고 갈게!', '한 번 더!']
    },
    turn_opp: {
      bear: ['내 차례야~', '어떤 패 낼까?'],
      fox: ['이번 판은 내꺼!', '내 차례다!'],
      cat: ['내 차례야.', '이번 판은 내꺼!'],
      redpanda: ['내 차례야!', '이번 판은 내꺼!']
    },
    stop_human: {
      bear: ['스톱? 알겠어!', '좋아, 받아줄게!'],
      fox: ['스톱? 좋지!', '받아줄게!'],
      cat: ['흠, 스톱이야?', '받아주지.'],
      redpanda: ['스톱?! 좋아!', '받아줄게!']
    },
    stop_opp: {
      bear: ['좋아, 정산!', '스톱! 정산하자~'],
      fox: ['스톱! 정산하자~', '내가 이겼지?'],
      cat: ['스톱이다.', '정산하지.'],
      redpanda: ['스톱! 정산!', '스톱이다!']
    },
    ttadak_human: {
      bear: ['헉, 따닥?!', '어머, 따닥!'],
      fox: ['따닥이라니!', '쳇, 한 번에?'],
      cat: ['따닥인가.', '제법인데?'],
      redpanda: ['헉, 따닥?!', '따닥 대박!']
    },
    ttadak_opp: {
      bear: ['따닥! 한 번에!', '따닥이다!'],
      fox: ['따닥! 봤지?', '한 번에 간다!'],
      cat: ['따닥, 끝.', '한 번에 가져간다.'],
      redpanda: ['따닥 대박!', '따닥이야!']
    }
  };

  function currentAnimal(hud) {
    var av = hud && hud.querySelector('.opponent-avatar');
    var cls = av ? String(av.className || '') : '';
    if (/mascot--bear/.test(cls)) return 'bear';
    if (/mascot--fox/.test(cls)) return 'fox';
    if (/mascot--cat/.test(cls)) return 'cat';
    if (/mascot--redpanda/.test(cls)) return 'redpanda';
    return 'fox';
  }

  function linesFor(ev) {
    var key = ev.key;
    if (key === 'go_human' && ev.n >= 4) key = 'go_human_big';
    var set = LINES[key];
    if (!set) return null;
    var hud = ROOT.querySelector('.scene--game .opponent-hud');
    var animal = currentAnimal(hud);
    var arr = set[animal] || set.fox || set.bear;
    if (!arr || !arr.length) return null;
    return { arr: arr, animal: animal, key: key };
  }

  function subtitle(text, n) {
    return String(text).replace(/\{n\}/g, String(n));
  }

  // 말풍선이 설 수 있는 빈 홈(캐릭터 옆) 계산 — 바닥패/속도 버튼과 겹치지 않는 자리
  function bubbleZone() {
    var hud = ROOT.querySelector('.scene--game .opponent-hud');
    if (!hud) return null;
    var hr = hud.getBoundingClientRect();
    if (hr.width < 2 || hr.height < 2) return null;
    var mobile = window.innerWidth <= 650;
    var score = hud.querySelector('.score-badge');
    var hand = hud.querySelector('.opponent-hand');
    var sr = score ? score.getBoundingClientRect() : null;
    var hr2 = hand ? hand.getBoundingClientRect() : null;
    if (mobile) {
      var l = (sr && sr.width > 1 ? sr.right : hr.left + hr.width * 0.55) + 4;
      var rEdge = Math.min(hr.right, hr2 && hr2.width > 1 ? hr2.left : hr.right) - 4;
      var avail = Math.floor(rEdge - l);
      if (avail < 46) { // 좁은 화면 안전 여유: 배지 오른쪽~HUD 오른쪽
        rEdge = hr.right - 4;
        avail = Math.floor(rEdge - l);
      }
      return { mobile: true, left: l, right: rEdge, avail: Math.max(46, avail), top: hr.top, height: hr.height, hud: hr };
    }
    var x0 = (hr2 && hr2.width > 1 ? hr2.right : hr.right) + 10;
    var maxW = Math.min(220, Math.floor(window.innerWidth - 8 - x0));
    if (maxW < 90) {
      x0 = hr.right + 10;
      maxW = Math.min(220, Math.floor(window.innerWidth - 8 - x0));
    }
    return { mobile: false, left: x0, right: x0 + Math.max(60, maxW), avail: Math.max(60, maxW), top: hr.top, height: hr.height, hud: hr };
  }

  var measureEl = null;
  function measureBubble(text, fontSize) {
    var fx = layer();
    if (!measureEl || !measureEl.isConnected) {
      measureEl = document.createElement('span');
      measureEl.className = 'v14-bubble';
      measureEl.setAttribute('aria-hidden', 'true');
      measureEl.style.visibility = 'hidden';
      measureEl.style.left = '-9999px';
      measureEl.style.top = '0px';
      measureEl.style.animation = 'none';
      fx.appendChild(measureEl);
    }
    measureEl.style.fontSize = fontSize ? fontSize + 'px' : '';
    measureEl.textContent = text;
    return measureEl.getBoundingClientRect().width;
  }
  function releaseMeasure() {
    if (measureEl && measureEl.parentNode) measureEl.parentNode.removeChild(measureEl);
    measureEl = null;
  }

  var bubbleEl = null;
  var bubbleTimer = null;
  var lastPick = {};

  function hideBubble(now) {
    if (bubbleTimer) { clearTimeout(bubbleTimer); bubbleTimer = null; }
    if (bubbleRaf) { cancelAnimationFrame(bubbleRaf); bubbleRaf = 0; }
    if (!bubbleEl) return;
    var b = bubbleEl; bubbleEl = null;
    b.classList.add('v14-bubble--out');
    if (now) { if (b.parentNode) b.parentNode.removeChild(b); }
    else setTimeout(function () { if (b.parentNode) b.parentNode.removeChild(b); }, 70);
    stat('bubbleRemoved');
  }

  function placeBubble(b) {
    var z = bubbleZone();
    if (!z) return null;
    var w = b.offsetWidth, h = b.offsetHeight;
    var left, top;
    if (z.mobile) {
      left = z.left;
      if (left + w > z.right) left = Math.max(4, z.right - w);
      if (left < 4) left = 4;
    } else {
      left = z.left;
      if (left + w > window.innerWidth - 6) left = Math.max(4, window.innerWidth - 6 - w);
    }
    top = z.top + (z.height - h) / 2;
    if (top < 2) top = 2;
    var L = Math.round(left), T = Math.round(top);
    if (b.style.left !== L + 'px') b.style.left = L + 'px';
    if (b.style.top !== T + 'px') b.style.top = T + 'px';
    STATE.bubbleX = L; STATE.bubbleY = T;
    return z;
  }

  // 말풍선이 떠 있는 동안 레이아웃이 바뀌어도(상대 고민 칩 추가 등) 매 프레임 따라가 겹침 0 유지
  var bubbleRaf = 0;
  function trackBubble(b) {
    if (bubbleRaf) cancelAnimationFrame(bubbleRaf);
    var start = Date.now();
    function step() {
      bubbleRaf = 0;
      if (bubbleEl !== b) return;
      if (Date.now() - start > BUBBLE_MS + 240) return;
      var z = placeBubble(b);
      if (z) bubbleRaf = requestAnimationFrame(step);
    }
    bubbleRaf = requestAnimationFrame(step);
  }

  // 레이아웃(상대 고민 칩 삽입 등으로 HUD 폭이 바뀌는 순간)이 안정된 뒤에 말풍선을 띄운다
  function whenZoneStable(cb) {
    var frames = 0, prev = null;
    function sig() {
      var z = bubbleZone();
      if (!z) return null;
      return [Math.round(z.left), Math.round(z.right), Math.round(z.top), Math.round(z.height), Math.round(z.avail)].join('|');
    }
    function step() {
      frames += 1;
      var s = sig();
      if (s && prev === s) { cb(true); return; }
      if (frames >= 8) { cb(!!s); return; }
      prev = s;
      requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  function showBubble(ev) {
    var info = linesFor(ev);
    if (!info) return false;
    var z = bubbleZone();
    if (!z) return false;
    var baseSize = z.mobile ? 11.5 : 12.5;
    var texts = info.arr.map(function (t) { return subtitle(t, ev.n || 1); });
    // 지난번과 같은 대사는 피해서 고른다
    var start = (texts.length > 1 ? ((lastPick[ev.key] == null ? -1 : lastPick[ev.key]) + 1) % texts.length : 0);
    var chosen = null, smallest = null;
    for (var i = 0; i < texts.length; i++) {
      var idx = (start + i) % texts.length;
      var t = texts[idx];
      var w = measureBubble(t, baseSize);
      if (!smallest || w < smallest.w) smallest = { t: t, w: w, idx: idx };
      if (w <= z.avail) { chosen = { t: t, w: w, idx: idx }; break; }
    }
    var fontSize = baseSize;
    if (!chosen) {
      chosen = smallest;
      fontSize = Math.max(9.5, Math.floor(baseSize * z.avail / Math.max(1, chosen.w) * 10) / 10);
      stat('fitShrinks');
    }
    lastPick[ev.key] = chosen.idx;
    releaseMeasure();

    hideBubble(true);
    var b = document.createElement('span');
    b.className = 'v14-bubble';
    b.id = 'v14-bubble';
    b.setAttribute('role', 'status');
    b.setAttribute('aria-live', 'polite');
    b.setAttribute('aria-atomic', 'true');
    b.setAttribute('data-v14-event', info.key);
    b.setAttribute('data-v14-animal', info.animal);
    b.setAttribute('data-v14-duration', String(BUBBLE_MS));
    b.style.fontSize = fontSize + 'px';
    b.textContent = chosen.t;
    bubbleEl = b; // 안정화 대기 중(아직 DOM에 붙이기 전)
    STATE.bubbleEvent = info.key;
    STATE.bubbleText = chosen.t;
    STATE.bubbleAnimal = info.animal;

    whenZoneStable(function (ok) {
      if (bubbleEl !== b) return; // 그사이 다른 말풍선으로 교체/해제됨
      if (!ok) { bubbleEl = null; stat('ignoredEvents'); return; }
      layer().appendChild(b);
      placeBubble(b);
      trackBubble(b);
      STATE.bubbleShownAt = Date.now();
      STATE.bubbleExpiresAt = STATE.bubbleShownAt + BUBBLE_MS;
      STATE.lastReaction = info.key;
      STATE.lastReactionAt = STATE.bubbleShownAt;
      STATE.events.push({ key: info.key, text: chosen.t, animal: info.animal, n: ev.n || null, at: STATE.bubbleShownAt });
      if (STATE.events.length > 40) STATE.events.shift();
      stat('bubbles');
      STATS.bubbleByEvent[info.key] = (STATS.bubbleByEvent[info.key] || 0) + 1;
      bubbleTimer = setTimeout(function () {
        bubbleTimer = null;
        if (bubbleEl === b) hideBubble();
        var q = STATE.queue;
        STATE.queue = null;
        if (q) setTimeout(function () { fireReaction(q.key, q.meta); }, 140);
      }, BUBBLE_MS + 60);
    });
    return true;
  }

  function fireReaction(key, meta) {
    meta = meta || {};
    var now = Date.now();
    stat('stateEvents');
    STATE.lastKeyAt = now;
    // 같은 이벤트가 아주 짧은 간격으로 중복되면 한 번만
    var sig = key + ':' + (meta.n || '') + ':' + (meta.side || '');
    if (STATE._lastSig === sig && now - STATE._lastSigAt < 350) { stat('ignoredEvents'); return; }
    STATE._lastSig = sig; STATE._lastSigAt = now;
    if (bubbleEl && now - STATE.bubbleShownAt < 650) {
      STATE.queue = { key: key, meta: meta };
      return;
    }
    if (!showBubble({ key: key, meta: meta, n: meta.n, side: meta.side })) stat('ignoredEvents');
  }

  function recentCapSide() {
    if (!STATE.lastCap) return null;
    if (Date.now() - STATE.lastCapAt > 2600) return null;
    return STATE.lastCap;
  }

  // ================================================================ 상태 변화 감지 (저장 호출 가로채기 — 읽기 전용)
  var stateScheduled = false;
  function scheduleState() {
    if (stateScheduled) return;
    stateScheduled = true;
    var run = function () { stateScheduled = false; safe(processCurrentSave); };
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(run);
    else setTimeout(run, 16);
  }

  function processCurrentSave() {
    var save = readSave();
    if (!save) return;
    var g = save.game;
    if (!g || save.screen !== 'game') { STATE.prevGame = g || null; return; }
    var prev = STATE.prevGame;
    STATE.prevGame = g;
    if (!prev || prev.gameUuid !== g.gameUuid) return;

    var hCapD = (g.humanCaptured || []).length - (prev.humanCaptured || []).length;
    var cCapD = (g.computerCaptured || []).length - (prev.computerCaptured || []).length;
    if (hCapD > 0) { STATE.lastCap = 'human'; STATE.lastCapAt = Date.now(); }
    if (cCapD > 0) { STATE.lastCap = 'computer'; STATE.lastCapAt = Date.now(); }

    var hGoD = (g.humanGoCount || 0) - (prev.humanGoCount || 0);
    var cGoD = (g.computerGoCount || 0) - (prev.computerGoCount || 0);
    var hBombD = (g.humanBombCount || 0) - (prev.humanBombCount || 0);
    var cBombD = (g.computerBombCount || 0) - (prev.computerBombCount || 0);
    var hShakeD = (g.humanShakeCount || 0) - (prev.humanShakeCount || 0);
    var cShakeD = (g.computerShakeCount || 0) - (prev.computerShakeCount || 0);

    // 1) 스톱 / 판 종료
    if (g.phase === 'round-ended' && prev.phase !== 'round-ended') {
      var stopper = prev.pendingDecision === 'computer' ? 'opp' : 'human';
      fireReaction(stopper === 'opp' ? 'stop_opp' : 'stop_human', { side: stopper });
      return;
    }
    // 2) 고
    if (hGoD > 0) { fireReaction('go_human', { n: g.humanGoCount }); return; }
    if (cGoD > 0) { fireReaction('go_opp', { n: g.computerGoCount }); return; }
    // 3) 폭탄
    if (hBombD > 0) { fireReaction('bomb_human', {}); return; }
    if (cBombD > 0) { fireReaction('bomb_opp', {}); return; }
    // 4) 흔들기
    if (hShakeD > 0) { fireReaction('shake_human', {}); return; }
    if (cShakeD > 0) { fireReaction('shake_opp', {}); return; }
    // 5) 쓸어담기 — 바닥이 비고 획득이 늘었다 (폭탄 제외)
    var floorNowEmpty = (g.floorCards || []).length === 0 && (prev.floorCards || []).length > 0;
    if (floorNowEmpty) {
      if (hCapD >= 2 && hBombD === 0) { fireReaction('sweep_human', {}); return; }
      if (cCapD >= 2 && cBombD === 0) { fireReaction('sweep_opp', {}); return; }
    }
    // 6) 상대 턴으로 역전
    if (g.phase === 'playing' && prev.phase === 'playing' && prev.currentPlayer === 'human' && g.currentPlayer === 'computer') {
      fireReaction('turn_opp', {});
      return;
    }
  }

  try {
    var proto = window.Storage && window.Storage.prototype;
    if (proto && typeof proto.setItem === 'function' && !proto.__v14Patched) {
      var origSet = proto.setItem;
      proto.__v14Patched = true;
      proto.setItem = function (k, v) {
        var r = origSet.apply(this, arguments);
        try { if (k === SAVE_KEY) scheduleState(); } catch (e) { /* v18: 저장 상태 알림 실패 무시 */ }
        return r;
      };
    }
  } catch (e) { /* v18: Storage.prototype 패치 불가 환경(동결·구형 웹뷰) — 250ms 폴링으로 대체 */ }

  // ================================================================ DOM 관찰 (비행·임팩트 요소)
  function onImpact(el) {
    if (!el || el.__v14impact) return;
    el.__v14impact = true;
    var cls = String(el.className || '');
    var kind = null;
    if (/turn-impact--jjok/.test(cls)) kind = 'jjok';
    else if (/turn-impact--ttadak/.test(cls)) kind = 'ttadak';
    else if (/turn-impact--sweep/.test(cls)) kind = 'sweep';
    if (!kind) return;
    stat('impacts');
    if (kind === 'sweep') return; // 쓸은 상태 변화(바닥 비움)로 이미 잡는다
    var side = recentCapSide();
    if (kind === 'jjok') fireReaction(side === 'computer' ? 'jjok_opp' : 'jjok_human', { side: side || 'human' });
    else if (kind === 'ttadak') fireReaction(side === 'computer' ? 'ttadak_opp' : 'ttadak_human', { side: side || 'human' });
  }

  function scanAdded(node) {
    if (!node || node.nodeType !== 1) return;
    var cl = node.classList;
    if (!cl) return;
    if (cl.contains('turn-flight')) { safe(function () { onFlight(node); }); return; }
    if (cl.contains('turn-impact')) { safe(function () { onImpact(node); }); return; }
  }

  // v18: #app childList 감시는 공유 디스패처(v18.js)의 단일 MutationObserver 로 통합
  window.__tomongiObs.subscribeRootChild(function (muts) {
    for (var i = 0; i < muts.length; i++) {
      var m = muts[i];
      if (m.type !== 'childList' || !m.addedNodes || !m.addedNodes.length) continue;
      for (var j = 0; j < m.addedNodes.length; j++) scanAdded(m.addedNodes[j]);
    }
  });

  // ================================================================ 유지 루프 (정리·화면 이탈 감지·리사이즈)
  function enhance() {
    try {
      sweepLeftovers();
      if (bubbleEl) {
        if (!ROOT.querySelector('.scene--game .opponent-hud')) hideBubble(true);
        else if (!bubbleRaf) placeBubble(bubbleEl);
      }
      if (measureEl && measureEl.parentNode && !measureEl.__v14busy) { /* measureEl은 측정 중에만 존재 */ }
    } catch (e) { /* v18: 말풍선 정리 루프 베스트에포트 — 한 요소 실패가 말풍선을 멈추지 않게 */ }
  }
  window.addEventListener('resize', function () { safe(enhance); });
  setInterval(function () { if (!document.hidden) safe(enhance); }, 250);

  // 초기 상태 기록 (로드 직후의 시드는 이벤트로 치지 않는다)
  safe(function () {
    var s = readSave();
    STATE.prevGame = s && s.game ? s.game : null;
  });
  safe(function () { layer(); });
  setTimeout(function () { safe(processCurrentSave); }, 400);
})();
