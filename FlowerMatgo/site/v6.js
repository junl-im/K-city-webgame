/* 토몽이맞고 v6 — 전용 3D 한국 전통 아이콘 · 추천 패 플로팅 엠블럼(카드 밖 오버레이 레이어) */
(function () {
  'use strict';
  if (window.__tomongiV6) return;
  window.__tomongiV6 = true;
  window.__v6Stats = { badgeShown: 0, badgeMoves: 0 };

  var ROOT = document.getElementById('app');
  if (!ROOT) return;

  // v18: function safe(fn, fallback) 는 v18.js 의 공통 window.safe 하나로 통합
  function stat(key) { try { window.__v6Stats[key] = (window.__v6Stats[key] || 0) + 1; } catch (e) { /* v18: 통계 기록 베스트에포트 */ } }

  var badgeEl = null;
  function getBadge() {
    if (badgeEl && badgeEl.parentNode) return badgeEl;
    badgeEl = document.getElementById('v6-rec-badge');
    if (!badgeEl) {
      badgeEl = document.createElement('div');
      badgeEl.id = 'v6-rec-badge';
      badgeEl.className = 'v6-rec-badge';
      badgeEl.setAttribute('aria-hidden', 'true');
      badgeEl.innerHTML = '<span class="v6-rec-badge__emblem"></span><span class="v6-rec-badge__label">추천</span>';
    }
    return badgeEl;
  }

  /* 추천 마크를 카드 내부(overflow:hidden)가 아니라 손패(.my-hand) 오버레이 레이어에
     띄운다 — 카드 상단 바깥쪽 위, 중앙 정렬. */
  function syncRecBadge() {
    safe(function () {
      var hand = ROOT.querySelector('.scene--game .my-hand');
      var card = hand ? hand.querySelector('.v5-rec-card') : null;
      if (!hand || !card || !card.getBoundingClientRect) {
        if (badgeEl && badgeEl.parentNode) badgeEl.parentNode.removeChild(badgeEl);
        return;
      }
      var handRect = hand.getBoundingClientRect();
      var cardRect = card.getBoundingClientRect();
      if (cardRect.width < 2 || handRect.width < 2) {
        if (badgeEl && badgeEl.parentNode) badgeEl.parentNode.removeChild(badgeEl);
        return;
      }
      var badge = getBadge();
      if (badge.parentNode !== hand) hand.appendChild(badge);
      var cx = (cardRect.left - handRect.left) + cardRect.width / 2 + hand.scrollLeft;
      var top = (cardRect.top - handRect.top) + hand.scrollTop;
      var sx = Math.round(cx * 100) / 100;
      var sy = Math.round(top * 100) / 100;
      if (badge.dataset.cx !== String(sx) || badge.dataset.ty !== String(sy)) {
        badge.dataset.cx = String(sx);
        badge.dataset.ty = String(sy);
        badge.style.left = sx + 'px';
        badge.style.top = sy + 'px';
        stat('badgeMoves');
      }
      if (!badge.classList.contains('is-show')) {
        badge.classList.add('is-show');
        stat('badgeShown');
      }
    });
  }

  var scheduled = false;
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(function () {
      scheduled = false;
      syncRecBadge();
    });
  }

  // v18: childList + class/data-v5-rec 속성 감시를 공유 디스패처(v18.js)의 root 구독 하나로 통합
  window.__tomongiObs.subscribeRoot(schedule);
  window.addEventListener('resize', schedule);
  window.addEventListener('orientationchange', schedule);
  setInterval(function () { if (!document.hidden) syncRecBadge(); }, 240);
  schedule();
  setTimeout(syncRecBadge, 200);
  setTimeout(syncRecBadge, 600);
})();
