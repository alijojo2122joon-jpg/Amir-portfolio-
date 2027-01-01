/* Lightweight visibility and activity budget, independent of decorative layers. */
(() => {
  'use strict';
  const root = document.documentElement;
  const videos = [...document.querySelectorAll('video')];
  const conn = navigator.connection;
  if (conn?.saveData || ['slow-2g', '2g'].includes(conn?.effectiveType) ||
      (navigator.deviceMemory && navigator.deviceMemory <= 3) ||
      (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 3)) {
    root.classList.add('performance-lite');
  }
  let timer = 0;
  window.addEventListener('scroll', () => {
    root.classList.add('scroll-priority');
    clearTimeout(timer);
    timer = setTimeout(() => root.classList.remove('scroll-priority'), 180);
  }, { passive: true });
  const syncMedia = () => root.classList.toggle('media-priority', videos.some(v => !v.paused && !v.ended));
  for (const video of videos) {
    for (const type of ['play','pause','ended','emptied']) video.addEventListener(type, syncMedia);
  }
  const syncVisibility = () => {
    root.classList.toggle('document-hidden', document.hidden);
    if (document.hidden) {
      clearTimeout(timer);
      root.classList.remove('scroll-priority');
    }
  };
  document.addEventListener('visibilitychange', syncVisibility);
  syncMedia();
  syncVisibility();
})();
