/* Responsive PCB bundles: major surfaces and small controls share a connected network.
   Many static wires, at most two travelling pulses per local SVG, no per-scroll drawing. */
(()=>{
  const layer=document.getElementById('circuit-layer');if(!layer)return;
  const NS='http://www.w3.org/2000/svg',pattern=[3,2,1],routeSeed=Math.random()*91;
  let observer=null,localVisibilityObserver=null,timer=0,resizeObserver=null,serial=0,motionRoutes=[],motionFrame=0,heroInView=true,lastMotion=0,lastLayout='',buildEpoch=0,idleJobs=[],idleScheduled=false;const visibleRoutes=new Set();let activeTurn=0;
  const clamp=(v,min,max)=>Math.max(min,Math.min(max,v)),pt=(x,y)=>({x,y});
  function criticalPause(){
    const root=document.documentElement;
    return document.hidden||root.classList.contains('media-priority')||root.classList.contains('download-priority');
  }
  function pauseDecoration(){return criticalPause()||document.documentElement.classList.contains('scroll-priority')}
  function pulseBudget(){
    const root=document.documentElement,visible=[...visibleRoutes].filter(r=>r.isConnected);
    // Only visible moving lights consume compositor resources. Static wires are never repainted.
    const scrolling=root.classList.contains('scroll-priority');
    const max=criticalPause()||matchMedia('(prefers-reduced-motion: reduce)').matches?0:scrolling?2:root.classList.contains('performance-lite')?2:innerWidth<801?3:7;
    const offset=visible.length?activeTurn%visible.length:0;
    let candidates=visible.slice(offset).concat(visible.slice(0,offset));
    if(scrolling)candidates=candidates.filter(r=>r.classList.contains('composite-route')).sort((a,b)=>Number(b.classList.contains('route-visible'))-Number(a.classList.contains('route-visible')));
    const active=new Set(candidates.slice(0,max));
    for(const r of visible){const on=active.has(r);r.classList.toggle('route-visible',on);r.setPulseActive?.(on)}
  }
  function enqueue(job,priority=0){idleJobs.push({job,priority,epoch:buildEpoch})}
  function pump(){
    if(idleScheduled||!idleJobs.length)return;
    idleScheduled=true;
    const run=deadline=>{
      idleScheduled=false;
      if(pauseDecoration()){idleScheduled=true;setTimeout(()=>{idleScheduled=false;pump()},150);return}
      // Every route is a separate small work item. Yield to touch/paint between items.
      const started=performance.now();let n=0;
      while(idleJobs.length&&n<2&&(n===0||performance.now()-started<5)&&(n===0||deadline.timeRemaining()>2)){
        const item=idleJobs.shift();if(item.epoch===buildEpoch)item.job();n++;
      }
      if(idleJobs.length)pump();
    };
    if('requestIdleCallback'in window)requestIdleCallback(run,{timeout:260});else setTimeout(()=>run({timeRemaining:()=>4}),24);
  }

  function box(el,base){
    if(!el||el.hidden)return null;const r=el.getBoundingClientRect();
    if(r.width<4||r.height<4)return null;
    return {l:r.left-base.left,r:r.right-base.left,t:r.top-base.top,b:r.bottom-base.top,w:r.width,h:r.height,el};
  }
  function clean(points){return points.filter((p,i)=>!i||Math.hypot(p.x-points[i-1].x,p.y-points[i-1].y)>.4)}
  function chamfer(points){
    const p=clean(points);if(p.length<2)return '';
    const f=v=>Math.round(v.x*10)/10+' '+Math.round(v.y*10)/10;
    let d='M'+f(p[0]);
    for(let i=1;i<p.length-1;i++){
      const a=p[i-1],b=p[i],c=p[i+1],l1=Math.hypot(a.x-b.x,a.y-b.y),l2=Math.hypot(c.x-b.x,c.y-b.y),k=Math.min(7,l1*.35,l2*.35);
      d+=' L'+f(pt(b.x+(a.x-b.x)*k/l1,b.y+(a.y-b.y)*k/l1))+' L'+f(pt(b.x+(c.x-b.x)*k/l2,b.y+(c.y-b.y)*k/l2));
    }
    return d+' L'+f(p[p.length-1]);
  }
  function offsetPath(points,k){
    const p=clean(points);if(p.length<2)return p;
    const normals=p.slice(1).map((v,i)=>{const dx=v.x-p[i].x,dy=v.y-p[i].y,l=Math.hypot(dx,dy);return pt(-dy/l,dx/l)});
    return p.map((v,i)=>{
      let nx,ny;
      if(!i){nx=normals[0].x;ny=normals[0].y}
      else if(i===p.length-1){nx=normals[i-1].x;ny=normals[i-1].y}
      else{const a=normals[i-1],b=normals[i],denom=1+a.x*b.x+a.y*b.y;if(denom<.15){nx=b.x;ny=b.y}else{nx=(a.x+b.x)/denom;ny=(a.y+b.y)/denom}}
      return pt(v.x+nx*k,v.y+ny*k);
    });
  }
  function separatedTrack(points,k){
    const result=offsetPath(points,k);
    if(result.length<2||Math.abs(k)<.01)return result;
    // Fan out the attachment pins a little more than the intermediate rails.
    // The rails stay distinct, and each wire lands at its own place on the shape.
    const p=clean(points),a=p[0],b=p[1],c=p[p.length-2],d=p[p.length-1];
    const l1=Math.hypot(b.x-a.x,b.y-a.y),l2=Math.hypot(d.x-c.x,d.y-c.y);
    const extra=k*.34;
    result[0]=pt(result[0].x-(b.y-a.y)/l1*extra,result[0].y+(b.x-a.x)/l1*extra);
    result[result.length-1]=pt(result.at(-1).x-(d.y-c.y)/l2*extra,result.at(-1).y+(d.x-c.x)/l2*extra);
    return result;
  }
  // Circuit routes must remain in the gutters; a filled shape is an obstacle.
  const sameRect=(a,b)=>Math.abs(a.l-b.l)<.6&&Math.abs(a.r-b.r)<.6&&Math.abs(a.t-b.t)<.6&&Math.abs(a.b-b.b)<.6;
  function segmentHits(a,b,r,pad){
    const l=r.l-pad,q=r.r+pad,t=r.t-pad,z=r.b+pad;if(l>=q||t>=z)return false;
    let u0=0,u1=1;const dx=b.x-a.x,dy=b.y-a.y;
    for(const [p,d,lo,hi] of [[a.x,dx,l,q],[a.y,dy,t,z]]){
      if(Math.abs(d)<.00001){if(p<=lo||p>=hi)return false;continue}
      let f=(lo-p)/d,g=(hi-p)/d;if(f>g)[f,g]=[g,f];u0=Math.max(u0,f);u1=Math.min(u1,g);if(u1<=u0+1e-6)return false;
    }
    return u1>Math.max(0,u0)+1e-6&&u0<1;
  }
  function clearRoute(points,a,b,obstacles,breadth=0){
    const p=clean(points);
    if(p.length<2)return false;
    for(const rect of obstacles){
      const own=sameRect(rect,a)||sameRect(rect,b);
      // An edge contact is allowed; crossing the interior of any shape isn't.
      const pad=own?-.6:breadth+1.8;
      for(let i=1;i<p.length;i++)if(segmentHits(p[i-1],p[i],rect,pad))return false;
    }
    return true;
  }
  function sidePin(r,side,breadth,ratio=.5){
    const margin=Math.min(Math.max(3,breadth*1.4+2),side==='l'||side==='r'?r.h/2:r.w/2);
    const x=clamp(r.l+r.w*ratio,r.l+margin,r.r-margin),y=clamp(r.t+r.h*ratio,r.t+margin,r.b-margin);
    return side==='l'?pt(r.l,y):side==='r'?pt(r.r,y):side==='t'?pt(x,r.t):pt(x,r.b);
  }
  function leadFrom(pin,side,lead){
    return pt(pin.x+(side==='r'?lead:side==='l'?-lead:0),pin.y+(side==='b'?lead:side==='t'?-lead:0));
  }
  function routeAround(a,b,w,index,opts,initial){
    const obstacles=opts.obstacles||[a,b],breadth=opts.breadth;
    if(clearRoute(initial.points,a,b,obstacles,breadth))return {...initial,branch:null};
    const lead=Math.max(5,breadth+4),limit=Math.max(2,breadth+1),maxY=opts.scopeHeight||1e7;
    const sideOrder=['r','l','t','b'];
    const as=opts.anchorA?[opts.anchorA,...sideOrder.filter(s=>s!==opts.anchorA)]:sideOrder;
    const bs=opts.enterTop||opts.anchorB==='t'?['t','r','l','b']:opts.anchorB?[opts.anchorB,...sideOrder.filter(s=>s!==opts.anchorB)]:['t','b','r','l'];
    const relevant=obstacles.filter(r=>r.b>=Math.min(a.t,b.t)-45&&r.t<=Math.max(a.b,b.b)+45);
    const xs=[...new Set([limit,w-limit,(a.l+b.r)/2,Math.min(a.l,b.l)-lead,Math.max(a.r,b.r)+lead,...relevant.flatMap(r=>[r.l-lead,r.r+lead])].map(v=>Math.round(clamp(v,limit,w-limit)*2)/2))];
    const ys=[...new Set([Math.max(limit,Math.min(a.t,b.t)-lead),(a.b+b.t)/2,Math.max(a.b,b.b)+lead,...relevant.flatMap(r=>[r.t-lead,r.b+lead])].map(v=>Math.round(clamp(v,limit,maxY-limit)*2)/2))];
    let best=null,score=Infinity,trials=0;const budget=opts.local?620:880;
    const choose=(p,sa,sb)=>{
      if(++trials>budget)return;
      p=clean(p);
      if(p.some(v=>v.x<0||v.x>w||v.y<0||v.y>maxY))return;
      let cost=0;for(let i=1;i<p.length;i++)cost+=Math.hypot(p[i].x-p[i-1].x,p[i].y-p[i-1].y);
      cost+=p.length*7+(opts.enterTop&&sb!=='t'?35:0)+(opts.anchorA&&sa!==opts.anchorA?20:0);
      if(cost>=score||!clearRoute(p,a,b,obstacles,breadth))return;
      best={points:p,branch:null};score=cost;
    };
    function scan(sa,sb,ra,rb){
      const pa=sidePin(a,sa,breadth,ra),pb=sidePin(b,sb,breadth,rb),la=leadFrom(pa,sa,lead),lb=leadFrom(pb,sb,lead);
      choose([pa,la,pt(lb.x,la.y),lb,pb],sa,sb);choose([pa,la,pt(la.x,lb.y),lb,pb],sa,sb);
      for(const rail of xs)choose([pa,la,pt(rail,la.y),pt(rail,lb.y),lb,pb],sa,sb);
      for(const rail of ys)choose([pa,la,pt(la.x,rail),pt(lb.x,rail),lb,pb],sa,sb);
    }
    for(const sa of as)for(const sb of bs)scan(sa,sb,.5,.5);
    // Overlapping floating badges can expose only the upper/lower part of a side.
    // Try alternative exposed pins only if the central positions cannot be routed.
    if(!best&&trials<budget){for(const sa of as)for(const sb of bs)for(const r of [.24,.76]){scan(sa,sb,r,.5);scan(sa,sb,.5,r)}if(!best&&(opts.movingA||opts.movingB)&&trials<budget)for(const sa of as)for(const sb of bs)for(const ra of [.24,.76])for(const rb of [.24,.76])scan(sa,sb,ra,rb)}
    return best;
  }
  function geometry(a,b,w,index,opts){
    const gapY=Math.min(a.b,b.b)-Math.max(a.t,b.t),breadth=opts.breadth;
    if(opts.directGap&&b.t>=a.b-1){
      // Fan the connectors out into the visible open space directly above/below controls.
      const margin=Math.min(breadth+5,Math.min(a.w,b.w)*.3);
      const sx=a.w<=b.w?a.l+a.w*.5:clamp(b.l+b.w*.5,a.l+margin,a.r-margin);
      const tx=b.w<=a.w?b.l+b.w*.5:clamp(sx,b.l+margin,b.r-margin);
      const mid=(a.b+b.t)/2;
      return {points:[pt(sx,a.b),pt(sx,mid),pt(tx,mid),pt(tx,b.t)],branch:null};
    }
    if(opts.enterTop){
      const side=opts.anchorA||'r',source=sidePin(a,side,breadth),tx=b.l+b.w*.5,clearance=Math.max(8,breadth+5),rail=side==='r'?Math.min(w-3,a.r+clearance):Math.max(3,a.l-clearance),ry=Math.max(3,b.t-clearance);
      return {points:[source,pt(rail,source.y),pt(rail,ry),pt(tx,ry),pt(tx,b.t)],branch:null};
    }
    if(opts.top){
      const x1=a.l+a.w*.53,x2=b.l+b.w*.48,rail=Math.max(breadth+2,Math.min(a.t,b.t)-Math.max(7,breadth+2));
      return {points:[pt(x1,a.t),pt(x1,rail),pt(x2,rail),pt(x2,b.t)],branch:null};
    }
    if(gapY>Math.min(12,Math.min(a.h,b.h)*.27)&&(a.r<=b.l+1||b.r<=a.l+1)){
      const left=a.r<=b.l+1?a:b,right=left===a?b:a;
      const lo=Math.max(left.t,right.t),hi=Math.min(left.b,right.b),mid=(lo+hi)/2;
      const gap=right.l-left.r;
      if(gap<18){const points=[pt(left.r,mid),pt(right.l,mid)];return {points:left===a?points:points.reverse(),branch:null}}
      const mx=(left.r+right.l)/2,sy=clamp(left.t+left.h*.46,lo+2,hi-2),ty=clamp(right.t+right.h*.54,lo+2,hi-2),points=[pt(left.r,sy),pt(mx,sy),pt(mx,ty),pt(right.l,ty)];
      return {points:left===a?points:points.reverse(),branch:null};
    }
    const down=b.t>=a.t,side=(opts.side||(Math.sin(index*19.73+routeSeed)>0||gapY>0?'r':'l')),margin=Math.max(5,breadth+2);
    const rail=side==='r'?clamp(Math.max(a.r,b.r)+Math.max(10,breadth+2),margin,w-margin):clamp(Math.min(a.l,b.l)-Math.max(10,breadth+2),margin,w-margin);
    const pinMargin=r=>Math.min(r.h/2,Math.max(5,breadth*1.4+3));
    const ay=a.h<65?a.t+a.h/2:clamp(gapY>0?(b.t+b.b)/2:down?a.b-Math.min(29,a.h*.25):a.t+Math.min(29,a.h*.25),a.t+pinMargin(a),a.b-pinMargin(a));
    const by=b.h<65?b.t+b.h/2:clamp(gapY>0?(a.t+a.b)/2:down?b.t+Math.min(28,b.h*.25):b.b-Math.min(28,b.h*.25),b.t+pinMargin(b),b.b-pinMargin(b));
    const ax=a[side],bx=b[side],dir=side==='r'?-1:1,mid=(ay+by)/2;
    return {points:[pt(ax,ay),pt(rail,ay),pt(rail,by),pt(bx,by)],
      branch:!opts.local&&Math.abs(ay-by)>105?[pt(rail,mid),pt(rail+dir*5,mid+7),pt(rail+dir*12,mid+7)]:null};
  }
  function snapPin(p,reference,r){
    const distances=[['l',Math.abs(reference.x-r.l)],['r',Math.abs(reference.x-r.r)],['t',Math.abs(reference.y-r.t)],['b',Math.abs(reference.y-r.b)]].sort((a,b)=>a[1]-b[1]);
    const side=distances[0][0],my=Math.min(10,r.h*.24),mx=Math.min(12,r.w*.24);
    if(side==='l'||side==='r')return pt(r[side],clamp(p.y,r.t+my,r.b-my));
    return pt(clamp(p.x,r.l+mx,r.r-mx),r[side]);
  }
  function pinnedTrack(points,k,a,b){
    const p=separatedTrack(points,k);if(p.length<2)return p;
    p[0]=snapPin(p[0],points[0],a);p[p.length-1]=snapPin(p.at(-1),points.at(-1),b);return p;
  }
  function shiftBox(r,d){return {...r,l:r.l+d.x,r:r.r+d.x,t:r.t+d.y,b:r.b+d.y}}
  // Convert the exact chamfered wire centreline to distance-weighted transform
  // keyframes. The browser animates a tiny HTML light on the compositor rather
  // than re-rasterising a tall SVG stroke-dashoffset and glow every frame.
  function lightFrames(points){
    const p=clean(points),q=[p[0]];
    for(let i=1;i<p.length-1;i++){
      const a=p[i-1],b=p[i],c=p[i+1],l1=Math.hypot(a.x-b.x,a.y-b.y),l2=Math.hypot(c.x-b.x,c.y-b.y),k=Math.min(7,l1*.35,l2*.35);
      q.push(pt(b.x+(a.x-b.x)*k/l1,b.y+(a.y-b.y)*k/l1),pt(b.x+(c.x-b.x)*k/l2,b.y+(c.y-b.y)*k/l2));
    }
    q.push(p.at(-1));const coords=clean(q),dist=[0];
    for(let i=1;i<coords.length;i++)dist.push(dist[i-1]+Math.hypot(coords[i].x-coords[i-1].x,coords[i].y-coords[i-1].y));
    const length=dist.at(-1);if(length<.5)return [];
    // Preserve exact linear speed along each straight/chamfered segment.
    // Coincident keyframes rotate the short, symmetric streak at each corner.
    const frames=[];
    for(let i=1;i<coords.length;i++){
      const a=coords[i-1],b=coords[i],angle=Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI;
      for(const [v,offset] of [[a,dist[i-1]/length],[b,dist[i]/length]])frames.push({offset,transform:'translate3d('+v.x.toFixed(3)+'px,'+v.y.toFixed(3)+'px,0) rotate('+angle.toFixed(3)+'deg)'});
    }
    return frames;
  }
  function compositeRoute(svg,path,index,opts){
    if(!Element.prototype.animate)return svg;
    const frames=lightFrames(path);if(frames.length<2)return svg;
    const wrap=document.createElement('div'),light=document.createElement('span');
    wrap.className=svg.getAttribute('class')+' composite-route';wrap.setAttribute('aria-hidden','true');
    wrap.style.cssText=svg.style.cssText;wrap.style.width=svg.getAttribute('width')+'px';wrap.style.height=svg.getAttribute('height')+'px';
    svg.removeAttribute('class');svg.removeAttribute('style');svg.classList.add('circuit-static');
    svg.querySelectorAll('.circuit-halo,.circuit-pulse').forEach(el=>el.remove());
    light.className='circuit-light';wrap.append(svg,light);
    const duration=(opts.local?3.15+index%4*.42:3.8+index%4*.72)*1000,reverse=index%2===1;
    const anim=light.animate(frames,{duration,iterations:Infinity,direction:reverse?'alternate-reverse':'alternate',easing:'linear',fill:'both'});
    anim.pause();anim.currentTime=(index*730+(routeSeed%1)*1000)%duration;
    let active=false,timer=0,lastArrival=-1;
    const arm=()=>{
      clearTimeout(timer);if(!active)return;
      const time=Number(anim.currentTime)||0,next=Math.floor(time/duration)+1;
      timer=setTimeout(()=>{
        if(!active||!wrap.isConnected)return;
        const now=Number(anim.currentTime)||0,completed=Math.floor((now+.5)/duration);
        if(completed<next){arm();return}
        if(completed!==lastArrival){lastArrival=completed;wrap.onPulseArrival?.((completed%2===1)!==reverse)}
        arm();
      },Math.max(5,next*duration-time+1));
    };
    wrap.setPulseActive=on=>{
      if(on===active)return;active=on;clearTimeout(timer);
      if(on){anim.play();arm()}else anim.pause();
    };
    wrap.disposePulse=()=>{active=false;clearTimeout(timer);anim.cancel()};
    return wrap;
  }
  function makeRoute(a,b,width,index,opts={}){
    const requested=opts.count||0;
    let count=requested?({1:1,2:2,3:1,4:2,5:2,6:3,7:3}[requested]||2):pattern[index%pattern.length];
    const spacing=opts.local?4.6:(width<700?5.8:8);
    let g=null,tracks=[];
    // Prefer the requested bundle count; use fewer wires rather than draw over an adjacent pill.
    for(;count>=1;count--){
      const breadth=(count-1)*spacing/2,settings={...opts,breadth};
      g=routeAround(a,b,width,index,settings,geometry(a,b,width,index,settings));
      if(!g)continue;
      tracks=Array.from({length:count},(_,i)=>pinnedTrack(g.points,(i-(count-1)/2)*spacing,a,b)).filter(p=>p.length>1);
      if(tracks.length===count&&tracks.every(p=>clearRoute(p,a,b,opts.obstacles||[a,b],0)))break;
      g=null;
    }
    if(!g||!tracks.length||count<1)return null;
    const moving=!!(opts.movingA||opts.movingB)&&!matchMedia('(max-width:800px)').matches,pad=moving?17:7;
    const all=tracks.flat().concat(g.branch||[]),x=Math.max(0,Math.floor(Math.min(...all.map(v=>v.x))-pad)),y=Math.max(0,Math.floor(Math.min(...all.map(v=>v.y))-pad));
    const w=Math.max(10,Math.min(width-x+4,Math.ceil(Math.max(...all.map(v=>v.x))+pad-x))),h=Math.max(10,Math.ceil(Math.max(...all.map(v=>v.y))+pad-y));
    const local=p=>pt(p.x-x,p.y-y),paths=tracks.map(p=>p.map(local)),svg=document.createElementNS(NS,'svg');
    svg.setAttribute('class','circuit-route '+(opts.local?'local-route ':'')+['tone-green','tone-violet','tone-teal'][index%3]+(index%2?' reverse':''));
    svg.setAttribute('width',String(w));svg.setAttribute('height',String(h));svg.setAttribute('viewBox','0 0 '+w+' '+h);svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
    svg.style.left=x+'px';svg.style.top=y+'px';svg.style.setProperty('--pulse-time',(opts.local?3.15+index%4*.42:3.8+index%4*.72)+'s');svg.style.setProperty('--pulse-delay',(-index*.73-(routeSeed%1))+'s');
    // Batch many fixed wires and pins into a few static SVG path nodes.
    const wires=[0,1].map(parity=>'<path class="circuit-track '+(parity?'wire-alt':'')+'" d="'+paths.filter((_,i)=>i%2===parity).map(chamfer).join(' ')+'"/>').join('');
    const node=(p,center,extra='')=>'<circle class="circuit-node '+extra+'" cx="'+p.x+'" cy="'+p.y+'" r="'+(center?2.1:1.25)+'"/>';
    const pinD=paths.flatMap(p=>[p[0],p.at(-1)]).map(p=>'M'+(p.x+1.15)+' '+p.y+' a1.15 1.15 0 1 0 -2.3 0 a1.15 1.15 0 1 0 2.3 0 Z').join(' ');

    const pulse=(p,secondary=false)=>'<path class="circuit-halo '+(secondary?'secondary-pulse':'')+'" d="'+chamfer(p)+'" pathLength="100"/><path class="circuit-pulse '+(secondary?'secondary-pulse':'')+'" d="'+chamfer(p)+'" pathLength="100"/>';
    const active=index%count,alt=(active+Math.floor(count/2))%count;
    svg.innerHTML=wires+'<path class="circuit-pins" d="'+pinD+'"/>'+node(paths[active][0],true,'wire-start-node')+node(paths[active].at(-1),true,'wire-end-node')+
      
      pulse(paths[active])+(count>=5?pulse(paths[alt],true):'');
    // Only three routes can touch floating badges. Their stationary end never moves.
    // Keep SVG bounds and the central rail fixed; update just local path coordinates.
    if(moving){
      const trackNodes=[...svg.querySelectorAll('.circuit-track')],pins=svg.querySelector('.circuit-pins'),startNode=svg.querySelector('.wire-start-node'),endNode=svg.querySelector('.wire-end-node'),pulseNodes=[...svg.querySelectorAll('.circuit-halo,.circuit-pulse')];
      svg.moveEndpoints=(da,db)=>{
        const p=g.points.map(v=>pt(v.x,v.y)),n=p.length;
        const shift=(v,d)=>{v.x+=d.x;v.y+=d.y};
        if(opts.movingA){
          shift(p[0],da);
          if(n>2){
            const a=g.points[0],b=g.points[1];
            if(Math.abs(b.x-a.x)>=Math.abs(b.y-a.y))p[1].y+=da.y;else p[1].x+=da.x;
          }
        }
        if(opts.movingB){
          shift(p[n-1],db);
          if(n>2){
            const a=g.points[n-2],b=g.points[n-1];
            if(Math.abs(b.x-a.x)>=Math.abs(b.y-a.y))p[n-2].y+=db.y;else p[n-2].x+=db.x;
          }
        }
        const updated=Array.from({length:count},(_,i)=>pinnedTrack(p,(i-(count-1)/2)*spacing,opts.movingA?shiftBox(a,da):a,opts.movingB?shiftBox(b,db):b).map(local));
        if(updated.some(t=>t.length<2))return;
        for(let parity=0;parity<2;parity++)trackNodes[parity]?.setAttribute('d',updated.filter((_,i)=>i%2===parity).map(chamfer).join(' '));
        pins?.setAttribute('d',updated.flatMap(t=>[t[0],t.at(-1)]).map(v=>'M'+(v.x+1.15)+' '+v.y+' a1.15 1.15 0 1 0 -2.3 0 a1.15 1.15 0 1 0 2.3 0 Z').join(' '));
        for(const [node,v] of [[startNode,updated[active][0]],[endNode,updated[active].at(-1)]]){node?.setAttribute('cx',v.x);node?.setAttribute('cy',v.y)}
        pulseNodes.forEach((node,i)=>node.setAttribute('d',chamfer(updated[i<2?active:alt])));
      };
    }
    return moving?svg:compositeRoute(svg,paths[active],index,opts);
  }
  // A pulse ends at a shape. One second later, wash light over that shape's own label.
  const energyTimers=new WeakMap(),lastEnergy=new WeakMap();
  function labelOf(shape){
    if(!shape)return null;
    if(shape.matches('.app-card'))return shape.querySelector('h3');
    if(shape.matches('.float'))return shape.querySelector('b');
    if(shape.matches('.hero-image'))return shape.querySelector('.image-caption strong');
    if(shape.matches('.nav'))return shape.querySelector('.brand>span:not(.brand-mark)');
    if(shape.matches('.about'))return shape.querySelector('h2');
    if(shape.matches('.guide'))return shape.querySelector('strong');
    if(shape.matches('.search'))return shape.querySelector('input');
    if(shape.matches('.download,.music-toggle'))return shape.querySelector(':scope > span:not(.fluid-light)');
    if(shape.matches('.primary,.chip,.version,.feature-tags > span,.nav nav a')){
      const existing=shape.querySelector(':scope > .energy-label');if(existing)return existing;
      const text=[...shape.childNodes].find(n=>n.nodeType===3&&n.textContent.trim());if(!text)return null;
      const span=document.createElement('span');span.className='energy-label';span.textContent=text.textContent;shape.replaceChild(span,text);return span;
    }
    return null; // Icons and unlabeled shapes have no text to illuminate.
  }
  // Instant glow on arrival. A fixed prepared text node avoids adding nested chips mid-animation.
  let activeEnergy=0;
  function queueEnergy(shape,route){
    if(!shape||criticalPause()||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const maxEnergy=document.documentElement.classList.contains('scroll-priority')||document.documentElement.classList.contains('performance-lite')?1:innerWidth<800?2:3;
    if(!route.isConnected||!shape.isConnected||activeEnergy>=maxEnergy)return;
    if(performance.now()-(lastEnergy.get(shape)||-1e9)<2200)return;
    const r=shape.getBoundingClientRect();if(r.bottom<=0||r.top>=innerHeight)return;
    const label=labelOf(shape);if(!label)return;
    lastEnergy.set(shape,performance.now());activeEnergy++;
    let done=false;const finish=()=>{if(done)return;done=true;label.classList.remove('energy-input','energy-travel');activeEnergy=Math.max(0,activeEnergy-1)};
    if(label.matches('input')){label.classList.add('energy-input');setTimeout(finish,900);return}
    label.style.setProperty('--energy-ink',getComputedStyle(label).color||'#e7f7ff');
    label.classList.add('energy-travel');label.addEventListener('animationend',finish,{once:true});setTimeout(finish,1000);
  }
  function prepareLabels(){
    for(const node of document.querySelectorAll('.nav,.primary,.download,.chip,.float,.hero-image,.app-card,.version,.feature-tags > span,.guide,.search,.about,.music-toggle,.nav nav a'))labelOf(node);
  }
  function mount(container,links,width,height,extra=[]){
    const anchors=[];
    for(const item of links)for(const r of [item.a,item.b])if(r&&!anchors.some(x=>sameRect(x,r)))anchors.push(r);
    const obstacles=[...anchors];for(const r of extra)if(r&&!obstacles.some(x=>sameRect(x,r)))obstacles.push(r);
    const degree=new Map(anchors.map(r=>[r,0])),find=r=>anchors.find(x=>sameRect(x,r)),mark=r=>{const key=find(r);if(key)degree.set(key,1+(degree.get(key)||0))};
    function connect(link){
      if(!link.a||!link.b||sameRect(link.a,link.b))return false;
      const opts={...(link.opts||{}),obstacles,scopeHeight:height};
      if(link.a.el?.matches('.float'))opts.movingA=link.a.el;if(link.b.el?.matches('.float'))opts.movingB=link.b.el;
      const route=makeRoute(link.a,link.b,width,serial++,opts);
      if(!route)return false;
      container.append(route);mark(link.a);mark(link.b);
      if(route.moveEndpoints)motionRoutes.push({route,a:opts.movingA||null,b:opts.movingB||null,ax:link.a.l,ay:link.a.t,bx:link.b.l,by:link.b.t,last:null});
      if(observer)observer.observe(route);else{route.classList.add('route-in-view');visibleRoutes.add(route);pulseBudget()}
      route.onPulseArrival=forward=>queueEnergy(forward?link.b.el:link.a.el,route);
      const pulse=route.querySelector('.circuit-pulse');
      if(pulse)pulse.addEventListener('animationiteration',event=>{
        const seconds=parseFloat(getComputedStyle(pulse).animationDuration)||4;
        const iteration=Math.round(event.elapsedTime/seconds),forward=(iteration%2===1)!==route.classList.contains('reverse');
        queueEnergy(forward?link.b.el:link.a.el,route);
      });
      return true;
    }
    const preferredY=container.getBoundingClientRect().top;
    for(const link of links){
      const priority=Math.abs(((link.a?.t||0)+(link.b?.t||0))/2+(container.classList.contains('circuit-local')?preferredY:-window.scrollY));
      enqueue(()=>connect(link),priority);
    }
    // Recovery is split as well: no long loop of failed routes in one frame.
    for(const a of anchors)enqueue(()=>{
      if(degree.get(a)>0)return;
      const dist=r=>Math.hypot((a.l+a.r-r.l-r.r)/2,(a.t+a.b-r.t-r.b)/2);
      const nearby=anchors.filter(b=>!sameRect(a,b)).sort((p,q)=>dist(p)-dist(q));
      for(const b of nearby.slice(0,7))if(connect({a,b,opts:{count:1,local:container.classList.contains('circuit-local')}}))break;
    },100000);
    enqueue(()=>{
      container.dataset.circuitAnchorCount=String(anchors.length);container.dataset.circuitConnectedCount=String(anchors.filter(a=>degree.get(a)>0).length);
      container.dataset.circuitUnconnected=anchors.filter(a=>!degree.get(a)).map(a=>a.el?.id||a.el?.className||'shape').join(',');
    },200000);
  }
  function localCircuit(host,links){
    if(!host||!links.length)return;
    let localLayer=host.querySelector(':scope > .circuit-local');
    if(!localLayer){localLayer=document.createElement('div');localLayer.className='circuit-local';localLayer.setAttribute('aria-hidden','true');host.classList.add('circuit-host');host.prepend(localLayer)}
    else localLayer.replaceChildren();
    const base=host.getBoundingClientRect(),width=base.width;
    const localLinks=links.map(([a,b,options])=>({a:box(a,base),b:box(b,base),opts:{local:true,...options}}));
    const textAndMedia=[...host.querySelectorAll('.brand>span:not(.brand-mark),.app-id h3,.app-id p,.app-id .tag,.app-copy h4,.app-copy>p,details,.app-meta,.media-note,.video-frame,.game-feature,.gallery,.guide ol,.guide p')].map(el=>box(el,base)).filter(Boolean);
    mount(localLayer,localLinks,width,base.height,textAndMedia);
  }
  function rebuild(){
    timer=0;
    if(document.hidden)return;
    if(pauseDecoration()){timer=setTimeout(rebuild,220);return}
    prepareLabels();
    const base=document.body.getBoundingClientRect(),w=Math.max(320,document.documentElement.clientWidth);
    const sig=[w,...[...document.querySelectorAll('.nav,.hero-copy,.hero-image,.primary,.music-toggle,.search,.filters .chip,.app-card,.app-icon,.version,.feature-tags > span,.guide,.download,.about')].map(el=>{
      const r=el.getBoundingClientRect();return [r.left-base.left,r.top-base.top,r.width,r.height].map(n=>Math.round(n/2)).join(':');
    })].join('|');
    if(sig===lastLayout)return;
    lastLayout=sig;buildEpoch++;idleJobs=[];serial=0;motionRoutes=[];visibleRoutes.clear();
    const sel=s=>document.querySelector(s),boxes=s=>[...document.querySelectorAll(s)].map(el=>box(el,base)).filter(Boolean);
    const nav=sel('.nav'),hero=sel('.hero-image'),cta=sel('.hero .primary'),music=sel('#background-music-toggle'),search=sel('.search'),about=sel('.about');
    const floats=[...document.querySelectorAll('.hero-visual .float')].map(el=>({el,box:box(el,base)})).filter(f=>f.box),chips=boxes('.filters .chip'),cards=boxes('.app-card:not([hidden])');
    const g=[];
    const link=(a,b,opts={})=>{if(a&&b)g.push({a,b,opts})};
    link(box(nav,base),box(cta,base),{count:7,side:'l'});
    if(music){link(box(cta,base),box(music,base),{count:3});link(box(music,base),box(hero,base),{count:3,side:'l',enterTop:true,anchorA:'l'})}
    else link(box(cta,base),box(hero,base),{count:5});
    floats.forEach((f,i)=>{
      if(i===0&&music)link(box(music,base),f.box,{count:7,side:'r',anchorA:'r',anchorB:'r',movingB:f.el});
      else link(box(hero,base),f.box,{count:4,side:'r',anchorA:'r',anchorB:'r',movingB:f.el});
    });
    if(floats.length>1)link(floats[0].box,floats[1].box,{count:6,side:'r',movingA:floats[0].el,movingB:floats[1].el});

    link(box(hero,base),box(search,base),{count:7,side:'l'});
    if(chips.length){
      const input=box(search,base);
      for(let i=0;i<chips.length;i++)link(input,chips[i],{count:[3,4,5,6][i%4],directGap:true,side:i%2?'r':'l'});
      for(let i=1;i<chips.length;i++)link(chips[i-1],chips[i],{count:3});
    }
    if(cards.length){
      if(chips.length){for(const i of [...new Set([0,chips.length-1])])link(chips[i],cards[0],{count:i?7:5,directGap:true,side:i%2?'r':'l'})}
      else link(box(search,base)||box(hero,base),cards[0],{count:7,side:'r'});
      for(let i=1;i<cards.length;i++)link(cards[i-1],cards[i],{count:i%2?5:7});link(cards.at(-1),box(about,base),{count:5,side:'l'})}
    else link(box(search,base),box(about,base),{count:4});
    observer?.disconnect();document.querySelectorAll('.circuit-route').forEach(el=>el.disposePulse?.());layer.replaceChildren();document.querySelectorAll('.circuit-local').forEach(el=>el.remove());
    if('IntersectionObserver'in window)observer=new IntersectionObserver(entries=>{
      for(const entry of entries){entry.target.classList.toggle('route-in-view',entry.isIntersecting);if(entry.isIntersecting)visibleRoutes.add(entry.target);else{visibleRoutes.delete(entry.target);entry.target.classList.remove('route-visible');entry.target.setPulseActive?.(false)}}
      pulseBudget();
    },{threshold:0});
    const outsideText=boxes('.hero-copy h1,.hero-copy>p,.hero-copy .eyebrow,.hero-note>span,.catalog-head h2,.catalog-head p,.catalog-head .eyebrow,.install-note,.footer');
    mount(layer,g,w,Math.max(document.body.scrollHeight,base.height),outsideText);
    // Small nav shapes form a separate circuit under the glass, not across labels.
    if(nav){const controls=[nav.querySelector('.brand-mark'),...nav.querySelectorAll('nav a,nav button')].filter(Boolean);localCircuit(nav,controls.slice(1).map((el,i)=>[controls[i],el,{count:i?3:4,top:i===0}]))}
    // Connect product icons, version chips, feature pills, metadata and download controls.
    function buildCard(card){
      const icon=card.querySelector('.app-icon'),version=card.querySelector('.version'),tags=[...card.querySelectorAll('.feature-tags > span')],download=card.querySelector('.download'),guide=card.querySelector('.guide'),pairs=[];
      if(icon&&version)pairs.push([icon,version,{top:true,count:4}]);
      if(tags.length){if(version)pairs.push([version,tags[0],{count:3,side:'r',enterTop:true,anchorA:'r'}]);for(let i=1;i<tags.length;i++)pairs.push([tags[i-1],tags[i],{count:i%2?3:4,directGap:true}])}
      if(guide&&tags.length)pairs.push([tags.at(-1),guide,{count:4,side:'r',anchorA:'r',anchorB:'r'}]);
      if(download&&(guide||tags.length||version))pairs.push([guide||tags.at(-1)||version,download,{count:4,side:'r',anchorA:'r',anchorB:'r'}]);
      localCircuit(card,pairs);
    }
    localVisibilityObserver?.disconnect();
    if('IntersectionObserver'in window){
      const epoch=buildEpoch;
      localVisibilityObserver=new IntersectionObserver(entries=>{
        if(epoch!==buildEpoch)return;
        for(const e of entries)if(e.isIntersecting){localVisibilityObserver.unobserve(e.target);buildCard(e.target)}
        idleJobs.sort((a,b)=>a.priority-b.priority);pump();
      },{rootMargin:'480px 0px'});
      for(const card of document.querySelectorAll('.app-card:not([hidden])'))localVisibilityObserver.observe(card);
    }else for(const card of document.querySelectorAll('.app-card:not([hidden])'))buildCard(card);
    idleJobs.sort((a,b)=>a.priority-b.priority);pump();
  }
  function schedule(){clearTimeout(timer);timer=setTimeout(rebuild,260)}
  function motionAllowed(){
    const root=document.documentElement;
    return !matchMedia('(max-width:800px)').matches&&heroInView&&!document.hidden&&!root.classList.contains('scroll-priority')&&!root.classList.contains('media-priority')&&!root.classList.contains('download-priority')&&!root.classList.contains('performance-lite')&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  function trackMotion(now){
    motionFrame=0;if(!motionAllowed())return;if(now-lastMotion<70){motionFrame=requestAnimationFrame(trackMotion);return}lastMotion=now;
    // Read the two floating bounds first; then update only their four narrow paths.
    const base=document.body.getBoundingClientRect(),cache=new Map();
    const position=el=>{if(!cache.has(el))cache.set(el,box(el,base));return cache.get(el)};
    for(const item of motionRoutes){
      if(!item.route.classList.contains('route-in-view'))continue;
      const a=item.a?position(item.a):null,b=item.b?position(item.b):null;
      const da=a?pt(a.l-item.ax,a.t-item.ay):pt(0,0),db=b?pt(b.l-item.bx,b.t-item.by):pt(0,0);
      const key=[da.x,da.y,db.x,db.y].map(v=>Math.round(v*2)/2).join(',');
      if(key!==item.last){item.last=key;item.route.moveEndpoints(da,db)}
    }
    motionFrame=requestAnimationFrame(trackMotion);
  }
  function syncMotion(){if(motionAllowed()){if(!motionFrame)motionFrame=requestAnimationFrame(trackMotion)}else if(motionFrame){cancelAnimationFrame(motionFrame);motionFrame=0}}
  setTimeout(rebuild,60);
  let layoutWidth=document.documentElement.clientWidth;window.addEventListener('resize',()=>{const w=document.documentElement.clientWidth;if(Math.abs(w-layoutWidth)>1){layoutWidth=w;schedule();syncMotion()}},{passive:true});window.addEventListener('load',schedule,{once:true});
  setInterval(()=>{if(!pauseDecoration()&&visibleRoutes.size>(innerWidth<800?5:9)){activeTurn+=3;pulseBudget()}},6500);
  if('ResizeObserver'in window){resizeObserver=new ResizeObserver(schedule);for(const el of document.querySelectorAll('.nav,.hero,.hero-image,.catalog,.app-card,.about'))resizeObserver.observe(el)}
  if('IntersectionObserver'in window){const hero=document.querySelector('.hero');if(hero)new IntersectionObserver(entries=>{heroInView=entries[0].isIntersecting;syncMotion()},{threshold:0}).observe(hero)}
  if('MutationObserver'in window)new MutationObserver(()=>{syncMotion();pulseBudget()}).observe(document.documentElement,{attributes:true,attributeFilter:['class']});
  document.addEventListener('visibilitychange',()=>{syncMotion();pulseBudget();if(!document.hidden)schedule()});syncMotion();
  document.fonts?.ready.then(schedule).catch(()=>{});
})();
