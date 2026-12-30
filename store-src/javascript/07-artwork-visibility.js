/* Suspend display effects when the opening artwork is offscreen. */
(()=>{
  const hero=document.querySelector('.hero');
  if(!hero||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const activate=()=>hero.classList.add('effects-active');
  if(!('IntersectionObserver' in window)){activate();return}
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries)entry.target.classList.toggle('effects-active',entry.isIntersecting);
  },{threshold:.08});
  observer.observe(hero);
})();


