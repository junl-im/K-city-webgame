/* 토몽이맞고 v18 — 공유 MutationObserver 디스패처 + 공통 safe() 헬퍼
 *
 * 이전(v4~v16 모듈)에는 모듈마다 #app(또는 body)을 감시하는 MutationObserver 가 따로 있었다.
 *   - #app childList+subtree 감시 (v4·v5·v6·v7·v8·v9·v10·v11·v12·v14·v15·v16)
 *   - body 직속 addedNodes 감시 (v8·v9)
 *   - #app 속성 감시 class/data-v5-rec (v6)
 * 이 파일은 그 셋을 document.body 를 감시하는 MutationObserver 1개로 합치고, 변이를 유형별로 나눠
 * 구독자 콜백에 넘긴다. 각 콜백의 호출 조건·인자는 기존 관찰자와 같게 유지한다(동작 변화 0).
 *
 *   subscribeRootChild(fn) : #app 내부 childList 변이 (롤업·재렌더 등)
 *   subscribeRoot(fn)      : #app 내부 childList + class/data-v5-rec 속성 변이 (v6 배지 동기화)
 *   subscribeBodyAdd(fn)   : body 직속 자식으로 새로 붙는 레이어(컷인 등) — addedNodes 가 있는 변이만
 *
 * 또한 v5~v16 11개 모듈에 똑같이 복사돼 있던 function safe(fn, fallback) 를 window.safe 하나로 모은다.
 * v18.js 는 app.js 다음, v4.js 앞에서 defer 로 로드된다.
 */
(function () {
  'use strict';

  // ---------------------------------------------------------------- 공통 safe()
  if (typeof window.safe !== 'function') {
    window.safe = function safe(fn, fallback) {
      try { return fn(); } catch (e) { return fallback; }
    };
  }

  // ---------------------------------------------------------------- 공유 디스패처
  var ROOT = document.getElementById('app');
  var body = document.body || document.documentElement;
  var subs = { rootChild: [], rootAny: [], bodyAdd: [] };
  var stats = {
    observerCount: 0, batches: 0, records: 0,
    rootChildBatches: 0, rootAnyBatches: 0, bodyAddBatches: 0,
    deliveries: 0, subscriberErrors: 0
  };

  function deliver(sub, muts) {
    stats.deliveries++;
    try { sub.fn(muts); }
    catch (e) {
      stats.subscriberErrors++;
      // 관찰자별 콜백이던 시절과 같게: 한 구독자의 예외가 다른 구독자를 막지 않도록 다음 틱에 다시 던져 보고한다.
      setTimeout(function () { throw e; }, 0);
    }
  }

  var observer = new MutationObserver(function (muts) {
    stats.batches++;
    stats.records += muts.length;
    var rc = [], ra = [], ba = [], i, m;
    for (i = 0; i < muts.length; i++) {
      m = muts[i];
      if (m.type === 'childList') {
        if (m.target === body) {
          if (m.addedNodes && m.addedNodes.length) ba.push(m);
        } else if (ROOT && (m.target === ROOT || ROOT.contains(m.target))) {
          rc.push(m);
        }
      } else if (m.type === 'attributes') {
        if (ROOT && (m.target === ROOT || ROOT.contains(m.target))) ra.push(m);
      }
    }
    var k, any;
    if (rc.length) {
      stats.rootChildBatches++;
      for (k = 0; k < subs.rootChild.length; k++) deliver(subs.rootChild[k], rc);
    }
    if (rc.length || ra.length) {
      stats.rootAnyBatches++;
      any = ra.length ? rc.concat(ra) : rc;
      for (k = 0; k < subs.rootAny.length; k++) deliver(subs.rootAny[k], any);
    }
    if (ba.length) {
      stats.bodyAddBatches++;
      for (k = 0; k < subs.bodyAdd.length; k++) deliver(subs.bodyAdd[k], ba);
    }
  });
  observer.observe(body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'data-v5-rec'] });
  stats.observerCount = 1;

  window.__tomongiObs = {
    observer: observer,
    subscribeRootChild: function (fn) { subs.rootChild.push({ fn: fn }); return fn; },
    subscribeRoot: function (fn) { subs.rootAny.push({ fn: fn }); return fn; },
    subscribeBodyAdd: function (fn) { subs.bodyAdd.push({ fn: fn }); return fn; },
    stats: function () {
      return {
        observerCount: stats.observerCount, batches: stats.batches, records: stats.records,
        rootChildBatches: stats.rootChildBatches, rootAnyBatches: stats.rootAnyBatches, bodyAddBatches: stats.bodyAddBatches,
        deliveries: stats.deliveries, subscriberErrors: stats.subscriberErrors,
        subscribers: { rootChild: subs.rootChild.length, rootAny: subs.rootAny.length, bodyAdd: subs.bodyAdd.length }
      };
    }
  };
})();
