/* Pause background motion while media takes priority and when the tab is hidden. */
(()=>{
  const root=document.documentElement,videos=[...document.querySelectorAll('video')];
  function mediaBudget(){root.classList.toggle('media-priority',videos.some(v=>!v.paused&&!v.ended))}
  for(const v of videos)for(const type of ['play','pause','ended','emptied'])v.addEventListener(type,mediaBudget);
  document.addEventListener('visibilitychange',()=>root.classList.toggle('document-hidden',document.hidden));
})();

