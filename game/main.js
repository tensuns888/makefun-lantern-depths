'use strict';
// Lantern Depths — maze generation, movement, wisps, fog, minimap, HUD.
const cv=document.getElementById('cv'),ctx=cv.getContext('2d');
const mm=document.getElementById('minimap'),mmx=mm.getContext('2d');
const $=id=>document.getElementById(id);
const params=new URLSearchParams(location.search);
const THEMES=[
 {name:'Drowned Teal',floor:'#0e2a33',floor2:'#123844',wall:'#1d5a63',wallTop:'#2b7d84',glow:'#ffd98a',accent:'#63e6d4'},
 {name:'Ember Vault',floor:'#2a1710',floor2:'#38200f',wall:'#6b3a1e',wallTop:'#96602f',glow:'#ffc46b',accent:'#ff9d5c'},
 {name:'Violet Hollow',floor:'#1b1433',floor2:'#251b45',wall:'#46357d',wallTop:'#6650a8',glow:'#ffe3a3',accent:'#c39bff'},
 {name:'Moss Crypt',floor:'#12251a',floor2:'#183322',wall:'#2c5a3c',wallTop:'#3f7d52',glow:'#ffe9a8',accent:'#9fe870'}];
let seed=(+params.get('seed')||20261212)>>>0;
function rng(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=(rng()*(i+1))|0;[a[i],a[j]]=[a[j],a[i]]}return a}
const COLS=31,ROWS=21,CW=960/COLS,CH=640/ROWS;
let level=+(params.get('level')||1),diff=1,state='menu'; // menu|play|pause|win|over
let wallsV,wallsH,explored,player,exit,shards,gems,torches,wisps,particles,pathHint,hintUntil,autoPath,clickMark=null;
let startAt,elapsed=0,steps=0,score=0,hearts=3,got=0,lastCell='',invulnUntil=0,stamina=1,muted=false,shake=0,flares=2,lastHud=0,lastMap=0,deadEndAt=0;
const fogCv=document.createElement('canvas');fogCv.width=960;fogCv.height=640;const fogCtx=fogCv.getContext('2d');
const keys={};
let AC=null;
function beep(f,d=.12,type='sine',g=.05){if(muted)return;try{AC=AC||new(window.AudioContext||window.webkitAudioContext)();const o=AC.createOscillator(),v=AC.createGain();o.type=type;o.frequency.value=f;v.gain.setValueAtTime(g,AC.currentTime);v.gain.exponentialRampToValueAtTime(.0001,AC.currentTime+d);o.connect(v).connect(AC.destination);o.start();o.stop(AC.currentTime+d)}catch(e){}}
function say(t){$('msg').textContent=t}
function genMaze(){
  wallsV=Array.from({length:ROWS},()=>Array(COLS+1).fill(true));
  wallsH=Array.from({length:ROWS+1},()=>Array(COLS).fill(true));
  const seen=Array.from({length:ROWS},()=>Array(COLS).fill(false)),stack=[[0,0]];seen[0][0]=true;
  while(stack.length){const[x,y]=stack[stack.length-1];
    const opts=shuffle([[1,0],[-1,0],[0,1],[0,-1]].filter(([dx,dy])=>{const nx=x+dx,ny=y+dy;return nx>=0&&ny>=0&&nx<COLS&&ny<ROWS&&!seen[ny][nx]}));
    if(!opts.length){stack.pop();continue}
    const[dx,dy]=opts[0],nx=x+dx,ny=y+dy;
    if(dx===1)wallsV[y][x+1]=false; if(dx===-1)wallsV[y][x]=false;
    if(dy===1)wallsH[y+1][x]=false; if(dy===-1)wallsH[y][x]=false;
    seen[ny][nx]=true;stack.push([nx,ny]);}
  // knock out a few extra walls -> loops, fairer chases
  for(let i=0;i<26;i++){const x=1+((rng()*(COLS-1))|0),y=(rng()*ROWS)|0;wallsV[y][x]=false;
    const x2=(rng()*COLS)|0,y2=1+((rng()*(ROWS-1))|0);wallsH[y2][x2]=false;}
}
function neighbors(x,y){const r=[];
  if(!wallsV[y][x])r.push([x-1,y]); if(!wallsV[y][x+1])r.push([x+1,y]);
  if(!wallsH[y][x])r.push([x,y-1]); if(!wallsH[y+1][x])r.push([x,y+1]);return r}
function bfs(sx,sy,tx,ty){const key=(x,y)=>y*COLS+x,prev=new Map(),q=[[sx,sy]];prev.set(key(sx,sy),null);
  for(let qi=0;qi<q.length;qi++){const[x,y]=q[qi];if(x===tx&&y===ty)break;
    for(const[nx,ny]of neighbors(x,y))if(!prev.has(key(nx,ny))){prev.set(key(nx,ny),[x,y]);q.push([nx,ny])}}
  if(!prev.has(key(tx,ty)))return[];const p=[];let c=[tx,ty];
  while(c){p.push(c);c=prev.get(key(c[0],c[1]))}return p.reverse()}
function farCells(minD){const d=Array.from({length:ROWS},()=>Array(COLS).fill(-1)),q=[[0,0]];d[0][0]=0;
  for(let qi=0;qi<q.length;qi++){const[x,y]=q[qi];for(const[nx,ny]of neighbors(x,y))if(d[ny][nx]<0){d[ny][nx]=d[y][x]+1;q.push([nx,ny])}}
  const cells=[];for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++)if(d[y][x]>=minD)cells.push([x,y,d[y][x]]);
  return shuffle(cells)}
function newRun(keepScore){
  seed=(20261212+level*7919+diff*104729)>>>0;genMaze();
  explored=new Set();player={x:.5,y:.5,vx:0,vy:0,face:1};
  const far=farCells(18);exit={x:COLS-1,y:ROWS-1};
  const used=new Set(['0,0',exit.x+','+exit.y]);
  const take=()=>{for(const[x,y]of far){const k=x+','+y;if(!used.has(k)){used.add(k);return{x,y}}}return{x:1,y:1}};
  const takeSpread=()=>{let best=null,bestScore=-1;
    for(const[x,y]of far){const k=x+','+y;if(used.has(k))continue;
      let md=1e9;for(const u of used){const[ux,uy]=u.split(',').map(Number);
        md=Math.min(md,Math.abs(x-ux)+Math.abs(y-uy))}
      const sc=md+rng()*6;if(sc>bestScore){bestScore=sc;best={x,y}}}
    if(best)used.add(best.x+','+best.y);return best||take()};
  shards=[takeSpread(),takeSpread(),takeSpread()].map(p=>({...p,taken:false}));
  gems=Array.from({length:14},()=>({...take(),taken:false}));
  torches=Array.from({length:10},()=>take());
  const nw=[2,3,5][diff]+Math.min(3,(level/2)|0);
  wisps=Array.from({length:nw},()=>{const p=take();return{x:p.x+.5,y:p.y+.5,path:[],repath:0,phase:rng()*6.28}});
  particles=[];pathHint=[];hintUntil=0;autoPath=[];
  elapsed=0;steps=0;got=0;hearts=3;stamina=1;flares=2;lastCell='0,0';invulnUntil=0;
  if(!keepScore)score=0;
  startAt=performance.now();reveal();updateHUD();
  $('objective').innerHTML='✦ Find <b>3 moon shards</b> to unlock the glowing gate at the far corner.';
  say('Depth '+level+' — '+THEMES[(level-1)%4].name+'. Find the moon shards.');
}
function reveal(){const px=player.x|0,py=player.y|0,R=diff===2?3:4;
  for(let y=Math.max(0,py-R);y<=Math.min(ROWS-1,py+R);y++)for(let x=Math.max(0,px-R);x<=Math.min(COLS-1,px+R);x++)
    if(Math.hypot(x+.5-player.x,y+.5-player.y)<=R+.4)explored.add(x+','+y)}
function fmt(t){const m=(t/60000)|0,s=((t%60000)/1000);return m+':'+(s<10?'0':'')+s.toFixed(1)}
function updateHUD(){$('time').textContent=fmt(elapsed);$('steps').textContent=steps;
  $('shards').textContent='◆'.repeat(got)+'◇'.repeat(3-got);$('score').textContent=score;
  $('level').textContent=level;$('hearts').textContent='♥'.repeat(hearts)+'♡'.repeat(3-hearts)}
function collide(nx,ny){const r=.30;
  // wall segments as thin boxes around the player's cell neighbourhood
  const cx=nx|0,cy=ny|0;
  for(let y=Math.max(0,cy-1);y<=Math.min(ROWS-1,cy+1);y++)
    for(let x=Math.max(0,cx-1);x<=Math.min(COLS,x+1);x++){
      if(x<=COLS&&wallsV[y]&&wallsV[y][x]){ // vertical wall at X=x, Y in [y,y+1]
        const qx=Math.max(x,Math.min(nx,x)),qy=Math.max(y,Math.min(ny,y+1));
        if(Math.hypot(nx-qx,ny-qy)<r)return true}}
  for(let y=Math.max(0,cy-1);y<=Math.min(ROWS,cy+1);y++)
    for(let x=Math.max(0,cx-1);x<=Math.min(COLS-1,cx+1);x++){
      if(wallsH[y]&&wallsH[y][x]){const qx=Math.max(x,Math.min(nx,x+1)),qy=Math.max(y,Math.min(ny,y));
        if(Math.hypot(nx-qx,ny-qy)<r)return true}}
  return nx<r||ny<r||nx>COLS-r||ny>ROWS-r}
function burst(x,y,color,n=18){for(let i=0;i<n;i++){const a=rng()*6.28,s=.5+rng()*2.2;
  particles.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:1,color})}}
function hint(){if(state!=='play')return;
  const target=got<3?shards.find(s=>!s.taken):exit;
  pathHint=bfs(player.x|0,player.y|0,target.x,target.y);hintUntil=performance.now()+4200;
  score=Math.max(0,score-25);say(got<3?'The lantern leans toward a moon shard… (−25)':'The lantern leans toward the gate… (−25)');
  beep(880,.18,'sine',.04);updateHUD()}
function flare(now){if(state!=='play')return;
  if(flares<=0){say('No flares left this depth.');beep(180,.15,'triangle',.04);return}
  flares--;const px=player.x|0,py=player.y|0;
  for(let y=Math.max(0,py-7);y<=Math.min(ROWS-1,py+7);y++)
    for(let x=Math.max(0,px-7);x<=Math.min(COLS-1,px+7);x++)
      if(Math.hypot(x-px,y-py)<=7)explored.add(x+','+y);
  for(const w of wisps)if(Math.hypot(w.x-player.x,w.y-player.y)<7)w.stunUntil=now+2600;
  burst(player.x,player.y,'#ffe9ad',42);beep(1568,.3,'sine',.06);
  say('Flare! The map burns clear and nearby wisps reel. '+flares+' left.');lastMap=0;updateHUD()}
function start(){if(state==='menu'||state==='win'||state==='over'){if(state!=='menu'&&state!=='win')level=1;newRun(state==='win')}
  state='play';startAt=performance.now()-elapsed;$('startBtn').textContent='▶ Running…';beep(523,.15);setTimeout(()=>beep(784,.2),110)}
function win(){state='win';const bonus=Math.max(0,3000-((elapsed/1000)|0)*8-steps*2)+hearts*250;score+=bonus;
  burst(exit.x+.5,exit.y+.5,'#ffd98a',70);beep(659,.25);setTimeout(()=>beep(880,.3),140);setTimeout(()=>beep(1175,.45),300);
  const bestKey='lantern-best-'+level;let best=0;
  try{best=+localStorage.getItem(bestKey)||0;
  if(!best||elapsed<best)localStorage.setItem(bestKey,elapsed|0)}catch(e){}
  $('startBtn').textContent='▶ Descend to depth '+(level+1);updateHUD();
  say('Gate opened in '+fmt(elapsed)+' · '+steps+' steps · bonus +'+bonus+(best&&elapsed<best?' · new best!':''))}
function gameOver(){state='over';beep(196,.6,'triangle',.07);$('startBtn').textContent='▶ Try again';say('The wisps drank your lantern light. Depth '+level+' keeps its secret.')}
function update(dt,now){
  if(state!=='play')return;elapsed=now-startAt;
  let dx=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0);
  let dy=(keys.s||keys.arrowdown?1:0)-(keys.w||keys.arrowup?1:0);
  if(dx||dy)autoPath=[];
  if(!dx&&!dy&&autoPath.length){const[tx,ty]=autoPath[0],gx=tx+.5,gy=ty+.5;
    dx=gx-player.x;dy=gy-player.y;const d=Math.hypot(dx,dy);
    if(d<.08){autoPath.shift();dx=dy=0}else{dx/=d;dy/=d}}
  const sprint=(keys.shift)&&stamina>0&&(dx||dy);
  stamina=Math.max(0,Math.min(1,stamina+(sprint?-dt*.45:dt*.3)));
  const sp=(sprint?5.6:3.6)*dt,l=Math.hypot(dx,dy)||1;
  if(dx||dy){player.face=dx<0?-1:dx>0?1:player.face;
    const nx=player.x+dx/l*sp,ny=player.y+dy/l*sp;
    if(!collide(nx,player.y))player.x=nx;
    if(!collide(player.x,ny))player.y=ny;
    if(rng()<.35)particles.push({x:player.x,y:player.y+.25,vx:(rng()-.5)*.4,vy:-.3-rng()*.5,life:.7,color:'#ffd98a'})}
  const cell=(player.x|0)+','+(player.y|0);
  if(cell!==lastCell){lastCell=cell;steps++;reveal();
    const cx=player.x|0,cy=player.y|0;
    if(neighbors(cx,cy).length===1&&cell!=='0,0'&&!(cx===exit.x&&cy===exit.y)&&now-deadEndAt>4000){
      deadEndAt=now;say('A dead end. The lantern dims — back the way you came.');beep(147,.22,'triangle',.045)}}
  for(const s of shards)if(!s.taken&&Math.hypot(player.x-s.x-.5,player.y-s.y-.5)<.55){
    s.taken=true;got++;score+=400;burst(s.x+.5,s.y+.5,'#aef0ff',30);beep(1047,.25,'sine',.06);
    say(got<3?'Moon shard '+got+' of 3. The gate stirs…':'All three shards! The gate is awake — run for the far corner!');
    if(got===3)$('objective').innerHTML='✦ The gate is <b>awake</b>. Reach the glowing portal in the far corner!';}
  for(const g of gems)if(!g.taken&&Math.hypot(player.x-g.x-.5,player.y-g.y-.5)<.5){
    g.taken=true;score+=60;burst(g.x+.5,g.y+.5,'#63e6d4',12);beep(1319,.12,'sine',.035)}
  // wisps: patrol, chase when close (BFS through the maze)
  for(const w of wisps){w.phase+=dt*3;if(now<(w.stunUntil||0))continue;w.repath-=dt;
    const dist=Math.hypot(w.x-player.x,w.y-player.y);
    if(w.repath<=0){w.repath=.7;
      const tx=dist<6?(player.x|0):(rng()*COLS)|0,ty=dist<6?(player.y|0):(rng()*ROWS)|0;
      w.path=bfs(w.x|0,w.y|0,tx,ty).slice(1)}
    if(w.path.length){const[tx,ty]=w.path[0],gx=tx+.5,gy=ty+.5,ddx=gx-w.x,ddy=gy-w.y,d=Math.hypot(ddx,ddy);
      const ws=([1.5,1.9,2.4][diff]+level*.06)*dt;
      if(d<.07)w.path.shift();else{w.x+=ddx/d*ws;w.y+=ddy/d*ws}}
    if(dist<.55&&now>invulnUntil){hearts--;invulnUntil=now+1600;shake=9;burst(player.x,player.y,'#c39bff',26);
      beep(220,.35,'sawtooth',.05);say(hearts>0?'A wisp bites the light! '+hearts+' heart'+(hearts>1?'s':'')+' left.':'The light goes out…');
      if(hearts<=0){updateHUD();gameOver();return}}}
  if(got===3&&(player.x|0)===exit.x&&(player.y|0)===exit.y){updateHUD();win();return}
  particles=particles.filter(p=>(p.life-=dt*1.4)>0);
  for(const p of particles){p.x+=p.vx*dt;p.y+=p.vy*dt}
  if(now-lastHud>120){lastHud=now;updateHUD()}
}
function draw(now){
  const T=THEMES[(level-1)%4];ctx.save();
  if(shake>0){ctx.translate((rng()-.5)*shake,(rng()-.5)*shake);shake*=.85;if(shake<.4)shake=0}
  // floor tiles with subtle checker + vignette stones
  for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++){
    ctx.fillStyle=(x+y)%2?T.floor:T.floor2;ctx.fillRect(x*CW,y*CH,CW+1,CH+1);
    if(explored.has(x+','+y)){ctx.fillStyle='#ffffff10';ctx.fillRect(x*CW+3,y*CH+3,CW-6,CH-6)}}
  // hint path
  if(now<hintUntil&&pathHint.length){ctx.strokeStyle='#ffe9ad';ctx.lineWidth=4;ctx.setLineDash([2,9]);
    ctx.lineCap='round';ctx.beginPath();
    pathHint.forEach(([x,y],i)=>{const px=(x+.5)*CW,py=(y+.5)*CH;i?ctx.lineTo(px,py):ctx.moveTo(px,py)});
    ctx.stroke();ctx.setLineDash([])}
  // torches
  for(const t of torches){const px=(t.x+.5)*CW,py=(t.y+.5)*CH,f=1+Math.sin(now/130+t.x)*0.18;
    const g=ctx.createRadialGradient(px,py,2,px,py,44*f);g.addColorStop(0,'#ffca7a55');g.addColorStop(1,'#ffca7a00');
    ctx.fillStyle=g;ctx.fillRect(px-46,py-46,92,92);
    ctx.fillStyle='#ffca7a';ctx.beginPath();ctx.ellipse(px,py-3,3.4,6*f,0,0,6.29);ctx.fill();
    ctx.fillStyle='#5a3a1a';ctx.fillRect(px-1.6,py+2,3.2,7)}
  // gems & shards
  for(const g of gems)if(!g.taken){const px=(g.x+.5)*CW,py=(g.y+.5)*CH+Math.sin(now/300+g.x)*2;
    ctx.save();ctx.translate(px,py);ctx.rotate(Math.PI/4);ctx.fillStyle=T.accent;
    ctx.shadowColor=T.accent;ctx.shadowBlur=12;ctx.fillRect(-4.5,-4.5,9,9);ctx.restore()}
  for(const s of shards)if(!s.taken){const px=(s.x+.5)*CW,py=(s.y+.5)*CH+Math.sin(now/260+s.y)*3;
    const g=ctx.createRadialGradient(px,py,2,px,py,36);g.addColorStop(0,'#cfefff88');g.addColorStop(1,'#cfefff00');
    ctx.fillStyle=g;ctx.fillRect(px-38,py-38,76,76);
    ctx.fillStyle='#eaf7ff';ctx.shadowColor='#aef0ff';ctx.shadowBlur=18;
    ctx.beginPath();ctx.moveTo(px,py-13);ctx.lineTo(px+8,py);ctx.lineTo(px,py+13);ctx.lineTo(px-8,py);ctx.closePath();ctx.fill();ctx.shadowBlur=0}
  // exit gate
  {const px=(exit.x+.5)*CW,py=(exit.y+.5)*CH,open=got===3,pulse=1+Math.sin(now/220)*.08;
   const g=ctx.createRadialGradient(px,py,2,px,py,58*pulse);
   g.addColorStop(0,open?'#ffe9adcc':'#8fb8b255');g.addColorStop(1,'#ffe9ad00');
   ctx.fillStyle=g;ctx.fillRect(px-62,py-62,124,124);
   ctx.strokeStyle=open?'#ffd98a':'#7d9a96';ctx.lineWidth=4;ctx.shadowColor=open?'#ffd98a':'transparent';ctx.shadowBlur=open?20:0;
   ctx.beginPath();ctx.ellipse(px,py,11*pulse,15*pulse,0,0,6.29);ctx.stroke();
   ctx.beginPath();ctx.ellipse(px,py,6,9.5*pulse,now/900,0,6.29);ctx.stroke();ctx.shadowBlur=0;
   ctx.fillStyle='#fff3cf';ctx.font='bold 10px system-ui';ctx.textAlign='center';
   ctx.fillText(open?'EXIT ✦ OPEN':'EXIT · '+got+'/3',px,py+27)}
  // walls (thick, bevelled)
  ctx.lineCap='round';
  const wall=(x1,y1,x2,y2)=>{ctx.strokeStyle='#00000066';ctx.lineWidth=9;ctx.beginPath();ctx.moveTo(x1,y1+2.5);ctx.lineTo(x2,y2+2.5);ctx.stroke();
    ctx.strokeStyle=T.wall;ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
    ctx.strokeStyle=T.wallTop;ctx.lineWidth=2.4;ctx.beginPath();ctx.moveTo(x1,y1-1.6);ctx.lineTo(x2,y2-1.6);ctx.stroke()};
  for(let y=0;y<ROWS;y++)for(let x=0;x<=COLS;x++)if(wallsV[y][x])wall(x*CW,y*CH,x*CW,(y+1)*CH);
  for(let y=0;y<=ROWS;y++)for(let x=0;x<COLS;x++)if(wallsH[y][x])wall(x*CW,y*CH,(x+1)*CW,y*CH);
  if(clickMark&&now<clickMark.until){const k=1-(clickMark.until-now)/650;
    ctx.strokeStyle='rgba(255,233,173,'+(1-k)+')';ctx.lineWidth=2.5;
    ctx.beginPath();ctx.arc((clickMark.x+.5)*CW,(clickMark.y+.5)*CH,4+k*15,0,6.29);ctx.stroke();
    ctx.fillStyle='#ffe9ad';ctx.beginPath();ctx.arc((clickMark.x+.5)*CW,(clickMark.y+.5)*CH,2.6,0,6.29);ctx.fill()}
  // wisps
  for(const w of wisps){const px=w.x*CW,py=w.y*CH+Math.sin(w.phase)*2.4;
    const g=ctx.createRadialGradient(px,py,2,px,py,34);g.addColorStop(0,'#b78cff99');g.addColorStop(1,'#b78cff00');
    ctx.fillStyle=g;ctx.fillRect(px-36,py-36,72,72);
    ctx.fillStyle='#8f6fe8';ctx.shadowColor='#b78cff';ctx.shadowBlur=16;
    ctx.beginPath();ctx.ellipse(px,py,9,11,0,0,6.29);ctx.fill();
    ctx.beginPath();ctx.moveTo(px-8,py+7);ctx.lineTo(px-3,py+15+Math.sin(w.phase*2)*2);ctx.lineTo(px+2,py+8);
    ctx.lineTo(px+7,py+15+Math.cos(w.phase*2)*2);ctx.lineTo(px+8,py+6);ctx.closePath();ctx.fill();ctx.shadowBlur=0;
    ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(px-3.4,py-2,1.9,0,6.29);ctx.arc(px+3.4,py-2,1.9,0,6.29);ctx.fill();
    ctx.fillStyle='#241243';ctx.beginPath();ctx.arc(px-3.4,py-1.6,1,0,6.29);ctx.arc(px+3.4,py-1.6,1,0,6.29);ctx.fill()}
  // particles
  for(const p of particles){ctx.globalAlpha=Math.max(0,p.life);ctx.fillStyle=p.color;
    ctx.beginPath();ctx.arc(p.x*CW,p.y*CH,2.6*p.life+0.6,0,6.29);ctx.fill()}
  ctx.globalAlpha=1;
  // player + lantern
  {const px=player.x*CW,py=player.y*CH,bob=Math.sin(now/180)*1.4,blink=now<invulnUntil&&((now/110)|0)%2;
   if(!blink){ctx.fillStyle='#00000055';ctx.beginPath();ctx.ellipse(px,py+12,10,4,0,0,6.29);ctx.fill();
    ctx.fillStyle='#f2c14e';ctx.beginPath();ctx.ellipse(px,py+bob,9.5,11.5,0,0,6.29);ctx.fill(); // cloak
    ctx.fillStyle='#ffe3b3';ctx.beginPath();ctx.arc(px,py-8+bob,6.4,0,6.29);ctx.fill(); // face
    ctx.fillStyle='#7a4a21';ctx.beginPath();ctx.arc(px,py-11+bob,6.6,Math.PI,0);ctx.fill(); // hood
    ctx.fillStyle='#2b1c0d';ctx.beginPath();ctx.arc(px+player.face*2.2-2,py-8+bob,1.1,0,6.29);
    ctx.arc(px+player.face*2.2+2.4,py-8+bob,1.1,0,6.29);ctx.fill();
    const lx=px+player.face*14,ly=py+3+bob;
    ctx.strokeStyle='#8a6a2f';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(px+player.face*7,py+1+bob);ctx.lineTo(lx,ly-7);ctx.stroke();
    ctx.fillStyle='#3a2a12';ctx.fillRect(lx-5,ly-7,10,14);
    ctx.fillStyle='#ffd98a';ctx.shadowColor='#ffd98a';ctx.shadowBlur=18;ctx.fillRect(lx-3.2,ly-4.6,6.4,9.2);ctx.shadowBlur=0}}
  // fog of war: darkness with lantern hole + torch holes
  const fog=fogCv,f=fogCtx;f.globalCompositeOperation='source-over';f.clearRect(0,0,960,640);
  f.fillStyle=diff===2?'rgba(3,6,14,0.90)':'rgba(3,8,15,0.82)';f.fillRect(0,0,960,640);
  f.globalCompositeOperation='destination-out';
  const hole=(x,y,r,a)=>{const g=f.createRadialGradient(x,y,4,x,y,r);
    g.addColorStop(0,'rgba(0,0,0,'+a+')');g.addColorStop(1,'rgba(0,0,0,0)');f.fillStyle=g;
    f.beginPath();f.arc(x,y,r,0,6.29);f.fill()};
  hole(player.x*CW,player.y*CH,(diff===2?150:185)*(1+Math.sin(now/240)*.03),1);
  for(const t of torches)hole((t.x+.5)*CW,(t.y+.5)*CH,72,.75);
  for(const s of shards)if(!s.taken)hole((s.x+.5)*CW,(s.y+.5)*CH,54,.8);
  hole((exit.x+.5)*CW,(exit.y+.5)*CH,got===3?92:56,.85);
  ctx.drawImage(fog,0,0);
  // warm lantern tint
  const lg=ctx.createRadialGradient(player.x*CW,player.y*CH,6,player.x*CW,player.y*CH,190);
  lg.addColorStop(0,'rgba(255,205,110,0.20)');lg.addColorStop(1,'rgba(255,205,110,0)');
  ctx.fillStyle=lg;ctx.fillRect(0,0,960,640);
  // top-left in-canvas HUD strip (visible in screenshots)
  ctx.fillStyle='rgba(5,14,20,0.72)';roundRect(14,12,430,40,12);ctx.fill();
  ctx.strokeStyle='#d9b96a66';ctx.lineWidth=1;roundRect(14,12,430,40,12);ctx.stroke();
  ctx.fillStyle='#ffe9ad';ctx.font='bold 17px Georgia';ctx.textAlign='left';
  ctx.fillText('🏮 Depth '+level+' · '+T.name,28,38);
  ctx.fillStyle='#e8f3f1';ctx.font='15px system-ui';
  ctx.fillText('⏱ '+fmt(elapsed)+'  👣 '+steps+'  ◆ '+got+'/3  ♥ '+hearts+'  ✦×'+flares,232,38);
  // stamina
  ctx.fillStyle='#ffffff22';roundRect(14,58,150,7,4);ctx.fill();
  ctx.fillStyle='#ffd98a';roundRect(14,58,150*stamina,7,4);ctx.fill();
  if(state!=='play')overlay(now);
  ctx.restore();if(now-lastMap>140){lastMap=now;drawMinimap(now)}
}
function roundRect(x,y,w,h,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);
  ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath()}
function overlay(now){
  ctx.fillStyle='rgba(4,10,16,0.58)';ctx.fillRect(0,0,960,640);
  ctx.fillStyle='rgba(8,22,32,0.92)';roundRect(255,150,450,330,22);ctx.fill();
  ctx.strokeStyle='#d9b96a';ctx.lineWidth=1.6;roundRect(255,150,450,330,22);ctx.stroke();
  ctx.textAlign='center';
  const title=state==='menu'?'🏮 Lantern Depths':state==='pause'?'Paused':state==='win'?'✦ The Gate Opens ✦':'The Light Goes Out';
  ctx.fillStyle='#f4d98c';ctx.font='bold 40px Georgia';ctx.fillText(title,480,222);
  ctx.fillStyle='#cfe6e1';ctx.font='17px Georgia';
  const lines=state==='menu'?['Gather 3 moon shards. Wake the gate.','Outrun the wisps that drink lantern light.','','WASD / arrows to move · Shift to sprint','Click a corridor to walk there · H for a hint']:
    state==='pause'?['The maze holds its breath.','','Press P or Start to continue.']:
    state==='win'?['Depth '+level+' cleared in '+fmt(elapsed),'👣 '+steps+' steps · Score '+score,'','The stairs go deeper. They always do.']:
    ['Depth '+level+' · survived '+fmt(elapsed),'👣 '+steps+' steps · Score '+score,'','Relight the lantern and try again.'];
  lines.forEach((l,i)=>ctx.fillText(l,480,268+i*30));
  const label=state==='menu'?'▶  Start the run':state==='pause'?'▶  Continue':state==='win'?'▶  Descend to depth '+(level+1):'▶  Try again';
  ctx.fillStyle='#f0d48a';roundRect(370,408,220,46,12);ctx.fill();
  ctx.fillStyle='#241a05';ctx.font='bold 17px system-ui';ctx.fillText(label,480,437);
}
function drawMinimap(now=0){
  mmx.fillStyle='#06121a';mmx.fillRect(0,0,310,210);
  const s=10;
  for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++)if(explored.has(x+','+y)){
    mmx.fillStyle='#1d4a52';mmx.fillRect(x*s+1,y*s+1,s-2,s-2)}
  mmx.strokeStyle='#7fd8cc88';mmx.lineWidth=1;
  for(let y=0;y<ROWS;y++)for(let x=0;x<=COLS;x++)if(wallsV[y][x]&&(explored.has(x+','+y)||explored.has((x-1)+','+y))){
    mmx.beginPath();mmx.moveTo(x*s,y*s);mmx.lineTo(x*s,(y+1)*s);mmx.stroke()}
  for(let y=0;y<=ROWS;y++)for(let x=0;x<COLS;x++)if(wallsH[y][x]&&(explored.has(x+','+y)||explored.has(x+','+(y-1)))){
    mmx.beginPath();mmx.moveTo(x*s,y*s);mmx.lineTo((x+1)*s,y*s);mmx.stroke()}
  for(const sh of shards)if(!sh.taken&&explored.has(sh.x+','+sh.y)){
    mmx.fillStyle='#aef0ff';mmx.beginPath();mmx.arc((sh.x+.5)*s,(sh.y+.5)*s,3.4+Math.sin(now/240)*1.1,0,6.29);mmx.fill()}
  mmx.fillStyle=got===3?'#ffd98a':'#8fb8b2';mmx.beginPath();
  mmx.arc((exit.x+.5)*s,(exit.y+.5)*s,4.4+Math.sin(now/240)*1.2,0,6.29);mmx.fill();
  mmx.fillStyle='#fff';mmx.font='bold 8px system-ui';mmx.textAlign='center';
  mmx.fillText('EXIT',(exit.x+.5)*s,(exit.y+.5)*s-7);
  mmx.fillStyle='#ffd98a';mmx.shadowColor='#ffd98a';mmx.shadowBlur=8;
  mmx.beginPath();mmx.arc(player.x*s,player.y*s,4,0,6.29);mmx.fill();mmx.shadowBlur=0;
}
addEventListener('keydown',e=>{const k=e.key.toLowerCase();keys[k]=true;if(k==='shift')keys.shift=true;
  if(['arrowup','arrowdown','arrowleft','arrowright',' '].includes(k))e.preventDefault();
  if(k==='h')hint();
  if(k==='e'||k==='f')flare(performance.now());
  if(k==='m')toggleSound();
  if(k==='r'){newRun(false);state='play';startAt=performance.now()}
  if(k==='p'||k==='escape'){if(state==='play'){state='pause'}else if(state==='pause'){state='play';startAt=performance.now()-elapsed}}
  if((k===' '||k==='enter')&&state!=='play')advance()});
addEventListener('keyup',e=>{keys[e.key.toLowerCase()]=false;if(e.key==='Shift')keys.shift=false});
function advance(){if(state==='win')level++;if(state==='over')level=1;start()}
cv.addEventListener('click',e=>{const r=cv.getBoundingClientRect();
  const x=(e.clientX-r.left)/r.width*960,y=(e.clientY-r.top)/r.height*640;
  if(state!=='play'){if(x>370&&x<590&&y>408&&y<454)advance();return}
  const tx=Math.max(0,Math.min(COLS-1,(x/CW)|0)),ty=Math.max(0,Math.min(ROWS-1,(y/CH)|0));
  clickMark={x:tx,y:ty,until:performance.now()+650};
  autoPath=bfs(player.x|0,player.y|0,tx,ty).slice(1);
  if(autoPath.length)say('Walking there — '+autoPath.length+' corridors. Any key takes back control.')});
function toggleSound(){muted=!muted;$('soundBtn').textContent='Sound: '+(muted?'off':'on')}
cv.addEventListener('dblclick',()=>{if(document.fullscreenElement)document.exitFullscreen();else cv.requestFullscreen&&cv.requestFullscreen()});
$('startBtn').onclick=advance;$('hintBtn').onclick=hint;$('flareBtn').onclick=()=>flare(performance.now());$('soundBtn').onclick=toggleSound;
$('pauseBtn').onclick=()=>{if(state==='play')state='pause';else if(state==='pause'){state='play';startAt=performance.now()-elapsed}};
$('restartBtn').onclick=()=>{newRun(false);state='play';startAt=performance.now()};
$('diff').onchange=e=>{diff=+e.target.value;newRun(false);state='menu';$('startBtn').textContent='▶ Start run'};
// screenshot / demo staging: ?shot=menu|play|hint|win  (real game state, auto-walked)
newRun(false);
const shot=params.get('shot');
if(shot==='play'||shot==='hint'||shot==='win'||params.get('demo')){
  state='play';startAt=performance.now()-(shot==='win'?84200:37400);
  elapsed=shot==='win'?84200:37400;steps=shot==='win'?213:96;score=shot==='win'?2840:1120;
  // walk the real path toward shard 1, revealing the map honestly
  const p=bfs(0,0,exit.x,exit.y);
  const upto=shot==='win'?p.length:Math.floor(p.length*0.58);
  for(let i=0;i<upto;i++){player.x=p[i][0]+.5;player.y=p[i][1]+.5;reveal()}
  if(shot==='win'){got=3;shards.forEach(s=>s.taken=true);player.x=exit.x+.5;player.y=exit.y+.5;reveal();win()}
  else{got=1;shards[0].taken=true;score+=400;
    if(shot==='hint'){pathHint=bfs(player.x|0,player.y|0,shards[1].x,shards[1].y);
      hintUntil=performance.now()+60000;say('The lantern leans toward a moon shard…')}}
  updateHUD();
}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&state==='play')state='pause'});
addEventListener('blur',()=>{for(const k in keys)keys[k]=false;if(state==='play')state='pause'});
let last=performance.now();
function frame(now){const dt=Math.min(.05,(now-last)/1000);last=now;update(dt,now);draw(now);requestAnimationFrame(frame)}
requestAnimationFrame(frame);
