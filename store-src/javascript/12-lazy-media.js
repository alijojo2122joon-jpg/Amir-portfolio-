/* On-demand backdrop and poster loading; the two hero tiles can load first. */
(()=>{
  const root=document.documentElement,tiles=[...document.querySelectorAll('.tech-tile')],videos=[...document.querySelectorAll('video[data-poster]')],images=[...document.querySelectorAll('img[data-src]')];
  let started=false,farReady=false,bgTimer=0;
  function enableFar(){
    if(farReady)return;if(root.classList.contains('download-priority')){clearTimeout(bgTimer);bgTimer=setTimeout(enableFar,2000);return}farReady=true;
    tiles.slice(4).forEach((el,i)=>setTimeout(()=>el.classList.add('bg-ready'),i*270));
  }
  function start(){
    if(started)return;started=true;
    tiles.slice(2,4).forEach((el,i)=>setTimeout(()=>el.classList.add('bg-ready'),120+i*260));
    bgTimer=setTimeout(enableFar,2300);
  }
  function nearScroll(){if(started&&window.scrollY>90){clearTimeout(bgTimer);enableFar();window.removeEventListener('scroll',nearScroll)}}
  window.addEventListener('scroll',nearScroll,{passive:true});
  start();
  const loadMedia=v=>{if(v.dataset.poster&&!v.poster)v.poster=v.dataset.poster;if(v.dataset.src&&v.tagName==='IMG'){v.src=v.dataset.src;v.removeAttribute('data-src')}};
  function observeMedia(){
    if('IntersectionObserver'in window){const io=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){loadMedia(e.target);io.unobserve(e.target)}},{rootMargin:'190px 0px'});[...images,...videos].forEach(v=>io.observe(v))}
    else [...images,...videos].forEach(loadMedia);
  }
  observeMedia();
})();
