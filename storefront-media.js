/* Existing soundtrack: try autoplay after 3 seconds. WebViews may require a
   gesture, so use the first real interaction directly, including early taps.
   Preserve explicit mute and pause while video/download activity takes priority. */
(()=>{
  const audio=document.getElementById('background-music'),button=document.getElementById('background-music-toggle');
  if(!audio||!button)return;
  let enabled=true,pending=null,delayElapsed=false,blocked=false,failed=false,sequence=0,lastScrollTry=-Infinity,scrollTried=false;
  try{enabled=localStorage.getItem('econogreen-music')!=='off'}catch(_){}
  audio.volume=.9;
  const label=button.querySelector('span'),media=[...document.querySelectorAll('video')];
  const otherPlaying=()=>media.some(v=>!v.paused&&!v.ended),downloadBusy=()=>!!document.querySelector('a[data-apk][aria-busy=true]');
  function prepare(){
    if(!enabled||audio.getAttribute('src')||!audio.dataset.src)return;
    audio.preload='metadata';audio.src=audio.dataset.src;
  }
  function update(){
    const playing=!audio.paused&&!pending;
    const action=!enabled?'Enable background music':playing?'Mute background music':blocked||failed?'Tap to play background music':'Background music on';
    button.setAttribute('aria-pressed',String(enabled));
    button.setAttribute('aria-label',action);
    button.classList.toggle('is-playing',playing);
    button.title=action;
    if(label)label.textContent=!enabled?'Music off':playing?'Music on':blocked||failed?'Tap for music':'Music';
  }
  function start(trusted=false,allowEarly=false){
    if(!enabled||(!delayElapsed&&!trusted&&!allowEarly)||otherPlaying()||downloadBusy()||document.hidden||document.documentElement.classList.contains('eg-intro-active'))return;
    // A real tap can replace a pending automatic attempt. Calling play() on
    // the same element does not create a second soundtrack instance.
    if(pending&&(!trusted||pending==='gesture'))return;
    if(!audio.paused&&!pending)return;
    prepare();const attempt=++sequence;pending=trusted?'gesture':'auto';blocked=false;failed=false;update();
    function fail(error){if(attempt!==sequence)return;blocked=error?.name==='NotAllowedError';failed=!blocked}
    try{
      Promise.resolve(audio.play()).then(()=>{
        if(attempt!==sequence)return;
        if(!enabled||otherPlaying()||downloadBusy()||document.hidden){audio.pause();return}
        blocked=false;failed=false;
      }).catch(fail).finally(()=>{if(attempt===sequence){pending=null;update()}});
    }catch(error){fail(error);if(attempt===sequence){pending=null;update()}}
  }
  function stop(){sequence++;pending=null;audio.pause();update()}
  function remember(){try{localStorage.setItem('econogreen-music',enabled?'on':'off')}catch(_){}}
  button.addEventListener('click',()=>{
    // A blocked or paused track needs a retry, not an accidental persistent mute.
    if(enabled&&!audio.paused&&!pending){enabled=false;remember();stop();return}
    enabled=true;remember();start(true);update();
  });
  function gesture(e){
    if(!e.isTrusted||e.repeat)return;
    if(e.target instanceof Element&&e.target.closest('#background-music-toggle,video,a[data-apk]'))return;
    // Invoke play directly inside the trusted event. Timers lose activation.
    start(true);
  }
  for(const event of ['pointerdown','pointerup','touchend','click'])document.addEventListener(event,gesture,{passive:true,capture:true});
  document.addEventListener('keydown',gesture,{capture:true});
  function scrollGesture(e){
    if(!e.isTrusted||!enabled||pending||!audio.paused)return;
    const now=performance.now(),activation=navigator.userActivation;
    if(now-lastScrollTry<1800)return;
    // Scrolling frequently is not a playback permission. Try once, then rely on
    // a real touch/pointer/key gesture unless the browser reports activation.
    if(scrollTried&&blocked&&!activation?.isActive&&!activation?.hasBeenActive)return;
    lastScrollTry=now;scrollTried=true;start(false,true);
  }
  document.addEventListener('wheel',scrollGesture,{passive:true,capture:true});
  document.addEventListener('scroll',scrollGesture,{passive:true,capture:true});

  if('MutationObserver' in window){let introActive=document.documentElement.classList.contains('eg-intro-active');new MutationObserver(()=>{const active=document.documentElement.classList.contains('eg-intro-active');if(introActive&&!active)start();introActive=active}).observe(document.documentElement,{attributes:true,attributeFilter:['class']})}
  prepare();update();
  setTimeout(()=>{delayElapsed=true;start()},Math.max(0,3000-performance.now()));
  for(const v of media){v.addEventListener('play',stop);for(const event of ['pause','ended','emptied'])v.addEventListener(event,()=>start())}
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();else start()});
  for(const event of ['play','playing','pause','ended'])audio.addEventListener(event,update);
  audio.addEventListener('error',()=>{failed=true;update()});
  if('MutationObserver'in window){const observer=new MutationObserver(()=>{if(downloadBusy())stop();else start()});for(const link of document.querySelectorAll('a[data-apk]'))observer.observe(link,{attributes:true,attributeFilter:['aria-busy']})}
})();
/* Only video posters need deferred loading. Images use native lazy loading. */
(() => {
  const videos = [...document.querySelectorAll('video[data-poster]')];
  const load = video => { if (!video.poster) video.poster = video.dataset.poster; };
  if (!('IntersectionObserver' in window)) { videos.forEach(load); return; }
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) {
      load(entry.target);
      observer.unobserve(entry.target);
    }
  }, { rootMargin: '190px 0px' });
  videos.forEach(video => observer.observe(video));
})();
