
const D=window.DATA;
const cv=document.getElementById('c'),ctx=cv.getContext('2d',{alpha:false});
let dpr=Math.min(2,window.devicePixelRatio||1),VW=0,VH=0;
function resize(){VW=window.innerWidth;VH=window.innerHeight;cv.width=Math.floor(VW*dpr);cv.height=Math.floor(VH*dpr);cv.style.width=VW+'px';cv.style.height=VH+'px';}
window.addEventListener('resize',resize);resize();

const RC=['#ff9d3d','#ff9d3d','#ff9d3d','#ffb347','#ffc46b','#3a4a6d','#3a4a6d','#2c3a55','#3a4a6d','#243049','#243049','#1e2a40','#243049'];
const RW=[9,9,8,7,6,4.2,4,3,4,2.2,2,2.4,2.6];
const MAIN=[0,1,2,3,4];

// ---- spatial index for roads
const CELL=300,grid=new Map();
const roadBox=D.roads.map(r=>{let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(let i=2;i<r.length;i+=2){const x=r[i],y=r[i+1];if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}return[x0,y0,x1,y1];});
D.roads.forEach((r,i)=>{const b=roadBox[i];for(let cx=Math.floor(b[0]/CELL);cx<=Math.floor(b[2]/CELL);cx++)for(let cy=Math.floor(b[1]/CELL);cy<=Math.floor(b[3]/CELL);cy++){const k=cx+','+cy;let a=grid.get(k);if(!a){a=[];grid.set(k,a);}a.push(i);}});

// ---- static path objects
function polyPath(arr){const p=new Path2D();for(let i=0;i<arr.length;i+=2){if(i===0)p.moveTo(arr[i],arr[i+1]);else p.lineTo(arr[i],arr[i+1]);}return p;}
const waterPaths=D.water.map(polyPath);
const canalPaths=D.canals.map(c=>({w:c[0],p:polyPath(c.slice(1))}));
const bldPaths=D.bld.map(polyPath);
const riverSegs=[];D.canals.forEach(c=>{if(c[0]<100)return;for(let i=1;i<c.length-3;i+=2){riverSegs.push([c[i],c[i+1],c[i+2],c[i+3]]);}});

// ---- state
const SAVE='qanater_save_v1';
let P={x:D.start[0]-170,y:D.start[1]+130,car:null};
let money=2500,energy=80,clock=9*60;
const CARS=[
 {id:'tuktuk',n:'توك توك',p:9000,sp:11,c:'#ffd166'},
 {id:'verna',n:'فيرنا مستعملة',p:28000,sp:17,c:'#8fb7ff'},
 {id:'lancer',n:'لانسر ٢٠١٢',p:55000,sp:20,c:'#b9a2ff'},
 {id:'elantra',n:'هيونداي إلنترا',p:320000,sp:26,c:'#7cf5c0'}
];
const TYPES={
 restaurant:{t:'مطعم',ic:'🍽️',c:'#ff8a4c',eat:[{n:'وجبة مشويات',p:130,e:50},{n:'طبق كشري',p:35,e:34},{n:'ساندوتش فول وطعمية',p:15,e:20}],work:{n:'شيفت جرسون',pay:240,cost:24}},
 cafe:{t:'كافيه',ic:'☕',c:'#ffc46b',eat:[{n:'قهوة وكرسي',p:25,e:12},{n:'حاجة ساقعة وحلو',p:45,e:18}],work:{n:'شيفت بار',pay:200,cost:20}},
 koshary:{t:'كشري',ic:'🍲',c:'#ff9d3d',eat:[{n:'طبق كشري وسط',p:30,e:32},{n:'كشري بالصوص',p:40,e:38}],work:{n:'شيفت في المطبخ',pay:210,cost:26}},
 grocery:{t:'بقالة',ic:'🛒',c:'#4ff0b0',eat:[{n:'عيش وجبنة',p:22,e:22}],buy:[{n:'سلة مشتريات البيت',p:180,e:25},{n:'مياه وكولا',p:18,e:8}],work:{n:'شيفت كاشير',pay:190,cost:18}},
 bakery:{t:'فرن',ic:'🥖',c:'#f0b45a',eat:[{n:'عيش طازة',p:8,e:14}],buy:[{n:'٥ عيش بلدي',p:10,e:10}],work:{n:'شيفت في الفرن',pay:180,cost:24}},
 pharmacy:{t:'صيدلية',ic:'💊',c:'#5ee0ff',buy:[{n:'فيتامينات',p:90,e:20},{n:'حاجة للصداع',p:35,e:12}],work:{n:'شيفت صيدلية',pay:260,cost:16}},
 mobile:{t:'محل موبايلات',ic:'📱',c:'#8fb7ff',buy:[{n:'شاحن',p:120,e:0},{n:'سماعة',p:250,e:0}],work:{n:'شيفت في المحل',pay:220,cost:16}},
 clothes:{t:'محل ملابس',ic:'👕',c:'#b9a2ff',buy:[{n:'تيشيرت',p:180,e:0},{n:'جزمه',p:450,e:0}],work:{n:'شيفت بائع',pay:210,cost:16}},
 market:{t:'سوق خضار',ic:'🍅',c:'#7cf5c0',eat:[{n:'فاكهة طازة',p:20,e:18}],buy:[{n:'خضار الأسبوع',p:150,e:20}],work:{n:'مساعد في السوق',pay:170,cost:26}},
 laundry:{t:'مغسلة',ic:'🧺',c:'#9fd6ff',work:{n:'شيفت غسيل',pay:160,cost:22}},
 workshop:{t:'ورشة',ic:'🔧',c:'#ffa8a8',work:{n:'شيفت ميكانيكي',pay:300,cost:30}},
 fuel:{t:'بنزينة',ic:'⛽',c:'#ffd479',buy:[{n:'تفويل عربيتك',p:300,e:0}],work:{n:'شيفت في البنزينة',pay:230,cost:18}},
 school:{t:'مدرسة',ic:'🏫',c:'#7fa3d6',work:{n:'حصة خصوصية',pay:280,cost:20}},
 mosque:{t:'جامع',ic:'🕌',c:'#4ff0b0',work:{n:'مساعدة في الجامع',pay:120,cost:12}},
 church:{t:'كنيسة',ic:'⛪',c:'#c9b6ff',work:{n:'مساعدة في الكنيسة',pay:120,cost:12}},
 bus:{t:'موقف',ic:'🚌',c:'#9fb6d8',work:{n:'شيفت في الموقف',pay:150,cost:16}},
 police:{t:'قسم شرطة',ic:'🚓',c:'#6d8ec7',work:{n:'شيفت إداري',pay:200,cost:18}},
 dealership:{t:'معرض عربيات',ic:'🚗',c:'#ffd479'}
};

// ---- input
let cam={x:P.x,y:P.y,s:1.15};
let joy={active:false,bx:0,by:0,dx:0,dy:0,id:null};
let keys={};
window.addEventListener('keydown',e=>{keys[e.key.toLowerCase()]=true;});
window.addEventListener('keyup',e=>{keys[e.key.toLowerCase()]=false;});
const stickBase=document.getElementById('stickBase'),stickKnob=document.getElementById('stickKnob');
function setStick(x,y){stickBase.style.display='block';stickKnob.style.display='block';stickBase.style.left=(x-60)+'px';stickBase.style.top=(y-60)+'px';stickKnob.style.left=(x-26)+'px';stickKnob.style.top=(y-26)+'px';}
function moveStick(x,y){const dx=x-joy.bx,dy=y-joy.by,d=Math.hypot(dx,dy),m=Math.min(d,58),a=Math.atan2(dy,dx);const kx=joy.bx+Math.cos(a)*m,ky=joy.by+Math.sin(a)*m;stickKnob.style.left=(kx-26)+'px';stickKnob.style.top=(ky-26)+'px';joy.dx=Math.cos(a)*Math.min(1,d/58);joy.dy=Math.sin(a)*Math.min(1,d/58);}
cv.addEventListener('touchstart',e=>{e.preventDefault();if(e.touches.length===2){pinchStart(e);return;}const t=e.changedTouches[0];joy.active=true;joy.id=t.identifier;joy.bx=t.clientX;joy.by=t.clientY;joy.dx=0;joy.dy=0;setStick(t.clientX,t.clientY);},{passive:false});
cv.addEventListener('touchmove',e=>{e.preventDefault();if(e.touches.length===2&&pinch.on){pinchMove(e);return;}for(const t of e.changedTouches){if(t.identifier===joy.id){moveStick(t.clientX,t.clientY);}}},{passive:false});
function endTouch(e){for(const t of e.changedTouches){if(t.identifier===joy.id){joy.active=false;joy.dx=0;joy.dy=0;stickBase.style.display='none';stickKnob.style.display='none';}}if(e.touches.length<2)pinch.on=false;}
cv.addEventListener('touchend',endTouch);cv.addEventListener('touchcancel',endTouch);
cv.addEventListener('mousedown',e=>{joy.active=true;joy.bx=e.clientX;joy.by=e.clientY;joy.dx=0;joy.dy=0;setStick(e.clientX,e.clientY);});
cv.addEventListener('mousemove',e=>{if(joy.active)moveStick(e.clientX,e.clientY);});
cv.addEventListener('mouseup',()=>{joy.active=false;joy.dx=0;joy.dy=0;stickBase.style.display='none';stickKnob.style.display='none';});
let pinch={on:false,d0:0,s0:1};
function pinchStart(e){const a=e.touches[0],b=e.touches[1];pinch.on=true;pinch.d0=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);pinch.s0=cam.s;joy.active=false;stickBase.style.display='none';stickKnob.style.display='none';}
function pinchMove(e){const a=e.touches[0],b=e.touches[1];const d=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);if(pinch.d0>0)cam.s=Math.max(.42,Math.min(2.6,pinch.s0*d/pinch.d0));}
cv.addEventListener('wheel',e=>{e.preventDefault();cam.s=Math.max(.42,Math.min(2.6,cam.s*(e.deltaY>0?.9:1.1)));},{passive:false});

// ---- helpers
function inWater(x,y){
  for(const s of riverSegs){const dx=s[2]-s[0],dy=s[3]-s[1];const L=dx*dx+dy*dy;let t=L?((x-s[0])*dx+(y-s[1])*dy)/L:0;t=Math.max(0,Math.min(1,t));const px=s[0]+t*dx,py=s[1]+t*dy;if((x-px)*(x-px)+(y-py)*(y-py)<100*100)return true;}
  return false;
}
function nearestPlace(){
  let best=null,bd=1e9;
  for(let i=0;i<D.places.length;i++){const p=D.places[i];const d=Math.hypot(p[0]-P.x,p[1]-P.y);if(d<bd){bd=d;best=p;}}
  return {p:best,d:bd};
}
let toastT=0;
function toast(m){const el=document.getElementById('toast');el.textContent=m;el.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>el.classList.remove('on'),1800);}
function save(){try{localStorage.setItem(SAVE,JSON.stringify({x:P.x,y:P.y,money,energy,car:P.car,clock,bag,clock2}));}catch(e){}}
function load(){try{const s=JSON.parse(localStorage.getItem(SAVE)||'null');if(s){P.x=s.x;P.y=s.y;money=s.money;energy=s.energy;P.car=s.car;clock=s.clock||540;clock2=s.clock2||540;if(Array.isArray(s.bag))bag=s.bag;cam.x=P.x;cam.y=P.y;}}catch(e){}}
function fmt(n){return n.toLocaleString('ar-EG');}
function updHUD(){document.getElementById('money').innerHTML=fmt(money)+' <small>جنيه</small>';const f=Math.max(0,Math.min(100,energy));const ef=document.getElementById('energyFill');ef.style.width=f+'%';ef.classList.toggle('low',f<30);document.getElementById('energyPct').textContent=Math.round(f)+'%';}

// ---- movement
let near=null;
function step(dt){
  updWork(dt);updEvents(dt);
  if(working){near=nearestPlace();return;}
  let vx=0,vy=0;
  if(joy.active){vx=joy.dx;vy=joy.dy;}
  if(keys['arrowup']||keys['w'])vy-=1;if(keys['arrowdown']||keys['s'])vy+=1;
  if(keys['arrowleft']||keys['a'])vx-=1;if(keys['arrowright']||keys['d'])vx+=1;
  const m=Math.hypot(vx,vy);
  if(m>1){vx/=m;vy/=m;}
  const car=P.car?CARS.find(c=>c.id===P.car):null;
  let sp=car?car.sp:4.6;
  if(energy<=0)sp*=car?1:0.55;
  if(travel){
    const dx=travel.x-P.x,dy=travel.y-P.y,dd=Math.hypot(dx,dy);
    if(dd<25){P.x=travel.x;P.y=travel.y;travel=null;toast('وصلت ✅');}
    else{P.x+=dx/dd*42*dt;P.y+=dy/dd*42*dt;}
    cam.x+=(P.x-cam.x)*Math.min(1,dt*8);cam.y+=(P.y-cam.y)*Math.min(1,dt*8);
    energy-=dt*0.02;if(energy<0)energy=0;
    near=nearestPlace();
    const tg=document.getElementById('placeTag'),eb2=document.getElementById('enterBtn');
    tg.classList.remove('on');eb2.style.display='none';
    return;
  }
  const nx=P.x+vx*sp*dt,ny=P.y+vy*sp*dt;
  if(!inWater(nx,ny)){P.x=nx;P.y=ny;}
  else if(!inWater(nx,P.y)){P.x=nx;}
  else if(!inWater(P.x,ny)){P.y=ny;}
  P.x=Math.max(30,Math.min(D.w-30,P.x));P.y=Math.max(30,Math.min(D.h-30,P.y));
  if(m>0.1){energy-=dt*(car?0.10:0.30)*(0.6+m*0.4);if(energy<0)energy=0;}
  cam.x+=(P.x-cam.x)*Math.min(1,dt*8);cam.y+=(P.y-cam.y)*Math.min(1,dt*8);
  near=nearestPlace();
  const tag=document.getElementById('placeTag'),eb=document.getElementById('enterBtn');
  if(near.d<70){
    const t=TYPES[D.types[near.p[2]]];
    tag.textContent=t.ic+' '+D.names[near.p[3]]+' · '+Math.round(near.d)+'م';
    tag.classList.add('on');eb.style.display='flex';eb.textContent='ادخل '+t.ic;
  }else{tag.classList.remove('on');eb.style.display='none';}
}

// ---- render
function draw(){
  const s=cam.s;
  ctx.setTransform(1,0,0,1,0,0);
  ctx.fillStyle='#070c17';ctx.fillRect(0,0,cv.width,cv.height);
  const hw=VW/2/s,hh=VH/2/s;
  const x0=cam.x-hw,x1=cam.x+hw,y0=cam.y-hh,y1=cam.y+hh;
  ctx.setTransform(dpr*s,0,0,dpr*s,dpr*(VW/2-cam.x*s),dpr*(VH/2-cam.y*s));
  // water areas
  ctx.fillStyle='#0b2b4c';
  for(const p of waterPaths){ctx.fill(p);}
  // river + canals
  for(const c of canalPaths){
    if(c.w>=100){ctx.strokeStyle='#0a2942';ctx.lineWidth=c.w+14;ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke(c.p);
      ctx.strokeStyle='#0e3f6b';ctx.lineWidth=c.w;ctx.stroke(c.p);
      ctx.strokeStyle='rgba(70,180,255,.16)';ctx.lineWidth=c.w*0.35;ctx.stroke(c.p);}
  }
  for(const c of canalPaths){
    if(c.w<100){ctx.strokeStyle='#0d3554';ctx.lineWidth=c.w;ctx.lineCap='round';ctx.stroke(c.p);}
  }
  // buildings
  ctx.fillStyle='#131f33';ctx.strokeStyle='#1d2c47';ctx.lineWidth=1.2;
  for(const b of bldPaths){ctx.fill(b);ctx.stroke(b);}
  // roads
  const cells=new Set();
  for(let cx=Math.floor(x0/CELL);cx<=Math.floor(x1/CELL);cx++)
    for(let cy=Math.floor(y0/CELL);cy<=Math.floor(y1/CELL);cy++){const a=grid.get(cx+','+cy);if(a)for(const i of a)cells.add(i);}
  const g={minor:new Path2D(),service:new Path2D(),res:new Path2D(),main:new Path2D()};
  cells.forEach(i=>{const r=D.roads[i],b=roadBox[i];if(b[2]<x0||b[0]>x1||b[3]<y0||b[1]>y1)return;
    const k=r[0]<=4?'main':r[0]===5||r[0]===6||r[0]===8?'res':r[0]===7?'service':'minor';
    const p=g[k];p.moveTo(r[2],r[3]);for(let j=4;j<r.length;j+=2)p.lineTo(r[j],r[j+1]);});
  ctx.lineCap='round';ctx.lineJoin='round';
  ctx.strokeStyle='#1b2437';ctx.lineWidth=2.4;ctx.stroke(g.minor);
  ctx.strokeStyle='#2b3a58';ctx.lineWidth=4.4;ctx.stroke(g.service);
  ctx.strokeStyle='#33456a';ctx.lineWidth=6.4;ctx.stroke(g.res);
  ctx.strokeStyle='rgba(255,157,61,.12)';ctx.lineWidth=26;ctx.stroke(g.main);
  ctx.strokeStyle='#8a5a2a';ctx.lineWidth=12;ctx.stroke(g.main);
  ctx.strokeStyle='#ffb347';ctx.lineWidth=8;ctx.stroke(g.main);
  ctx.strokeStyle='rgba(255,220,150,.5)';ctx.lineWidth=2;ctx.stroke(g.main);
  // places
  for(let i=0;i<D.places.length;i++){
    const pl=D.places[i];if(pl[0]<x0-80||pl[0]>x1+80||pl[1]<y0-80||pl[1]>y1+80)continue;
    const t=TYPES[D.types[pl[2]]];
    const d=Math.hypot(pl[0]-P.x,pl[1]-P.y);
    const r=d<70?11:7.5;
    ctx.beginPath();ctx.arc(pl[0],pl[1],r+3,0,6.2832);ctx.fillStyle=t.c+'22';ctx.fill();
    ctx.beginPath();ctx.arc(pl[0],pl[1],r,0,6.2832);ctx.fillStyle=t.c;ctx.fill();
    ctx.beginPath();ctx.arc(pl[0],pl[1],r*0.45,0,6.2832);ctx.fillStyle='#06101c';ctx.fill();
  }
  drawEvents(ctx);
  // player
  const car=P.car?CARS.find(c=>c.id===P.car):null;
  ctx.beginPath();ctx.arc(P.x,P.y,26,0,6.2832);ctx.fillStyle='rgba(94,224,255,.10)';ctx.fill();
  if(car){
    ctx.save();ctx.translate(P.x,P.y);
    ctx.fillStyle=car.c;ctx.beginPath();
    const w=9,h=17;const rr=4;
    ctx.roundRect(-w/2,-h/2,w,h,rr);ctx.fill();
    ctx.fillStyle='#0b1626';ctx.beginPath();ctx.roundRect(-w/2+2,-h/2+4,w-4,5,2);ctx.fill();
    ctx.beginPath();ctx.roundRect(-w/2+2,h/2-8,w-4,4,2);ctx.fill();
    ctx.restore();
  }else{
    ctx.beginPath();ctx.arc(P.x,P.y,7,0,6.2832);ctx.fillStyle='#eaf7ff';ctx.fill();
    ctx.beginPath();ctx.arc(P.x,P.y,3.4,0,6.2832);ctx.fillStyle='#22b8f0';ctx.fill();
  }
  // labels (screen space)
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.textAlign='center';ctx.textBaseline='middle';
  for(let i=0;i<D.places.length;i++){
    const pl=D.places[i];if(pl[0]<x0-80||pl[0]>x1+80||pl[1]<y0-80||pl[1]>y1+80)continue;
    const d=Math.hypot(pl[0]-P.x,pl[1]-P.y);
    if(d>260)continue;
    const sx=(pl[0]-cam.x)*s+VW/2, sy=(pl[1]-cam.y)*s+VH/2;
    const t=TYPES[D.types[pl[2]]];
    ctx.font='600 10px system-ui';ctx.fillStyle='rgba(220,235,255,.78)';
    const nm=D.names[pl[3]];const short=nm.length>18?nm.slice(0,18)+'…':nm;
    ctx.fillText(short,sx,sy-16);
  }
  if(car){ctx.font='700 11px system-ui';ctx.fillStyle='#9fe8ff';ctx.fillText(fmt(Math.round(energy))+' طاقة',VW/2,VH-14);}
  drawBubbles(ctx,VW,VH);
  drawRain(ctx,VW,VH);
  if(working){
    const w=Math.min(1,1-working.left/working.total);
    ctx.fillStyle='rgba(9,18,34,.92)';ctx.beginPath();ctx.roundRect(VW/2-110,VH*0.42,220,64,14);ctx.fill();
    ctx.strokeStyle='rgba(94,224,255,.5)';ctx.lineWidth=1.5;ctx.stroke();
    ctx.fillStyle='#dce9ff';ctx.font='700 13px system-ui';ctx.textAlign='center';ctx.fillText('بتشتغل: '+working.name,VW/2,VH*0.42+22);
    ctx.fillStyle='rgba(255,255,255,.14)';ctx.beginPath();ctx.roundRect(VW/2-90,VH*0.42+36,180,10,5);ctx.fill();
    ctx.fillStyle='#5ee0ff';ctx.beginPath();ctx.roundRect(VW/2-90,VH*0.42+36,180*w,10,5);ctx.fill();
  }
}

// ---- UI
const sheet=document.getElementById('sheet');
function closeSheet(){sheet.classList.remove('on');}
function openPlace(pl,mode){
  const t=TYPES[D.types[pl[2]]],nm=D.names[pl[3]];
  let h='<h2>'+t.ic+' '+nm+'</h2><div class="sub">'+t.t+(pl[4]?'<span class="badge real">حقيقي من OSM</span>':'<span class="badge game">مكان اللعبة</span>')+'</div>';
  if(t.eat&&(!mode||mode==='eat')){
    h+='<div class="sec">🍽️ كل حاجة</div>';
    for(const it of t.eat)h+='<div class="row"><div><div class="nm">'+it.n+'</div><div class="dt">+'+it.e+' طاقة</div></div><div style="display:flex;align-items:center;gap:8px"><div class="pr">'+fmt(it.p)+' ج</div><button class="go" data-eat="'+it.p+'|'+it.e+'">كل</button></div></div>';
  }
  if(t.buy&&(!mode||mode==='buy')){
    h+='<div class="sec">🛒 اشتري</div>';
    for(const it of t.buy)h+='<div class="row"><div><div class="nm">'+it.n+'</div><div class="dt">'+(it.e?'+'+it.e+' طاقة':'حاجة للبيت')+'</div></div><div style="display:flex;align-items:center;gap:8px"><div class="pr">'+fmt(it.p)+' ج</div><button class="go" data-buy="'+it.p+'|'+it.e+'">اشتري</button></div></div>';
  }
  if(t.work&&(!mode||mode==='work')){
    h+='<div class="sec">💼 اشتغل هنا</div><div class="row"><div><div class="nm">'+t.work.n+'</div><div class="dt">تكلفة '+t.work.cost+' طاقة · المرتب '+fmt(t.work.pay)+' جنيه</div></div><button class="go" data-work="'+t.work.pay+'|'+t.work.cost+'">اشتغل</button></div>';
  }
  if(D.types[pl[2]]==='dealership')h+='<div class="sec">🚗 معرض العربيات</div><button class="btn gold" id="openCars" style="width:100%;justify-content:center">افتح المعرض</button>';
  h+='<div class="sec"></div><button class="btn ghost" id="closeSheet" style="width:100%;justify-content:center">رجوع</button>';
  sheet.innerHTML=h;sheet.classList.add('on');
  document.getElementById('closeSheet').onclick=()=>{sheet.classList.remove('on');};
  const oc=document.getElementById('openCars');if(oc)oc.onclick=openCars;
  sheet.querySelectorAll('[data-eat]').forEach(b=>b.onclick=()=>{const[p,e]=b.dataset.eat.split('|').map(Number);if(money<p){toast('معاكش فلوس كفاية');return;}money-=p;energy=Math.min(100,energy+e);updHUD();save();toast('اكلت 😋 +'+e+' طاقة');});
  sheet.querySelectorAll('[data-buy]').forEach(b=>b.onclick=()=>{const[p,e]=b.dataset.buy.split('|').map(Number);if(money<p){toast('معاكش فلوس كفاية');return;}money-=p;if(e)energy=Math.min(100,energy+e);addBag(b.closest('.row').querySelector('.nm').textContent,1);updHUD();save();toast('اشتريت ✅ اتحفظت في شنطتك');});
  sheet.querySelectorAll('[data-work]').forEach(b=>b.onclick=()=>{closeSheet();document.getElementById('interior').classList.remove('on');startWork(pl);});
}
function openCars(){
  let h='<h2>🚗 معرض عربيات القناطر</h2><div class="sub">'+(P.car?'معاك عربية بالفعل — تقدر تركبها أو تغيرها':'اشتري عربية تتمشى بيها في البلد')+'</div>';
  for(const c of CARS){
    const own=P.car===c.id;
    h+='<div class="row"><div><div class="nm">'+c.n+'</div><div class="dt">سرعة '+c.sp+' م/ث '+(own?'· معاك':'')+'</div></div><div style="display:flex;align-items:center;gap:8px"><div class="pr">'+fmt(c.p)+' ج</div><button class="go" data-car="'+c.id+'">'+(own?'اركب':'اشتري')+'</button></div></div>';
  }
  if(P.car)h+='<button class="btn ghost" id="getOut" style="width:100%;justify-content:center;margin-top:6px">انزل من العربية</button>';
  h+='<div class="sec"></div><button class="btn ghost" id="closeSheet2" style="width:100%;justify-content:center">قفل</button>';
  sheet.innerHTML=h;sheet.classList.add('on');
  document.getElementById('closeSheet2').onclick=closeSheet;
  const go=document.getElementById('getOut');if(go)go.onclick=()=>{P.car=null;save();closeSheet();toast('نزلت من العربية');};
  sheet.querySelectorAll('[data-car]').forEach(b=>b.onclick=()=>{
    const c=CARS.find(x=>x.id===b.dataset.car);
    if(P.car===c.id){P.car=c.id;save();closeSheet();toast('ركبت '+c.n);return;}
    if(money<c.p){toast('ناقصك '+fmt(c.p-money)+' جنيه');return;}
    money-=c.p;P.car=c.id;updHUD();save();closeSheet();toast('مبروك! اشتريت '+c.n+' 🎉');
  });
}
// map overlay
const mapWrap=document.getElementById('mapWrap'),mapC=document.getElementById('mapCanvas');
let mapReady=false;
function drawMap(){
  const W=Math.min(VW-32,560),H=W*D.h/D.w;mapC.width=W*dpr;mapC.height=H*dpr;mapC.style.width=W+'px';mapC.style.height=H+'px';
  const g=mapC.getContext('2d');g.setTransform(dpr*W/D.w,0,0,dpr*W/D.w,0,0);
  g.fillStyle='#070c17';g.fillRect(0,0,D.w,D.h);
  g.strokeStyle='#123049';g.lineWidth=200;g.lineCap='round';
  for(const c of canalPaths)if(c.w>=100)g.stroke(c.p);
  g.strokeStyle='#0d3554';g.lineWidth=90;
  for(const c of canalPaths)if(c.w<100)g.stroke(c.p);
  g.strokeStyle='#2b3a58';g.lineWidth=26;
  for(const r of D.roads){if(r[0]<=6){g.beginPath();g.moveTo(r[2],r[3]);for(let j=4;j<r.length;j+=2)g.lineTo(r[j],r[j+1]);g.stroke();}}
  g.strokeStyle='#ffb347';g.lineWidth=34;
  for(const r of D.roads){if(r[0]<=4){g.beginPath();g.moveTo(r[2],r[3]);for(let j=4;j<r.length;j+=2)g.lineTo(r[j],r[j+1]);g.stroke();}}
  g.fillStyle='#ffd479';
  for(const p of D.places){if(p[4]){g.beginPath();g.arc(p[0],p[1],55,0,6.2832);g.fill();}}
  g.beginPath();g.arc(P.x,P.y,120,0,6.2832);g.fillStyle='#5ee0ff';g.fill();
  mapReady=true;
}
document.getElementById('mapBtn').onclick=()=>{drawMap();mapWrap.classList.add('on');};
document.getElementById('mapClose').onclick=()=>mapWrap.classList.remove('on');
document.getElementById('enterBtn').onclick=()=>{if(near&&near.d<70)openInterior(near.p);};
document.getElementById('carBtn').onclick=openCars;

// ---- interiors
let ivOpen=false, ivPl=null, ivAnim=0;
function drawRoom(g,W,H,t,pl){
  const floorY=H*0.52;
  let gr=g.createLinearGradient(0,0,0,floorY);gr.addColorStop(0,'#22314f');gr.addColorStop(.7,'#16233a');gr.addColorStop(1,'#101a2c');
  g.fillStyle=gr;g.fillRect(0,0,W,floorY);
  g.fillStyle='rgba(255,255,255,.02)';
  for(let x=0;x<W;x+=26)g.fillRect(x,0,13,floorY);
  g.fillStyle='#0d1626';g.fillRect(0,floorY-18,W,18);
  g.fillStyle=t.c+'33';g.fillRect(0,floorY-20,W,3);
  g.fillStyle='#0b1424';g.beginPath();g.roundRect(W*0.36,floorY-268,W*0.28,86,6);g.fill();
  g.strokeStyle=t.c+'88';g.lineWidth=3;g.stroke();
  let sky=g.createLinearGradient(0,floorY-262,0,floorY-190);sky.addColorStop(0,'#ffb066');sky.addColorStop(1,'#ff7a4c');
  g.fillStyle=sky;g.fillRect(W*0.375,floorY-262,W*0.25,68);
  g.fillStyle='#ffd479';g.beginPath();g.arc(W*0.5,floorY-232,11,0,6.2832);g.fill();
  g.fillStyle='#1d3350';g.beginPath();g.moveTo(W*0.375,floorY-200);g.lineTo(W*0.46,floorY-232);g.lineTo(W*0.54,floorY-200);g.closePath();g.fill();
  g.fillStyle='#152a44';g.beginPath();g.moveTo(W*0.5,floorY-200);g.lineTo(W*0.58,floorY-224);g.lineTo(W*0.625,floorY-200);g.closePath();g.fill();
  g.fillStyle='#e9f0fb';g.beginPath();g.arc(W*0.86,floorY-236,20,0,6.2832);g.fill();
  g.strokeStyle='#8fa6c8';g.lineWidth=2;g.beginPath();g.arc(W*0.86,floorY-236,20,0,6.2832);g.stroke();
  g.strokeStyle='#0e1a2c';g.lineWidth=2.5;g.beginPath();g.moveTo(W*0.86,floorY-236);g.lineTo(W*0.86,floorY-248);g.moveTo(W*0.86,floorY-236);g.lineTo(W*0.875,floorY-232);g.stroke();
  function board(x,y,w,h,lines){
    g.fillStyle='#0b1424';g.beginPath();g.roundRect(x,y,w,h,10);g.fill();
    g.strokeStyle=t.c+'66';g.lineWidth=2;g.stroke();
    g.fillStyle='rgba(255,255,255,.4)';
    for(let i=0;i<lines;i++)g.fillRect(x+14,y+18+i*(h-26)/lines,w-28,5);
    g.fillStyle=t.c;g.fillRect(x+14,y+8,w*0.4,7);
  }
  board(W*0.05,floorY-250,W*0.26,96,3);
  board(W*0.69,floorY-250,W*0.26,96,3);
  for(let i=0;i<3;i++){const x=W*(0.18+i*0.32),y=22;
    g.strokeStyle='rgba(200,220,255,.3)';g.lineWidth=1.5;g.beginPath();g.moveTo(x,0);g.lineTo(x,y);g.stroke();
    g.fillStyle='#ffe9b0';g.beginPath();g.arc(x,y,8,0,6.2832);g.fill();
    let lg=g.createRadialGradient(x,y,6,x,y,210);lg.addColorStop(0,'rgba(255,215,150,.28)');lg.addColorStop(1,'rgba(255,215,150,0)');
    g.fillStyle=lg;g.beginPath();g.arc(x,y,210,0,6.2832);g.fill();}
  let gf=g.createLinearGradient(0,floorY,0,H);gf.addColorStop(0,'#2a3a5c');gf.addColorStop(1,'#0b111d');
  g.fillStyle=gf;g.fillRect(0,floorY,W,H-floorY);
  g.strokeStyle='rgba(150,200,255,.13)';g.lineWidth=1;
  for(let i=-8;i<=8;i++){g.beginPath();g.moveTo(W/2+i*W*0.055,floorY);g.lineTo(W/2+i*W*0.5,H);g.stroke();}
  for(let k=1;k<=6;k++){const y=floorY+(H-floorY)*Math.pow(k/6,1.5);g.beginPath();g.moveTo(0,y);g.lineTo(W,y);g.stroke();}
  g.save();g.globalAlpha=.5;g.fillStyle=t.c+'55';
  g.beginPath();g.moveTo(W*0.2,floorY+70);g.lineTo(W*0.8,floorY+70);g.lineTo(W*0.95,H);g.lineTo(W*0.05,H);g.closePath();g.fill();
  g.strokeStyle=t.c+'99';g.lineWidth=3;g.stroke();g.restore();
  function counter(){
    g.fillStyle='#2a3b5c';g.beginPath();g.roundRect(W*0.12,floorY-70,W*0.76,74,8);g.fill();
    g.fillStyle='#3c5480';g.beginPath();g.roundRect(W*0.11,floorY-80,W*0.78,14,6);g.fill();
    g.fillStyle=t.c+'88';g.fillRect(W*0.11,floorY-80,W*0.78,4);
    g.strokeStyle='rgba(160,200,255,.16)';g.lineWidth=2;
    for(let i=1;i<5;i++){const x=W*0.12+W*0.76*i/5;g.beginPath();g.moveTo(x,floorY-56);g.lineTo(x,floorY);g.stroke();}
    for(let i=0;i<7;i++){const bx=W*(0.16+i*0.1);g.fillStyle=['#ff8a4c','#4ff0b0','#5ee0ff','#ffd479','#b9a2ff','#7cf5c0','#ff6b8a'][i];g.beginPath();g.roundRect(bx,floorY-104,10,26,3);g.fill();}
    for(let i=0;i<4;i++){const x=W*(0.24+i*0.17);g.fillStyle='#243352';g.beginPath();g.ellipse(x,floorY+34,28,10,0,0,6.2832);g.fill();g.fillRect(x-3,floorY+34,6,28);}
  }
  function table(cx,cy,s){
    g.fillStyle='rgba(0,0,0,.4)';g.beginPath();g.ellipse(cx,cy+10,100*s,24*s,0,0,6.2832);g.fill();
    g.fillStyle='#33456b';g.beginPath();g.ellipse(cx,cy,96*s,23*s,0,0,6.2832);g.fill();
    g.fillStyle='#41568a';g.beginPath();g.ellipse(cx,cy-7*s,96*s,21*s,0,0,6.2832);g.fill();
    g.fillStyle='#1b2740';g.fillRect(cx-7*s,cy+8*s,14*s,48*s);
    g.fillStyle='#243352';g.beginPath();g.ellipse(cx,cy+56*s,28*s,8*s,0,0,6.2832);g.fill();
    g.fillStyle='#ffb347';g.beginPath();g.arc(cx-28*s,cy-12*s,9*s,0,6.2832);g.fill();
    g.fillStyle='#4ff0b0';g.beginPath();g.arc(cx+26*s,cy-12*s,8*s,0,6.2832);g.fill();
  }
  function shelf(cx){
    g.fillStyle='#1b2740';g.fillRect(cx-62,floorY-160,124,160);
    for(let r=0;r<3;r++){
      g.fillStyle='#243352';g.fillRect(cx-58,floorY-152+r*50,116,38);
      for(let c2=0;c2<5;c2++){g.fillStyle=['#ff8a4c','#4ff0b0','#5ee0ff','#ffd479','#b9a2ff'][(r+c2)%5];g.fillRect(cx-52+c2*22,floorY-146+r*50,16,24);}
    }
  }
  function car(cx,col){
    g.fillStyle=col;g.beginPath();g.roundRect(cx-80,floorY-58,160,46,14);g.fill();
    g.fillStyle='#0c1524';g.beginPath();g.roundRect(cx-52,floorY-88,104,40,12);g.fill();
    g.fillStyle='#1a2740';g.beginPath();g.arc(cx-46,floorY-12,13,0,6.2832);g.arc(cx+46,floorY-12,13,0,6.2832);g.fill();
  }
  function arch(cx){
    g.fillStyle='#1b2740';g.beginPath();g.moveTo(cx-52,floorY);g.lineTo(cx-52,floorY-120);g.quadraticCurveTo(cx,floorY-190,cx+52,floorY-120);g.lineTo(cx+52,floorY);g.closePath();g.fill();
    g.fillStyle=t.c+'33';g.beginPath();g.moveTo(cx-38,floorY);g.lineTo(cx-38,floorY-112);g.quadraticCurveTo(cx,floorY-166,cx+38,floorY-112);g.lineTo(cx+38,floorY);g.closePath();g.fill();
  }
  function plant(){
    g.fillStyle='#1b2740';g.beginPath();g.roundRect(W*0.03,H*0.46,46,58,6);g.fill();
    g.fillStyle='#2f8f6a';for(let i=0;i<6;i++){const a=-1.7+i*0.45;g.beginPath();g.ellipse(W*0.03+23+Math.cos(a)*18,H*0.46-10+Math.sin(a)*20,12,22,a,0,6.2832);g.fill();}
  }
  const k=D.types[pl[2]];
  if(k==='restaurant'||k==='cafe'||k==='koshary'){counter();table(W*0.25,H*0.74,0.72);table(W*0.74,H*0.82,0.85);plant();}
  else if(k==='grocery'||k==='pharmacy'||k==='mobile'||k==='clothes'||k==='bakery'||k==='market'){shelf(W*0.2);shelf(W*0.5);shelf(W*0.8);counter();}
  else if(k==='dealership'){car(W*0.3,'#8fb7ff');car(W*0.72,'#ffd479');}
  else if(k==='workshop'){car(W*0.5,'#ffa8a8');
    g.fillStyle='#243352';g.fillRect(W*0.08,floorY-90,34,90);g.fillRect(W*0.88,floorY-90,34,90);plant();}
  else if(k==='mosque'||k==='church'){arch(W*0.3);arch(W*0.7);g.fillStyle=t.c+'22';g.fillRect(0,floorY-6,W,10);}
  else if(k==='school'){for(let i=0;i<3;i++){const cx=W*(0.22+i*0.28);g.fillStyle='#243352';g.fillRect(cx-40,floorY-26,80,18);g.fillRect(cx-34,floorY-8,8,26);g.fillRect(cx+26,floorY-8,8,26);}}
  else {counter();plant();}
  const vg=g.createRadialGradient(W*0.5,H*0.42,H*0.2,W*0.5,H*0.5,H*1.0);
  vg.addColorStop(0,'rgba(255,210,150,.06)');vg.addColorStop(.6,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(0,0,0,.55)');
  g.fillStyle=vg;g.fillRect(0,0,W,H);
}

function person(g,x,y,s,col){
  g.fillStyle=col;g.beginPath();g.arc(x,y-46*s,11*s,0,6.2832);g.fill();
  g.beginPath();g.roundRect(x-13*s,y-34*s,26*s,38*s,9*s);g.fill();
  g.fillStyle='#0b1220';g.beginPath();g.roundRect(x-11*s,y+2*s,9*s,20*s,4*s);g.fillRect(x+2*s,y+2*s,9*s,20*s);g.fill();
}
function openInterior(pl){
  ivPl=pl;ivOpen=true;
  const t=TYPES[D.types[pl[2]]];
  const box=document.getElementById('interior'),c=document.getElementById('iv'),g=c.getContext('2d');
  const dp=Math.min(2,window.devicePixelRatio||1);
  c.width=window.innerWidth*dp;c.height=window.innerHeight*dp;c.style.width='100%';c.style.height='100%';
  g.setTransform(dp,0,0,dp,0,0);
  drawRoom(g,window.innerWidth,window.innerHeight,t,pl);
  person(g,window.innerWidth*0.17,window.innerHeight*0.60,1.15,'#5ee0ff');
  document.getElementById('ivName').textContent=t.ic+' '+D.names[pl[3]];
  document.getElementById('ivSub').textContent=t.t+(pl[4]?' · مكان حقيقي من OSM':' · مكان اللعبة');
  const B=document.getElementById('ivBtns');let h='';
  if(t.eat)h+='<button class="ibtn" data-m="eat">🍽️ كل حاجة<small>'+t.eat[0].n+'</small></button>';
  if(t.work)h+='<button class="ibtn green" data-m="work">💼 اشتغل هنا<small>'+fmt(t.work.pay)+' جنيه</small></button>';
  if(t.buy)h+='<button class="ibtn gold" data-m="buy">🛒 اشتري<small>'+t.buy[0].n+'</small></button>';
  if(D.types[pl[2]]==='dealership')h+='<button class="ibtn gold" id="ivCars">🚗 معرض العربيات<small>اتفرج واشتري</small></button>';
  h+='<button class="ibtn ghost" id="ivExit">اطلع بره</button>';
  B.innerHTML=h;
  B.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>openPlace(pl,b.dataset.m));
  const ex=document.getElementById('ivExit');ex.onclick=()=>{box.classList.remove('on');ivOpen=false;};
  const ic=document.getElementById('ivCars');if(ic)ic.onclick=openCars;
  box.classList.add('on');
}
// ---- microbus / taxi
function openTaxi(){
  const list=D.places.filter(p=>p[4]||D.types[p[2]]==='mosque'||D.types[p[2]]==='market'||D.types[p[2]]==='bus')
    .map(p=>({p,d:Math.hypot(p[0]-P.x,p[1]-P.y)}))
    .sort((a,b)=>a.d-b.d).slice(0,8);
  let h='<h2>🚌 ميكروباص القناطر</h2><div class="sub">اختار رايحة وتدفع الأجرة وتوصل على طول</div>';
  for(const it of list){
    const fare=Math.max(5,Math.round(it.d/1000*6)+5);
    h+='<div class="row"><div><div class="nm">'+D.names[it.p[3]]+'</div><div class="dt">'+Math.round(it.d)+' م · أجرة '+fare+' ج</div></div><button class="go" data-taxi="'+it.p[0]+'|'+it.p[1]+'|'+fare+'">اركب</button></div>';
  }
  h+='<div class="sec"></div><button class="btn ghost" id="closeTaxi" style="width:100%;justify-content:center">قفل</button>';
  sheet.innerHTML=h;sheet.classList.add('on');
  document.getElementById('closeTaxi').onclick=closeSheet;
  sheet.querySelectorAll('[data-taxi]').forEach(b=>b.onclick=()=>{
    const [x,y,fare]=b.dataset.taxi.split('|').map(Number);
    if(money<fare){toast('معاكش أجرة، محتاج '+fmt(fare)+' جنيه');return;}
    money-=fare;updHUD();save();closeSheet();travel={x,y};toast('ركبت الميكروباص 🚌');
  });
}
let travel=null;

// ---- daily life events
let npcs=[], weather={rain:0}, nextEv=8, clock2=9*60, adhanDone={};
let working=null, bag=[];
const PRAYERS=[[5*60,'الفجر'],[12*60+30,'الظهر'],[15*60+45,'العصر'],[18*60+15,'المغرب'],[19*60+45,'العشاء']];
const GREETS=['السلام عليكم','إزيك يا باشا','صباح الخير','يسعد مساك','عامل إيه يا غالي'];
function spawnEvent(){
  const r=Math.random();
  if(r<0.30){ // walking person
    const a=Math.random()*6.283, d=90+Math.random()*70;
    const sx=P.x+Math.cos(a)*d, sy=P.y+Math.sin(a)*d;
    npcs.push({k:'p',x:sx,y:sy,tx:P.x+Math.cos(a+2.4)*120,ty:P.y+Math.sin(a+2.4)*120,t:0,life:9,
               col:['#ffd479','#8fb7ff','#b9a2ff','#7cf5c0'][Math.floor(Math.random()*4)],
               say:GREETS[Math.floor(Math.random()*GREETS.length)],sayT:0});
  }else if(r<0.55){ // tuktuk passing
    const a=Math.random()*6.283, d=120+Math.random()*60;
    npcs.push({k:'t',x:P.x+Math.cos(a)*d,y:P.y+Math.sin(a)*d,tx:P.x+Math.cos(a+3.0)*220,ty:P.y+Math.sin(a+3.0)*220,t:0,life:12,col:'#ffd166',say:'بيييب!',sayT:0});
  }else if(r<0.72){ // parked car
    const a=Math.random()*6.283,d=70+Math.random()*60;
    npcs.push({k:'c',x:P.x+Math.cos(a)*d,y:P.y+Math.sin(a)*d,t:0,life:25,col:['#8fb7ff','#ffa8a8','#b9a2ff','#7cf5c0'][Math.floor(Math.random()*4)]});
  }else if(r<0.86){ // rain
    weather.rain=60+Math.random()*60;toast('نزل مطر ☔');
  }else{ // someone calls you
    toast(['حد بيسلم عليك 👋','توك توك بيزعق 🛺','واحد بيسألك على الطريق 🧭','عربية واقفة على جنب 🚗'][Math.floor(Math.random()*4)]);
  }
}
function updEvents(dt){
  clock2+=dt*2; // 1 real second = 2 game minutes
  if(weather.rain>0)weather.rain-=dt;
  for(const p of PRAYERS){
    if(clock2>=p[0]&&!adhanDone[p[1]]&&clock2<p[0]+20){adhanDone[p[1]]=1;toast('أذان '+p[1]+' 🕌');}
  }
  nextEv-=dt;
  if(nextEv<=0){spawnEvent();nextEv=18+Math.random()*22;}
  for(let i=npcs.length-1;i>=0;i--){
    const n=npcs[i];n.t+=dt;n.life-=dt;if(n.sayT>0)n.sayT-=dt;
    if(n.tx!==undefined){
      const dx=n.tx-n.x,dy=n.ty-n.y,dd=Math.hypot(dx,dy)||1;
      const sp=n.k==='t'?9:2.4;
      n.x+=dx/dd*sp*dt;n.y+=dy/dd*sp*dt;
    }
    if(n.life<=0)npcs.splice(i,1);
  }
}
function drawEvents(g){
  for(const n of npcs){
    if(n.k==='p'){
      g.fillStyle='rgba(0,0,0,.35)';g.beginPath();g.ellipse(n.x,n.y+4,9,4,0,0,6.2832);g.fill();
      g.fillStyle=n.col;g.beginPath();g.arc(n.x,n.y-12,4.6,0,6.2832);g.fill();
      g.beginPath();g.roundRect(n.x-5,n.y-8,10,14,4);g.fill();
    }else if(n.k==='t'){
      g.fillStyle='#0e1a2c';g.beginPath();g.roundRect(n.x-9,n.y-9,18,18,4);g.fill();
      g.fillStyle=n.col;g.beginPath();g.roundRect(n.x-8,n.y-8,16,11,3);g.fill();
      g.fillStyle='#ffefb0';g.beginPath();g.arc(n.x+7,n.y-2,2.2,0,6.2832);g.fill();
    }else{
      g.fillStyle=n.col;g.beginPath();g.roundRect(n.x-8,n.y-6,16,12,4);g.fill();
      g.fillStyle='#0b1626';g.beginPath();g.roundRect(n.x-5,n.y-5,10,4,2);g.fill();
    }
  }
}
function drawRain(g,W,H){
  if(weather.rain<=0)return;
  g.fillStyle='rgba(10,20,40,.22)';g.fillRect(0,0,W,H);
  g.strokeStyle='rgba(150,200,255,.45)';g.lineWidth=1.2;
  const n=70;
  for(let i=0;i<n;i++){
    const t=performance.now()/1000;
    const x=((i*137.5+t*260)%(W+40))-20;
    const y=((i*89.3+t*620)%(H+60))-30;
    g.beginPath();g.moveTo(x,y);g.lineTo(x-3,y+13);g.stroke();
  }
}
function drawBubbles(g,W,H){
  const s=cam.s;
  for(const n of npcs){
    if(!n.say)continue;
    if(Math.hypot(n.x-P.x,n.y-P.y)>220)continue;
    const sx=(n.x-cam.x)*s+W/2, sy=(n.y-cam.y)*s+H/2-26;
    g.font='700 11px system-ui';const tw=g.measureText(n.say).width+16;
    g.fillStyle='rgba(9,18,34,.92)';g.beginPath();g.roundRect(sx-tw/2,sy-16,tw,22,9);g.fill();
    g.strokeStyle='rgba(120,170,255,.35)';g.lineWidth=1;g.stroke();
    g.fillStyle='#dce9ff';g.textAlign='center';g.textBaseline='middle';
    g.fillText(n.say,sx,sy-5);
  }
}
// ---- work shift
function startWork(pl,mode){
  const t=TYPES[D.types[pl[2]]];
  if(!t.work)return;
  if(energy<t.work.cost){toast('طاقتك مش كفاية، كل الأول');return;}
  working={left:5,total:5,pay:t.work.pay,cost:t.work.cost,name:t.work.n};
  toast('بدأت '+t.work.n);
}
function updWork(dt){
  if(!working)return;
  working.left-=dt;
  if(working.left<=0){
    money+=working.pay;energy=Math.max(0,energy-working.cost);
    updHUD();save();
    toast('خلصت الشيفت وقبضت '+fmt(working.pay)+' جنيه 💵');
    working=null;
  }
}
// ---- bag
function addBag(name,q){
  const it=bag.find(b=>b.n===name);
  if(it)it.q+=q||1;else bag.push({n:name,q:q||1});
  save();
}
function openBag(){
  let h='<h2>🎒 شنطتك</h2><div class="sub">الحاجات اللي اشتريتها محفوظة معاك</div>';
  if(!bag.length)h+='<div class="row"><div><div class="nm">فاضية</div><div class="dt">اشتري حاجة من أي محل</div></div></div>';
  for(const b of bag)h+='<div class="row"><div><div class="nm">'+b.n+'</div><div class="dt">الكمية: '+b.q+'</div></div></div>';
  h+='<div class="sec"></div><button class="btn ghost" id="closeBag" style="width:100%;justify-content:center">قفل</button>';
  sheet.innerHTML=h;sheet.classList.add('on');
  document.getElementById('closeBag').onclick=closeSheet;
}

// ---- loop
let last=performance.now();
function frame(t){const dt=Math.min(0.06,(t-last)/1000);last=t;if(VW!==window.innerWidth||VH!==window.innerHeight)resize();step(dt);draw();requestAnimationFrame(frame);}
document.getElementById('taxiBtn').onclick=openTaxi;
document.getElementById('bagBtn').onclick=openBag;
load();updHUD();
requestAnimationFrame(frame);
setInterval(()=>{save();},4000);
window.addEventListener('beforeunload',save);
setTimeout(()=>toast('امشي بالعصا اللي تحت · قرّب من أي مكان وادخل'),900);

