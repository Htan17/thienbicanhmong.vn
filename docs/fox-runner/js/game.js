
/* ==========================================================================
 * FOX RUNNER — game 2D chạy vô tận qua bốn mùa
 *   [1] INPUT    bàn phím + chuột/cảm ứng
 *   [3] GAME     vật lý, chướng ngại, xu, va chạm, độ khó tăng dần
 *   [4] RENDER   canvas 2D: chu kỳ ngày/đêm, núi/rừng parallax, cáo, hiệu ứng
 * ========================================================================== */

import { createTKBCBridge } from './tkbc-bridge.js';
import { SKINS, CATS } from './catalog.js';
import { readJSON, writeJSON, readNumber, writeValue } from './storage.js';
import { createAudioContext } from './audio.js';
/* Polyfill: ctx.roundRect chỉ có từ Chrome 99 / Safari 16. Trên WebView/iOS cũ thiếu hàm này thì rr() ném lỗi ở GIỮA khung hình → hình đứng,
   trong khi logic + âm thanh vẫn chạy (đúng triệu chứng "chỉ nghe nhạc, chết mới nhảy khung hình"). */
if(typeof CanvasRenderingContext2D!=='undefined' && !CanvasRenderingContext2D.prototype.roundRect){
  CanvasRenderingContext2D.prototype.roundRect=function(x,y,w,h,r){
    let rad=Array.isArray(r)?(r[0]||0):(r||0); rad=Math.max(0,Math.min(rad,Math.abs(w)/2,Math.abs(h)/2));
    this.moveTo(x+rad,y); this.arcTo(x+w,y,x+w,y+h,rad); this.arcTo(x+w,y+h,x,y+h,rad); this.arcTo(x,y+h,x,y,rad); this.arcTo(x,y,x+w,y,rad); this.closePath();
  };
}
const tkbcBridge = createTKBCBridge();
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const sstep = (t) => t * t * (3 - 2 * t);
const KNOWLEDGE_REVIVE_MAX=3; // số lần Hồi Sinh Tri Thức tối đa mỗi lượt chơi
const MOB = matchMedia("(pointer:coarse)").matches; let PERF = MOB ? .6 : 1;   // PERF: giảm số hạt hiệu ứng trên máy yếu

/* ==========================================================================
 * [1] INPUT — bàn phím + chuột / cảm ứng
 * ========================================================================== */
const K = { jumpHeld:false, duck:false, pressed:false, pressN:0 };
const IN = { jumpHeld:false, duck:false, press:false, pressN:0 };
function pollInput(){ IN.press=K.pressed; IN.pressN=K.pressN; IN.jumpHeld=K.jumpHeld; IN.duck=K.duck; K.pressed=false; K.pressN=0; }
const pressJump=()=>{ K.pressed=true; K.pressN++; };   // đếm số lần bấm: bấm nhanh 2 lần trong 1 khung hình (máy lag) không còn bị gộp thành 1
addEventListener('keydown',(e)=>{
  if(e.target&&/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;   // đang gõ trả lời: không bắt phím (dấu cách, W, S, B, P...)
  if(e.repeat) return;
  const k=e.key.toLowerCase();
  if(SHOP_OPEN){ if(k==='escape'||k==='b') closeShop(); return; }
  if(k==='b' && (G.state==='ready'||G.state==='dead'||G.state==='menu')){ openShop(); return; }
  if(k===' '||k==='arrowup'||k==='w'){ K.jumpHeld=true; pressJump(); e.preventDefault(); }
  else if(k==='arrowdown'||k==='s'){ K.duck=true; e.preventDefault(); }
  else if(k==='p') togglePause();
  else if(k==='m') G.muted=!G.muted;
  else if(k==='f') document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.();
  else if(k==='r'&&G.state==='dead') reset();
});
addEventListener('keyup',(e)=>{
  const k=e.key.toLowerCase();
  if(k===' '||k==='arrowup'||k==='w') K.jumpHeld=false;
  else if(k==='arrowdown'||k==='s') K.duck=false;
});
/* chạm / chuột: vùng trên = nhảy (giữ để cao hơn), vùng dưới cùng = cúi; nhiều ngón cùng lúc; chạm khi đang tạm dừng = tiếp tục */
const ptrs=new Map();
const gc=$('game'); gc.addEventListener('contextmenu',e=>e.preventDefault());
const syncPtr=()=>{ let j=false,d=false; for(const m of ptrs.values()){ if(m==='duck') d=true; else j=true; } K.jumpHeld=j; K.duck=d; };
gc.addEventListener('pointerdown',(e)=>{
  e.preventDefault();
  if(G.state==='play' && G.paused){ togglePause(); return; }
  const r=gc.getBoundingClientRect(), y=(e.clientY-r.top)/r.height;
  if(y>.7) ptrs.set(e.pointerId,'duck'); else { ptrs.set(e.pointerId,'jump'); pressJump(); }
  syncPtr();
});
const ptrUp=(e)=>{ if(ptrs.delete(e.pointerId)) syncPtr(); };
addEventListener('pointerup',ptrUp); addEventListener('pointercancel',ptrUp);
document.addEventListener('visibilitychange',()=>{ if(document.hidden && G.state==='play' && !G.paused) togglePause(); });

/* ==========================================================================
 * [3] GAME
 * ========================================================================== */
const W=960, H=540, GROUND=440;
const G = { state:'menu', t:0, speed:380, dist:0, bonus:0, coins:0, score:0, best:readNumber('hr.best',0),
            muted:false, shake:0, deadAt:0, nextSpawn:1.2, paused:false, milestone:100, pop:0, dust:0 };
let player, obstacles, coins, particles, popups, rings=[], flyers=[], pickups=[];

/* ---------- lưu trữ + danh mục cửa hàng ---------- */
const defaultSave=()=>({wallet:0,cubHatched:false,owned:{},eq:{skin:'orange',hat:'none',cape:'none',trail:'none',frame:'none',cub:'none'},up:{shield:0,magnet:0,dj:0,purse:0,dshield:0,dmagnet:0,dx2:0,dslow:0,cubgold:0},stock:{revive:0,boost:0,gold:0}});
let SAVE=defaultSave();
const raw=readJSON('hr.save',null); if(raw){ const d=defaultSave(); SAVE={...d,...raw,eq:{...d.eq,...raw.eq},up:{...d.up,...raw.up},stock:{...d.stock,...raw.stock},owned:{...raw.owned}}; const mg=SAVE.up.magnet|0; if(mg>0){ SAVE.wallet+=[0,150,450,950][Math.min(3,mg)]; SAVE.up.magnet=0; } }
if((SAVE.up.lasting|0)>0){ SAVE.wallet+=[0,200,600,1300,2400,4000][Math.min(5,SAVE.up.lasting|0)]; SAVE.up.lasting=0; }   // hoàn xu nâng cấp 'Bền bỉ' cũ
let ST={games:0,coins:0,dist:0,quests:0,flips:0}; Object.assign(ST,readJSON('hr.stats',{}));
const saveGame=()=>{ writeJSON('hr.save',SAVE); writeJSON('hr.stats',ST); tkbcBridge.syncSave && tkbcBridge.syncSave(); };
addEventListener('beforeunload',saveGame);
const isOwned=(cat,it)=>it.p===0||!!SAVE.owned[cat+':'+it.id];
const look=(over)=>{ const e={...SAVE.eq,...(over||{})}; return {sk:SKINS[e.skin],hat:e.hat,cape:e.cape,trail:e.trail}; };

let AC=null;
function beep(f,d=.1,type='square',vol=.06,slide=0){
  if(G.muted) return; AC ||= createAudioContext();
  const o=AC.createOscillator(), g=AC.createGain(), t=AC.currentTime;
  o.type=type; o.frequency.setValueAtTime(f,t); if(slide) o.frequency.exponentialRampToValueAtTime(Math.max(40,f+slide),t+d);
  g.gain.setValueAtTime(vol,t); g.gain.exponentialRampToValueAtTime(.0001,t+d);
  o.connect(g).connect(AC.destination); o.start(); o.stop(t+d);
}

function sfx(n,a=0){ if(G.muted||!AC) return; const B=(f,d,t,v,sl,dl)=>setTimeout(()=>beep(f,d,t,v,sl),dl), A=(a,d,t,v,sl,gap)=>a.forEach((f,i)=>B(f,d,t,v,sl,i*gap));
  switch(n){
    case 'duck': noiseHit('w',{f:2000,f2:500,q:1,d:.14,vol:.05}); break;
    case 'start': A([440,554,659,880],.12,'triangle',.05,60,80); break;
    case 'pause': beep(420,.1,'triangle',.05,-140); break;
    case 'smash': noiseHit('b',{f:420,type:'lowpass',d:.25,vol:.3}); noiseHit('w',{f:3000,type:'highpass',d:.15,vol:.08}); beep(420,.12,'square',.05,-200); break;
    case 'shield': blip(600,1200,0,.35,.05); blip(900,1500,.12,.35,.04); break;
    case 'magnet': beep(160,.3,'sawtooth',.04,360); noiseHit('w',{f:900,f2:3000,q:2,d:.3,vol:.05}); break;
    case 'slow': beep(1000,.5,'sine',.06,-700); noiseHit('b',{f:700,f2:120,type:'lowpass',d:.5,vol:.12}); break;
    case 'x2': A([660,880,1100,1320],.1,'triangle',.05,100,60); break;
    case 'over': A([392,330,262,196],.22,'triangle',.07,-30,140); break;
    case 'record': A([523,659,784,1047,1319],.16,'triangle',.06,60,90); break;
    case 'mile': A([660,880,1100],.09,'triangle',.05,100,60); break;
    case 'equip': beep(740,.06,'triangle',.05,200); break;
    case 'buy': beep(660,.1,'triangle',.06,400); B(990,.14,'triangle',.06,300,90); noiseHit('w',{f:6000,type:'highpass',d:.12,vol:.04,delay:.08}); break;
    case 'tab': beep(520,.03,'square',.025); break;
    case 'hover': beep(1100,.02,'sine',.02); break;
    case 'warn': beep(130,.35,'sawtooth',.05,-30); B(110,.35,'sawtooth',.05,-20,220); break;
    case 'rustle': noiseHit('w',{f:3500,type:'highpass',d:.18,vol:.05}); break;
    case 'flip': noiseHit('w',{f:900,f2:2600,q:1,d:.22,vol:.06}); beep(500,.12,'sine',.04,400); break;
    case 'quest': A([523,659,784,1047],.14,'triangle',.06,60,100); noiseHit('w',{f:6500,type:'highpass',d:.3,vol:.04,delay:.2}); break;
    case 'storm': noiseHit('b',{f:520,f2:140,type:'lowpass',d:1.8,vol:.14}); noiseHit('w',{f:1400,f2:3600,q:1.4,d:1.5,vol:.05}); break;
    case 'zonewarn': [0,160,320].forEach((dl,i)=>B(i%2?660:880,.12,'square',.04,0,dl)); break;
    case 'tick': beep(1200,.03,'square',.03); break;
    case 'bat': noiseHit('w',{f:700,f2:1800,q:3,d:.3,vol:.05}); break;
    case 'hatch': noiseHit('w',{f:5000,type:'highpass',d:.12,vol:.12}); A([660,880,1175,1568],.14,'triangle',.06,80,90); break;
    case 'cub': blip(1000,1600,0,.08,.03); break;
    case 'cubgold': A([784,1047,1319],.12,'triangle',.06,80,70); noiseHit('w',{f:6500,type:'highpass',d:.3,vol:.05}); break;
    case 'jackpot': A([523,659,784,1047,1319,1568,2093,2637],.16,'triangle',.07,80,75); noiseHit('w',{f:7000,type:'highpass',d:.6,vol:.07,delay:.3}); break;
    case 'combo': beep(700+Math.min(a,12)*60,.07,'triangle',.04,200); break;
  } }
let cub=null; const EGG_SCORE=1500, CUBG=[2,5,10,20,40], CUBP=[.06,.10,.14,.18,.23,.28], CUB_JP=.07, CUB_ROLL=2.6;   // CUBP = xác suất mỗi lượt thử theo cấp 0..5
const CUBMAP={bow:['hat','bow'],flower:['hat','flower'],party:['hat','party'],headband:['hat','headband'],goggles:['hat','goggles'],cowboy:['hat','cowboy'],wizard:['hat','wizard'],halo:['hat','halo'],crown:['hat','crown'],cape:['cape','cape'],butterfly:['cape','butterfly'],wings:['cape','wings']};
function big(t,col){ G.big={t,col,life:2.4}; }
function bonusSpawn(){ const x0=W+60, n=5+Math.floor(rand(0,3)), top=rand(30,120); for(let i=0;i<n;i++) coins.push({x:x0+i*44,y:GROUND-50-Math.sin(i/(n-1)*Math.PI)*top,ph:rand(0,6)}); G.nextSpawn=rand(.7,1.1); }
/* ---------- CÁO CON: 1 bé chạy nối đuôi mẹ, thỉnh thoảng tha quà về theo xác suất ---------- */
const HN=180, HT=new Float32Array(HN), HH=new Float32Array(HN); let hi=0, hc=0;      // lịch sử độ cao của mẹ → bé nhảy đúng đường mẹ vừa nhảy
function histPush(t,h){ HT[hi]=t; HH[hi]=h; hi=(hi+1)%HN; if(hc<HN) hc++; }
function histAt(ts){ let i=(hi-1+HN)%HN, t1=HT[i], h1=HH[i];
  for(let n=1;n<hc;n++){ const j=(i-n+HN)%HN; if(HT[j]<=ts){ const u=t1>HT[j]?(ts-HT[j])/(t1-HT[j]):0; return HH[j]+(h1-HH[j])*clamp(u,0,1); } t1=HT[j]; h1=HH[j]; }
  return h1; }
function spawnCub(x){ cub={x,h:0,vy:0,ph:rand(0,6),st:0,tm:0,roll:rand(1.5,2.5),loot:null,dead:false,fall:0}; hi=0; hc=0; }
function hatch(x,y){ G.phase=2; G.egg=null; SAVE.cubHatched=true; G.autoShop=1.2; G.puCd=Math.min(G.puCd,5); spawnCub(x); saveGame();
  burst(x,y,28,'#fff3c4',260,1.1); rings.push({x,y,r:10,life:.6,col:'253,224,71'},{x,y,r:4,life:.9,col:'255,255,255'}); G.shake=.2; sfx('hatch');
  toast('🦊 Trứng nở! Cáo con sẽ chạy theo mẹ và thỉnh thoảng tha quà về','#fde68a'); big('🦊 CÁO CON!','#fde047'); }
function cubRoll(){ const L=SAVE.up.cubgold|0, c=cub; if(Math.random()>CUBP[Math.min(5,L)]) return;
  if(L>0 && Math.random()<.78) c.loot=(L>=5&&Math.random()<CUB_JP)?{k:'gold',n:100,jp:1}:{k:'gold',n:CUBG[Math.min(4,L-1)]};
  else { const ty=Object.keys(PUS).filter(k=>k!=='slow'||G.speed>=SLOW_MIN_SPEED); c.loot={k:'item',type:ty[Math.floor(rand(0,ty.length))]}; }
  c.st=1; c.tm=0; sfx('cub'); }
function cubGrab(){ const c=cub; burst(c.x+10,GROUND-c.h-18,8,c.loot.k==='gold'?'#fde047':PUS[c.loot.type].col,120,1); rings.push({x:c.x+10,y:GROUND-c.h-18,r:6,life:.35,col:'255,255,255'}); beep(1200,.06,'triangle',.04,300); }
function cubDeliver(){ const c=cub, L=c.loot, p=player; c.loot=null; if(!L) return; const px=p.x+19, py=p.y-100;
  if(L.k==='gold'){ const n=L.n, jp=!!L.jp, col=jp?'#f0abfc':'#fde047'; SAVE.wallet+=n; ST.coins+=n; G.coins+=n; saveGame();
    popup(`+${n} 🪙`,px,py,col); if(jp) big(`🏆 JACKPOT x100! +${n} 🪙`,col); toast(jp?`🏆 Cáo con tha về x100 đồng vàng! +${n} 🪙`:`🪙 Cáo con tha vàng về cho mẹ: +${n}`,col);
    rings.push({x:px,y:p.y-40,r:10,life:.6,col:jp?'240,171,252':'253,224,71'}); burst(px,p.y-40,jp?40:16,col,jp?320:200,1.1); sfx(jp?'jackpot':'cubgold'); }
  else { const d=PUS[L.type]; G.fx[L.type]=PD(L.type); popup(d.n+'!',px,py,d.col); toast('🎁 Cáo con tha về vật phẩm: '+d.n,d.col);
    burst(px,p.y-40,16,d.col,200,1); rings.push({x:px,y:p.y-40,r:10,life:.5,col:'255,255,255'}); sfx(L.type); } }
function cubDown(){ const c=cub; if(!c||c.dead) return; c.dead=true; c.fall=0; c.st=0; c.loot=null; burst(c.x,GROUND-c.h-18,10,'#fb923c',200,1); }
function updateCub(dt){ const c=cub, p=player; if(!c||c.dead) return;
  histPush(G.t,Math.max(0,GROUND-p.y));
  const base=Math.max(0,histAt(G.t-clamp(58/G.speed,.06,.22))), home=p.x+19-58+Math.sin(G.t*6+c.ph)*2, far=p.x+19+170; let tx=home, add=0;
  c.tm+=dt;
  if(c.st===0){ c.roll-=dt; if(c.roll<=0){ c.roll=CUB_ROLL+rand(-.5,.7); cubRoll(); } }
  else if(c.st===1){ const u=clamp(c.tm/.55,0,1); tx=lerp(home,far,sstep(u)); add=26*Math.sin(Math.PI*u); if(u>=1){ c.st=2; c.tm=0; cubGrab(); } }
  else if(c.st===2){ tx=far; add=5*Math.abs(Math.sin(c.tm*22)); if(c.tm>=.22){ c.st=3; c.tm=0; } }
  else { const u=clamp(c.tm/.5,0,1); tx=lerp(far,home,sstep(u)); add=18*Math.sin(Math.PI*u); if(u>=1){ c.st=0; c.tm=0; cubDeliver(); } }
  c.x+=(tx-c.x)*Math.min(1,dt*(c.st?20:10));
  const nh=base+add; c.vy=clamp(-(nh-c.h)/Math.max(dt,.001),-900,900); c.h=nh; }
function phaseStep(dt,a){ const p=player;
  if(!G.phase && !SAVE.cubHatched && G.score>=EGG_SCORE){ G.phase=1; obstacles=obstacles.filter(o=>o.x<W); G.egg={x:W+200,y:GROUND-30}; toast('🥚 Quả trứng bí ẩn xuất hiện phía trước — hãy nhặt nó!','#fde68a'); big('🥚 QUẢ TRỨNG!','#fde68a'); sfx('zonewarn'); }
  const e=G.egg; if(e){ e.x-=G.speed*dt; if(e.x>a.x-24&&e.x<a.x+a.w+24&&e.y>a.y-24&&e.y<a.y+a.h+24) hatch(e.x,e.y); else if(e.x<-60) hatch(p.x+30,GROUND-30); }
  if(G.autoShop>0){ G.autoShop-=dt; if(G.autoShop<=0){ shopTab='cub'; openShop(); } }
  if(cub) updateCub(dt); }
function drawEgg(){ const e=G.egg; if(!e) return; const t=performance.now()/1000, y=e.y+Math.sin(t*3)*4; pop();
  ctx.fillStyle=rg(e.x,y,4,50,[[0,'rgba(253,224,71,.65)'],[1,'rgba(253,224,71,0)']]); ctx.fillRect(e.x-50,y-50,100,100);
  ctx.translate(e.x,y); ctx.rotate(Math.sin(t*5)*.12); ctx.fillStyle=lg(0,-20,0,20,[[0,'#fffaf0'],[1,'#f3d9a8']]); ell(0,0,14,19); ctx.fill(); ctx.strokeStyle='#d6a85c'; ctx.lineWidth=2; ctx.stroke();
  ctx.fillStyle='#fb923c'; for(const [dx,dy,r] of [[-5,-6,2.6],[5,2,2.2],[-3,8,2],[4,-10,1.8]]){ ell(dx,dy,r,r); ctx.fill(); } ctx.fillStyle='rgba(255,255,255,.7)'; ell(-5,-10,2.4,4); ctx.fill(); ctx.restore(); }
function cubLook(){ const m=CUBMAP[SAVE.eq.cub]; return look({hat:'none',cape:'none',trail:'none',...(m?{[m[0]]:m[1]}:{})}); }
function drawCubs(){ const c=cub; if(!c) return; const L=cubLook(), dead=c.dead;
  if(dead&&!(G.paused||SHOP_OPEN)){ c.fall=Math.min(1,c.fall+DT*2.6); c.x=Math.max(20,c.x-70*(1-c.fall)*DT); }          // mẹ ngã → con ngã ngay, không chạy nữa
  const f=c.fall, h=dead?c.h*(1-sstep(Math.min(1,f*2.5)))+24*Math.sin(Math.PI*Math.min(1,f*1.6)):c.h, air=h>6;
  pop(); ctx.translate(c.x,GROUND); ctx.scale(.62,.62);
  drawFox({x:-19,y:-h/.62,gy:0,vy:air?(dead?260:(c.vy||0)):0,ground:!air,duck:false,duckK:0,run:G.t*11+c.ph,landT:0,force:!dead,t:G.t+c.ph,alpha:1,spin:dead?-sstep(Math.min(1,f*1.4))*Math.PI*2:0,dead:dead&&f>.55},L); ctx.restore();
  if(c.loot&&c.st>=2&&!dead){ const ix=c.x+12, iy=GROUND-h-42+Math.sin(G.t*14)*1.5; if(c.loot.k==='gold') coinIcon(ix,iy,7); else puIcon(c.loot.type,ix,iy,.5,G.t); } }
function toast(t,col='#fde047'){ (G.toasts||(G.toasts=[])).push({t,col,life:3}); }
/* ---------- NHIỆM VỤ HÀNG NGÀY: giữ tiến độ qua nhiều ván, làm mới sau 0h; thưởng cao, số lẻ ---------- */
const dayKey=()=>{ const d=new Date(); return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate(); };
const odd=(n)=>{ n=Math.round(n); const r=n%10; return r===0?n+[3,7,1,9][Math.floor(Math.random()*4)]:r===5?n+2:n; };   // tránh số tròn
const pk=(a,b)=>odd(rand(a,b));
const QUEST_REWARD_SCALE=.35;   // hệ số thưởng nhiệm vụ (giảm từ mức cũ để xu không lạm phát)
function genDaily(){
  const T=[
    ()=>{ const g=pk(95,230);  return {t:'coins', goal:g, rw:odd(g*rand(3.6,4.4)),  label:`Nhặt ${g} xu`}; },
    ()=>{ const g=pk(55,130);  return {t:'obst',  goal:g, rw:odd(g*rand(5,6.2)),    label:`Vượt ${g} chướng ngại`}; },
    ()=>{ const g=pk(2800,6800);return {t:'dist',  goal:g, rw:odd(g*rand(.1,.13)),   label:`Chạy tổng ${g} m`}; },
    ()=>{ const g=pk(14,38);   return {t:'flip',  goal:g, rw:odd(g*rand(17,22)),    label:`Lộn ${g} vòng`}; },
    ()=>{ const g=pk(9,16);    return {t:'combo', goal:g, rw:odd(g*rand(36,46)),    label:`Combo xu x${g}`}; },
    ()=>{ const g=pk(6,13);    return {t:'games', goal:g, rw:odd(g*rand(48,60)),    label:`Chơi ${g} ván`}; },
    ()=>{ const g=pk(900,2300);return {t:'desert',goal:g, rw:odd(g*rand(.32,.4)),   label:`Sa mạc: chạy ${g} m`}; }];
  return { d:dayKey(), bonus:odd(rand(900,1300)*QUEST_REWARD_SCALE), got:false, rwv:2, q:T.sort(()=>Math.random()-.5).slice(0,4).map(f=>{ const q={prog:0,done:false,...f()}; q.rw=odd(q.rw*QUEST_REWARD_SCALE); return q; }) };
}
function dailyQuests(){ if(!SAVE.daily||SAVE.daily.d!==dayKey()||!Array.isArray(SAVE.daily.q)){ SAVE.daily=genDaily(); saveGame(); }
  else if(SAVE.daily.rwv!==2){ const D=SAVE.daily; for(const q of D.q) if(!q.done) q.rw=odd(q.rw*QUEST_REWARD_SCALE); if(!D.got) D.bonus=odd(D.bonus*QUEST_REWARD_SCALE); D.rwv=2; saveGame(); }   // hạ thưởng cho nhiệm vụ hôm nay đã lưu bản cũ (chưa nhận)
  return SAVE.daily.q; }
function qSet(t,v){ const D=SAVE.daily; for(const q of G.quests||[]) if(q.t===t&&!q.done&&v>q.prog){ q.prog=Math.min(q.goal,v); if(q.prog>=q.goal){ q.done=true; SAVE.wallet+=q.rw; ST.quests++; toast(`🎯 Hoàn thành: ${q.label} · +${q.rw} 🪙`); sfx('quest');
    if(D&&!D.got&&D.q.every(x=>x.done)){ D.got=true; SAVE.wallet+=D.bonus; toast(`🏆 Xong nhiệm vụ hôm nay! Thưởng thêm +${D.bonus} 🪙`,'#f0abfc'); big(`🏆 +${D.bonus} 🪙`,'#f0abfc'); }
    saveGame(); } } }
function qAdd(t,n){ for(const q of G.quests||[]) if(q.t===t&&!q.done) qSet(t,q.prog+n); }
function reset(){
  const fresh=G.state==='ready'||G.state==='dead';
  player = { x:150, y:GROUND, vy:0, ground:true, duck:false, duckK:0, run:0, coyote:0, buf:0, landT:0, dj:false, jumpCount:0, airT:0, alpha:1, spin:0, spinT:0 };
  obstacles=[]; coins=[]; particles=[]; popups=[]; rings=[]; flyers=[]; pickups=[]; escBirds=[];
  Object.assign(G,{ state:'play', t:0, speed:380, dist:0, bonus:0, coins:0, score:0, shake:0, nextSpawn:1.2, paused:false, milestone:100,
                    pop:0, dust:0, shield:SAVE.up.shield, invuln:0, trailT:0, coinPulse:0, banner:2.6, domShown:0, fx:{shield:0,magnet:0,x2:0,slow:0}, puCd:8, slowWait:false, revive:0, boost:0 });
  G.won=false; G.knowledgeRevives=0; G.knowledgeHint=''; G.pendingKnowledgeDeath=null; G.phase=0; G.egg=null; G.autoShop=0; G.bonusT=0; G.big=null; cub=null; hi=0; hc=0; G.quests=dailyQuests(); G.qm=0; G.dm=0; G.dayT=15; G.combo=0; G.comboT=0; G.passed=0; G.toasts=[]; G.warnIdx=-1; if(fresh){ ST.games++; qAdd('games',1); }
  if(SAVE.cubHatched) spawnCub(player.x+19-58);
  if(fresh){ startCharms(); sfx('start'); }
}
function togglePause(){ if(G.state==='play'){ G.paused=!G.paused; sfx('pause'); } }
const pH = ()=>player.duck?34:64, pW = ()=>player.duck?54:38;

function burst(x,y,n,col,spd=160,up=1.2){
  for(let i=0;i<n;i++) particles.push({x,y,vx:rand(-spd,spd),vy:rand(-spd*up,-20),life:rand(.3,.7),max:.7,col,r:rand(2,4.5),g:900});
}
function popup(t,x,y,col){ popups.push({t,x,y,col,life:.9}); }

/* ---------- ÂM THANH: mưa, gió, chim, dế, sấm, bắn nước ---------- */
let NZW=null, NZB=null, AMB_N=null, birdT=3, cricT=2;
function mkNoise(brown){ const n=AC.sampleRate*2, b=AC.createBuffer(1,n,AC.sampleRate), d=b.getChannelData(0); let l=0;
  for(let i=0;i<n;i++){ const w=Math.random()*2-1; if(brown){ l=(l+.02*w)/1.02; d[i]=l*3.5; } else d[i]=w; } return b; }
function initAmb(){ if(AMB_N||!AC) return; NZW=mkNoise(false); NZB=mkNoise(true);
  const mk=(buf,type,f,q)=>{ const s=AC.createBufferSource(), fl=AC.createBiquadFilter(), g=AC.createGain(); s.buffer=buf; s.loop=true; fl.type=type; fl.frequency.value=f; fl.Q.value=q; g.gain.value=0; s.connect(fl).connect(g).connect(AC.destination); s.start(); return g.gain; };
  AMB_N={rain:mk(NZW,'bandpass',2200,.5), wind:mk(NZB,'lowpass',600,.7)}; }
function noiseHit(b,{f=1200,type='bandpass',q=.8,d=.3,vol=.08,f2=0,delay=0}){
  if(G.muted||!AC) return; initAmb(); const t=AC.currentTime+delay, fl=AC.createBiquadFilter(), g=AC.createGain(), s=AC.createBufferSource();
  s.buffer=b==='w'?NZW:NZB; fl.type=type; fl.Q.value=q; fl.frequency.setValueAtTime(f,t); if(f2) fl.frequency.exponentialRampToValueAtTime(f2,t+d);
  g.gain.setValueAtTime(vol,t); g.gain.exponentialRampToValueAtTime(.0001,t+d); s.connect(fl).connect(g).connect(AC.destination); s.start(t,Math.random()); s.stop(t+d+.05); }
function thunder(){ noiseHit('w',{f:4500,type:'highpass',d:.2,vol:.14});                          // tiếng nổ "rắc" rồi rền dài tắt dần
  noiseHit('b',{f:480,type:'lowpass',q:.7,d:3.2,vol:.5,f2:55,delay:.05});
  for(let i=1;i<4;i++) noiseHit('b',{f:320,type:'lowpass',d:1.4,vol:.3/i,f2:50,delay:.4+i*rand(.5,.9)}); }
function splashSnd(big){ noiseHit('w',{f:2600,f2:500,q:1,d:big?.45:.22,vol:big?.2:.1}); if(big) noiseHit('b',{f:350,type:'lowpass',d:.55,vol:.4}); }
function blip(f0,f1,dt0,d,vol,type='sine'){ const o=AC.createOscillator(), g=AC.createGain(), t=AC.currentTime+dt0; o.type=type;
  o.frequency.setValueAtTime(f0,t); o.frequency.exponentialRampToValueAtTime(f1,t+d*.6); o.frequency.exponentialRampToValueAtTime(f0*.9,t+d);
  g.gain.setValueAtTime(.0001,t); g.gain.linearRampToValueAtTime(vol,t+d*.15); g.gain.exponentialRampToValueAtTime(.0001,t+d); o.connect(g).connect(AC.destination); o.start(t); o.stop(t+d+.02); }
function chirp(){ if(G.muted||!AC) return; const n=Math.floor(rand(2,5)), b=rand(2400,3800); for(let i=0;i<n;i++) blip(b,b*rand(1.2,1.5),i*.11,.1,.03); }
function cricket(){ if(G.muted||!AC) return; for(let i=0;i<3;i++) blip(4300,4400,i*.07,.05,.014,'triangle'); }
const CHD=[[57,60,64],[53,57,60],[48,52,55],[55,59,62]];                 // Am F C G
const MEL=[[76,0,72,0,74,76,0,79],[77,0,74,0,72,74,0,77],[76,0,72,0,79,0,76,72],[74,0,71,0,74,76,0,74],[79,0,76,0,72,76,79,0],[77,0,76,74,72,0,69,0],[72,76,79,0,84,0,79,76],[74,0,76,74,71,0,67,0]];
const mf=(m)=>440*2**((m-69)/12); let mus={g:null,next:0,step:0};
function mnote(f,t,d,vol,type){ const o=AC.createOscillator(), g=AC.createGain(); o.type=type; o.frequency.value=f; g.gain.setValueAtTime(.0001,t); g.gain.linearRampToValueAtTime(vol,t+.02); g.gain.exponentialRampToValueAtTime(.0001,t+d); o.connect(g).connect(mus.g); o.start(t); o.stop(t+d+.05); }
function musicTick(on){ if(!mus.g){ mus.g=AC.createGain(); mus.g.gain.value=0; mus.g.connect(AC.destination); mus.next=AC.currentTime+.1; }   // nhạc sảnh
  mus.g.gain.setTargetAtTime(on?1:0,AC.currentTime,.5);
  if(!on||mus.next<AC.currentTime-.5){ mus.next=Math.max(mus.next,AC.currentTime+.1); if(!on) return; }
  while(mus.next<AC.currentTime+.35){ const s=mus.step++, bar=Math.floor(s/8)%8, k=s%8, ch=CHD[bar%4], t=mus.next, m=MEL[bar][k];
    if(m) mnote(mf(m),t,.34,.07,'triangle'); mnote(mf(ch[k%3]+12),t,.3,.032,'sine');
    if(k===0) mnote(mf(ch[0]-12),t,1.2,.09,'sine'); if(k===4) mnote(mf(ch[2]-12),t,.6,.06,'sine'); if(k===0&&bar%2===0) mnote(mf(ch[2]+24),t,1,.025,'sine');
    mus.next+=.3125; } }
function chime(s){ if(G.muted||!AC) return; [[72,76,79,84],[67,71,74,79],[64,67,71,72],[84,88,91,96],[67,71,74,79],[62,65,68,74]][s].forEach((m,i)=>blip(mf(m),mf(m)*1.002,i*.1,.5,.05,'sine')); }
function hoot(){ if(G.muted||!AC) return; blip(420,350,0,.35,.04); blip(400,330,.5,.45,.04); }
function stepSnd(){ if(G.state!=='play') return;
  if(SWP>.5) noiseHit('b',{f:260,type:'lowpass',d:.1,vol:.16}); else if(rainNow()>.3) noiseHit('w',{f:1800,f2:600,q:1,d:.08,vol:.05});
  else if(SEA.dom===3) noiseHit('w',{f:3200,type:'highpass',d:.07,vol:.035}); else if(SEA.dom===2) noiseHit('w',{f:2500,d:.09,vol:.035}); else noiseHit('b',{f:600,type:'lowpass',d:.06,vol:.16}); }
function updateAmb(dt){
  if(!AC) return; initAmb(); musicTick(!G.muted&&G.state!=='play'); const on=!G.muted&&G.state==='play'&&!G.paused&&!SHOP_OPEN, tc=AC.currentTime;
  AMB_N.rain.setTargetAtTime(on?.16*R.v:0,tc,.4); AMB_N.wind.setTargetAtTime(on?.05+.07*WW+.05*R.v+.03*(G.speed-380)/460+.1*SS.v+.02*DS:0,tc,.5);
  if(!on) return; birdT-=dt; cricT-=dt;
  if(birdT<=0){ birdT=rand(2.5,6); if(NIGHT<.45&&R.v<.2&&WW<.5) chirp(); }
  if(cricT<=0){ cricT=rand(1,2.2); if(NIGHT>.6&&R.v<.25&&WW<.5) cricket(); }
  if(NIGHT>.6&&R.v<.3&&Math.random()<dt*.15) hoot();
  if(NIGHT>.7&&R.v<.3&&SWP<.3&&Math.random()<dt*.04) blip(350,620,0,1.3,.025);          // tiếng sói tru xa
  if(SWP>.5&&Math.random()<dt*.6) blip(rand(160,240),rand(380,480),0,.12,.03); }          // bong bóng đầm lầy
function drownStep(dt){ const p=player; p.drown=Math.min(1,p.drown+dt*2.4); p.y=GROUND+38*sstep(p.drown); p.x+=(p.tx-p.x)*Math.min(1,dt*7);   // lọt xuống vũng nước
  if(p.drown<1 && Math.random()<dt*30) particles.push({x:p.x+19+rand(-10,10),y:GROUND+rand(0,6),vx:rand(-20,20),vy:-rand(60,140),life:.5,max:.5,col:'#e0f2fe',r:rand(1.5,3),g:300}); }
function startCharms(){ const S=SAVE.stock; if(S.revive>0){ S.revive--; G.revive=1; } if(S.gold>0){ S.gold--; G.fx.x2=15; sfx('x2'); popup('BÙA HOÀNG KIM!',player.x+19,player.y-120,'#fde047'); }
  if(S.boost>0){ S.boost--; G.boost=5; popup('BÙA TỐC ĐỘ!',player.x+19,player.y-90,'#fb923c'); rings.push({x:player.x+19,y:player.y-30,r:20,life:.6,col:'251,146,60'}); beep(500,.2,'sawtooth',.05,600); }
  saveGame(); }
function revive(){ const p=player; G.revive=0; G.invuln=2; G.shake=.3; for(const q of obstacles) if(q.x<p.x+260 && q.x+q.w>p.x-60) q.x=-999;
  p.vy=-620; p.ground=false; p.coyote=0; p.jumpCount=1; p.dj=false; rings.push({x:p.x+19,y:p.y-30,r:20,life:.6,col:'196,181,253'},{x:p.x+19,y:p.y-30,r:5,life:.9,col:'253,224,71'});
  burst(p.x+19,p.y-30,26,'#c4b5fd',280,1); popup('HỒI SINH!',p.x+19,p.y-90,'#c4b5fd');
  beep(520,.12,'triangle',.06,300); setTimeout(()=>beep(780,.14,'triangle',.06,300),100); setTimeout(()=>beep(1040,.2,'triangle',.06,300),200); }
const DJ_FORCE=840, DJ_MIN=430;                                           // doubleJumpForce: lực nhảy lần 2 (trước 760)
const CEIL=134, rainNow=()=>R.v;                                         // trần: cáo không bao giờ bay khỏi màn hình
const TREEC=[['#fbcfe8','#f9a8d4','#fff1f2'],['#fef08a','#bbf7d0','#ffffff'],['#dc5b1f','#e8a317','#b8321a'],['#ffffff','#e0f2fe','#ffffff'],['#dc5b1f','#e8a317','#b8321a'],['#d9b36a','#9c7a3b','#e8d19b']];
const kickCol=()=>SWP>.5?'#6f7a3a':rainNow()>.3?'#9fc6ee':['#f9a8d4','#e8d9b5','#d9892b','#ffffff','#e3c07e','#e3c07e'][SEA.dom];
function seasonBurst(s){ const S=SEASONS[s]; for(let i=0;i<46;i++) particles.push({x:W+rand(0,80),y:rand(40,GROUND),vx:-rand(500,1100),vy:rand(-40,40),life:rand(.9,1.5),max:1.5,col:S.col,r:rand(2,5),g:0});
  rings.push({x:player.x+19,y:player.y-30,r:20,life:.6,col:'255,255,255'}); }
function spawn(){
  if(G.phase===1){ bonusSpawn(); return; }
  const r=Math.random();
  const x0=W+60, q=Math.random(), dj=SAVE.up.dj>0, sw=SWP>.5;
  if(pickups.some(k=>k.type==='slow'&&k.x>x0-SLOW_CLEAR)){ G.nextSpawn=.18; return; }          // vừa thả vật phẩm Làm chậm → chưa đặt chướng ngại sát nó
  if(G.score>250 && r<.3){
    sfx('bat'); obstacles.push({type:'bat',x:x0,y:348,w:44,h:28,ph:rand(0,6)});          // đáy dơi 376 < đầu khi cúi 406 → cúi là qua
    coins.push({x:x0+30,y:GROUND-22,ph:rand(0,6)});                          // xu thưởng dưới dơi cho người dám cúi
  } else if(DS>.5){                                                          // SA MẠC: xương rồng, bụi cỏ khô, cỏ lăn, cồn cát (bão cát)
    const storm=SS.v>.3;
    if(storm && q<.5){ const w=rand(88,130), h=rand(32,42); obstacles.push({type:'dune',x:x0,y:GROUND-h,w,h,ph:rand(0,6)}); arc(x0+w/2); }
    else if(dj && G.score>200 && q<.2){ sfx('warn'); const w=rand(60,70), h=rand(172,192); obstacles.push({type:'cactus',tall:1,x:x0,y:GROUND-h,w,h,ph:rand(0,6)}); for(let i=-1;i<=1;i++) coins.push({x:x0+w/2+i*34,y:GROUND-h-48,ph:rand(0,6)}); }
    else if(G.score>90 && q<.42){ const w=rand(52,62), h=rand(100,124); obstacles.push({type:'cactus',tall:1,x:x0,y:GROUND-h,w,h,ph:rand(0,6)}); arc(x0+w/2,h); }
    else if(q<.62){ const w=rand(42,52), h=rand(58,74); obstacles.push({type:'cactus',x:x0,y:GROUND-h,w,h,ph:rand(0,6)}); arc(x0+w/2); }
    else if(q<.8){ const w=rand(68,102), h=rand(40,54); obstacles.push({type:'shrub',x:x0,y:GROUND-h,w,h,ph:rand(0,6)}); arc(x0+w/2); }
    else { const w=rand(46,58); obstacles.push({type:'tumble',x:x0,y:GROUND-w,w,h:w,ph:rand(0,6),rot:rand(0,6)}); }
  } else if(dj && G.score>200 && q<.17){                                    // cổ thụ khổng lồ: bắt buộc nhảy đôi
    sfx('warn'); const w=rand(60,70), h=rand(172,192); obstacles.push({type:'tree',tall:1,swamp:sw,season:SEA.dom,x:x0,y:GROUND-h,w,h,ph:rand(0,6)});
    for(let i=-1;i<=1;i++) coins.push({x:x0+w/2+i*34,y:GROUND-h-48,ph:rand(0,6)});
  } else if(G.score>90 && q<.36){                                           // cây cao: phải giữ phím nhảy
    const w=rand(52,62), h=rand(100,124); obstacles.push({type:'tree',tall:1,swamp:sw,season:SEA.dom,x:x0,y:GROUND-h,w,h,ph:rand(0,6)}); arc(x0+w/2,h);
  } else if(q<.5){                                                          // bụi cây thấp
    const w=rand(54,84), h=rand(30,42); obstacles.push({type:'bush',swamp:sw,season:SEA.dom,x:x0,y:GROUND-h,w,h,ph:rand(0,6)}); arc(x0+w/2);
  } else if(SEA.dom===2 && SWP<.5 && DS<.5 && q<.76){                         // MÙA THU: cụm nấm đủ màu (nhảy qua)
    const n=1+Math.floor(rand(0,2.7)), w=n*30+10, h=rand(40,56), pool=MUSH_COLS.slice(), cols=[];
    for(let i=0;i<n;i++) cols.push(pool.splice(Math.floor(rand(0,pool.length)),1)[0]);
    obstacles.push({type:'mush',x:x0,y:GROUND-h,w,h,n,cols,ph:rand(0,6)}); arc(x0+w/2);
  } else if(SWP>.5){ // đầm lầy: cỏ nến / đá rêu
    const q=Math.random();
    if(q<.55){ const n=2+(Math.random()<.5?1:0), w=n*22+14, h=rand(86,106); obstacles.push({type:'reed',x:x0,y:GROUND-h,w,h,n,ph:rand(0,6)}); arc(x0+w/2); }
    
    else { const w=rand(50,62); obstacles.push({type:'stone',x:x0,y:GROUND-34,w,h:34,ph:rand(0,6)}); arc(x0+w/2); }
  } else if(rainNow()>.3 && r<.7){                                          // trời mưa → vũng nước
    const w=rand(86,126); obstacles.push({type:'puddle',x:x0,y:GROUND-12,w,h:12,ph:rand(0,6)});
    arc(x0+w/2);
  } else {                                                                  // mỗi mùa một loại cây
    const w=rand(44,54), h=rand(58,74); obstacles.push({type:'tree',season:SEA.dom,x:x0,y:GROUND-h,w,h,ph:rand(0,6)});
    arc(x0+w/2);
  }
  G.nextSpawn = rand(.95,1.7) * (380/Math.max(380,G.speed))**.35;
  if(DS>.5 && SS.v>.3) G.nextSpawn*=.82;      // bão cát: cồn cát dày hơn
}
/* ---- vật phẩm: LÀM CHẬM chỉ sinh ra ở chỗ trống, cách mọi chướng ngại ≥ SLOW_CLEAR px ----
   Ban ngày (NIGHT<.5): do một chú chim mang tới, bay lơ lửng giữa trời. Ban đêm: rơi xuống như sao băng rồi lơ lửng. */
const SLOW_CLEAR=360;
const clearOfObstacles=(x,gap)=>obstacles.every(o=>o.x+o.w<x-gap||o.x>x+gap);
let escBirds=[];
function spawnPickup(){
  const x=W+90;
  let type=G.slowWait?'slow':(()=>{ const ty=Object.keys(PUS).filter(k=>k!=='slow'||G.speed>=SLOW_MIN_SPEED); return ty[Math.floor(rand(0,ty.length))]; })();
  if(type==='slow'){
    if(!clearOfObstacles(x,SLOW_CLEAR)){ G.slowWait=true; G.puCd=.3; return; }                 // còn cây/chướng ngại gần chỗ thả → đợi thêm chút rồi thử lại
    G.slowWait=false;
    const ty=GROUND-rand(95,150);
    if(NIGHT<.5) pickups.push({type,x,y:ty,ph:rand(0,6),carrier:'bird'});
    else pickups.push({type,x,y:-30,ty,fall:true,ph:rand(0,6)});
  } else pickups.push({type,x,y:GROUND-rand(70,150),ph:rand(0,6)});
  G.puCd=rand(14,24);
}
function arc(cx,h=0){ const hi=Math.max(150,h+68); if(Math.random()<.7) for(let i=-1;i<=1;i++) coins.push({x:cx+i*38,y:GROUND-(i===0?hi:hi-26),ph:rand(0,6)}); }   // h = chiều cao chướng ngại: xu luôn nằm phía trên ngọn

/* hitbox chướng ngại: cây/xương rồng CAO có tán rộng hơn thân → thu hẹp hai bên + bỏ vài px đầu tán (lá rủ không tính va chạm) để vượt qua mượt, không dính lỗi vô lý */
function obsBox(o){
  if(o.tall && (o.type==='tree'||o.type==='cactus')){ const ix=Math.max(10,o.w*.2); return {x:o.x+ix,y:o.y+10,w:o.w-2*ix,h:o.h-12}; }
  if(o.type==='tree'||o.type==='mush') return {x:o.x+8,y:o.y+7,w:o.w-16,h:o.h-8};
  return {x:o.x+5,y:o.y+4,w:o.w-10,h:o.h-6};
}
function update(dt,real=dt){
  G.t+=dt; if(SWP>.5&&!G.inSw){ G.inSw=true; G.banner=2.6; croak(); } else if(SWP<.2) G.inSw=false; const wasB=G.boost>0; G.boost=Math.max(0,G.boost-real); if(wasB&&G.boost===0) G.invuln=Math.max(G.invuln,1);
  G.speed = 380 + Math.min(G.t*9, 460) + (G.boost>0?320:0);
  if(G.boost>0&&Math.random()<dt*50) particles.push({x:player.x-6,y:player.y-rand(10,50),vx:-G.speed*.5+rand(-40,0),vy:rand(-40,40),life:.4,max:.4,col:['#fb923c','#fde047','#ef4444'][Math.floor(rand(0,3))],r:rand(3,6),g:0});
  G.dist += G.speed*dt; G.score = Math.floor(G.dist/12)+G.bonus; { const m=Math.floor(G.dist/M_PX); if(m>(G.qm|0)){ qAdd('dist',m-(G.qm|0)); G.qm=m; }
    if(DS>.5){ G.dm=(G.dm||0)+G.speed*dt/M_PX; const w=Math.floor(G.dm); if(w>0){ G.dm-=w; qAdd('desert',w); } }
    G.dayT=(G.dayT||0)-dt; if(G.dayT<=0){ G.dayT=15; G.quests=dailyQuests(); } }
  if(SEA.rem<900&&SEA.rem>0&&G.dist>1&&G.warnIdx!==SEA.idx){ G.warnIdx=SEA.idx; sfx('zonewarn'); }
  if(SEA.dom!==G.domShown){ G.domShown=SEA.dom; G.banner=2.6; if(G.dist>1) seasonBurst(SEA.dom); chime(SEA.dom); }
  G.banner=Math.max(0,G.banner-dt);
  /* vật phẩm tạm thời: đếm ngược theo thời gian thật (không bị làm chậm) */
  for(const k in G.fx) if(G.fx[k]>0){ G.fx[k]=Math.max(0,G.fx[k]-real); if(G.fx[k]>0&&G.fx[k]<2&&Math.floor(G.fx[k]*2)!==Math.floor((G.fx[k]+real)*2)) sfx('tick');
    if(G.fx[k]===0){ popup(PUS[k].n+' hết',player.x+19,player.y-90,'#cbd5e1'); beep(260,.18,'triangle',.05,-100); } }
  G.puCd-=dt; G.comboT=Math.max(0,G.comboT-dt); if(G.comboT<=0) G.combo=0;
  if(G.puCd<=0) spawnPickup();
  for(const k of pickups){
    k.x-=G.speed*dt;                                                                              // cuộn cùng tốc độ mặt đất → khoảng cách tới cây giữ nguyên
    if(k.fall){ const left=k.ty-k.y; k.y+=clamp(left*2.4,80,430)*dt; if(left<2){ k.y=k.ty; k.fall=false; rings.push({x:k.x,y:k.y,r:8,life:.5,col:'196,181,253'}); } }   // rơi xuống rồi lơ lửng
    if(Math.random()<dt*14) particles.push({x:k.x+rand(-14,14),y:k.y+rand(-14,14),vx:rand(-20,20),vy:rand(-30,10),life:.5,max:.5,col:PUS[k.type].col,r:rand(1.4,2.8),g:0});
    if(k.fall && Math.random()<dt*40) particles.push({x:k.x+rand(-4,12),y:k.y-rand(8,40),vx:rand(40,90),vy:rand(-60,-20),life:.45,max:.45,col:'#ddd6fe',r:rand(1.4,2.6),g:0}); }   // vệt sao băng
  pickups=pickups.filter(k=>k.x>-60);
  for(const b of escBirds){ b.x+=b.vx*dt; b.y+=b.vy*dt; b.life-=dt; } escBirds=escBirds.filter(b=>b.life>0);
  if(WW>.5 && G.state==='play' && Math.random()<dt*2.4) particles.push({x:player.x+40,y:player.y-(player.duck?24:52),vx:-20,vy:-18,life:.7,max:.7,col:'#e8f2fb',r:rand(2,3.6),g:-25});   // hơi thở mùa đông

  const p=player, g=2600;
  /* ---- NHẢY / NHẢY ĐÔI ----
     jumpCount: 0 = đang đứng đất, 1 = đã nhảy lần 1, 2 = đã nhảy đôi. Chỉ reset khi THỰC SỰ chạm đất (đang rơi, vy ≥ 0).
     Bấm lúc chưa dùng được (vừa nhảy xong / sắp chạm đất) được nhớ ~0.13s (jump buffer) nên không bị nuốt. */
  const maxJumps = SAVE.up.dj>0 ? 2 : 1;
  if(IN.pressN>0) p.buf=.13; else p.buf=Math.max(0,p.buf-dt);
  p.coyote = p.ground ? .08 : Math.max(0,p.coyote-dt);                      // coyote time: vừa rời đất vẫn nhảy được
  if(!p.ground) p.airT=(p.airT||0)+dt; else p.airT=0;
  let jumped=false;
  if(p.buf>0 && p.coyote>0 && p.jumpCount===0){ jumped=true; p.jumpCount=1; if(Math.random()<.35){ p.flipT=.45; p.flipDir=Math.random()<.5?1:-1; sfx('flip'); } else p.flipT=0; p.vy=-780; p.ground=false; p.coyote=0; p.airT=0; p.buf=(IN.pressN>1?.13:0); beep(520,.14,'square',.05,420); noiseHit('w',{f:900,f2:2600,q:1,d:.18,vol:.05}); burst(p.x+16,GROUND,7,'#e8d9b5',90,.6); }
  if(!jumped && p.buf>0 && !p.ground && p.coyote<=0 && p.jumpCount===1 && p.jumpCount<maxJumps && p.airT>=.05){            // nhảy đôi (chờ 50ms sau lần 1 để 2 lần chạm dính nhau không bị nuốt)
    p.dj=true; p.jumpCount=2; p.vy=-clamp(Math.sqrt(2*1430*Math.max(0,p.y-CEIL)),DJ_MIN,DJ_FORCE); p.buf=0; p.flipT=0; p.spinT=.5; rings.push({x:p.x+19,y:p.y-6,r:8,life:.4,col:'186,230,253'}); burst(p.x+19,p.y-4,12,'#bae6fd',140,.5); beep(700,.14,'sine',.06,500); noiseHit('w',{f:1500,f2:4200,q:1,d:.22,vol:.07});
  }
  const wasD=p.duck; p.duck = IN.duck && p.ground; if(p.duck&&!wasD) sfx('duck');
  p.duckK = lerp(p.duckK, p.duck?1:0, clamp(dt*18,0,1));
  let gr=g;
  if(!p.ground){
    if(p.vy<0 && IN.jumpHeld) gr*=.55;                                      // tay còn giơ cao = bay cao hơn
    else if(p.vy<0) gr*=1.5;                                                // hạ tay sớm = nhảy ngắn
    if(IN.duck) gr*=2.4;                                                    // hạ tay thấp khi đang bay = lao xuống nhanh
  }
  p.vy+=gr*dt; p.y+=p.vy*dt; if(p.y<CEIL){ p.y=CEIL; if(p.vy<0) p.vy=0; }
  if(p.y>=GROUND && p.vy>=0){ if(!p.ground){ burst(p.x+16,GROUND,9,'#e8d9b5',120,.5); beep(170,.06,'triangle',.05); noiseHit('b',{f:500,type:'lowpass',d:.12,vol:.2}); p.landT=.12; } p.y=GROUND; p.vy=0; p.ground=true; p.dj=false; p.jumpCount=0; rings.push({x:p.x+19,y:GROUND+2,r:6,life:.35,col:'232,217,181'}); }
  if(p.spinT>0&&!p.ground){ p.spinT=Math.max(0,p.spinT-dt); p.spin=sstep(1-p.spinT/.5)*Math.PI*2;
    if(Math.random()<.8) particles.push({x:p.x+19+rand(-14,14),y:p.y-30+rand(-18,18),vx:-G.speed*.4+rand(-30,30),vy:rand(-40,40),life:.45,max:.45,col:Math.random()<.5?'#bae6fd':'#ffffff',r:rand(1.5,3),g:0}); }
  else { p.spinT=0; p.spin=0; }
  if(p.flipT>0){ if(p.ground||p.spinT>0) p.flipT=0; else { p.flipT=Math.max(0,p.flipT-dt); p.spin=p.flipDir*sstep(1-p.flipT/.45)*Math.PI*2;
    if(p.flipT===0){ G.bonus+=5; ST.flips++; qAdd('flip',1); popup(p.flipDir>0?'LỘN TRƯỚC +5':'LỘN SAU +5',p.x+19,p.y-70,'#a5f3fc'); sfx('mile'); } } }
  p.landT=Math.max(0,p.landT-dt);
  const pr=Math.floor(p.run/Math.PI); p.run += dt*G.speed/34; if(p.ground&&Math.floor(p.run/Math.PI)!==pr) stepSnd();
  G.dust-=dt; if(p.ground && G.dust<=0){ G.dust=.07; particles.push({x:p.x+4,y:GROUND-2,vx:rand(-90,-40),vy:rand(-40,-10),life:.4,max:.4,col:kickCol(),r:rand(2,3.5),g:200}); }

  /* vệt hiệu ứng phía sau */
  const tl=SAVE.eq.trail;
  if(tl!=='none'){ G.trailT-=dt; if(G.trailT<=0){ G.trailT=tl==='rainbow'?.03:.035;
    const x=p.x-8, y=p.y-(p.duck?14:30)+rand(-4,4);
    if(tl==='sparkle') particles.push({x,y,vx:-G.speed*.6+rand(-30,30),vy:rand(-50,50),life:.7,max:.7,col:Math.random()<.5?'#fde047':'#ffffff',r:rand(1.5,3.5),g:0});
    else if(tl==='flame') particles.push({x:x-4,y,vx:-G.speed*.5+rand(-30,10),vy:rand(-90,-20),life:.45,max:.45,col:['#fb923c','#ef4444','#fde047'][Math.floor(rand(0,3))],r:rand(3,6.5),g:-120});
    else if(tl==='leaf') particles.push({x,y,vx:-G.speed*.45+rand(-30,30),vy:rand(-30,30),life:.9,max:.9,col:['#86efac','#4ade80','#fbbf24','#fb923c'][Math.floor(rand(0,4))],r:rand(2.5,4.5),g:90});
    else if(tl==='bubble') particles.push({x,y,vx:-G.speed*.4+rand(-20,20),vy:rand(-70,-20),life:.9,max:.9,col:'#bae6fd',r:rand(2.5,6),g:-60});
    else if(tl==='galaxy'){ for(let k=0;k<2;k++) particles.push({x,y:y+rand(-8,8),vx:-G.speed*.55+rand(-40,10),vy:rand(-30,30),life:.8,max:.8,col:['#a78bfa','#60a5fa','#f0abfc','#ffffff'][Math.floor(rand(0,4))],r:rand(1.2,3),g:0}); }
    else for(let k=0;k<5;k++) particles.push({x,y:p.y-(p.duck?22:42)+k*6,vx:-G.speed,vy:0,life:.55,max:.55,col:`hsl(${k*55},95%,60%)`,r:3.4,g:0}); } }

  G.nextSpawn-=dt; if(G.nextSpawn<=0) spawn();
  for(const o of obstacles){ o.x -= (G.speed + (o.type==='bat'?120:o.type==='tumble'?90:0))*dt; if(o.type==='bat') o.ph+=dt*14; else if(o.type==='tumble') o.rot=(o.rot||0)+dt*(G.speed+90)/17; }
  for(const c of coins) c.x -= G.speed*dt;
  for(const o of obstacles){
    if(o.type==='tree'){
      const sn=o.season;
      if(o.x<W && Math.random()<dt*[5,1.5,5,4,0,0][sn]) particles.push({x:o.x+o.w/2+rand(-o.w*.5,o.w*.5),y:o.y+rand(4,o.h*.5),vx:-G.speed*.85+rand(-40,20),vy:rand(-10,25),life:rand(.9,1.5),max:1.5,col:TREEC[sn][Math.floor(rand(0,3))],r:rand(1.6,3),g:sn===1?-20:70});
    } else if(o.type==='reed'){ if(o.x<W&&Math.random()<dt*3) particles.push({x:o.x+rand(0,o.w),y:o.y+rand(0,20),vx:-G.speed*.8+rand(-30,10),vy:rand(-25,-5),life:1.4,max:1.4,col:'#efe6cc',r:rand(1.3,2.4),g:-6});
    } else if(o.type==='puddle' && o.x<W && Math.random()<dt*7) particles.push({x:o.x+rand(8,o.w-8),y:GROUND+4,vx:-G.speed+rand(-20,20),vy:-rand(80,160),life:.4,max:.4,col:'#bfe0ff',r:rand(1,2),g:700});
    if(o.type==='dune' && o.x<W && Math.random()<dt*(3+10*SS.v)) particles.push({x:o.x+o.w*.6+rand(-8,8),y:o.y+rand(0,6),vx:-G.speed*.9+rand(-60,0),vy:rand(-40,10),life:.7,max:.7,col:'#ecd29a',r:rand(1,2.2),g:30});
    if(!o.sp && o.type!=='bat' && !p.ground && p.x+19>o.x && p.x+19<o.x+o.w){ o.sp=1;
      if(o.type==='puddle'){ burst(o.x+o.w/2,GROUND+2,16,'#bfe0ff',210,1.7); rings.push({x:o.x+o.w/2,y:GROUND+6,r:8,life:.4,col:'191,224,255'}); splashSnd(0); }
      else if(o.type==='tree'){ burst(o.x+o.w/2,o.y+8,12,TREEC[o.season][0],130,.5); noiseHit('w',{f:5200,type:'highpass',d:.25,vol:.05}); }
      else if(o.type==='reed') burst(o.x+o.w/2,o.y+8,10,'#efe6cc',110,.5); else if(o.type==='bush'){ burst(o.x+o.w/2,o.y+6,8,'#86efac',110,.6); sfx('rustle'); }
      else if(o.type==='cactus') burst(o.x+o.w/2,o.y+6,8,'#86efac',110,.5); else if(o.type==='dune'||o.type==='shrub'||o.type==='tumble'){ burst(o.x+o.w/2,o.y+4,10,'#e8c88a',120,.6); sfx('rustle'); }
      else burst(o.x+o.w/2,o.y+4,8,'#9aa3b2',110,.5); }
  }
  for(const o of obstacles) if(!o.pass && o.x>-900 && o.x+o.w<p.x){ o.pass=1; G.passed++; qAdd('obst',1); }
  obstacles = obstacles.filter(o=>o.x+o.w>-80); coins = coins.filter(c=>c.x>-40);

  /* nam châm hút xu */
  const MR=G.fx.magnet>0?280:0;
  if(MR) for(const c of coins){ const dx=p.x+19-c.x, dy=p.y-32-c.y, d=Math.hypot(dx,dy); if(d<MR&&d>1){ const sp=(1-d/MR)*900+300; c.x+=dx/d*sp*dt; c.y+=dy/d*sp*dt; } }

  /* va chạm (hitbox thu nhỏ cho dễ chịu) + khiên */
  G.invuln=Math.max(0,G.invuln-dt); p.alpha = G.invuln>0 ? (Math.floor(G.invuln*14)%2?.35:.9) : 1;
  const a={x:p.x+7,y:p.y-pH()+6,w:pW()-14,h:pH()-8};
  for(const o of obstacles){
    const b=obsBox(o);
    if(a.x<b.x+b.w && a.x+a.w>b.x && a.y<b.y+b.h && a.y+a.h>b.y){
      if(G.fx.shield>0||G.boost>0){ burst(b.x+b.w/2,b.y+b.h/2,16,'#fde047',240,.9); rings.push({x:b.x+b.w/2,y:b.y+b.h/2,r:10,life:.35,col:'253,224,71'});
        o.x=-999; G.bonus+=5; popup('+5',b.x,b.y,'#fde047'); sfx('smash'); continue; }
      if(G.invuln>0) continue;
      if(G.shield>0){ G.shield--; G.invuln=1.4; G.shake=.28; o.x=-999; rings.push({x:p.x+19,y:p.y-32,r:20,life:.45,col:'125,211,252'});
        burst(p.x+19,p.y-32,22,'#7dd3fc',260,.8); popup('KHIÊN VỠ!',p.x+19,p.y-80,'#7dd3fc'); beep(300,.25,'sawtooth',.07,-120); continue; }
      if(G.revive>0){ revive(); continue; }
      die(o); return;
    }
  }
  for(let i=coins.length-1;i>=0;i--){                                       // nhặt xu
    const c=coins[i];
    if(c.x>a.x-14 && c.x<a.x+a.w+14 && c.y>a.y-14 && c.y<a.y+a.h+14){
      const v=(G.fx.x2>0?2:1)*(Math.random()<.12*(SAVE.up.purse|0)?2:1); coins.splice(i,1); G.coins+=v; G.combo=G.comboT>0?G.combo+1:1; G.comboT=1.6; const cb=G.combo>=2?Math.min(G.combo-1,10)*2:0; G.bonus+=10*v+cb; SAVE.wallet+=v; ST.coins+=v; qAdd('coins',v); qSet('combo',G.combo); if(G.combo>=2) sfx('combo',G.combo); flyers.push({x:c.x,y:c.y,t:0}); popup('+'+(10*v+cb),c.x,c.y,v>1?'#fb923c':'#fde047');
      burst(c.x,c.y,8,'#fde047',120,1); beep(880+Math.min(G.coins,10)*40,.09,'triangle',.05,260);
    }
  }
  for(let i=pickups.length-1;i>=0;i--){                                   // nhặt vật phẩm
    const k=pickups[i];
    if(k.x>a.x-22 && k.x<a.x+a.w+22 && k.y>a.y-22 && k.y<a.y+a.h+22){
      const d=PUS[k.type]; pickups.splice(i,1); G.fx[k.type]=PD(k.type);
      if(k.carrier==='bird') escBirds.push({x:k.x,y:k.y-34,vx:-140,vy:-190,life:2.2,p:k.ph});
      burst(k.x,k.y,18,d.col,220,1); rings.push({x:k.x,y:k.y,r:10,life:.5,col:'255,255,255'}); popup(d.n+'!',k.x,k.y-26,d.col);
      sfx(k.type);
    }
  }
  phaseStep(dt,a);
  if(G.score>=G.milestone){ G.milestone+=100; G.pop=.9; sfx('mile'); }
  G.pop=Math.max(0,G.pop-dt);
}
function finishKnowledgeRevive(ok, reason=''){
  const o=G.pendingKnowledgeDeath; G.pendingKnowledgeDeath=null;
  $('knowledgeRevive').classList.add('hidden'); $('knowledgeAnswer').value='';
  if(ok){
    G.knowledgeRevives++; G.paused=false; G.state='play'; G.invuln=2; G.shake=.3;
    for(const q of obstacles) if(q.x<player.x+260 && q.x+q.w>player.x-60) q.x=-999;
    player.vy=-620; player.ground=false; player.coyote=0; player.jumpCount=1; player.dj=false;
    rings.push({x:player.x+19,y:player.y-30,r:20,life:.6,col:'45,212,191'},{x:player.x+19,y:player.y-30,r:5,life:.9,col:'253,224,71'});
    burst(player.x+19,player.y-30,30,'#5eead4',300,1); popup('HỒI SINH TRI THỨC! ('+G.knowledgeRevives+'/'+KNOWLEDGE_REVIVE_MAX+')',player.x+19,player.y-90,'#5eead4');
    sfx('record');
  } else { G.paused=false; die(o,true); }   // sai/từ bỏ/không khả dụng: kết thúc lượt, KHÔNG hỏi lại
}
let KNOW_HINT='';
$('knowledgeHint').addEventListener('click',()=>{ $('knowledgeHintText').textContent='💡 '+KNOW_HINT; $('knowledgeAnswer').focus(); });
function showKnowledgeQuestion(data){
  $('knowledgePrompt').textContent=data.prompt||'Hãy trả lời câu hỏi trong phiên ôn tập.';
  $('knowledgeStatus').textContent='Hãy trả lời để hồi sinh. Lượt hồi sinh tri thức còn lại: '+(KNOWLEDGE_REVIVE_MAX-G.knowledgeRevives)+'/'+KNOWLEDGE_REVIVE_MAX+'.';
  KNOW_HINT=data.hint||''; $('knowledgeHintText').textContent=''; $('knowledgeHint').hidden=!KNOW_HINT; $('knowledgeExplain').textContent='';
  $('knowledgeAnswer').disabled=false; $('knowledgeSubmit').disabled=false; $('knowledgeCancel').disabled=false;
  $('knowledgeRevive').classList.remove('hidden'); $('knowledgeAnswer').focus();
}
$('knowledgeSubmit').addEventListener('click',()=>{
  const answer=$('knowledgeAnswer').value.trim(); if(!answer) return;
  $('knowledgeAnswer').disabled=true; $('knowledgeSubmit').disabled=true;
  $('knowledgeStatus').textContent='Đang kiểm tra câu trả lời với AI Sư Phụ…';
  tkbcBridge.answer(answer);
});
$('knowledgeAnswer').addEventListener('keydown',e=>{ if(e.key==='Enter') $('knowledgeSubmit').click(); });
$('knowledgeCancel').addEventListener('click',()=>{ if(!G.pendingKnowledgeDeath) return; $('knowledgeCancel').disabled=true; tkbcBridge.cancel(); finishKnowledgeRevive(false,'cancelled'); });
tkbcBridge.on('session-state',active=>{ $('knowledgeStatus').textContent=active?'Phiên ôn tập đang hoạt động.':'Chưa có phiên ôn tập đang hoạt động.'; });
tkbcBridge.on('question',showKnowledgeQuestion);
tkbcBridge.on('result',r=>{
  $('knowledgeStatus').textContent=r.ok?'✓ TRẢ LỜI CHÍNH XÁC — HỒI SINH!':'✕ TRẢ LỜI CHƯA CHÍNH XÁC — KẾT THÚC LƯỢT CHƠI';
  $('knowledgeSubmit').disabled=true; $('knowledgeCancel').disabled=true;
  $('knowledgeExplain').textContent=r.explain||'';   // giải thích nghĩa cho cả đáp án đúng lẫn sai
  setTimeout(()=>finishKnowledgeRevive(!!r.ok),r.explain?3200:650);
});
tkbcBridge.on('unavailable',()=>finishKnowledgeRevive(false,'unavailable'));

function die(o,skipRevive){
  if(G.state==='play' && !G.pendingKnowledgeDeath && !skipRevive){
    if(G.knowledgeRevives>=KNOWLEDGE_REVIVE_MAX) G.knowledgeHint='Đã dùng hết '+KNOWLEDGE_REVIVE_MAX+' lượt Hồi Sinh Tri Thức của ván này.';
    else if(!tkbcBridge.isSessionActive()) G.knowledgeHint='Muốn hồi sinh bằng tri thức: bấm "BẮT ĐẦU ÔN TẬP" ở thanh trên rồi chơi lại.'; }
  if(!skipRevive && G.knowledgeRevives<KNOWLEDGE_REVIVE_MAX && tkbcBridge.isSessionActive() && G.state==='play' && !G.pendingKnowledgeDeath){
    G.pendingKnowledgeDeath=o||null; G.paused=true; $('knowledgeRevive').classList.remove('hidden');
    $('knowledgePrompt').textContent='Đang nhận câu hỏi từ phiên ôn tập flashcard…'; $('knowledgeStatus').textContent='Chờ AI Sư Phụ gửi câu hỏi thực tế.';
    tkbcBridge.requestRevive(); return;
  }
  G.state='dead'; G.deadAt=performance.now(); G.shake=.5; cubDown(); saveGame();
  if(o&&o.type==='puddle'){ const cx=o.x+o.w/2; player.drown=0; player.tx=cx-19; G.shake=.3;
    for(let i=0;i<40;i++) particles.push({x:cx+rand(-o.w*.35,o.w*.35),y:GROUND+4,vx:rand(-160,160),vy:-rand(250,620),life:rand(.6,1.1),max:1.1,col:Math.random()<.5?'#bfe0ff':'#ffffff',r:rand(1.8,4),g:1300});
    for(let k=0;k<3;k++) rings.push({x:cx,y:GROUND+6,r:6+k*8,life:.5+k*.15,col:'191,224,255'}); splashSnd(1); }
  else { const t=o&&o.type; player.tumble=0; player.tdir=t==='stone'?1:-1; G.hitO=o||null; if(o) o.shk=.6;          // vấp ngã
    burst(player.x+19,player.y-30,18,'#fb923c',260);
    if(t==='tree') burst(o.x+o.w/2,o.y+10,18,TREEC[o.season][1],260,1); else if(t==='stone') burst(o.x+o.w/2,o.y+4,18,'#9aa3b2',260,1.3); else if(t==='reed') burst(o.x+o.w/2,o.y+6,18,'#efe6cc',200,1); else if(t==='bush') burst(o.x+o.w/2,o.y+6,18,'#86efac',230,1); else if(t==='cactus') burst(o.x+o.w/2,o.y+10,22,'#4ade80',260,1); else if(t==='shrub'||t==='tumble') burst(o.x+o.w/2,o.y+6,16,'#a9833f',220,1); else if(t==='dune') burst(o.x+o.w/2,o.y+4,26,'#e8c88a',280,1.2); else if(t==='mush') burst(o.x+o.w/2,o.y+6,20,o.cols[0][0],240,1.1);
    noiseHit('b',{f:300,type:'lowpass',d:.35,vol:.3}); beep(t==='stone'?140:220,.35,'sawtooth',.08,-170); }
  submitScore();
  sfx('over'); ST.dist=Math.max(ST.dist|0,Math.floor(G.dist/M_PX)); if(G.score>G.best){ G.best=G.score; writeValue('hr.best',G.best); setTimeout(()=>sfx('record'),650); }
}

/* ==========================================================================
 * [4] RENDER
 * ========================================================================== */
const cv=$('game'); let ctx=cv.getContext('2d',{alpha:false}); let DT=0;   // bỏ desynchronized: trên một số Chrome/WebView Android nó làm canvas không cập nhật hình
let DPR_CAP=MOB?1.5:3, _fa=0, _fn=0, QL=MOB?2:0,   // điện thoại: mặc định bản NHẸ (đảo bay đơn giản, bỏ cỏ trước/đom đóm) · máy tính: đầy đủ
 _slowSteps=0, _lastQ=1;   // QL: mức giảm hiệu ứng (0 đầy đủ · 1 bỏ cỏ trước/đom đóm/chuồn chuồn · 2 đảo bay đơn giản · 3 tối giản)
function fit(){
  const vv=window.visualViewport, vw=vv?vv.width:innerWidth, vh=vv?vv.height:innerHeight;
  const s=Math.min(vw/W, vh/H)*(MOB?1:.98), q=Math.min(devicePixelRatio||1,MOB?1.5:2,DPR_CAP); _lastQ=q;
  const dpr=Math.max(.6,Math.min(2,s*q));      // số điểm ảnh canvas ≈ kích thước hiển thị × q (trước đây luôn 960×dpr dù màn nhỏ → nặng vô ích trên điện thoại)
  cv.style.width=W*s+'px'; cv.style.height=H*s+'px'; cv.width=Math.round(W*dpr); cv.height=Math.round(H*dpr); ctx._dpr=cv.width/W;
}
addEventListener('resize',fit); addEventListener('orientationchange',()=>setTimeout(fit,250)); window.visualViewport?.addEventListener('resize',fit); fit();

/* --- màu & bảng màu ngày → hoàng hôn → đêm --- */
const hx=(h)=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const _mx=new Map();
const mixH=(a,b,t)=>{ const q=Math.round(t*96), k=a+b+q; let v=_mx.get(k); if(v===undefined){ if(_mx.size>900) _mx.clear(); const A=hx(a), B=hx(b); v='#'+A.map((x,i)=>Math.round(lerp(x,B[i],q/96)).toString(16).padStart(2,'0')).join(''); _mx.set(k,v); } return v; };   // có nhớ đệm
const PAL = {
  day:  { top:'#46b4f4', mid:'#9fdcff', bot:'#fff0c8', m0:'#a9bde0', m1:'#869fcf', m2:'#6684ba', gr:'#7ed957', gr2:'#c79a62', tree:'#2f8f4e' },
  dusk: { top:'#2a2370', mid:'#c8527e', bot:'#ffb066', m0:'#9a78b0', m1:'#74549c', m2:'#523f85', gr:'#5b9a3a', gr2:'#8f6a58', tree:'#2a5a45' },
  night:{ top:'#030715', mid:'#0c1848', bot:'#26307a', m0:'#2d3878', m1:'#212a66', m2:'#171e50', gr:'#25573f', gr2:'#2a284c', tree:'#10302f' }
};
/* --- BỐN MÙA: mỗi mùa có bảng màu ban ngày riêng; ngày/hoàng hôn/đêm pha lên trên --- */
const SEASON_LEN=10000;                                                 // quãng đường mỗi mùa
const SEASONS=[
  {id:'spring',name:'MÙA XUÂN',icon:'🌸',col:'#f9a8d4',D:{top:'#5ec4f7',mid:'#bfeaff',bot:'#fff5d6',m0:'#b2c9e8',m1:'#93b3da',m2:'#7599c8',gr:'#8be060',gr2:'#b98f5c',tree:'#3aa05a'}},
  {id:'summer',name:'MÙA HẠ',icon:'☀️',col:'#fde047',D:{top:'#2a9df4',mid:'#7fd3ff',bot:'#ffeeb0',m0:'#9fb9dc',m1:'#7e9fcf',m2:'#5f84bd',gr:'#6fcf3f',gr2:'#c9985a',tree:'#23834a'}},
  {id:'autumn',name:'MÙA THU',icon:'🍂',col:'#fb923c',D:{top:'#6aa6d9',mid:'#f6c88a',bot:'#ffd9a0',m0:'#c7a58f',m1:'#b08670',m2:'#8f6a5c',gr:'#b9a93a',gr2:'#9a6a46',tree:'#b4541f'}},
  {id:'winter',name:'MÙA ĐÔNG',icon:'❄️',col:'#bae6fd',D:{top:'#9db8d6',mid:'#d5e4f2',bot:'#f2f6fb',m0:'#c9d6e6',m1:'#aebfd6',m2:'#92a6c2',gr:'#eef5fb',gr2:'#b9c6d6',tree:'#2d6a58'}}
];
SEASONS.push(SEASONS[1],   // [4] chỗ trống (đầm lầy không dùng bảng màu mùa)
  {id:'desert',name:'MÙA KHÔ HẠN',icon:'🏜️',col:'#ffd166',D:{top:'#258bd4',mid:'#8fd0ed',bot:'#ffe6a6',m0:'#d9a45f',m1:'#bd8247',m2:'#986039',gr:'#f0c36e',gr2:'#b8793d',tree:'#668b3c'}});
const SKY_KEYS=['top','mid','bot'];
const mixPal=(a,b,t)=>{ const o={}; for(const k in a) o[k]=mixH(a[k],b[k],t); return o; };
let SEA={cur:0,next:1,f:0,dom:0,frac:0,idx:0}, WW=0;
let SWP=0, DS=0; const ZT=[0,1,4,2,5,3], M_PX=20;                                   // 4 = đầm lầy, 5 = sa mạc khô hạn (1 m = 20px)
// Độ dài từng bối cảnh (px): xuân/hạ/thu/đông 800 m · đầm lầy 700 m · SA MẠC KHÔ HẠN 1100 m (trước đây tất cả chỉ 400 m nên vừa chạy đã hết mùa)
const ZLEN={0:16000,1:16000,2:16000,3:16000,4:14000,5:22000}, zlen=(i)=>ZLEN[ZT[((i%ZT.length)+ZT.length)%ZT.length]];
let C={}; let NIGHT=0, CYC=0;
const sw=(i)=>(SEA.cur===i?1-SEA.f:0)+(SEA.next===i?SEA.f:0);              // trọng số hiện tại của mùa i (0..1)
function updatePalette(){
  const d=G.dist; let idx=0, zs=0, L=zlen(0); while(d>=zs+L){ zs+=L; idx++; L=zlen(idx); }
  const z=ZT[idx%ZT.length], frac=(d-zs)/L, cur=z===4?ZT[(idx+ZT.length-1)%ZT.length]:z, nx=ZT[(idx+1)%ZT.length], next=nx===4?cur:nx;
  const f=frac>.85?sstep((frac-.85)/.15):0;                              // 15% cuối mùa: chuyển màu mượt sang mùa sau
  SEA={cur,next,f,dom:f>.5?next:cur,frac,idx,rem:zs+L-d,nz:nx,zd:cur===5?zs:(next===5?zs+L:0)}; WW=sw(3); DS=sw(5);
  const D=mixPal(SEASONS[cur].D,SEASONS[next].D,f), dusk={}, night={};
  for(const k in D){ const sky=SKY_KEYS.includes(k);
    dusk[k]=sky?mixH(D[k],PAL.dusk[k],.85):mixH(D[k],'#a0607a',.3);
    night[k]=sky?mixH(D[k],PAL.night[k],.97):mixH(D[k],'#0e1840',.68); }
  const seq=[D,dusk,night,dusk,D];
  CYC=(d/12000)%1; const k=CYC*4, i=Math.min(3,Math.floor(k)), ff=sstep(k-i);
  for(const key in D) C[key]=mixH(seq[i][key],seq[i+1][key],ff);
  NIGHT=(1-Math.cos(CYC*Math.PI*2))/2;
  SWP=z===4?sstep(clamp(Math.min((d-zs)/1600,(zs+L-d)/1600),0,1)):0;
  if(SWP>0){ const M={top:'#638f78',mid:'#a4c99b',bot:'#d4e6a8',m0:'#8eb49a',m1:'#6f9b7d',m2:'#527d60',gr:'#72a83f',gr2:'#4f6d36',tree:'#4e986b'};
    for(const key in M) C[key]=mixH(C[key],mixH(M[key],'#0e1840',NIGHT*.42),SWP*.88); }
}
function rr(x,y,w,h,r){ ctx.beginPath(); ctx.roundRect(x,y,w,h,r); }
function ell(x,y,rx,ry,rot=0){ ctx.beginPath(); ctx.ellipse(x,y,rx,ry,rot,0,7); }
function rg(x,y,r0,r1,stops){ const g=ctx.createRadialGradient(x,y,r0,x,y,r1); stops.forEach(([o,c])=>g.addColorStop(o,c)); return g; }
function lg(x0,y0,x1,y1,stops){ const g=ctx.createLinearGradient(x0,y0,x1,y1); stops.forEach(([o,c])=>g.addColorStop(o,c)); return g; }

const STARS=Array.from({length:70},()=>({x:rand(0,W),y:rand(0,300),r:rand(.6,1.8),p:rand(0,6)}));
const CLOUDS=Array.from({length:6},()=>({x:rand(0,W),y:rand(40,190),s:rand(.7,1.4),v:rand(8,22)}));
const FLIES=Array.from({length:20},()=>({x:rand(0,W),y:rand(GROUND-140,GROUND-10),p:rand(0,6),s:rand(.4,1)}));
const hill=(x,a,f1,f2,ph)=>a*(.55+.3*Math.sin(x*f1+ph)+.15*Math.sin(x*f2+ph*2.3));

function drawSky(){
  ctx.fillStyle=lg(0,0,0,GROUND,[[0,C.top],[.55,C.mid],[1,C.bot]]); ctx.fillRect(0,0,W,H);
  /* sao */
  if(NIGHT>.15) for(const s of STARS){ ctx.globalAlpha=clamp((NIGHT-.15)*1.4,0,1)*(.45+.55*Math.sin(G.t*2.2+s.p)); ctx.fillStyle='#fff'; ctx.fillRect(s.x,s.y,s.r,s.r); }
  ctx.globalAlpha=1;
  /* mặt trời & mặt trăng chuyển động theo chu kỳ */
  const ang=CYC*Math.PI*2, sunH=Math.cos(ang), moonH=-Math.cos(ang);
  const sy=GROUND+40-(GROUND-60)*clamp(sunH*.9+.1,0,1), my=GROUND+40-(GROUND-80)*clamp(moonH*.9+.1,0,1);
  ctx.fillStyle=rg(730,sy,10,190,[[0,'rgba(255,230,140,.55)'],[1,'rgba(255,200,100,0)']]); ctx.fillRect(480,sy-190,480,380);
  ctx.fillStyle=mixH('#fff4a8','#ff9a5c',clamp(1-sunH*1.2,0,1)); ell(730,sy,34,34); ctx.fill();
  ctx.fillStyle=rg(210,my,10,150,[[0,'rgba(200,220,255,.35)'],[1,'rgba(200,220,255,0)']]); ctx.fillRect(60,my-150,300,300);
  ctx.fillStyle='#eef3ff'; ell(210,my,26,26); ctx.fill();
  ctx.fillStyle='rgba(150,165,205,.5)'; for(const [dx,dy,r] of [[-8,-6,6],[9,5,5],[-4,11,3.5]]){ ell(210+dx,my+dy,r,r); ctx.fill(); }
  /* mây */
  for(const c of CLOUDS){
    c.x-=c.v*(G.state==='play'&&!G.paused?G.speed/380:.3)*.016; if(c.x<-140) c.x=W+100;
    const a=.85-.55*NIGHT; ctx.save(); ctx.translate(c.x,c.y); ctx.scale(c.s,c.s);
    ctx.fillStyle=lg(0,-14,0,22,[[0,`rgba(255,255,255,${a})`],[1,mixH('#cfe3ff',C.mid,NIGHT)+'cc'.slice(0,0)]]);
    ctx.globalAlpha=a; for(const [x,y,r] of [[0,6,18],[24,-4,24],[52,2,20],[74,8,15],[36,12,20]]){ ell(x,y,r,r*.8); ctx.fill(); }
    ctx.restore(); ctx.globalAlpha=1;
  }
}

/* ---------- ĐẢO BAY: mỗi bối cảnh có kiểu đảo + cây lơ lửng riêng, rêu / dây / lá rủ xuống dưới đáy đảo ----------
   Chỉ là phông nền (parallax chậm) — không va chạm, không che đường chạy. */
const ISL_N=6, ISL_SPAN=2700;
const ISL_STYLE={   // rock: màu đá · top: màu mặt đảo · hang: rêu/dây rủ đáy · hl: độ dài rủ
  0:{rock:['#9a8a86','#6d5f64'],top:'#8be060',hang:'#7fcf6a',hl:1,   tree:0},
  1:{rock:['#8d8374','#615a52'],top:'#4cb04a',hang:'#3f9e4a',hl:1.15,tree:1},
  2:{rock:['#8a7060','#5d4a40'],top:'#b9a93a',hang:'#c58a2a',hl:1,   tree:2},
  3:{rock:['#a9bcd2','#7389a6'],top:'#f4f9ff',hang:'#bfe3f7',hl:.8,  tree:3},
  4:{rock:['#5f6b4c','#3d4a35'],top:'#72a83f',hang:'#9db08b',hl:1.5, tree:'swamp'},
  5:{rock:['#c89a5e','#8e6238'],top:'#f0c36e',hang:'#a9794a',hl:.9,  tree:'desert'}
};
function drawIslandOne(x,y,s,w,j,kind,al){
  const st=ISL_STYLE[kind], dk=NIGHT*.55, t=G.t, rw=w, depth=44+hsh(j*5.3)*30, ph=j*1.7;
  ctx.save(); ctx.translate(x,y); ctx.scale(s,s); ctx.globalAlpha=al*.94;
  /* đáy đá lởm chởm */
  const pts=[[-rw,0],[-rw*.86,depth*.3],[-rw*.6,depth*.52],[-rw*.38,depth*.78],[-rw*.12,depth*.62],[0,depth],[rw*.2,depth*.7],[rw*.46,depth*.55],[rw*.74,depth*.34],[rw,0]];
  ctx.fillStyle=lg(0,0,0,depth,[[0,mixH(st.rock[0],'#0e1840',dk)],[1,mixH(st.rock[1],'#0e1840',dk)]]);
  ctx.beginPath(); ctx.moveTo(pts[0][0],pts[0][1]); for(let i=1;i<pts.length;i++){ const a=pts[i-1], b=pts[i]; ctx.quadraticCurveTo((a[0]+b[0])/2+(hsh(j+i)-.5)*8,(a[1]+b[1])/2+4,b[0],b[1]); } ctx.closePath(); ctx.fill();
  ctx.strokeStyle='rgba(0,0,0,.14)'; ctx.lineWidth=1.4; ctx.beginPath(); for(let k=1;k<=3;k++){ ctx.moveTo(-rw*(.8-k*.12),depth*.2*k); ctx.lineTo(rw*(.7-k*.12),depth*.2*k+4); } ctx.stroke();
  /* rêu / dây / băng rủ từ đáy đảo */
  const hl=st.hl, hc=mixH(st.hang,'#0e1840',dk);
  if(kind===3){ ctx.fillStyle=mixH('#dff3ff','#0e1840',dk*.7); for(let i=0;i<7;i++){ const ix=-rw*.7+i*rw*.23, il=10+hsh(j+i*3)*22; ctx.beginPath(); ctx.moveTo(ix-3,depth*(.15+.4*Math.sin(Math.PI*(i+1)/8))); ctx.lineTo(ix,depth*(.15+.4*Math.sin(Math.PI*(i+1)/8))+il); ctx.lineTo(ix+3,depth*(.15+.4*Math.sin(Math.PI*(i+1)/8))); ctx.fill(); } }
  if(QL<2) hangStrands(-rw*.78,rw*.78,depth*.28,kind===4?10:7,(kind===4?64:42)*hl,kind===5?'#a9794a':st.hang,j*11+kind,t+ph,0,dk,kind!==5&&kind!==3);
  if(kind===5){ ctx.strokeStyle=mixH('#e8c88a','#0e1840',dk); ctx.globalAlpha=al*.5; ctx.lineWidth=1.6; ctx.setLineDash([3,5]); ctx.lineDashOffset=-t*40; ctx.beginPath(); ctx.moveTo(0,depth); ctx.lineTo(0,depth+46); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha=al*.94; }   // cát chảy xuống từ đáy đảo
  /* mặt đảo */
  ctx.fillStyle=mixH(st.top,'#0e1840',dk*.8); ctx.beginPath(); ctx.ellipse(0,0,rw,11,0,0,7); ctx.fill();
  ctx.fillStyle=mixH(st.top,'#ffffff',.18); ctx.beginPath(); ctx.ellipse(-rw*.12,-2,rw*.8,6,0,0,7); ctx.fill();
  ctx.fillStyle=hc; for(let i=0;i<9;i++){ const gx=-rw+rw*2*(i+.5)/9; ctx.beginPath(); ctx.ellipse(gx,6+hsh(j+i)*3,rw*.1,5+hsh(j*2+i)*4,0,0,7); ctx.fill(); }   // mép cỏ rủ ra ngoài
  /* cây lơ lửng trên đảo: thân cong + tán nhiều lớp + lá rủ */
  const tx=rw*(.1+(hsh(j*3.1)-.5)*.5), sw=Math.sin(t*1.3+ph)*2.2, th=48+hsh(j*2.2)*20, pk=st.tree, pal=PAL_TREE[pk];
  ctx.fillStyle=mixH(kind===3?'#5b4636':'#6b4528','#0e1840',dk); ctx.beginPath(); ctx.moveTo(tx-6,-2); ctx.quadraticCurveTo(tx-2,-th*.5,tx-3+sw*.3,-th-9); ctx.lineTo(tx+3+sw*.3,-th-9); ctx.quadraticCurveTo(tx+3,-th*.5,tx+7,-2); ctx.fill();   // thân vươn vào tận tán (không lơ lửng)
  if(kind===5){                                                           // keo/acacia: tán bẹt, rễ khô rủ
    drawCanopy(tx+sw,-th-6,rw*.62,16,PAL_TREE.desert,j+2,sw,dk,{lobes:6,tips:7,droop:.9});
    hangStrands(tx-rw*.42,tx+rw*.42,-th+5,5,26,'#a9794a',j*7,t+ph,sw,dk,false);
  } else {
    drawCanopy(tx+sw*.6,-th-14,rw*.52,26,pal,j*4+kind,sw,dk,QL>=2?{lobes:5,tips:5,droop:.6,simple:true}:{lobes:7,tips:9,droop:.75});
    if(QL<2) drawCanopy(tx+sw,-th-34,rw*.34,19,pal,j*4+kind+3,sw,dk,{lobes:5,tips:6,droop:.55});
    if(QL<2) hangStrands(tx-rw*.4+sw*.3,tx+rw*.4+sw*.3,-th-14+26*.2,6,kind===4?52:32,HANG_COL[pk],j*5+kind,t+ph,sw,dk,kind!==4);   // lá/rêu rủ khỏi tán, có thể dài quá mép đảo
    if(kind===3){ ctx.fillStyle='#f8fbff'; canopyPath(tx+sw,-th-40,rw*.3,10,j,sw,5,0+3,.01); ctx.fill(); }              // tuyết phủ ngọn
  }
  if(kind===4 && NIGHT>.35){ for(let i=0;i<3;i++){ const a=clamp((NIGHT-.35)*1.6,0,1)*(.5+.5*Math.sin(t*2.4+i*2+ph)); ctx.fillStyle=`rgba(190,242,100,${a*.8})`; ctx.beginPath(); ctx.arc(-rw*.5+i*rw*.5+Math.sin(t+i)*6,depth*.4+Math.cos(t*1.2+i)*6,2.2,0,7); ctx.fill(); } }   // đom đóm trong rêu
  ctx.restore();
}
function drawIslands(){
  const kinds=[], base=1-SWP;
  if(SEA.next===SEA.cur) kinds.push([SEA.cur,base]); else { if(SEA.f<.999) kinds.push([SEA.cur,(1-SEA.f)*base]); if(SEA.f>.001) kinds.push([SEA.next,SEA.f*base]); }
  if(SWP>.02) kinds.push([4,SWP]);
  for(let j=0;j<ISL_N;j++){
    const a=hsh(j*13.7+1), b=hsh(j*7.1+5), c=hsh(j*3.3+9), s=.62+c*.46, w=84+a*58;
    const x=((j*ISL_SPAN/ISL_N+a*160-G.dist*(.1+.08*c))%ISL_SPAN+ISL_SPAN)%ISL_SPAN-260, y=150+b*58+Math.sin(G.t*.7+j*1.9)*5;
    if(x<-w*s-40||x>W+w*s+40) continue;
    for(const [k,al] of kinds) if(al>.01) drawIslandOne(x,y,s,w,j,k,al);
  }
}
function drawMountains(){
  const layers=[[.10,C.m0,150,.006,.013,0,GROUND-60],[.22,C.m1,115,.008,.019,2,GROUND-30],[.38,C.m2,80,.011,.027,4,GROUND-6]];
  drawLandmarks();
  ctx.globalAlpha=1-SWP*.3;
  for(const [k,col,amp0,f1,f2,ph,base] of layers){ const amp=amp0*(k<.15?1-DS*.88:1-DS*.62);   // sa mạc: đường chân trời thấp, đụn cát thoải
    const off=G.dist*k;
    ctx.fillStyle=col; ctx.beginPath(); ctx.moveTo(0,H);
    for(let x=0;x<=W+10;x+=10) ctx.lineTo(x, base-hill(x+off,amp,f1,f2,ph));
    ctx.lineTo(W,H); ctx.closePath(); ctx.fill();
    ctx.fillStyle=lg(0,base-amp,0,base,[[0,'rgba(255,255,255,0)'],[1,`rgba(255,255,255,${.16-.1*NIGHT})`]]);    // sương mù ở chân núi
    ctx.fillRect(0,base-amp,W,amp);
  }
  ctx.globalAlpha=1; drawForest();
}

/* ---------- TÁN LÁ & LÁ RŨ (thay cho các khối tròn) ----------
   canopyPath: viền trên nhấp nhô theo từng thùy lá, viền dưới là những đầu lá nhọn rủ xuống (độ rủ = droop). */
const hsh=(n)=>{ const v=Math.sin(n*127.1+311.7)*43758.5453; return v-Math.floor(v); };
const PAL_TREE={0:['#e0679e','#f49ac1','#fde0ee'],1:['#1f7a3d','#34b35a','#86e39a'],2:['#a8321a','#dc5b1f','#f2b134'],3:['#1f5444','#2d6a58','#6fa593'],swamp:['#2c5a38','#4a8648','#8fbd6e'],desert:['#5a7a32','#7f9f48','#b7cf74']};
const HANG_COL={0:'#f9a8d4',1:'#3aa65a',2:'#e8a317',3:'#cfe6f5',swamp:'#9db08b',desert:'#a9794a'};
function canopyPath(cx,cy,rw,rh,seed,sw,lobes,tips,droop){
  const y0=cy+rh*.18, P=[];
  for(let i=0;i<=lobes;i++){ const a=Math.PI+Math.PI*i/lobes; P.push([cx+Math.cos(a)*rw, y0+Math.sin(a)*rh*.82]); }
  ctx.beginPath(); ctx.moveTo(P[0][0],P[0][1]);
  for(let i=0;i<lobes;i++){ const a=P[i], b=P[i+1], mx=(a[0]+b[0])/2, my=(a[1]+b[1])/2, dx=mx-cx, dy=my-y0, L=Math.hypot(dx,dy)||1, bump=(.3+.2*hsh(seed+i))*rh;
    ctx.quadraticCurveTo(mx+dx/L*bump+sw*.25, my+dy/L*bump, b[0], b[1]); }
  for(let k=0;k<tips;k++){ const x1=cx+rw-(2*rw)*(k+1)/tips, xm=cx+rw-(2*rw)*(k+.5)/tips, len=rh*droop*(.3+.7*hsh(seed*3+k));
    ctx.lineTo(xm+sw*len*.06, y0+len); ctx.lineTo(x1, y0-rh*.05*(k%2)); }
  ctx.closePath();
}
function drawCanopy(cx,cy,rw,rh,pal,seed,sw,dk,o={}){
  const lobes=o.lobes||7, tips=o.tips||8, droop=o.droop==null?.55:o.droop, a0=ctx.globalAlpha;
  const c0=mixH(pal[0],'#0e1840',dk), c1=mixH(pal[1],'#0e1840',dk), c2=mixH(pal[2],'#0e1840',dk*.8);
  ctx.fillStyle=c0; canopyPath(cx+sw*.25,cy+rh*.1,rw,rh,seed,sw,lobes,tips,droop); ctx.fill();                              // lớp tối phía sau
  ctx.fillStyle=c1; canopyPath(cx+sw*.5,cy-rh*.04,rw*.93,rh*.9,seed+7,sw,lobes,Math.max(3,tips-1),droop*.8); ctx.fill();    // lớp giữa
  if(o.simple){ ctx.globalAlpha=a0; return; }
  ctx.globalAlpha=a0*.85; ctx.fillStyle=c2; canopyPath(cx-rw*.12+sw*.7,cy-rh*.24,rw*.58,rh*.5,seed+13,sw,5,4,.12); ctx.fill();   // mảng sáng đón nắng
  ctx.globalAlpha=a0*.75;
  for(let i=0;i<7;i++){ const lx=cx+(hsh(seed+i*3)-.5)*rw*1.5, ly=cy-rh*.55+hsh(seed+i*5)*rh*.95, an=hsh(seed+i*9)*6.28, dx=Math.cos(an)*rw*.16, dy=Math.sin(an)*rh*.16;   // lá nhọn rải trên tán
    ctx.beginPath(); ctx.moveTo(lx,ly); ctx.quadraticCurveTo(lx+dx*.5-dy*.35,ly+dy*.5+dx*.35,lx+dx,ly+dy); ctx.quadraticCurveTo(lx+dx*.5+dy*.35,ly+dy*.5-dx*.35,lx,ly); ctx.fillStyle=i%2?c2:c0; ctx.fill(); }
  ctx.globalAlpha=a0;
}
/* dải rũ xuống (rêu, dây leo, lá liễu, băng): n sợi từ x0..x1 tại độ cao y, mỗi sợi có lá/đốm ở đầu */
function hangStrands(x0,x1,y,n,len,col,seed,t,sw=0,dk=0,leaf=true){
  ctx.strokeStyle=mixH(col,'#0e1840',dk); ctx.fillStyle=ctx.strokeStyle; ctx.lineCap='round';
  for(let i=0;i<n;i++){ const x=x0+(x1-x0)*(n===1?.5:i/(n-1))+(hsh(seed+i)-.5)*6, l=len*(.45+.55*hsh(seed*2+i)), w=Math.sin(t*1.5+seed+i*1.3)*2.4+sw*.3;
    ctx.lineWidth=1.3+hsh(seed+i*4)*1.1; ctx.beginPath(); ctx.moveTo(x,y); ctx.quadraticCurveTo(x+w*.4,y+l*.5,x+w,y+l); ctx.stroke();
    if(leaf){ ctx.beginPath(); ctx.moveTo(x+w,y+l+4.5); ctx.quadraticCurveTo(x+w+3.4,y+l+.5,x+w,y+l-2); ctx.quadraticCurveTo(x+w-3.4,y+l+.5,x+w,y+l+4.5); ctx.fill(); } }
}
/* cây thay đổi theo mùa: xuân = hoa anh đào, hạ = thông xanh, thu = lá đỏ/vàng, đông = thông phủ tuyết */
function treeAt(kind,x,h,i,al){
  ctx.globalAlpha=al;
  if(kind===1||kind===3){
    const w=h*.5; ctx.fillStyle='#4a3224'; ctx.fillRect(x-2,GROUND+1,4,6);
    for(let j=0;j<3;j++){ const yy=GROUND+2-j*h*.28, ww=w*(1-j*.22);
      ctx.fillStyle=C.tree; ctx.beginPath(); ctx.moveTo(x-ww,yy); ctx.lineTo(x,yy-h*.5); ctx.lineTo(x+ww,yy); ctx.fill();
      if(kind===3){ ctx.fillStyle='#f4f9ff'; ctx.beginPath(); ctx.moveTo(x-ww*.62,yy-h*.19); ctx.lineTo(x,yy-h*.5); ctx.lineTo(x+ww*.62,yy-h*.19); ctx.quadraticCurveTo(x,yy-h*.1,x-ww*.62,yy-h*.19); ctx.fill(); } }
  } else if(kind===5){
    if(i%2){ ctx.globalAlpha=1; return; }
    ctx.strokeStyle=mixH(C.tree,'#0e1840',NIGHT*.5); ctx.lineCap='round'; ctx.lineJoin='round';
    if(i%4===0){ ctx.lineWidth=3; ctx.beginPath(); ctx.moveTo(x,GROUND+2); ctx.quadraticCurveTo(x+h*.12,GROUND-h*.5,x+h*.05,GROUND-h*.95); ctx.stroke();
      ctx.lineWidth=2.4; for(const j of [-2,-1,0,1,2]){ ctx.beginPath(); ctx.moveTo(x+h*.05,GROUND-h*.95); ctx.quadraticCurveTo(x+h*.05+j*h*.17,GROUND-h*1.15,x+h*.05+j*h*.33,GROUND-h*(.9-Math.abs(j)*.1)); ctx.stroke(); } }
    else { const w=Math.max(4,h*.12); ctx.lineWidth=w; ctx.beginPath(); ctx.moveTo(x,GROUND+2); ctx.lineTo(x,GROUND-h*.75); ctx.stroke();
      ctx.lineWidth=w*.75; ctx.beginPath(); ctx.moveTo(x,GROUND-h*.3); ctx.lineTo(x-h*.2,GROUND-h*.3); ctx.lineTo(x-h*.2,GROUND-h*.55); ctx.moveTo(x,GROUND-h*.45); ctx.lineTo(x+h*.2,GROUND-h*.45); ctx.lineTo(x+h*.2,GROUND-h*.65); ctx.stroke(); }
  } else {
    const pal=PAL_TREE[kind===0?0:2], dark=NIGHT*.6;
    ctx.fillStyle=mixH('#5a3b26','#0e1840',dark*.7); ctx.beginPath(); ctx.moveTo(x-3,GROUND+6); ctx.quadraticCurveTo(x-1.5,GROUND-h*.3,x-1.5,GROUND-h*.5); ctx.lineTo(x+1.5,GROUND-h*.5); ctx.quadraticCurveTo(x+1.5,GROUND-h*.3,x+3,GROUND+6); ctx.fill();
    drawCanopy(x,GROUND-h*.66,h*.46,h*.3,pal,i*5+kind,0,dark,{lobes:5,tips:6,droop:.6,simple:true});
  }
  ctx.globalAlpha=1;
}
function drawForest(){
  for(let i=0;i<22;i++){
    const x=(((i*97)-G.dist*.55)%(W+160)+(W+160))%(W+160)-80, h=34+(i*53%34);
    if(SEA.f<.999) treeAt(SEA.cur,x,h,i,(1-SEA.f)*(1-SWP*.5));
    if(SEA.f>.001) treeAt(SEA.next,x,h,i,SEA.f*(1-SWP*.5));
  }
}
function drawGround(){
  ctx.fillStyle=lg(0,GROUND,0,H,[[0,C.gr2],[1,mixH(C.gr2,'#000000',.45)]]); ctx.fillRect(0,GROUND,W,H-GROUND);
  ctx.fillStyle=lg(0,GROUND-2,0,GROUND+16,[[0,mixH(C.gr,'#ffffff',.18)],[1,C.gr]]); ctx.fillRect(0,GROUND-2,W,18);
  ctx.fillStyle=mixH(C.gr,'#000000',.25); ctx.fillRect(0,GROUND+14,W,3);
  /* cỏ + hoa ở mép đường (cuộn theo tốc độ) */
  const off=G.dist;
  for(let i=0;i<60;i++){
    const x=(((i*41)-off)%1000+1000)%1000-20; if(x>W+10) continue;
    if(DS<.5){ ctx.fillStyle=mixH(C.gr,'#ffffff',.25); ctx.beginPath(); ctx.moveTo(x,GROUND); ctx.lineTo(x+3,GROUND-9-(i%3)*3); ctx.lineTo(x+6,GROUND); ctx.fill(); }   // sa mạc: không có cỏ xanh
    const sd=SEA.dom;
    if(sd===0 && i%3===0){ ctx.fillStyle=['#f472b6','#fde047','#ffffff','#a78bfa'][i%4]; ell(x+3,GROUND-12,3,3); ctx.fill(); }
    else if(sd===1 && i%9===0){ ctx.fillStyle='#fde047'; ell(x+3,GROUND-13,3.4,3.4); ctx.fill(); ctx.fillStyle='#92400e'; ell(x+3,GROUND-13,1.4,1.4); ctx.fill(); }
    else if(sd===2 && i%4===0){ ctx.fillStyle=['#dc5b1f','#e8a317','#b8321a'][i%3]; ell(x+3,GROUND-2,5,2.2); ctx.fill(); }
    else if(sd===3 && i%4===0){ ctx.fillStyle='#ffffff'; ell(x+3,GROUND-1,7,3); ctx.fill(); }
    else if(sd===5 && i%5===0){ ctx.strokeStyle='#a98a4b'; ctx.lineWidth=1.4; ctx.beginPath(); ctx.moveTo(x+3,GROUND); ctx.lineTo(x-1,GROUND-11); ctx.moveTo(x+3,GROUND); ctx.lineTo(x+7,GROUND-13); ctx.stroke(); }
  }
  if(DS>.03){ ctx.save(); ctx.globalAlpha=DS*.55; ctx.strokeStyle=mixH(C.gr2,'#3a2410',.55); ctx.lineWidth=1.3; ctx.beginPath();     // đất nứt nẻ vì hạn hán
    for(let i=0;i<16;i++){ let x=(((i*83)-off)%1000+1000)%1000-30, y=GROUND+22+(i*29%64); ctx.moveTo(x,y); for(let j=0;j<5;j++){ x+=9+((i+j)%3)*5; y+=((i*j)%3-1)*6; ctx.lineTo(x,y); } }
    ctx.stroke(); ctx.restore(); }
  /* sỏi / vân đất */
  for(let i=0;i<46;i++){ const x=(((i*97)-off)%1000+1000)%1000-20, y=GROUND+26+(i*37%86);
    ctx.fillStyle=mixH(C.gr2,'#000000',.2); rr(x,y,10+(i%4)*7,3,2); ctx.fill(); }
}
function drawForeground(){      // cỏ cao phía trước (nhanh hơn nền → chiều sâu), đung đưa theo gió
  ctx.globalAlpha=1-DS*.75; ctx.fillStyle=mixH(C.gr,'#000000',.55);
  for(let i=0;i<36;i++){ const x=(((i*61)-G.dist*1.5)%1100+1100)%1100-60, h=26+(i%5)*9, sw=Math.sin(G.t*2.2+i)*5;
    ctx.beginPath(); ctx.moveTo(x,H); ctx.quadraticCurveTo(x+4+sw*.4,H-h*.6,x+10+(i%3)*3+sw,H-h); ctx.quadraticCurveTo(x+14+sw*.3,H-h*.5,x+20,H); ctx.fill(); }
  ctx.globalAlpha=1;
}
function drawFireflies(){ drawFF(NIGHT); }
function drawFFold(){
  if(NIGHT<.3) return;
  for(const f of FLIES){ const x=f.x+Math.sin(G.t*f.s+f.p)*26, y=f.y+Math.cos(G.t*f.s*1.3+f.p)*14, a=clamp((NIGHT-.3)*1.5,0,1)*(.5+.5*Math.sin(G.t*3+f.p));
    ctx.fillStyle=rg(x,y,0,9,[[0,`rgba(253,240,130,${a})`],[1,'rgba(253,240,130,0)']]); ctx.fillRect(x-9,y-9,18,18); }
}

/* --- nhân vật: chú cáo (tham số hóa để dùng cả trong game lẫn xem thử ở cửa hàng) --- */
function drawFox(p,L){
  const t=p.t??G.t, air=!p.ground, dk=p.duckK||0, gy=p.gy??GROUND, S=L.sk, dead=!!p.dead;
  const running=p.ground && (p.force || (!p.idle && G.state==='play' && !G.paused)), run=p.run||0;
  const cx=p.x+(p.duck?54:38)/2, alt=gy-p.y;
  ctx.save();
  if(p.alpha!==undefined) ctx.globalAlpha=p.alpha;
  ctx.fillStyle=`rgba(0,0,0,${.22-clamp(alt/900,0,.14)})`; ell(cx,gy+3,22*(1-clamp(alt/500,0,.5))*(1+.3*dk),5); ctx.fill();
  const stretch = air ? clamp(-p.vy/4200,-.1,.14) : ((p.landT||0)>0 ? -.16*(p.landT/.12) : 0);
  ctx.translate(cx,p.y);
  if(dead) ctx.rotate(.9);
  if(p.spin){ ctx.translate(0,-28); ctx.rotate(p.spin); ctx.translate(0,28); }
  ctx.scale((1-stretch*.9)*(1+.22*dk),(1+stretch)*(1-.38*dk));
  const bob = running ? -Math.abs(Math.sin(run))*2.4 : Math.sin(t*3)*1.1;

  /* cánh / áo choàng (phía sau thân) */
  if(L.cape==='wings'||L.cape==='butterfly'){ const BF=L.cape==='butterfly';
    const flap=Math.sin(t*(air?18:7))*(air?.5:.22);
    for(const [far,k] of [[1,.8],[0,1]]){
      ctx.save(); ctx.translate(-2,-46+bob); ctx.rotate(-.7+flap*(far?-1:1)-(air&&p.vy<0?.25:0)); ctx.scale(k,k);
      ctx.fillStyle=lg(0,-40,-50,0,BF?[[0,'#fbcfe8'],[1,far?'#a78bfa':'#f472b6']]:[[0,'#ffffff'],[1,far?'#9cc8ee':'#c9e6ff']]);
      ctx.beginPath(); ctx.moveTo(0,0); ctx.bezierCurveTo(-8,-26,-32,-42,-56,-30); ctx.bezierCurveTo(-42,-25,-46,-17,-32,-13); ctx.bezierCurveTo(-36,-6,-30,2,-15,6); ctx.closePath(); ctx.fill();
      ctx.strokeStyle='rgba(120,170,220,.6)'; ctx.lineWidth=1.3; ctx.beginPath(); ctx.moveTo(-6,-4); ctx.lineTo(-40,-26); ctx.moveTo(-8,0); ctx.lineTo(-30,-10); ctx.stroke();
      ctx.restore();
    }
  } else if(L.cape==='jet'){
    ctx.fillStyle='#64748b'; rr(-24,-52+bob,15,25,4); ctx.fill(); ctx.fillStyle='#94a3b8'; rr(-22,-50+bob,4,19,2); ctx.fill(); ctx.fillStyle='#ef4444'; rr(-24,-32+bob,15,4,2); ctx.fill();
    const fl=7+Math.sin(t*40)*3+(air?7:0); ctx.fillStyle='#fb923c'; ctx.beginPath(); ctx.moveTo(-22,-27+bob); ctx.lineTo(-17-fl*.5,-27+bob+fl*2.2); ctx.lineTo(-11,-27+bob); ctx.fill();
    ctx.fillStyle='#fde047'; ctx.beginPath(); ctx.moveTo(-20,-27+bob); ctx.lineTo(-17-fl*.3,-27+bob+fl*1.2); ctx.lineTo(-13,-27+bob); ctx.fill();
  } else if(L.cape==='cape'){
    const w=(i)=>Math.sin(t*14-i)*(4+i*2.2)+(air?-p.vy*.012*i:0);
    ctx.fillStyle='#dc2626'; ctx.beginPath(); ctx.moveTo(2,-48+bob);
    ctx.bezierCurveTo(-14,-52+w(1),-34,-44+w(2),-54,-40+w(3)); ctx.lineTo(-50,-18+w(3)*.8);
    ctx.bezierCurveTo(-32,-20+w(2),-14,-22+w(1),0,-26+bob); ctx.closePath(); ctx.fill();
    ctx.strokeStyle='#7f1d1d'; ctx.lineWidth=2.4; ctx.beginPath(); ctx.moveTo(-2,-38+bob); ctx.bezierCurveTo(-18,-40+w(1),-34,-34+w(2),-50,-28+w(3)); ctx.stroke();
  }

  /* đuôi */
  ctx.save(); ctx.translate(-12,-30+bob); ctx.rotate(-.5+Math.sin(t*(running?9:5))*(running?.18:.28)+(air?-.35:0));
  ctx.fillStyle=lg(0,-14,0,14,[[0,S.tail1],[1,S.tail2]]);
  ctx.beginPath(); ctx.moveTo(0,-4); ctx.bezierCurveTo(-16,-18,-40,-14,-46,2); ctx.bezierCurveTo(-34,14,-14,14,0,6); ctx.closePath(); ctx.fill();
  ctx.fillStyle=S.tip; ctx.beginPath(); ctx.moveTo(-34,-10); ctx.bezierCurveTo(-42,-8,-46,-2,-46,2); ctx.bezierCurveTo(-42,10,-36,12,-30,12); ctx.bezierCurveTo(-36,4,-36,-4,-34,-10); ctx.fill();
  ctx.restore();

  /* chân */
  const leg=(hx,ph,col)=>{
    const hy=-20; let fx,fy,kx,ky;
    if(air){ const k=clamp(p.vy/900,-1,1); fx=hx+(ph>0?10:-6)+k*-4; fy=-10+(ph>0?-3:2)+k*3; kx=(hx+fx)/2+5; ky=(hy+fy)/2-1; }
    else { const a=running?run+ph:0; fx=hx+Math.sin(a)*12; fy=-Math.max(0,Math.cos(a))*10; kx=(hx+fx)/2+4; ky=(hy+fy)/2-3; }
    ctx.strokeStyle=col; ctx.lineWidth=7.5; ctx.lineCap='round'; ctx.lineJoin='round';
    ctx.beginPath(); ctx.moveTo(hx,hy); ctx.quadraticCurveTo(kx,ky,fx,fy-3); ctx.stroke();
    ctx.fillStyle='#2a140b'; ell(fx+2.5,fy-2,6,3.8); ctx.fill();
  };
  leg(-6,Math.PI,S.leg); leg(7,0,S.leg);

  /* thân */
  ctx.save(); ctx.translate(0,-34+bob); ctx.rotate(-.06+(air?clamp(p.vy/9000,-.12,.14):0));
  ctx.fillStyle=lg(0,-18,0,18,[[0,S.b1],[1,S.b2]]); ell(0,0,19,17); ctx.fill();
  ctx.fillStyle=S.belly; ell(5,5,11,10.5); ctx.fill();
  ctx.restore();
  leg(10,Math.PI*.5,S.leg2); leg(-3,Math.PI*1.5,S.leg2);

  /* khăn quàng */
  ctx.strokeStyle='#22d3ee'; ctx.lineWidth=7; ctx.lineCap='round'; ctx.beginPath(); ctx.moveTo(0,-45+bob);
  for(let i=1;i<=5;i++) ctx.lineTo(-i*8.5,-45+bob+Math.sin(t*16-i*.9)*(1.2+i*.9)+(air?-p.vy*.004*i:0));
  ctx.stroke();
  ctx.strokeStyle='#0e7490'; ctx.lineWidth=2.4; ctx.beginPath(); ctx.moveTo(-9,-47+bob); for(let i=2;i<=5;i++) ctx.lineTo(-i*8.5+1,-47+bob+Math.sin(t*16-i*.9)*(1.2+i*.9)); ctx.stroke();
  ctx.fillStyle='#06b6d4'; ell(2,-44+bob,6,5.5); ctx.fill();

  /* đầu */
  ctx.save(); ctx.translate(11,-55+bob); ctx.rotate(air?-.1:Math.sin(run*2)*.025);
  const flick=Math.sin(t*6)*.08;
  for(const [dx,rot] of [[-7,-.25+flick],[6,.12-flick]]){ ctx.save(); ctx.translate(dx,-8); ctx.rotate(rot-(dk?.5:0));
    ctx.fillStyle=S.ear; ctx.beginPath(); ctx.moveTo(-6,2); ctx.lineTo(0,-19); ctx.lineTo(8,2); ctx.fill();
    ctx.fillStyle=S.earIn; ctx.beginPath(); ctx.moveTo(-2.4,1); ctx.lineTo(.4,-12); ctx.lineTo(4.6,1); ctx.fill(); ctx.restore(); }
  ctx.fillStyle=lg(0,-14,0,14,[[0,S.b1],[1,S.b2]]); ell(0,0,15,13.5); ctx.fill();
  ctx.fillStyle=S.belly; ctx.beginPath(); ctx.moveTo(-1,5); ctx.quadraticCurveTo(8,11,21,3); ctx.quadraticCurveTo(10,-3,-1,0); ctx.fill();
  ctx.fillStyle=S.snout; ctx.beginPath(); ctx.moveTo(6,-3); ctx.quadraticCurveTo(18,-6,24,2); ctx.quadraticCurveTo(14,6,6,3); ctx.fill();
  ctx.fillStyle='#1b0f0a'; ell(24,1.2,2.8,2.3); ctx.fill();
  if(dead){ ctx.strokeStyle='#1b0f0a'; ctx.lineWidth=2.2; ctx.beginPath(); ctx.moveTo(6,-8); ctx.lineTo(12,-2); ctx.moveTo(12,-8); ctx.lineTo(6,-2); ctx.stroke(); }
  else { const blink=(t%3.4)<.12; ctx.fillStyle='#fff'; ell(9,-4,4.4,blink?.6:5.2); ctx.fill();
         if(!blink){ ctx.fillStyle='#1b0f0a'; ell(10.5,-4,2.6,3.2); ctx.fill(); ctx.fillStyle='#fff'; ell(11.4,-5.4,.9,.9); ctx.fill(); } }
  /* mũ & phụ kiện đầu */
  const hb=running?-Math.abs(Math.sin(run))*1.2:0;
  if(L.hat==='goggles'){
    ctx.strokeStyle='#374151'; ctx.lineWidth=4; ctx.beginPath(); ctx.moveTo(-14,-6); ctx.quadraticCurveTo(0,-13,14,-7); ctx.stroke();
    ctx.fillStyle='rgba(34,211,238,.6)'; ell(9,-4,7,7); ctx.fill(); ctx.strokeStyle='#111827'; ctx.lineWidth=2.6; ctx.stroke();
    ctx.fillStyle='rgba(255,255,255,.85)'; ell(7,-6.5,2,2); ctx.fill();
  } else if(L.hat==='wizard'){
    ctx.save(); ctx.translate(0,hb);
    ctx.fillStyle=lg(0,-42,0,-8,[[0,'#8b5cf6'],[1,'#4c1d95']]);
    ctx.beginPath(); ctx.moveTo(-14,-9); ctx.quadraticCurveTo(-6,-22,2,-32); ctx.quadraticCurveTo(10,-38,17,-40+Math.sin(t*5)*3); ctx.quadraticCurveTo(10,-24,14,-9); ctx.closePath(); ctx.fill();
    ctx.fillStyle='#5b21b6'; ell(0,-9,20,4.6); ctx.fill();
    ctx.fillStyle='#fbbf24'; ctx.fillRect(-12,-14,24,3.2);
    ctx.fillStyle='#fde047'; ctx.beginPath(); for(let i=0;i<10;i++){ const a=-Math.PI/2+i*Math.PI/5, r=i%2?1.8:4.2; ctx.lineTo(3+Math.cos(a)*r,-24+Math.sin(a)*r); } ctx.fill();
    ctx.restore();
  } else if(L.hat==='bow'){
    ctx.save(); ctx.translate(-3,hb-13); ctx.fillStyle='#f472b6'; ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(-10,-6); ctx.lineTo(-10,6); ctx.closePath(); ctx.moveTo(0,0); ctx.lineTo(10,-6); ctx.lineTo(10,6); ctx.closePath(); ctx.fill(); ctx.fillStyle='#be185d'; ell(0,0,2.8,2.8); ctx.fill(); ctx.restore();
  } else if(L.hat==='flower'){
    ctx.save(); ctx.translate(-6,hb-14); ctx.fillStyle='#fff'; for(let i=0;i<5;i++){ ell(Math.cos(i*1.257)*4.2,Math.sin(i*1.257)*4.2,3,3); ctx.fill(); } ctx.fillStyle='#fde047'; ell(0,0,2.4,2.4); ctx.fill(); ctx.restore();
  } else if(L.hat==='party'){
    ctx.save(); ctx.translate(0,hb); ctx.fillStyle='#ec4899'; ctx.beginPath(); ctx.moveTo(-9,-11); ctx.lineTo(2,-33); ctx.lineTo(12,-11); ctx.closePath(); ctx.fill();
    ctx.fillStyle='#fde047'; for(let i=0;i<3;i++){ ell(-1+i*3.5,-16-i*5,1.7,1.7); ctx.fill(); } ctx.fillStyle='#38bdf8'; ell(2,-34,3.2,3.2); ctx.fill(); ctx.restore();
  } else if(L.hat==='cowboy'){
    ctx.save(); ctx.translate(0,hb); ctx.fillStyle='#92400e'; ell(1,-10,21,4.5); ctx.fill(); ctx.fillStyle='#b45309'; rr(-8,-25,18,16,5); ctx.fill(); ctx.fillStyle='#451a03'; ctx.fillRect(-8,-14,18,3); ctx.restore();
  } else if(L.hat==='halo'){
    ctx.save(); ctx.shadowColor='#fde047'; ctx.shadowBlur=10; ctx.strokeStyle='#fde047'; ctx.lineWidth=3.2; ell(1,-27+Math.sin(t*3)*1.5+hb,11,3.4); ctx.stroke(); ctx.restore();
  } else if(L.hat==='headband'){
    ctx.save(); ctx.translate(0,hb); ctx.fillStyle='#dc2626'; rr(-14,-9,28,4.6,2); ctx.fill(); ctx.strokeStyle='#dc2626'; ctx.lineWidth=3.2; ctx.lineCap='round';
    ctx.beginPath(); ctx.moveTo(-13,-7); ctx.quadraticCurveTo(-22,-6+Math.sin(t*14)*3,-30,-3+Math.sin(t*14+1)*4); ctx.moveTo(-13,-7); ctx.quadraticCurveTo(-21,-1+Math.sin(t*14+2)*3,-27,3+Math.sin(t*14+3)*4); ctx.stroke(); ctx.restore();
  } else if(L.hat==='crown'){
    ctx.save(); ctx.translate(0,hb);
    ctx.fillStyle=lg(0,-28,0,-10,[[0,'#fde047'],[1,'#d97706']]);
    ctx.beginPath(); ctx.moveTo(-10,-10); ctx.lineTo(-11,-24); ctx.lineTo(-5,-17); ctx.lineTo(0,-28); ctx.lineTo(5,-17); ctx.lineTo(11,-24); ctx.lineTo(10,-10); ctx.closePath(); ctx.fill();
    ctx.strokeStyle='#92400e'; ctx.lineWidth=1.2; ctx.stroke();
    ctx.fillStyle='#ef4444'; ell(0,-15,2.2,2.2); ctx.fill(); ctx.fillStyle='#38bdf8'; ell(-6,-13,1.6,1.6); ctx.fill(); ctx.fillStyle='#4ade80'; ell(6,-13,1.6,1.6); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  ctx.restore();
}
function drawBubble(){
  if(!player||G.state==='dead') return;
  const p=player, cx=p.x+19, cy=p.y-(p.duck?16:32), now=performance.now();
  const timed=G.fx.shield>0 && !(G.fx.shield<1.6 && Math.floor(now/110)%2);          // nhấp nháy khi sắp hết
  if(G.shield>0||timed){
    const r=(p.duck?34:44)+Math.sin(now/260)*1.6+(timed?4:0), sc=timed?'253,224,71':'125,211,252', rot=timed?now/400:0;
    ctx.fillStyle=rg(cx,cy,r*.5,r,[[0,`rgba(${sc},.03)`],[1,`rgba(${sc},.38)`]]); ell(cx,cy,r,r*(p.duck?.8:1)); ctx.fill();
    ctx.strokeStyle=`rgba(${timed?'255,240,150':'186,230,253'},.85)`; ctx.lineWidth=timed?3:2; ctx.stroke();
    ctx.strokeStyle='rgba(255,255,255,.7)'; ctx.lineWidth=3; ctx.beginPath(); ctx.arc(cx,cy,r-6,Math.PI*1.1+rot,Math.PI*1.4+rot); ctx.stroke();
  }
  if(G.boost>0){ ctx.fillStyle=rg(cx,cy,10,60,[[0,'rgba(251,146,60,.5)'],[1,'rgba(251,146,60,0)']]); ctx.fillRect(cx-60,cy-60,120,120); }
  if(G.revive>0){ ctx.strokeStyle='rgba(196,181,253,.55)'; ctx.lineWidth=2; ctx.setLineDash([5,7]); ctx.lineDashOffset=-now/60; ell(cx,cy,50,50); ctx.stroke(); ctx.setLineDash([]); }
  if(G.fx.magnet>0){ for(let k=0;k<3;k++){ const u=((now/900+k/3)%1), r2=18+u*70; ctx.strokeStyle=`rgba(249,115,22,${(1-u)*.55})`; ctx.lineWidth=3; ell(cx,cy,r2,r2); ctx.stroke(); } }
}
function drawDizzy(){
  if(G.state!=='dead'||!player||G.won) return; const t=performance.now()/1000;
  for(let k=0;k<3;k++){ const a=t*5+k*2.094, x=player.x+34+Math.cos(a)*22, y=player.y-10+Math.sin(a)*7;
    ctx.fillStyle='#fde047'; ctx.beginPath(); for(let i=0;i<10;i++){ const aa=-Math.PI/2+i*Math.PI/5, r=i%2?2.6:6; ctx.lineTo(x+Math.cos(aa)*r,y+Math.sin(aa)*r); } ctx.fill(); }
}
const BIRDS=Array.from({length:5},()=>({x:rand(0,W),y:rand(50,210),s:rand(.7,1.2),v:rand(30,60),p:rand(0,6)}));
function drawBirds(){
  if(NIGHT>.75) return;
  for(const b of BIRDS){ b.x-=b.v*DT*(G.state==='play'?G.speed/380:.5); if(b.x<-30){ b.x=W+30; b.y=rand(50,210); }
    const f=Math.sin(performance.now()/110+b.p)*5*b.s, s=b.s;
    ctx.strokeStyle=`rgba(30,40,70,${.55*(1-NIGHT)})`; ctx.lineWidth=2; ctx.lineCap='round'; ctx.beginPath();
    ctx.moveTo(b.x-11*s,b.y+f); ctx.quadraticCurveTo(b.x-4*s,b.y-f*.8-3,b.x,b.y); ctx.quadraticCurveTo(b.x+4*s,b.y-f*.8-3,b.x+11*s,b.y+f); ctx.stroke(); }
}
/* --- chướng ngại --- */
function snowCap(x,y,w,r=5){
  if(WW<.05) return; ctx.globalAlpha=WW; ctx.fillStyle='#f8fbff'; ctx.beginPath(); ctx.moveTo(x-1,y+r+2);
  ctx.quadraticCurveTo(x+w*.5,y-r*1.4,x+w+1,y+r+2); ctx.quadraticCurveTo(x+w*.5,y+r*.6,x-1,y+r+2); ctx.fill(); ctx.globalAlpha=1;
}
function drawTree(o){
  const cx=o.x+o.w/2, sn=o.season, R0=o.w/2, th=o.h*(o.tall?.52:.4), ch=o.h-th+6, cy=o.y+ch*.5, sw=Math.sin(G.t*2.4+o.ph)*2.4+(o.shk>0?Math.sin(performance.now()/35)*o.shk*9:0), dk=NIGHT*.5;
  /* thân cây vươn lên TẬN GIỮA tán (trước đây thân dừng ở GROUND-th nên tán lá bị lơ lửng phía trên) */
  const tt = sn===3 ? th : Math.max(th, o.h-ch*.5);
  ctx.fillStyle='rgba(0,0,0,.22)'; ell(cx,GROUND+3,R0*1.1,5); ctx.fill();
  ctx.fillStyle=sn===3?'#5b4636':'#6b4528'; ctx.beginPath(); ctx.moveTo(cx-(o.tall?8:6),GROUND+2); ctx.quadraticCurveTo(cx-3.5,GROUND-tt*.5,cx-3.5+sw*.15,GROUND-tt); ctx.lineTo(cx+3.5+sw*.15,GROUND-tt); ctx.quadraticCurveTo(cx+3.5,GROUND-tt*.5,cx+(o.tall?8:6),GROUND+2); ctx.fill();
  ctx.fillStyle='rgba(0,0,0,.2)'; ctx.fillRect(cx+1,GROUND-tt,2.5,tt);
  ctx.strokeStyle=sn===3?'#5b4636':'#6b4528'; ctx.lineCap='round';
  for(const sg of [-1,1]){ const by=GROUND-tt*(sg<0?.5:.72), bl=R0*(o.tall?1.15:.95), ex=cx+sg*bl, ey=by-bl*.45+sw*.3; ctx.lineWidth=o.tall?4.5:3.5; ctx.beginPath(); ctx.moveTo(cx,by+4); ctx.quadraticCurveTo(cx+sg*bl*.5,by-2,ex,ey); ctx.stroke();
    if(sn!==3){ ctx.fillStyle=mixH(['#f472b6','#34b35a','#e8a317'][sn],'#0e1840',dk); ell(ex,ey,R0*.32,R0*.28); ctx.fill(); } else { ctx.fillStyle='#f4f9ff'; ell(ex,ey-1,R0*.28,2.4); ctx.fill(); } }
  if(sn===3){                                                              // đông: thông phủ tuyết
    for(let j=0;j<3;j++){ const yy=GROUND-th+10-j*ch*.3, ww=R0*(1.1-j*.26), hh=ch*.42, sx=sw*(.5+j*.4);
      ctx.fillStyle=mixH('#2d6a58','#0e1840',dk); ctx.beginPath(); ctx.moveTo(cx-ww,yy); ctx.lineTo(cx+sx,yy-hh); ctx.lineTo(cx+ww,yy); ctx.closePath(); ctx.fill();
      ctx.fillStyle='#f4f9ff'; ctx.beginPath(); ctx.moveTo(cx-ww*.62,yy-hh*.4); ctx.lineTo(cx+sx,yy-hh); ctx.lineTo(cx+ww*.62,yy-hh*.4); ctx.quadraticCurveTo(cx+sx*.5,yy-hh*.25,cx-ww*.62,yy-hh*.4); ctx.fill(); }
    return;
  }
  /* xuân: anh đào rủ · hạ: lá xanh + dây leo · thu: lá đỏ vàng như liễu · đầm lầy: rêu rũ. Tán 2 tầng, viền lá nhọn rủ xuống (không còn là khối tròn) */
  const pk=o.swamp?'swamp':sn, pal=PAL_TREE[pk], rwB=R0*(o.tall?1.38:1.28), rhB=Math.max(ch*.34,R0*.62), rhT=Math.max(ch*.3,R0*.5), sd=o.ph*10;
  drawCanopy(cx+sw*.3,o.y+ch*.56,rwB,rhB,pal,sd+1,sw,dk,{lobes:7,tips:9,droop:.55});
  drawCanopy(cx+sw*.8,o.y+ch*.25,rwB*.7,rhT,pal,sd+4,sw,dk,{lobes:6,tips:7,droop:.5});
  hangStrands(cx-rwB*.78+sw*.3,cx+rwB*.78+sw*.3,o.y+ch*.56+rhB*.2,o.tall?6:5,ch*(o.swamp?.36:.26),HANG_COL[pk],sd+9,G.t,sw,dk,!o.swamp);
  if(o.swamp){ ctx.fillStyle=mixH('#b8c9a0','#0e1840',dk); for(let i=0;i<3;i++){ ell(cx+(i-1)*R0*.7+sw*.5,o.y+ch*.45+i%2*8,2.2,1.4); ctx.fill(); } }
  else if(sn===0){ ctx.fillStyle='#fff1f2'; for(let i=0;i<5;i++){ ell(cx+Math.cos(i*2.1+o.ph)*R0*.8+sw*.5,o.y+ch*.35+Math.sin(i*1.7+o.ph)*ch*.16,2,2); ctx.fill(); } }
  else if(sn===1){ for(let i=0;i<4;i++){ const px=cx+Math.cos(i*2.4+o.ph)*R0*.8+sw*.5, py=o.y+ch*.5+Math.sin(i*1.9+o.ph)*ch*.14+4; ctx.fillStyle='#ef4444'; ell(px,py,2.8,2.8); ctx.fill(); ctx.fillStyle='rgba(255,255,255,.7)'; ell(px-.8,py-.9,.9,.9); ctx.fill(); } }
  else { ctx.fillStyle='#fde68a'; for(let i=0;i<4;i++){ ell(cx+Math.cos(i*2.7+o.ph)*R0*.8+sw*.5,o.y+ch*.4+Math.sin(i*2.1+o.ph)*ch*.15,2.2,1.4); ctx.fill(); } }
}
function drawBush(o){
  const cx=o.x+o.w/2, sn=o.season, dk=NIGHT*.5, sw=Math.sin(G.t*2+o.ph)*1.5+(o.shk>0?Math.sin(performance.now()/35)*o.shk*6:0);
  const cols=o.swamp?['#3f7a45','#4f8a4a','#6aa653']:[['#f9a8d4','#86efac','#4ade80'],['#2f9e4f','#34b35a','#4ade80'],['#b8321a','#e8a317','#dc5b1f'],['#2d6a58','#3b7d6a','#2d6a58']][sn];
  ctx.fillStyle='rgba(0,0,0,.22)'; ell(cx,GROUND+3,o.w*.6,4.5); ctx.fill();
  { const pk=o.swamp?'swamp':sn, pal=PAL_TREE[pk];
    ctx.fillStyle=mixH(pal[0],'#0e1840',dk); rr(o.x+o.w*.05,GROUND-o.h*.42,o.w*.9,o.h*.42+2,o.h*.2); ctx.fill();            // thân bụi sát đất
    drawCanopy(cx+sw*.4,GROUND-o.h*.5,o.w*.56,o.h*.6,pal,o.ph*10,sw,dk,{lobes:5,tips:7,droop:.3}); }
  ctx.fillStyle='rgba(255,255,255,.16)'; ell(cx-o.w*.1,o.y+o.h*.35,o.w*.2,o.h*.16); ctx.fill();
  ctx.fillStyle=(sn===3&&!o.swamp)?'#fff':sn===0?'#fff1f2':'#ef4444'; for(let i=0;i<5;i++){ ell(o.x+o.w*(.15+i*.17)+sw*.5,o.y+o.h*(.4+.2*((i*5)%3)/2),2.4,2.4); ctx.fill(); }
  if(sn===3&&!o.swamp){ ctx.fillStyle='#f4f9ff'; ell(cx,o.y+o.h*.22,o.w*.36,4); ctx.fill(); } }
function drawDecor(){
  const a=1-SWP*.75; if(a<.05) return; ctx.save(); ctx.globalAlpha=a;
  const D5=SEA.dom===5, seas=['flower','sunflower','pumpkin','snowman'][SEA.dom], dk=NIGHT*.45,
    kinds=D5?['skull','urn','obelisk','palm','torch','rocks','tent','sign','bones','urn','palm','rocks']
            :['mushroom','log',seas,'sign','fence','lantern','cairn','barrel','rocks','bench','campfire',seas];
  for(let i=0;i<14;i++){
    const x=(((i*107+40+(i*53)%31)-G.dist*.8)%1500+1500)%1500-100; if(x>W+60) continue;
    const kd=kinds[(i*5)%12]; ctx.save(); ctx.translate(x,GROUND+1); ctx.scale(.8+(i%3)*.12,.8+(i%3)*.12); ctx.lineCap='round';
    ctx.fillStyle='rgba(0,0,0,.18)'; ell(0,1,14,3); ctx.fill();
    if(kd==='mushroom'){ ctx.fillStyle='#f3e9d2'; rr(-2,-9,4,9,2); ctx.fill(); ctx.fillStyle=mixH('#ef4444','#0e1840',dk); ctx.beginPath(); ctx.arc(0,-9,9,Math.PI,0); ctx.fill(); ctx.fillStyle='#fff'; for(const [dx,dy] of [[-4,-12],[3,-14],[5,-10]]){ ell(dx,dy,1.6,1.6); ctx.fill(); } }
    else if(kd==='log'){ ctx.fillStyle=mixH('#6b4528','#0e1840',dk); rr(-20,-12,38,12,5); ctx.fill(); ctx.fillStyle='#d6a76b'; ell(18,-6,3.5,6); ctx.fill(); ctx.strokeStyle='#4a2f19'; ctx.lineWidth=1; ell(18,-6,1.6,3); ctx.stroke(); ctx.fillStyle='#4ade80'; ell(-8,-12,6,2.4); ctx.fill(); }
    else if(kd==='flower'){ for(let j=0;j<3;j++){ const fx=(j-1)*9, fh=14+j%2*7; ctx.strokeStyle='#3a8f4a'; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(fx,0); ctx.lineTo(fx,-fh); ctx.stroke(); ctx.fillStyle=['#f472b6','#fde047','#a78bfa'][j]; ell(fx,-fh-2,4.2,4.2); ctx.fill(); ctx.fillStyle='#fff7d6'; ell(fx,-fh-2,1.5,1.5); ctx.fill(); } }
    else if(kd==='sunflower'){ ctx.strokeStyle='#3a8f4a'; ctx.lineWidth=3; ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(0,-34); ctx.stroke(); ctx.fillStyle='#fde047'; for(let j=0;j<8;j++){ ell(Math.cos(j*.785)*8,-38+Math.sin(j*.785)*8,4.5,2.6,j*.785); ctx.fill(); } ctx.fillStyle='#92400e'; ell(0,-38,5,5); ctx.fill(); }
    else if(kd==='pumpkin'){ ctx.fillStyle=mixH('#f97316','#0e1840',dk); ell(0,-9,13,10); ctx.fill(); ctx.strokeStyle='#c2410c'; ctx.lineWidth=1.3; ell(-5,-9,4,10); ctx.stroke(); ell(5,-9,4,10); ctx.stroke(); ctx.fillStyle='#4d7c0f'; ctx.fillRect(-1.5,-21,3,5); }
    else if(kd==='snowman'){ ctx.fillStyle='#f8fbff'; ell(0,-9,11,10); ctx.fill(); ell(0,-24,7.5,7.5); ctx.fill(); ctx.fillStyle='#1f2937'; ell(-2.6,-26,1,1); ctx.fill(); ell(2.6,-26,1,1); ctx.fill(); ctx.fillStyle='#f97316'; ctx.beginPath(); ctx.moveTo(0,-24); ctx.lineTo(8,-23); ctx.lineTo(0,-22); ctx.fill(); ctx.fillStyle='#ef4444'; ctx.fillRect(-7,-18,14,3); }
    else if(kd==='sign'){ ctx.fillStyle=mixH('#6b4528','#0e1840',dk); rr(-2,-30,4,30,1); ctx.fill(); ctx.fillStyle=mixH('#c08a4a','#0e1840',dk); rr(-14,-35,26,12,2); ctx.fill(); ctx.fillStyle='#fff7d6'; ctx.beginPath(); ctx.moveTo(-8,-31); ctx.lineTo(4,-31); ctx.lineTo(4,-34); ctx.lineTo(10,-29); ctx.lineTo(4,-24); ctx.lineTo(4,-27); ctx.lineTo(-8,-27); ctx.fill(); }
    else if(kd==='fence'){ ctx.fillStyle=mixH('#b98a56','#0e1840',dk); for(const fx of [-16,0,16]){ rr(fx-2.5,-22,5,22,1.5); ctx.fill(); } ctx.fillRect(-18,-17,36,3.5); ctx.fillRect(-18,-9,36,3.5); }
    else if(kd==='lantern'){ ctx.fillStyle='#475569'; rr(-1.8,-34,3.6,34,1); ctx.fill(); const ga=.3+NIGHT*.6; ctx.fillStyle=rg(0,-38,2,34,[[0,`rgba(253,224,71,${ga})`],[1,'rgba(253,224,71,0)']]); ctx.fillRect(-34,-72,68,68); ctx.fillStyle=NIGHT>.4?'#fff3a0':'#fde68a'; rr(-5,-44,10,12,3); ctx.fill(); ctx.fillStyle='#334155'; ctx.fillRect(-6,-46,12,3); }
    else if(kd==='barrel'){ ctx.fillStyle=mixH('#8a5a2b','#0e1840',dk); rr(-10,-22,20,22,5); ctx.fill(); ctx.fillStyle=mixH('#5b3a1a','#0e1840',dk); ctx.fillRect(-10,-17,20,2.6); ctx.fillRect(-10,-7,20,2.6); ctx.fillStyle=mixH('#a9743c','#0e1840',dk); ell(0,-22,10,3); ctx.fill(); }
    else if(kd==='bench'){ ctx.fillStyle=mixH('#7a4e2a','#0e1840',dk); rr(-17,-14,34,4,1.5); ctx.fill(); rr(-17,-24,34,3.5,1.5); ctx.fill(); ctx.fillRect(-15,-14,3,14); ctx.fillRect(12,-14,3,14); ctx.fillRect(-15,-24,3,10); ctx.fillRect(12,-24,3,10); }
    else if(kd==='campfire'){ const fl=Math.sin(G.t*16+i)*1.6; ctx.fillStyle=mixH('#5b3a1a','#0e1840',dk); rr(-12,-5,24,5,2.5); ctx.fill(); ctx.save(); ctx.rotate(.5); rr(-10,-9,20,4,2); ctx.fill(); ctx.restore();
      ctx.fillStyle=rg(0,-12,2,42,[[0,`rgba(255,170,60,${.25+NIGHT*.5})`],[1,'rgba(255,170,60,0)']]); ctx.fillRect(-42,-54,84,84);
      ctx.fillStyle='#fb923c'; ctx.beginPath(); ctx.moveTo(-7,-5); ctx.quadraticCurveTo(-8+fl,-18,0,-26-fl); ctx.quadraticCurveTo(8-fl,-16,7,-5); ctx.fill(); ctx.fillStyle='#fde047'; ctx.beginPath(); ctx.moveTo(-3.5,-5); ctx.quadraticCurveTo(-3,-12,0,-17-fl*.6); ctx.quadraticCurveTo(3,-11,3.5,-5); ctx.fill(); }
    else if(kd==='rocks'){ const rc=D5?['#cda46c','#b78a52','#dcb985']:['#94a3b8','#7b8aa0','#b5c0d0']; for(const [dx,rx,ry,ci] of [[-9,10,7,0],[7,8,5.5,1],[-1,6,4,2]]){ ctx.fillStyle=mixH(rc[ci],'#0e1840',dk); ell(dx,-ry+1,rx,ry); ctx.fill(); } }
    else if(kd==='skull'){ ctx.strokeStyle=mixH('#e8dcc0','#0e1840',dk); ctx.lineWidth=2.4; ctx.lineCap='round'; ctx.beginPath(); ctx.moveTo(-8,-14); ctx.quadraticCurveTo(-20,-18,-19,-26); ctx.moveTo(8,-14); ctx.quadraticCurveTo(20,-18,19,-26); ctx.stroke();
      ctx.fillStyle=mixH('#f1e8d0','#0e1840',dk); rr(-9,-17,18,14,6); ctx.fill(); ctx.beginPath(); ctx.moveTo(-5,-4); ctx.lineTo(-3.5,2); ctx.lineTo(3.5,2); ctx.lineTo(5,-4); ctx.fill();
      ctx.fillStyle='#3b2a1a'; ell(-3.8,-10,2.2,2.6); ctx.fill(); ell(3.8,-10,2.2,2.6); ctx.fill(); ell(0,-4.5,1,1.4); ctx.fill(); }
    else if(kd==='urn'){ ctx.fillStyle=mixH('#b9693a','#0e1840',dk); ell(0,-12,9,12); ctx.fill(); rr(-4,-30,8,10,2); ctx.fill(); ctx.fillStyle=mixH('#8c4a26','#0e1840',dk); ell(0,-31,6,2.4); ctx.fill();
      ctx.strokeStyle=mixH('#8c4a26','#0e1840',dk); ctx.lineWidth=2; ctx.beginPath(); ctx.arc(-8.5,-22,4.5,Math.PI*.5,Math.PI*1.5); ctx.stroke(); ctx.beginPath(); ctx.arc(8.5,-22,4.5,-Math.PI*.5,Math.PI*.5); ctx.stroke();
      ctx.strokeStyle='#f3d9a2'; ctx.lineWidth=1.4; ell(0,-14,9,3); ctx.stroke(); ell(0,-8,8,2.4); ctx.stroke(); }
    else if(kd==='obelisk'){ ctx.fillStyle=mixH('#d6b27a','#0e1840',dk); ctx.beginPath(); ctx.moveTo(-7,0); ctx.lineTo(-4.5,-52); ctx.lineTo(0,-60); ctx.lineTo(4.5,-52); ctx.lineTo(7,0); ctx.fill();
      ctx.fillStyle=mixH('#a5834c','#0e1840',dk); ctx.beginPath(); ctx.moveTo(0,-60); ctx.lineTo(4.5,-52); ctx.lineTo(7,0); ctx.lineTo(0,0); ctx.fill(); ctx.fillStyle='rgba(70,40,10,.55)'; for(let j=0;j<6;j++) ctx.fillRect(-2.5,-8-j*8,5,2.2); }
    else if(kd==='palm'){ ctx.strokeStyle=mixH('#7a5230','#0e1840',dk); ctx.lineWidth=4; ctx.lineCap='round'; ctx.beginPath(); ctx.moveTo(0,0); ctx.quadraticCurveTo(7,-26,3,-52); ctx.stroke();
      ctx.strokeStyle=mixH('#2f9a4e','#0e1840',dk); ctx.lineWidth=3; const sw2=Math.sin(G.t*1.6+i)*3;
      for(const j of [-2,-1,0,1,2]){ ctx.beginPath(); ctx.moveTo(3,-52); ctx.quadraticCurveTo(3+j*8,-66+Math.abs(j)*3,3+j*17,-50+Math.abs(j)*9+sw2*(j?1:0)); ctx.stroke(); }
      ctx.fillStyle=mixH('#7a4a1e','#0e1840',dk); ell(1,-49,2.4,2.4); ctx.fill(); ell(6,-49,2.4,2.4); ctx.fill(); }
    else if(kd==='torch'){ const fl=Math.sin(G.t*14+i)*1.5; ctx.fillStyle=mixH('#6b4528','#0e1840',dk); rr(-2,-34,4,34,1); ctx.fill(); ctx.fillStyle='#475569'; rr(-5,-40,10,7,2); ctx.fill();
      ctx.fillStyle=rg(0,-46,2,40,[[0,`rgba(255,160,50,${.22+NIGHT*.55})`],[1,'rgba(255,160,50,0)']]); ctx.fillRect(-40,-86,80,80);
      ctx.fillStyle='#fb923c'; ctx.beginPath(); ctx.moveTo(-4,-40); ctx.quadraticCurveTo(-5+fl,-50,0,-58-fl); ctx.quadraticCurveTo(5-fl,-49,4,-40); ctx.fill(); ctx.fillStyle='#fde047'; ctx.beginPath(); ctx.moveTo(-2,-40); ctx.quadraticCurveTo(-2,-46,0,-51); ctx.quadraticCurveTo(2,-46,2,-40); ctx.fill(); }
    else if(kd==='tent'){ ctx.fillStyle=mixH('#e8d3a2','#0e1840',dk); ctx.beginPath(); ctx.moveTo(-26,0); ctx.lineTo(-3,-34); ctx.lineTo(3,-34); ctx.lineTo(26,0); ctx.fill();
      ctx.fillStyle=mixH('#b5472f','#0e1840',dk); ctx.beginPath(); ctx.moveTo(-16,0); ctx.lineTo(-7,-20); ctx.lineTo(-2,-20); ctx.lineTo(-8,0); ctx.fill(); ctx.beginPath(); ctx.moveTo(16,0); ctx.lineTo(7,-20); ctx.lineTo(2,-20); ctx.lineTo(8,0); ctx.fill();
      ctx.fillStyle='#3b2412'; ctx.beginPath(); ctx.moveTo(-6,0); ctx.lineTo(0,-16); ctx.lineTo(6,0); ctx.fill();
      ctx.strokeStyle=mixH('#6b4528','#0e1840',dk); ctx.lineWidth=1.6; ctx.beginPath(); ctx.moveTo(0,-34); ctx.lineTo(0,-44); ctx.stroke(); ctx.fillStyle='#ef4444'; ctx.beginPath(); ctx.moveTo(0,-44); ctx.lineTo(9,-41); ctx.lineTo(0,-38); ctx.fill(); }
    else if(kd==='bones'){ ctx.strokeStyle=mixH('#efe6cc','#0e1840',dk); ctx.lineWidth=2.2; ctx.lineCap='round'; ctx.beginPath(); ctx.moveTo(-18,-3); ctx.lineTo(16,-3); ctx.stroke(); ctx.lineWidth=1.8;
      for(let j=0;j<4;j++){ const bx=-10+j*7; ctx.beginPath(); ctx.moveTo(bx,-3); ctx.quadraticCurveTo(bx-6,-14,bx+1,-18); ctx.stroke(); }
      ctx.fillStyle=mixH('#efe6cc','#0e1840',dk); ell(-19,-3,3,2.4); ctx.fill(); ell(17,-3,3,2.4); ctx.fill(); }
    else { ctx.fillStyle=mixH('#94a3b8','#0e1840',dk); ell(0,-5,12,5); ctx.fill(); ell(0,-13,8.5,4.4); ctx.fill(); ctx.fillStyle=mixH('#cbd5e1','#0e1840',dk); ell(0,-20,5,3.4); ctx.fill(); }
    ctx.restore();
  }
  ctx.restore(); }
function drawFrame(id,w,h,t){
  if(!id||id==='none') return; const b=Math.max(6,Math.round(Math.min(w,h)*.028)), c=ctx, cn=[[b/2,b/2],[w-b/2,b/2],[b/2,h-b/2],[w-b/2,h-b/2]];
  c.save(); c.beginPath(); c.rect(0,0,w,h); c.rect(b,b,w-2*b,h-2*b); let f='rgba(0,0,0,0)';
  if(id==='wood') f=lg(0,0,w,h,[[0,'#a0642c'],[.5,'#6b3e1e'],[1,'#8a5226']]);
  else if(id==='gold') f=lg(0,0,w,h,[[0,'#fff3a0'],[.3,'#d99a0a'],[.6,'#fde68a'],[1,'#b45309']]);
  else if(id==='ice') f=lg(0,0,0,h,[[0,'#e0f2fe'],[1,'#7dd3fc']]);
  else if(id==='flower') f=lg(0,0,w,0,[[0,'#2f8f4e'],[1,'#1f6a3a']]);
  else if(id==='stars') f=lg(0,0,0,h,[[0,'#1e1b4b'],[1,'#4c1d95']]);
  else if(id==='pixel') f='#1f2937';
  else if(id==='rainbow') f=lg(0,0,w,0,[0,.17,.33,.5,.67,.83,1].map((o,i)=>[o,`hsl(${(i*60+t*90)%360},90%,60%)`]));
  c.fillStyle=f; c.fill('evenodd');
  if(id==='neon'){ const hh=(t*60)%360; c.shadowColor=`hsl(${hh},100%,60%)`; c.shadowBlur=b*1.4; c.strokeStyle=`hsl(${hh},100%,65%)`; c.lineWidth=Math.max(2,b*.3); c.strokeRect(b*.5,b*.5,w-b,h-b); c.shadowBlur=0; }
  else { c.strokeStyle='rgba(0,0,0,.4)'; c.lineWidth=1.5; c.strokeRect(b,b,w-2*b,h-2*b); c.strokeStyle='rgba(255,255,255,.55)'; c.strokeRect(.5,.5,w-1,h-1); c.fillStyle='rgba(0,0,0,.28)'; c.fillRect(b,b,w-2*b,3); c.fillRect(b,h-b-3,w-2*b,3); c.fillRect(b,b,3,h-2*b); c.fillRect(w-b-3,b,3,h-2*b); }
  if(id==='wood'){ c.strokeStyle='rgba(40,20,5,.35)'; c.lineWidth=1; for(let x=b;x<w-b;x+=b*2.2){ c.beginPath(); c.moveTo(x,1); c.lineTo(x+b*.5,b-1); c.moveTo(x,h-b+1); c.lineTo(x+b*.5,h-1); c.stroke(); } c.fillStyle='#d4d4d8'; for(const [x,y] of cn){ ell(x,y,b*.22,b*.22); c.fill(); } }
  if(id==='gold'){ for(const [x,y] of cn){ c.fillStyle='#ef4444'; ell(x,y,b*.4,b*.4); c.fill(); c.strokeStyle='#fde68a'; c.lineWidth=1; c.stroke(); } }
  if(id==='ice'){ c.fillStyle='#f0f9ff'; for(let x=b*2;x<w-b*2;x+=b*3){ const L=b*(1.2+((x/b)*7%3)*.6); c.beginPath(); c.moveTo(x-b*.6,b); c.lineTo(x,b+L); c.lineTo(x+b*.6,b); c.fill(); } }
  if(id==='flower'){ const cl=['#f472b6','#fde047','#ffffff','#a78bfa'], per=2*(w+h-4*b);
    for(let i=0;i<36;i++){ let d=i/36*per, x,y; if(d<w-b){x=b+d;y=b/2;} else if(d<w+h-3*b){x=w-b/2;y=b+d-w+b;} else if(d<2*w+h-5*b){x=w-b-(d-w-h+3*b);y=h-b/2;} else {x=b/2;y=h-b-(d-2*w-h+5*b);}
      c.fillStyle=cl[i%4]; ell(x,y,b*.38,b*.38); c.fill(); c.fillStyle='#fef08a'; ell(x,y,b*.14,b*.14); c.fill(); } }
  if(id==='candy'){ c.save(); c.clip('evenodd'); c.fillStyle='#fff'; c.fillRect(0,0,w,h); c.fillStyle='#ef4444'; for(let x=-h;x<w+h;x+=b*2){ c.beginPath(); c.moveTo(x,0); c.lineTo(x+b,0); c.lineTo(x+b-h,h); c.lineTo(x-h,h); c.fill(); } c.restore(); }
  if(id==='pixel'){ const n=b/2, col=(x,y)=>(Math.round(x/n)+Math.round(y/n))%2?'#fb7185':'#fde047';
    for(let x=0;x<w;x+=n) for(const y of [0,n,h-2*n,h-n]){ c.fillStyle=col(x,y); c.fillRect(x,y,n,n); }
    for(let y=2*n;y<h-2*n;y+=n) for(const x of [0,n,w-2*n,w-n]){ c.fillStyle=col(x,y); c.fillRect(x,y,n,n); } }
  if(id==='stars'){ const per=2*(w+h-4*b); for(let i=0;i<44;i++){ let d=i/44*per,x,y; if(d<w-b){x=b+d;y=b/2;} else if(d<w+h-3*b){x=w-b/2;y=b+d-w+b;} else if(d<2*w+h-5*b){x=w-b-(d-w-h+3*b);y=h-b/2;} else {x=b/2;y=h-b-(d-2*w-h+5*b);}
      c.globalAlpha=.4+.6*Math.abs(Math.sin(t*2+i)); c.fillStyle='#fff7c2'; c.fillRect(x-b*.35,y-1,b*.7,2); c.fillRect(x-1,y-b*.35,2,b*.7); } c.globalAlpha=1; }
  c.restore(); }
function pop(){ ctx.save(); if(SWP>.05){ ctx.shadowColor=`rgba(5,25,15,${.6*SWP})`; ctx.shadowBlur=0; ctx.shadowOffsetY=2*SWP; } }   // đầm lầy: bỏ ctx.filter + shadowBlur (rất nặng) → bóng đổ cứng, nhẹ
let frogT=2;
function croak(){ if(G.muted||!AC) return; blip(150,230,0,.1,.05,'sawtooth'); blip(160,250,.13,.1,.04,'sawtooth'); }
const FROGS=Array.from({length:5},()=>({x:rand(0,W),y:GROUND+rand(18,58),z:0,vz:0,t:rand(0,3),s:rand(.8,1.2)}));
const SWF=Array.from({length:26},()=>({x:rand(0,W),y:rand(GROUND-190,GROUND-10),p:rand(0,6),s:rand(.4,1)}));
const _glow={};
function glowSpr(col,r){ const k=col+r; if(_glow[k]) return _glow[k]; const c=document.createElement('canvas'), s=Math.ceil(r*4); c.width=c.height=s; const g=c.getContext('2d'), gr=g.createRadialGradient(s/2,s/2,0,s/2,s/2,s/2); gr.addColorStop(0,`rgba(${col},1)`); gr.addColorStop(1,`rgba(${col},0)`); g.fillStyle=gr; g.fillRect(0,0,s,s); return _glow[k]=c; }
function drawFF(FV){ if(FV<.3) return; const sw=SWP>.5, r=sw?13:9, spr=glowSpr(sw?'200,255,120':'253,240,130',r);
  const glow=(x,y,a)=>{ ctx.globalAlpha=clamp(a,0,1); ctx.drawImage(spr,x-r,y-r,2*r,2*r); };
  for(const f of FLIES) glow(f.x+Math.sin(G.t*f.s+f.p)*26,f.y+Math.cos(G.t*f.s*1.3+f.p)*14,clamp((FV-.3)*1.5,0,1)*(.5+.5*Math.sin(G.t*3+f.p)));
  if(SWP>.2) for(const f of SWF) glow((((f.x-G.dist*.2)%W+W)%W)+Math.sin(G.t*f.s+f.p)*22,f.y+Math.cos(G.t*f.s*1.3+f.p)*16,SWP*clamp((FV-.3)*2,0,1)*(.45+.55*Math.sin(G.t*2.6+f.p)));
  ctx.globalAlpha=1; }
function tumbleStep(dt){ const p=player, d=p.tdir; p.tumble=Math.min(1,p.tumble+dt*1.5); const u=p.tumble;
  p.spin=d*sstep(Math.min(1,u*1.25))*Math.PI*2; p.y=GROUND-(d>0?32:70)*Math.sin(Math.PI*Math.min(1,u*1.4)); p.x=Math.max(20,p.x+(d>0?90:-120)*(1-u)*dt);
  if(u>.7&&!p.landed){ p.landed=1; burst(p.x+19,GROUND,12,'#e8d9b5',140,.7); G.shake=Math.max(G.shake,.25); beep(120,.15,'triangle',.07,-40); }
  const h=G.hitO; if(h&&h.shk>0){ h.shk=Math.max(0,h.shk-dt*1.2);
    if(h.type==='tree'&&Math.random()<dt*40) particles.push({x:h.x+h.w/2+rand(-20,20),y:h.y+rand(0,30),vx:rand(-30,30),vy:rand(-20,10),life:1,max:1,col:TREEC[h.season][Math.floor(rand(0,3))],r:rand(1.6,3),g:90}); } }
function drawReed(o){
  ctx.fillStyle='rgba(0,0,0,.28)'; ell(o.x+o.w/2,GROUND+3,o.w*.7,5); ctx.fill();
  const k=o.shk>0?Math.sin(performance.now()/35)*o.shk*6:0;
  for(let i=0;i<o.n;i++){ const x=o.x+11+i*(o.w-22)/Math.max(1,o.n-1), hi=o.h*(.8+.2*Math.sin(i*2.3+o.ph)), s=Math.sin(G.t*2+o.ph+i)*3+k;
    ctx.lineCap='round';
    ctx.strokeStyle='rgba(6,24,14,.9)'; ctx.lineWidth=9; ctx.beginPath(); ctx.moveTo(x,GROUND+1); ctx.quadraticCurveTo(x+s*.3,GROUND-hi*.5,x+s,GROUND-hi+4); ctx.stroke();   // viền tối quanh thân
    ctx.strokeStyle=mixH('#1f8a3c','#0f4a2a',NIGHT*.3); ctx.lineWidth=5.6; ctx.beginPath(); ctx.moveTo(x,GROUND+1); ctx.quadraticCurveTo(x+s*.3,GROUND-hi*.5,x+s,GROUND-hi+4); ctx.stroke();
    ctx.strokeStyle=mixH('#b6f06a','#4a8f52',NIGHT*.3); ctx.lineWidth=1.8; ctx.beginPath(); ctx.moveTo(x-1,GROUND); ctx.quadraticCurveTo(x+s*.3-1,GROUND-hi*.5,x+s-1,GROUND-hi+6); ctx.stroke();
    ctx.strokeStyle=mixH('#e8b04a','#9a6a2c',NIGHT*.3); ctx.lineWidth=2.4; ctx.beginPath(); ctx.moveTo(x+s,GROUND-hi+4); ctx.lineTo(x+s,GROUND-hi-12); ctx.stroke();
    ctx.fillStyle='#fff3c9'; rr(x+s-7.5,GROUND-hi+1,15,34,7.5); ctx.fill();                                   // viền sáng để tách khỏi nền tối
    ctx.fillStyle=mixH('#6b2f12','#3e1d0e',NIGHT*.3); rr(x+s-5.8,GROUND-hi+2.5,11.6,31,5.8); ctx.fill();   // bông nến nâu sẫm
    ctx.fillStyle='rgba(255,170,90,.55)'; ctx.fillRect(x+s-3.2,GROUND-hi+7,2.2,20); } }
function drawStone(o){
  ctx.fillStyle='rgba(0,0,0,.25)'; ell(o.x+o.w/2,GROUND+3,o.w*.62,4.5); ctx.fill();
  ctx.fillStyle=lg(o.x,o.y,o.x+o.w,GROUND,[[0,'#a7b0a0'],[1,'#586358']]); ctx.beginPath(); ctx.moveTo(o.x,GROUND+1); ctx.quadraticCurveTo(o.x+2,o.y+8,o.x+o.w*.3,o.y+2); ctx.quadraticCurveTo(o.x+o.w*.55,o.y-3,o.x+o.w*.78,o.y+5); ctx.quadraticCurveTo(o.x+o.w,o.y+14,o.x+o.w,GROUND+1); ctx.closePath(); ctx.fill();
  ctx.fillStyle='#5f8f3c'; ctx.beginPath(); ctx.moveTo(o.x+3,o.y+14); ctx.quadraticCurveTo(o.x+o.w*.3,o.y-1,o.x+o.w*.58,o.y+1); ctx.quadraticCurveTo(o.x+o.w*.45,o.y+12,o.x+o.w*.3,o.y+11); ctx.quadraticCurveTo(o.x+14,o.y+18,o.x+3,o.y+14); ctx.fill();
  ctx.fillStyle='rgba(255,255,255,.2)'; ell(o.x+o.w*.62,o.y+8,6,3); ctx.fill(); }
let _swW=null,_swM=null,_fog=null,_vig=null;
function fogSpr(){ if(_fog) return _fog; const c=document.createElement('canvas'); c.width=c.height=340; const g=c.getContext('2d'), gr=g.createRadialGradient(170,170,10,170,170,170); gr.addColorStop(0,'rgba(190,215,180,.1)'); gr.addColorStop(1,'rgba(190,215,180,0)'); g.fillStyle=gr; g.fillRect(0,0,340,340); return _fog=c; }
function drawSwamp(){
  if(SWP<.02) return; const dt=(G.paused||SHOP_OPEN)?0:DT, v=G.state==='play'?G.speed:80, t=performance.now()/1000;
  ctx.globalAlpha=SWP; const cR=mixH('#4d7c3a','#0e1840',NIGHT*.5), cP1=mixH(C.gr2,'#0a1a10',.45), cP2=mixH(C.gr,'#2f6a2a',.4);
  ctx.fillStyle=(_swW||=lg(0,GROUND+17,0,H,[[0,'rgba(70,140,150,.55)'],[1,'rgba(20,60,70,.6)']])); ctx.fillRect(0,GROUND+17,W,H-GROUND-17);       // mặt nước
  ctx.fillStyle='rgba(235,255,210,.9)'; ctx.fillRect(0,GROUND+16,W,2); ctx.fillStyle='rgba(235,255,210,.28)'; ctx.fillRect(0,GROUND+18,W,3);   // viền sáng tách nước / đường chạy
  ctx.fillStyle='rgba(255,255,255,.35)'; for(let i=0;i<14;i++){ const x=(((i*97)-G.dist*.6)%1000+1000)%1000-20; ctx.fillRect(x,GROUND+26+(i*23)%60,16+(i%3)*8,1.4); }
  for(let i=0;i<7;i++){ const x=(((i*149)-G.dist)%1000+1000)%1000-40, y=GROUND+22+(i*29)%50;                // ao bèo
    ctx.fillStyle=cP1; ell(x,y,34,6.5); ctx.fill(); ctx.fillStyle=cP2; ell(x-12+(i%3)*10,y-1,6,2.6); ctx.fill(); ell(x+12,y,5,2.3); ctx.fill();
    ctx.strokeStyle='rgba(220,240,200,.6)'; ctx.lineWidth=1; const bu=(t*.6+i*.37)%1; ell(x+(i%3-1)*14,y-bu*20,1.5+bu*1.5,1.5+bu*1.5); ctx.stroke(); }
  for(let i=0;i<16;i++){ const x=(((i*83)-G.dist*.9)%1100+1100)%1100-50, h=34+(i*37)%30, s=Math.sin(t*1.8+i)*3;      // cỏ nến phía sau
    ctx.strokeStyle='rgba(20,65,35,.9)'; ctx.lineWidth=4; ctx.beginPath(); ctx.moveTo(x,GROUND+2); ctx.quadraticCurveTo(x+s*.3,GROUND-h*.5,x+s,GROUND-h); ctx.stroke();
    ctx.strokeStyle=mixH('#8acb4e','#416c3d',NIGHT*.3); ctx.lineWidth=2.2; ctx.beginPath(); ctx.moveTo(x,GROUND+2); ctx.quadraticCurveTo(x+s*.3,GROUND-h*.5,x+s,GROUND-h); ctx.stroke();
     ctx.fillStyle=mixH('#c8792c','#75451f',NIGHT*.35); rr(x+s-3,GROUND-h+2,6,16,3); ctx.fill();
     ctx.fillStyle='rgba(255,224,150,.7)'; ctx.fillRect(x+s-1.6,GROUND-h+5,1.2,10); }
  for(const f of FROGS){ f.x-=v*dt; f.t-=dt; f.c=(f.c??rand(1,4))-dt; f.cr=Math.max(0,(f.cr||0)-dt); if(f.c<=0){ f.c=rand(2.5,6); f.cr=.3; if(f.x>0&&f.x<W&&SWP>.5) croak(); } if(f.t<=0&&f.z<=0){ f.t=rand(1.2,3.5); f.vz=rand(200,300); }
    if(f.vz!==0||f.z>0){ f.z+=f.vz*dt; f.vz-=1100*dt; f.x-=90*dt; if(f.z<=0){ f.z=0; f.vz=0; } }
    if(f.x<-30){ f.x=W+rand(10,200); f.y=GROUND+rand(18,58); }
    ctx.fillStyle='rgba(0,0,0,.25)'; ell(f.x,f.y+2,10*f.s*(1-f.z/160),3); ctx.fill();
    ctx.save(); ctx.translate(f.x,f.y-f.z); ctx.scale(-f.s,f.s*(f.z>0?1.12:.92));
    ctx.fillStyle='#3f8a34'; ell(-7,2,8,f.z>0?3:5); ctx.fill(); ctx.fillStyle='#58b043'; ell(0,-4,12,8); ctx.fill(); ctx.fillStyle='#d9f2a8'; ell(3,-1,8,4); ctx.fill(); ctx.fillStyle='#58b043'; ell(8,-9,6,5); ctx.fill(); if(f.cr>0){ ctx.fillStyle='#e8a0a0'; ell(8,-3,2+f.cr*14,2+f.cr*12); ctx.fill(); }
    for(const ex of [5,10]){ ctx.fillStyle='#fff'; ell(ex,-14,3.2,3.2); ctx.fill(); ctx.fillStyle='#111'; ell(ex+1,-14,1.4,1.4); ctx.fill(); }
    ctx.restore(); }
  ctx.fillStyle=(_swM||=lg(0,GROUND-130,0,GROUND+30,[[0,'rgba(170,205,160,0)'],[1,'rgba(170,205,160,.15)']])); ctx.fillRect(0,GROUND-130,W,160);   // sương mù
  for(let i=0;i<3;i++){ const x=((i*420-t*18-G.dist*.05)%(W+400)+W+400)%(W+400)-200; ctx.drawImage(fogSpr(),x-170,GROUND-190-i*10); }
  ctx.globalAlpha=1; }
const DRG=Array.from({length:7},()=>({x:rand(0,W),y:rand(GROUND-150,GROUND-50),p:rand(0,6),s:rand(.8,1.2)})), EG={x:-200,y:130,p:0};
function drawDayLife(){                                                    // ban ngày trong đầm lầy: chuồn chuồn + cò trắng bay
  const a=clamp(1-NIGHT*1.6,0,1)*SWP; if(a<.02) return; const t=performance.now()/1000, dt=(G.paused||SHOP_OPEN)?0:DT;
  ctx.globalAlpha=a;
  for(const d of DRG){ d.x-=(30+(G.state==='play'?G.speed*.25:20))*dt; if(d.x<-20){ d.x=W+rand(10,150); d.y=rand(GROUND-150,GROUND-50); }
    const fl=Math.sin(t*50+d.p)*.5+.5; ctx.save(); ctx.translate(d.x+Math.sin(t*1.7+d.p)*14,d.y+Math.sin(t*2.6+d.p)*8); ctx.scale(d.s,d.s);
    ctx.strokeStyle='#2dd4bf'; ctx.lineWidth=2.2; ctx.beginPath(); ctx.moveTo(-12,0); ctx.lineTo(10,0); ctx.stroke(); ctx.fillStyle='#14b8a6'; ell(-13,0,3,2.6); ctx.fill();
    ctx.fillStyle=`rgba(255,255,255,${.25+.35*fl})`; for(const [wx,sg] of [[-6,1],[-6,-1],[-1,1],[-1,-1]]){ ell(wx,sg*5*(.6+.4*fl),8,2.4,sg*.25); ctx.fill(); } ctx.restore(); }
  EG.x-=90*dt; if(EG.x<-120&&Math.random()<dt*.25){ EG.x=W+120; EG.y=rand(90,170); }
  if(EG.x>-120){ const fl=Math.sin(t*5)*14; ctx.save(); ctx.translate(EG.x,EG.y+Math.sin(t*1.5)*6);
    ctx.strokeStyle='#475569'; ctx.lineWidth=1.6; ctx.beginPath(); ctx.moveTo(14,2); ctx.lineTo(34,4); ctx.stroke();
    ctx.fillStyle='rgba(226,232,240,.8)'; ctx.beginPath(); ctx.moveTo(-6,-2); ctx.quadraticCurveTo(2,18+fl,20,8+fl*1.2); ctx.quadraticCurveTo(8,4,6,0); ctx.fill();
    ctx.fillStyle='#fff'; ell(0,0,16,6); ctx.fill(); ctx.strokeStyle='#fff'; ctx.lineWidth=3.5; ctx.beginPath(); ctx.moveTo(-12,-2); ctx.quadraticCurveTo(-24,-8,-28,-2); ctx.stroke();
    ctx.strokeStyle='#f59e0b'; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(-28,-2); ctx.lineTo(-38,0); ctx.stroke();
    ctx.fillStyle='#f8fafc'; ctx.beginPath(); ctx.moveTo(-6,-2); ctx.quadraticCurveTo(2,-20-fl,20,-10-fl*1.2); ctx.quadraticCurveTo(8,-4,6,0); ctx.fill(); ctx.restore(); }
  ctx.globalAlpha=1; }
function drawPuddle(o){
  const cx=o.x+o.w/2, rx=o.w/2, y=GROUND+4, ry=6, t=performance.now()/1000;
  ctx.fillStyle=mixH(C.gr2,'#000000',.4); ell(cx,y,rx+3,ry+2.5); ctx.fill();
  ctx.fillStyle=lg(0,y-ry,0,y+ry,[[0,mixH(C.mid,'#ffffff',.25)],[1,mixH(C.top,'#1b2a5e',.35)]]); ell(cx,y,rx,ry); ctx.fill();
  if(o.swamp){ ctx.fillStyle='rgba(60,100,40,.5)'; ell(cx,y,rx,ry); ctx.fill(); ctx.fillStyle='rgba(120,170,70,.8)'; for(let i=0;i<4;i++){ ell(cx+Math.sin(i*2.7+o.ph)*rx*.6,y+Math.cos(i*1.9)*2,5,2); ctx.fill(); } }
  ctx.save(); ell(cx,y,rx,ry); ctx.clip(); ctx.strokeStyle='rgba(255,255,255,.7)'; ctx.lineWidth=1.2;
  for(let k=0;k<3;k++){ const u=(t*.9+o.ph+k/3)%1; ell(cx+Math.sin(o.ph*3+k*2)*rx*.4,y+Math.cos(o.ph+k)*2,u*rx*.55,u*ry*.8); ctx.globalAlpha=(1-u)*.8; ctx.stroke(); }
  ctx.globalAlpha=.4; ctx.fillStyle='#fff'; for(let i=0;i<3;i++) ctx.fillRect(cx+Math.sin(t*1.4+i*2.1+o.ph)*rx*.55-7,y-3+i*3,14,1.2);
  ctx.globalAlpha=1; ctx.restore();
}
function drawBat(o){
  const f=Math.sin(o.ph)*18, cx=o.x+o.w/2, cy=o.y+o.h/2+Math.sin(o.ph*.5)*2;
  ctx.fillStyle='rgba(0,0,0,.14)'; ell(cx,GROUND+3,20,3.5); ctx.fill();
  for(const sg of [-1,1]){
    ctx.fillStyle=lg(cx,cy-20,cx+sg*46,cy+10,[[0,'#4c1d95'],[1,'#2e1065']]);
    ctx.beginPath(); ctx.moveTo(cx,cy-2); ctx.quadraticCurveTo(cx+sg*26,cy-26-f,cx+sg*50,cy-8-f*.5);
    ctx.quadraticCurveTo(cx+sg*40,cy+1,cx+sg*34,cy+3-f*.15); ctx.quadraticCurveTo(cx+sg*26,cy-3,cx+sg*20,cy+6); ctx.quadraticCurveTo(cx+sg*10,cy+0,cx,cy+8); ctx.fill();
    ctx.strokeStyle='rgba(196,181,253,.45)'; ctx.lineWidth=1.3; ctx.beginPath(); ctx.moveTo(cx,cy-2); ctx.lineTo(cx+sg*50,cy-8-f*.5); ctx.moveTo(cx+sg*10,cy); ctx.lineTo(cx+sg*34,cy+3-f*.15); ctx.stroke();
  }
  ctx.fillStyle=lg(cx,cy-12,cx,cy+14,[[0,'#6d28d9'],[1,'#3b0f7a']]); ell(cx,cy+2,12.5,13); ctx.fill();
  ctx.fillStyle='#4c1d95'; ctx.beginPath(); ctx.moveTo(cx-10,cy-8); ctx.lineTo(cx-8,cy-20); ctx.lineTo(cx-2,cy-10); ctx.moveTo(cx+10,cy-8); ctx.lineTo(cx+8,cy-20); ctx.lineTo(cx+2,cy-10); ctx.fill();
  ctx.fillStyle=rg(cx-5,cy,0,7,[[0,'#fff'],[.4,'#fca5a5'],[1,'rgba(239,68,68,0)']]); ctx.fillRect(cx-12,cy-7,14,14);
  ctx.fillStyle=rg(cx+5,cy,0,7,[[0,'#fff'],[.4,'#fca5a5'],[1,'rgba(239,68,68,0)']]); ctx.fillRect(cx-2,cy-7,14,14);
  ctx.fillStyle='#fff'; ctx.beginPath(); ctx.moveTo(cx-4,cy+8); ctx.lineTo(cx-2,cy+13); ctx.lineTo(cx,cy+8); ctx.moveTo(cx+1,cy+8); ctx.lineTo(cx+3,cy+13); ctx.lineTo(cx+5,cy+8); ctx.fill();
}
function drawCoin(c){
  const s=Math.abs(Math.cos(G.t*4+c.ph)), y=c.y+Math.sin(G.t*3+c.ph)*3;
  ctx.fillStyle=rg(c.x,y,0,22,[[0,'rgba(253,224,71,.5)'],[1,'rgba(253,224,71,0)']]); ctx.fillRect(c.x-22,y-22,44,44);
  ctx.fillStyle=lg(c.x-11,y-11,c.x+11,y+11,[[0,'#fff3a0'],[.5,'#fbbf24'],[1,'#d97706']]); ell(c.x,y,Math.max(2,11*s),11); ctx.fill();
  ctx.strokeStyle='#b45309'; ctx.lineWidth=1.6; ell(c.x,y,Math.max(1.5,7.5*s),7.5); ctx.stroke();
  ctx.fillStyle='rgba(255,255,255,.85)'; ell(c.x-3*s,y-4,1.8*s+.3,2.4); ctx.fill();
  const tw=(G.t*1.6+c.ph)%1; if(tw<.3){ const k=Math.sin(tw/.3*Math.PI); ctx.fillStyle='#fff'; ctx.globalAlpha=k; ctx.fillRect(c.x+7-4*k,y-9.7,8*k,1.4); ctx.fillRect(c.x+6.3,y-9-4*k,1.4,8*k); ctx.globalAlpha=1; }
}
const MUSH_COLS=[['#ef4444','#fecaca'],['#f59e0b','#fef3c7'],['#a855f7','#e9d5ff'],['#3b82f6','#bfdbfe'],['#ec4899','#fbcfe8'],['#22c55e','#bbf7d0'],['#06b6d4','#a5f3fc'],['#facc15','#fef9c3']];
function drawMush(o){   // cụm 1–3 cây nấm, mỗi cây một màu mũ, có đốm trắng
  const dk=NIGHT*.45, sw=Math.sin(G.t*2+o.ph)*.8, n=o.n||1, cw=o.w/n;
  ctx.fillStyle='rgba(0,0,0,.22)'; ell(o.x+o.w/2,GROUND+3,o.w*.52,4); ctx.fill();
  for(let i=0;i<n;i++){
    const cx=o.x+cw*(i+.5), f=[1,.8,.92][i%3], hh=o.h*f, rc=Math.min(cw*.52,hh*.58), sh=hh*.5, capY=GROUND-sh, col=o.cols[i%o.cols.length];
    ctx.fillStyle=mixH('#f3e9d2','#0e1840',dk); rr(cx-4.5*f,GROUND-sh,9*f,sh+2,3); ctx.fill();                              // thân nấm
    ctx.fillStyle='rgba(0,0,0,.12)'; ctx.fillRect(cx+1.2*f,GROUND-sh,3*f,sh);
    ctx.fillStyle=mixH(col[0],'#0e1840',dk); ctx.beginPath(); ctx.ellipse(cx+sw,capY,rc,hh*.48,0,Math.PI,0); ctx.quadraticCurveTo(cx+sw,capY+5,cx+sw-rc,capY); ctx.fill();   // mũ nấm
    ctx.fillStyle='rgba(255,255,255,.2)'; ctx.beginPath(); ctx.ellipse(cx+sw-rc*.3,capY-hh*.22,rc*.34,hh*.12,-.3,0,7); ctx.fill();
    ctx.fillStyle=col[1]; for(const [dx,dy,r] of [[-.45,-.18,.17],[.15,-.34,.2],[.5,-.14,.15]]){ ctx.beginPath(); ctx.arc(cx+sw+dx*rc,capY+dy*hh*.9,Math.max(1.8,rc*r),0,7); ctx.fill(); }
  }
}
function drawObstacles(){ for(const o of obstacles){ pop(); o.type==='tree'?drawTree(o):o.type==='mush'?drawMush(o):o.type==='bush'?drawBush(o):o.type==='reed'?drawReed(o):o.type==='stone'?drawStone(o):o.type==='puddle'?drawPuddle(o):o.type==='cactus'?drawCactus(o):o.type==='shrub'?drawShrub(o):o.type==='tumble'?drawTumble(o):o.type==='dune'?drawDune(o):drawBat(o); ctx.restore(); }
  for(const c of coins){ pop(); drawCoin(c); ctx.restore(); } for(const k of pickups){ pop(); drawPickup(k); ctx.restore(); } drawEscBirds(); }

function drawParticles(dt){
  for(const q of particles){ q.life-=dt; q.vy+=q.g*dt; q.x+=q.vx*dt; q.y+=q.vy*dt;
    ctx.globalAlpha=clamp(q.life/q.max,0,1); ctx.fillStyle=q.col; ell(q.x,q.y,q.r,q.r); ctx.fill(); }
  ctx.globalAlpha=1; particles=particles.filter(q=>q.life>0);
  for(const r of rings){ r.life-=dt; r.r+=dt*140; ctx.strokeStyle=`rgba(${r.col},${clamp(r.life*2.2,0,1)})`; ctx.lineWidth=3; ell(r.x,r.y,r.r,r.r*.35); ctx.stroke(); }
  rings=rings.filter(r=>r.life>0);
  for(const f of flyers){ f.t+=dt/.55; const e=f.t*f.t*(3-2*f.t), x=lerp(f.x,276,e), y=lerp(f.y,49,e)-Math.sin(e*Math.PI)*60;
    ctx.fillStyle='#fde047'; ell(x,y,7*(1-e*.3),7*(1-e*.3)); ctx.fill(); if(f.t>=1) G.coinPulse=.3; }
  flyers=flyers.filter(f=>f.t<1);
  for(const q of popups){ q.life-=dt; q.y-=40*dt; ctx.globalAlpha=clamp(q.life*2,0,1); text(q.t,q.x,q.y,18,q.col,'center',900); }
  ctx.globalAlpha=1; popups=popups.filter(q=>q.life>0);
}
const AMB=Array.from({length:90},()=>({x:rand(0,W),y:rand(-40,H),ph:rand(0,6),r:rand(.5,1.2),c:Math.floor(rand(0,4))}));
const BFLY=Array.from({length:5},()=>({x:rand(0,W),y:rand(GROUND-170,GROUND-50),ph:rand(0,6),s:rand(.8,1.3),c:Math.floor(rand(0,3))}));
function drawSeasonFX(dt){
  const wind=(G.state==='play'?G.speed:120)*.28, t=performance.now()/1000;
  const k0=1-SWP, w0=sw(0)*k0, w1=sw(1)*k0, w2=sw(2)*k0, w3=sw(3)*k0, w5=sw(5)*k0;
  const step=(a,fall,sway)=>{ a.x-=(wind*(.5+a.r*.5)+Math.sin(t*1.3+a.ph)*sway)*dt; a.y+=fall*(.6+a.r*.6)*dt;
    if(a.y>H+10){ a.y=-10; a.x=rand(0,W+200); } if(a.x<-20){ a.x=W+rand(0,60); a.y=rand(-20,H*.8); } };
  if(w0>.02){                                                            // xuân: cánh hoa anh đào
    ctx.globalAlpha=w0*.9;
    for(let i=0,n=Math.round(36*PERF);i<n;i++){ const a=AMB[i]; step(a,45,40); ctx.save(); ctx.translate(a.x,a.y); ctx.rotate(t*1.5+a.ph);
      ctx.fillStyle=['#fbcfe8','#f9a8d4','#fff1f2','#f472b6'][a.c]; ell(0,0,4.2*a.r+1.5,2.4*a.r+.9); ctx.fill(); ctx.restore(); }
  }
  if(w2>.02){                                                            // thu: lá rụng xoay tròn
    ctx.globalAlpha=w2*.95;
    for(let i=0,n=Math.round(30*PERF);i<n;i++){ const a=AMB[i]; step(a,60,70); ctx.save(); ctx.translate(a.x,a.y); ctx.rotate(t*2+a.ph*2); ctx.scale(1,Math.abs(Math.cos(t*1.7+a.ph))*.7+.3);
      ctx.fillStyle=['#dc5b1f','#e8a317','#b8321a','#c2410c'][a.c]; ctx.beginPath(); ctx.moveTo(-7*a.r-2,0); ctx.quadraticCurveTo(0,-6*a.r-2,7*a.r+2,0); ctx.quadraticCurveTo(0,6*a.r+2,-7*a.r-2,0); ctx.fill();
      ctx.strokeStyle='rgba(60,20,0,.45)'; ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(-7*a.r-2,0); ctx.lineTo(7*a.r+2,0); ctx.stroke(); ctx.restore(); }
  }
  if(w3>.02){                                                            // đông: tuyết rơi
    ctx.globalAlpha=w3*.9; ctx.fillStyle='#ffffff';
    for(let i=0,n=Math.round(90*PERF);i<n;i++){ const a=AMB[i]; step(a,55,22); ell(a.x,a.y,1+a.r*1.8,1+a.r*1.8); ctx.fill(); }
  }
  if(w1>.02){                                                            // hạ: tia nắng, phấn hoa, bướm
    ctx.globalAlpha=w1*.07*(1-NIGHT); ctx.fillStyle='#fff6c8';
    for(const [x0,x1] of [[640,360],[720,560],[800,760]]){ ctx.beginPath(); ctx.moveTo(x0,-20); ctx.lineTo(x0+60,-20); ctx.lineTo(x1+90,GROUND); ctx.lineTo(x1-60,GROUND); ctx.fill(); }
    for(let i=0;i<24;i++){ const a=AMB[i]; a.x-=wind*.25*dt; a.y-=10*dt; if(a.y<GROUND-200||a.x<-10){ a.y=GROUND-rand(10,60); a.x=rand(0,W+100); }
      ctx.globalAlpha=w1*(.35+.5*Math.sin(t*3+a.ph)); ctx.fillStyle='#fff7b0'; ell(a.x,a.y,1.6,1.6); ctx.fill(); }
    ctx.globalAlpha=w1;
    for(const b of BFLY){ b.x-=wind*.35*dt+Math.sin(t+b.ph)*20*dt; b.y+=Math.sin(t*2.3+b.ph)*30*dt; if(b.x<-20){ b.x=W+30; b.y=rand(GROUND-170,GROUND-50); }
      const fl=Math.abs(Math.sin(t*14+b.ph)); ctx.fillStyle=['#f472b6','#60a5fa','#fbbf24'][b.c];
      ctx.save(); ctx.translate(b.x,b.y); ctx.scale(b.s,b.s); ell(-4,-1,5*fl+1,6); ctx.fill(); ell(4,-1,5*fl+1,6); ctx.fill(); ctx.fillStyle='#1e293b'; ctx.fillRect(-.8,-5,1.6,10); ctx.restore(); }
  }
  if(w5>.02){                                                            // khô hạn: hơi nóng hầm hập + sóng nhiệt + bụi bay
    ctx.globalAlpha=w5*.5; ctx.fillStyle=lg(0,GROUND-120,0,GROUND,[[0,'rgba(255,225,160,0)'],[1,'rgba(255,214,140,.30)']]); ctx.fillRect(0,GROUND-120,W,120);
    ctx.globalAlpha=w5*.2*(1-NIGHT); ctx.strokeStyle='#fff3cf'; ctx.lineWidth=1.2; ctx.beginPath();
    for(let k=0;k<5;k++){ const y=GROUND-18-k*16; ctx.moveTo(0,y); for(let x=0;x<=W;x+=24) ctx.lineTo(x,y+Math.sin(x*.03+t*2+k*1.7)*2.2); } ctx.stroke();
    ctx.globalAlpha=w5*.55; ctx.fillStyle='#f3d9a2';
    for(let i=0,n=Math.round(28*PERF);i<n;i++){ const a=AMB[i]; a.x-=wind*(.55+a.r*.5)*dt; a.y+=Math.sin(t+a.ph)*8*dt;
      if(a.x<-10||a.y<GROUND-200||a.y>GROUND){ a.x=W+rand(0,60); a.y=rand(GROUND-190,GROUND-5); } ell(a.x,a.y,1+a.r,1+a.r*.7); ctx.fill(); }
  }
  ctx.globalAlpha=1;
}
function drawSeasonHUD(){
  const S=SWP>.5?{icon:'🐸',name:'VÙNG ĐẦM LẦY',col:'#bef264'}:SEASONS[SEA.dom];
  glass(W/2-92,58,184,34,12); text(S.icon+' '+S.name,W/2,78,13,'#fff','center',800);
  ctx.fillStyle='rgba(255,255,255,.15)'; rr(W/2-76,84,152,3,2); ctx.fill();
  ctx.fillStyle=S.col; rr(W/2-76,84,152*clamp(SEA.dom===SEA.cur?SEA.frac:0,0,1),3,2); ctx.fill();
  text(Math.floor(G.dist/M_PX)+' m',W/2,106,11,'#cbd5e1','center',800);
  if(SS.v>.3 && G.state==='play'){ ctx.globalAlpha=.75+.25*Math.abs(Math.sin(performance.now()/260)); glass(W/2-123,498,246,24,10); text('🌪️ BÃO CÁT · nhảy qua cồn cát nhỏ!',W/2,514,12,'#fbbf24','center',800); ctx.globalAlpha=1; }
  if(G.banner>0 && G.state==='play'){ const a=clamp(Math.min(G.banner*1.5,(2.6-G.banner)*3),0,1); ctx.globalAlpha=a;
    text(S.icon,W/2,170,56,'#fff','center',900); text(S.name,W/2,212,34,S.col,'center',900); ctx.globalAlpha=1; }
}
/* ---------- VẬT PHẨM rải rác ngẫu nhiên: nhặt khi chạy, có thời hạn ---------- */
const PUS={
  shield:{n:'BẢO VỆ',dur:6,col:'#fde047'},
  
  magnet:{n:'NAM CHÂM',dur:8,col:'#f97316'},
  x2:{n:'NHÂN ĐÔI XU',dur:10,col:'#fbbf24'},
  slow:{n:'LÀM CHẬM',dur:5,col:'#a78bfa'}
};
const SLOW_MIN_SPEED=580;                                  // Làm chậm chỉ sinh ra khi tốc độ chạy đạt ngưỡng này
const PD=(k)=>PUS[k].dur+2*(SAVE.up['d'+k]|0);          // thời gian hiệu lực thực tế = mặc định + 2s mỗi cấp
function puIcon(type,x,y,s,t){
  ctx.save(); ctx.translate(x,y); ctx.scale(s,s); ctx.lineJoin='round';
  if(type==='shield'){
    ctx.fillStyle=lg(0,-12,0,13,[[0,'#7dd3fc'],[1,'#0284c7']]); ctx.beginPath(); ctx.moveTo(0,-12); ctx.lineTo(10,-8); ctx.quadraticCurveTo(10,5,0,13); ctx.quadraticCurveTo(-10,5,-10,-8); ctx.closePath(); ctx.fill();
    ctx.strokeStyle='#e0f2fe'; ctx.lineWidth=1.8; ctx.stroke();
    ctx.strokeStyle='rgba(255,255,255,.9)'; ctx.lineWidth=2.4; ctx.lineCap='round'; ctx.beginPath(); ctx.moveTo(-4,-1); ctx.lineTo(-1,4); ctx.lineTo(5,-6); ctx.stroke();
  } else if(type==='magnet'){
    ctx.lineCap='butt'; ctx.lineWidth=6.5; ctx.strokeStyle='#ef4444'; ctx.beginPath(); ctx.moveTo(-8,9); ctx.lineTo(-8,-1); ctx.arc(0,-1,8,Math.PI,0); ctx.lineTo(8,9); ctx.stroke();
    ctx.fillStyle='#e5e7eb'; ctx.fillRect(-11.2,5,6.4,5); ctx.fillRect(4.8,5,6.4,5);
    ctx.strokeStyle='rgba(255,255,255,.7)'; ctx.lineWidth=1.4; ctx.beginPath(); ctx.arc(0,-13,5+((t*2)%1)*5,Math.PI*1.15,Math.PI*1.85); ctx.stroke();
  } else if(type==='x2'){
    ctx.fillStyle=lg(-11,-11,11,11,[[0,'#fff3a0'],[.5,'#fbbf24'],[1,'#d97706']]); ell(0,0,12,12); ctx.fill(); ctx.strokeStyle='#b45309'; ctx.lineWidth=1.6; ctx.stroke();
    ctx.fillStyle='#78350f'; ctx.font='900 12px ui-sans-serif,system-ui,sans-serif'; ctx.textAlign='center'; ctx.fillText('x2',0,4.2);
  } else {
    ctx.fillStyle='rgba(167,139,250,.38)'; ell(0,0,11.5,11.5); ctx.fill(); ctx.strokeStyle='#ddd6fe'; ctx.lineWidth=2.4; ctx.stroke();
    ctx.strokeStyle='#fff'; ctx.lineWidth=2.2; ctx.lineCap='round';
    ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(Math.sin(-t*1.5)*8,-Math.cos(-t*1.5)*8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(Math.sin(-t*.3)*5,-Math.cos(-t*.3)*5); ctx.stroke();
    ctx.fillStyle='#fff'; for(let i=0;i<4;i++){ const a=i*Math.PI/2; ell(Math.sin(a)*9,-Math.cos(a)*9,1,1); ctx.fill(); }
  }
  ctx.restore();
}
function drawPickup(pk){
  const t=performance.now()/1000, x=pk.x, y=pk.y+Math.sin(t*3+pk.ph)*5, d=PUS[pk.type];
  ctx.fillStyle=rg(x,y,4,42,[[0,d.col+'99'],[1,d.col+'00']]); ctx.fillRect(x-42,y-42,84,84);
  ctx.fillStyle='rgba(10,14,32,.78)'; ell(x,y,20,20); ctx.fill(); ctx.strokeStyle=d.col; ctx.lineWidth=2.4; ctx.stroke();
  ctx.save(); ctx.setLineDash([6,6]); ctx.lineDashOffset=-t*30; ctx.strokeStyle='rgba(255,255,255,.55)'; ctx.lineWidth=1.6; ell(x,y,25.5,25.5); ctx.stroke(); ctx.restore();
  puIcon(pk.type,x,y,1.1,t);
  if(pk.carrier==='bird') drawCarrierBird(x,y-38,t,pk.ph,true);
  if(pk.fall){ const g=lg(x,y,x+60,y-170,[[0,'rgba(196,181,253,.75)'],[1,'rgba(196,181,253,0)']]); ctx.strokeStyle=g; ctx.lineWidth=5; ctx.lineCap='round'; ctx.beginPath(); ctx.moveTo(x+4,y-18); ctx.lineTo(x+60,y-170); ctx.stroke(); }
}
/* chim xanh mang vật phẩm: thân tròn nhỏ, cánh vỗ, dây buộc xuống vật phẩm */
function drawCarrierBird(x,y,t,ph,rope){
  const f=Math.sin(t*14+ph), dk=NIGHT*.4;
  if(rope){ ctx.strokeStyle='rgba(255,255,255,.7)'; ctx.lineWidth=1.4; ctx.beginPath(); ctx.moveTo(x-4,y+8); ctx.lineTo(x-7,y+26); ctx.moveTo(x+4,y+8); ctx.lineTo(x+7,y+26); ctx.stroke(); }
  ctx.fillStyle=mixH('#3b82f6','#0e1840',dk); ctx.beginPath(); ctx.moveTo(x-16,y-1); ctx.quadraticCurveTo(x-6,y-10-f*8,x+3,y-3); ctx.quadraticCurveTo(x-6,y-2,x-16,y-1); ctx.fill();   // cánh sau
  ctx.fillStyle=mixH('#60a5fa','#0e1840',dk); ell(x,y,13,8.5); ctx.fill();                                                                                    // thân
  ctx.fillStyle=mixH('#e0f2fe','#0e1840',dk); ell(x+1,y+3,8,4.5); ctx.fill();                                                                                 // bụng sáng
  ctx.fillStyle=mixH('#60a5fa','#0e1840',dk); ell(x+11,y-5,6.2,5.6); ctx.fill();                                                                              // đầu
  ctx.fillStyle='#fbbf24'; ctx.beginPath(); ctx.moveTo(x+16.5,y-6); ctx.lineTo(x+23,y-4.2); ctx.lineTo(x+16.5,y-2.6); ctx.fill();                                // mỏ
  ctx.fillStyle='#0f172a'; ell(x+12.5,y-6.2,1.3,1.3); ctx.fill();                                                                                              // mắt
  ctx.fillStyle=mixH('#3b82f6','#0e1840',dk); ctx.beginPath(); ctx.moveTo(x-4,y-4); ctx.quadraticCurveTo(x+2,y-18-f*10,x+12,y-4+f*3); ctx.quadraticCurveTo(x+4,y-6,x-4,y-4); ctx.fill();   // cánh trước vỗ
  ctx.fillStyle=mixH('#2563eb','#0e1840',dk); ctx.beginPath(); ctx.moveTo(x-11,y); ctx.lineTo(x-22,y+3+f*1.5); ctx.lineTo(x-20,y-3); ctx.fill();               // đuôi
}
function drawEscBirds(){ const t=performance.now()/1000; for(const b of escBirds){ ctx.globalAlpha=clamp(b.life,0,1); drawCarrierBird(b.x,b.y,t,b.p,false); } ctx.globalAlpha=1; }
function drawFxBars(){
  const t=performance.now()/1000; let y=124;
  for(const k of ['shield','magnet','x2','slow']){
    const v=G.fx[k]; if(!(v>0)) continue; const d=PUS[k];
    if(v<2 && Math.floor(t*6)%2) { y+=34; continue; }
    glass(16,y,178,28,10); puIcon(k,33,y+14,.62,t);
    text(d.n,52,y+11,9,'#94a3b8',undefined,800);
    ctx.fillStyle='rgba(255,255,255,.16)'; rr(52,y+16,100,6,3); ctx.fill();
    ctx.fillStyle=d.col; rr(52,y+16,Math.max(3,100*Math.min(1,v/PD(k))),6,3); ctx.fill();
    text(Math.ceil(v)+'s',184,y+19,13,'#fff','right',800);
    y+=34;
  }
}

/* ---------- THỜI TIẾT: sao băng ban đêm, mưa + sấm chớp + cầu vồng ---------- */
const SHOOT=[]; let shootT=2;
function drawShooting(dt){
  if(NIGHT>.3 && R.v<.3){ shootT-=dt; if(shootT<=0){ shootT=rand(2,5.5); SHOOT.push({x:rand(300,W+120),y:rand(10,170),vx:-rand(520,760),vy:rand(200,300),life:0,max:rand(.7,1.1)}); } }
  for(const q of SHOOT){ q.life+=dt; q.x+=q.vx*dt; q.y+=q.vy*dt;
    const k=1-q.life/q.max, a=clamp(k*1.6,0,1)*clamp((NIGHT-.25)*2,0,1), tx=q.x-q.vx*.16, ty=q.y-q.vy*.16;
    const g=ctx.createLinearGradient(q.x,q.y,tx,ty); g.addColorStop(0,`rgba(255,255,255,${a})`); g.addColorStop(1,'rgba(255,255,255,0)');
    ctx.strokeStyle=g; ctx.lineWidth=2.4; ctx.lineCap='round'; ctx.beginPath(); ctx.moveTo(q.x,q.y); ctx.lineTo(tx,ty); ctx.stroke();
    ctx.fillStyle=rg(q.x,q.y,0,9,[[0,`rgba(255,255,255,${a})`],[1,'rgba(255,255,255,0)']]); ctx.fillRect(q.x-9,q.y-9,18,18); }
  for(let i=SHOOT.length-1;i>=0;i--) if(SHOOT[i].life>SHOOT[i].max) SHOOT.splice(i,1);
}
const R={v:0,target:0,timer:rand(45,80),drops:Array.from({length:170},()=>({x:rand(0,W+260),y:rand(-H,H),l:rand(10,22),v:rand(750,1050)})),splash:[],flash:0,bolt:null,rainbow:0};
function makeBolt(){ let x=rand(150,W-150), y=-10; const pts=[[x,y]]; while(y<GROUND-40){ y+=rand(28,55); x+=rand(-34,34); pts.push([x,y]); } return pts; }
function updateWeather(dt){
  if(dt>0){
    R.timer-=dt;
    if(R.timer<=0){
      if(R.target>0){ R.target=0; R.timer=rand(50,100); if(NIGHT<.5 && WW<.5) R.rainbow=9; }          // tạnh → nghỉ lâu hơn trước (20–42s → 50–100s)
      else if(WW<.4 && DS<.2){ if(Math.random()<.35){ R.target=rand(.4,.75); R.timer=rand(7,13); } else R.timer=rand(25,45); }   // chỉ 35% lần "đến hạn" mới mưa, mưa ngắn và nhẹ hơn
      else R.timer=8;
    }
    if(WW>.5||DS>.1) R.target=0;                                        // mùa đông: tuyết thay mưa · sa mạc: tuyệt đối không mưa
    if(DS>.3) R.v=Math.max(0,R.v-dt*1.5);
    R.v+=(R.target-R.v)*Math.min(1,dt*.7);
    if(R.v>.6 && Math.random()<dt*.16){ R.flash=.3; R.bolt=makeBolt(); setTimeout(thunder,rand(250,900)); }
    R.flash=Math.max(0,R.flash-dt); R.rainbow=Math.max(0,R.rainbow-dt);
  }
}
function drawRainbow(){
  if(R.rainbow<=0) return; const a=clamp(R.rainbow/3,0,1)*.38*(1-NIGHT);
  for(let i=0;i<7;i++){ ctx.strokeStyle=`hsla(${i*48},90%,60%,${a})`; ctx.lineWidth=9; ctx.beginPath(); ctx.arc(W*.6,GROUND+90,340-i*9,Math.PI*1.08,Math.PI*1.92); ctx.stroke(); }
}
function drawRainTint(){ if(R.v<.02) return; ctx.fillStyle=`rgba(28,40,66,${.3*R.v})`; ctx.fillRect(0,0,W,H);
  ctx.fillStyle=lg(0,GROUND,0,H,[[0,`rgba(190,215,255,${.2*R.v})`],[1,'rgba(190,215,255,0)']]); ctx.fillRect(0,GROUND,W,H-GROUND); }
function drawRain(dt){
  if(R.v>.02){
    const wind=(G.state==='play'?G.speed:120)*.35, n=Math.floor(170*R.v);
    ctx.strokeStyle=`rgba(200,222,255,${.55*R.v})`; ctx.lineWidth=1.4; ctx.lineCap='round'; ctx.beginPath();
    for(let i=0;i<n;i++){ const d=R.drops[i]; d.y+=d.v*dt; d.x-=wind*dt*.9;
      if(d.y>H){ d.y=-20; d.x=rand(0,W+260); if(Math.random()<.3) R.splash.push({x:rand(40,W),y:GROUND+rand(8,80),r:1,life:.3}); }
      if(d.x<-30) d.x+=W+260;
      ctx.moveTo(d.x,d.y); ctx.lineTo(d.x+wind*.9*d.l/d.v,d.y-d.l); }
    ctx.stroke();
  }
  for(const q of R.splash){ q.life-=dt; q.r+=50*dt; ctx.strokeStyle=`rgba(210,230,255,${clamp(q.life*3,0,1)*.7})`; ctx.lineWidth=1.3; ell(q.x,q.y,q.r,q.r*.35); ctx.stroke(); }
  R.splash=R.splash.filter(q=>q.life>0);
  if(R.flash>0){
    if(R.bolt && R.flash>.14){ ctx.save(); ctx.strokeStyle='#fff'; ctx.lineWidth=3; ctx.shadowColor='#c7d2fe'; ctx.shadowBlur=14; ctx.beginPath(); R.bolt.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y)); ctx.stroke(); ctx.restore(); }
    ctx.fillStyle=`rgba(255,255,255,${.38*R.flash/.3})`; ctx.fillRect(0,0,W,H);
  }
}

/* ==========================================================================
 * SA MẠC KHÔ HẠN: bão cát + chướng ngại (xương rồng, bụi cỏ khô, cỏ lăn, cồn cát) + phông kim tự tháp / tượng nhân sư
 * ========================================================================== */
const SS={v:0,target:0,timer:rand(7,12),p:Array.from({length:Math.round(120*PERF)},()=>({x:rand(0,W+300),y:rand(0,H),l:rand(26,84),v:rand(.8,1.4),a:Math.random()<.5?1:2}))};
function updateSand(dt){
  if(dt<=0) return;
  if(DS>.5 && G.state==='play'){
    SS.timer-=dt;
    if(SS.timer<=0){
      if(SS.target>0){ SS.target=0; SS.timer=rand(16,28); }
      else { SS.target=rand(.8,1); SS.timer=rand(12,18); toast('🌪️ Bão cát ập tới! Nhảy qua các cồn cát nhỏ','#fbbf24'); sfx('storm'); }
    }
  } else if(DS<.3){ SS.target=0; SS.timer=rand(7,12); }
  SS.v+=(SS.target-SS.v)*Math.min(1,dt*.9); if(SS.target===0&&SS.v<.01) SS.v=0;
}
function drawSand(dt){
  const v=SS.v; if(v<.01) return;
  ctx.save();
  ctx.fillStyle=`rgba(205,150,78,${.20*v})`; ctx.fillRect(0,0,W,H);
  ctx.fillStyle=lg(W,0,W*.25,0,[[0,`rgba(190,130,60,${.28*v})`],[1,'rgba(190,130,60,0)']]); ctx.fillRect(0,0,W,H);
  ctx.fillStyle=lg(0,GROUND-150,0,GROUND+30,[[0,'rgba(225,180,110,0)'],[1,`rgba(225,180,110,${.28*v})`]]); ctx.fillRect(0,GROUND-150,W,180);
  const sp=(G.state==='play'?G.speed:260)+700; ctx.lineCap='round';
  for(const g of [1,2]){
    ctx.strokeStyle=g===1?`rgba(244,214,150,${.55*v})`:`rgba(255,236,190,${.35*v})`; ctx.lineWidth=g===1?1.6:1; ctx.beginPath();
    for(const q of SS.p){ if(q.a!==g) continue; q.x-=sp*q.v*dt; if(q.x<-q.l){ q.x=W+rand(0,200); q.y=rand(0,H); } ctx.moveTo(q.x,q.y); ctx.lineTo(q.x+q.l,q.y+q.l*.07); }
    ctx.stroke();
  }
  ctx.restore();
}
function drawCactus(o){
  const cx=o.x+o.w/2, h=o.h, dk=NIGHT*.5, sh=o.shk>0?Math.sin(performance.now()/35)*o.shk*5:0;
  const tw=Math.min(28,o.w*.44), aw=Math.max(9,tw*.62), ax=Math.max(tw*.5+aw*.6,o.w*.5-aw*.5-1);
  const g1=mixH('#72d66b','#183c2c',dk*.65), g2=mixH('#267a3c','#102c25',dk*.65), hl=mixH('#c0f59a','#416b48',dk*.55);
  ctx.fillStyle='rgba(0,0,0,.22)'; ell(cx,GROUND+3,o.w*.55,4.5); ctx.fill();
  ctx.save(); ctx.translate(cx+sh*.4,GROUND); ctx.lineCap='round'; ctx.lineJoin='round';
  const arms=[[-1,.40,.66],[1,.55,.78]];
  for(const pass of [0,1]){ ctx.strokeStyle=pass?g1:g2; ctx.lineWidth=aw+(pass?0:3); ctx.beginPath();
    for(const [d,y0,y1] of arms){ ctx.moveTo(d*tw*.3,-h*y0); ctx.lineTo(d*ax,-h*y0); ctx.lineTo(d*ax,-h*y1); } ctx.stroke(); }
  ctx.fillStyle=lg(-tw/2,0,tw/2,0,[[0,g2],[.4,g1],[1,g2]]); rr(-tw/2,-h,tw,h+2,tw/2); ctx.fill();
  ctx.strokeStyle=hl; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(-tw*.18,-h+10); ctx.lineTo(-tw*.18,-8); ctx.stroke();
  ctx.strokeStyle='rgba(10,50,20,.35)'; ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(tw*.12,-h+8); ctx.lineTo(tw*.12,-6); ctx.moveTo(tw*.3,-h+12); ctx.lineTo(tw*.3,-8); ctx.stroke();
  ctx.fillStyle='rgba(255,255,225,.85)'; for(let j=0;j<Math.floor(h/18);j++) ctx.fillRect(-tw*.35+(j%2)*tw*.5,-h+14+j*18,1.7,1.7);
  for(const [d,y1] of [[-1,.66],[1,.78]]){ ctx.fillRect(d*ax-1,-h*y1+6,1.7,1.7); }
  if(o.ph>3.2){ ctx.fillStyle='#f472b6'; ell(0,-h-1,5,3.4); ctx.fill(); ctx.fillStyle='#fde047'; ell(0,-h-1,1.8,1.8); ctx.fill(); }
  ctx.restore();
}
function drawShrub(o){
  const cx=o.x+o.w/2, dk=NIGHT*.5, sh=o.shk>0?Math.sin(performance.now()/35)*o.shk*5:0, sw=Math.sin(G.t*2.4+o.ph)*1.6;
  ctx.fillStyle='rgba(0,0,0,.2)'; ell(cx,GROUND+3,o.w*.55,4); ctx.fill();
  ctx.save(); ctx.translate(cx+sh*.4,GROUND+1); ctx.lineCap='round';
  const cols=['#7a4a14','#9c6420','#5a3410','#b9791f'];
  for(let i=0;i<15;i++){
    const a=-Math.PI*(.06+.88*i/14), ex=Math.cos(a)*o.w*.5*(.78+.22*Math.sin(i*1.7+o.ph)), ey=Math.sin(a)*o.h*(.85+.2*Math.sin(i*2.9+o.ph))+1, bend=Math.sin(i*3.1+o.ph)*7+sw;
    ctx.strokeStyle='rgba(34,18,4,.88)'; ctx.lineWidth=4.6-(i%3)*.4; ctx.beginPath(); ctx.moveTo(0,0); ctx.quadraticCurveTo(ex*.35+bend,ey*.6,ex+sw*.5,ey); ctx.stroke();   // viền tối
    ctx.strokeStyle=mixH(cols[i%4],'#0e1840',dk); ctx.lineWidth=2.8-(i%3)*.4;
    ctx.beginPath(); ctx.moveTo(0,0); ctx.quadraticCurveTo(ex*.35+bend,ey*.6,ex+sw*.5,ey); ctx.stroke();
    if(i%2===0){ ctx.lineWidth=1.3; ctx.beginPath(); ctx.moveTo(ex*.7+bend*.5,ey*.72); ctx.lineTo(ex*.92+bend+4,ey*.74-5); ctx.stroke(); }
  }
  ctx.fillStyle=mixH('#d1ad63','#0e1840',dk); for(let i=0;i<6;i++){ ell(Math.cos(i*1.9)*o.w*.3,-o.h*(.2+.12*((i*7)%5)/2),2,1.2,i); ctx.fill(); }
  ctx.restore();
}
function drawTumble(o){
  const r=o.w/2, rot=o.rot||0, cx=o.x+r, cy=GROUND-r-Math.abs(Math.sin(rot*.9))*5, dk=NIGHT*.5;
  ctx.fillStyle='rgba(0,0,0,.2)'; ell(cx,GROUND+3,r*.9,3.6); ctx.fill();
  ctx.save(); ctx.translate(cx,cy); ctx.rotate(rot); ctx.lineCap='round';
  const cols=['#7d5420','#a2702b','#5b3a14'];
  for(let k=0;k<9;k++){ ctx.strokeStyle=mixH(cols[k%3],'#0e1840',dk); ctx.lineWidth=2.3; ctx.save(); ctx.rotate(k*.7); ell(0,0,r*(.98-k*.045),r*(.5+(k%4)*.13)); ctx.stroke(); ctx.restore(); }
  ctx.strokeStyle=mixH('#c9a257','#0e1840',dk); ctx.lineWidth=1.1;
  for(let k=0;k<7;k++){ const a=k*.9+.3; ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(Math.cos(a)*r*.9,Math.sin(a)*r*.9); ctx.stroke(); }
  ctx.restore();
}
function drawDune(o){
  const x0=o.x-6, w=o.w+12, h=o.h+5, pk=x0+w*.6, dk=NIGHT*.5, by=GROUND+4;
  ctx.fillStyle=lg(0,by-h,0,by,[[0,mixH('#f4b04f','#18243c',dk*.55)],[1,mixH('#b8641f','#3a302c',dk*.55)]]);
  ctx.beginPath(); ctx.moveTo(x0,by); ctx.quadraticCurveTo(x0+w*.3,by-h*1.25,pk,by-h); ctx.quadraticCurveTo(x0+w*.85,by-h*.55,x0+w,by); ctx.closePath(); ctx.fill();
  ctx.strokeStyle='rgba(70,34,10,.95)'; ctx.lineWidth=3; ctx.stroke();
   ctx.fillStyle=mixH('#a96d32','#332a2b',dk*.55); ctx.globalAlpha=.28; ctx.beginPath(); ctx.moveTo(pk,by-h); ctx.quadraticCurveTo(x0+w*.85,by-h*.55,x0+w,by); ctx.lineTo(x0+w*.64,by); ctx.closePath(); ctx.fill(); ctx.globalAlpha=1;
  ctx.strokeStyle='rgba(255,248,220,.82)'; ctx.lineWidth=1.5; ctx.beginPath();
  for(let k=0;k<3;k++){ const yy=by-h*(.25+k*.22), xs=x0+w*(.12+k*.07); ctx.moveTo(xs,yy); ctx.quadraticCurveTo(xs+w*.25,yy-3,xs+w*.45,yy+1); } ctx.stroke();
}
/* phông xa: kim tự tháp + tượng nhân sư, cuộn chậm phía sau các đụn cát */
function pyramid(x,by,w,h){
  const lit=mixH(C.m0,'#fff0c4',.4), sh=mixH(C.m2,'#5a3a1c',.35);
  ctx.fillStyle=lit; ctx.beginPath(); ctx.moveTo(x-w/2,by); ctx.lineTo(x,by-h); ctx.lineTo(x+w*.1,by); ctx.fill();
  ctx.fillStyle=sh; ctx.beginPath(); ctx.moveTo(x,by-h); ctx.lineTo(x+w/2,by); ctx.lineTo(x+w*.1,by); ctx.fill();
  ctx.strokeStyle='rgba(90,58,28,.18)'; ctx.lineWidth=1; ctx.beginPath();
  for(let k=1;k<7;k++){ const yy=by-h*k/7, hw=w/2*(1-k/7); ctx.moveTo(x-hw,yy); ctx.lineTo(x+hw,yy); } ctx.stroke();
}
function sphinx(x,by,sc){
  ctx.save(); ctx.translate(x,by); ctx.scale(sc,sc);
  const body=mixH(C.m1,'#f2d08e',.28), dark=mixH(C.m2,'#5a3a1c',.3);
  ctx.fillStyle=body; ctx.beginPath(); ctx.moveTo(-100,0); ctx.quadraticCurveTo(-106,-30,-70,-34); ctx.quadraticCurveTo(-30,-40,0,-40); ctx.lineTo(8,-52); ctx.lineTo(8,-80);
  ctx.quadraticCurveTo(26,-94,46,-80); ctx.lineTo(47,-62); ctx.lineTo(52,-58); ctx.lineTo(46,-50); ctx.lineTo(40,-44); ctx.quadraticCurveTo(46,-28,62,-24); ctx.lineTo(100,-18); ctx.lineTo(100,0); ctx.closePath(); ctx.fill();
  ctx.fillStyle=dark; ctx.beginPath(); ctx.moveTo(8,-80); ctx.lineTo(26,-90); ctx.lineTo(37,-84); ctx.lineTo(32,-62); ctx.lineTo(22,-46); ctx.lineTo(8,-50); ctx.closePath(); ctx.fill();
  ctx.strokeStyle='rgba(90,58,28,.35)'; ctx.lineWidth=1.2; ctx.beginPath(); ctx.moveTo(14,-74); ctx.lineTo(30,-70); ctx.moveTo(14,-66); ctx.lineTo(28,-62); ctx.moveTo(14,-58); ctx.lineTo(25,-55); ctx.moveTo(52,-18); ctx.lineTo(52,0); ctx.moveTo(-30,-38); ctx.lineTo(-30,0); ctx.stroke();
  ctx.fillStyle='#3b2a1a'; ell(43,-70,1.8,1.5); ctx.fill();
  ctx.fillStyle='rgba(60,38,16,.2)'; ctx.fillRect(-100,-7,200,7);
  ctx.restore();
}
function drawLandmarks(){
  if(DS<.02) return;
  const lx=1500-(G.dist-(SEA.zd||0)+1950)*.14, by=GROUND-30;
  ctx.save(); ctx.globalAlpha=DS*.95;
  for(const [dx,w,h] of [[-200,150,100],[0,300,190],[190,220,140]]){ const x=lx+dx; if(x+w/2>-10 && x-w/2<W+10) pyramid(x,by,w,h); }
  const sx=lx+760; if(sx>-200 && sx<W+200) sphinx(sx,GROUND-44,1.5);
  ctx.restore();
}
function drawSpeedLines(){
  const k=clamp((G.speed-520)/340,0,1); if(k<=0||G.state!=='play') return;
  ctx.strokeStyle=`rgba(255,255,255,${.12*k})`; ctx.lineWidth=2;
  for(let i=0;i<9;i++){ const y=60+((i*61+G.t*40)%360), x=((i*173-G.dist*2.4)%1200+1200)%1200-120; ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x+110,y); ctx.stroke(); }
}

function text(t,x,y,size,col='#fff',al='left',w=800){ ctx.font=`${w} ${size}px ui-sans-serif,system-ui,"Segoe UI",Roboto,sans-serif`; ctx.fillStyle=col; ctx.textAlign=al; ctx.fillText(t,x,y); }
function glass(x,y,w,h,r=14){ ctx.fillStyle='rgba(8,12,28,.52)'; rr(x,y,w,h,r); ctx.fill(); ctx.strokeStyle='rgba(255,255,255,.14)'; ctx.lineWidth=1; ctx.stroke(); }

function coinIcon(x,y,r,s=1){ ctx.fillStyle=lg(x-r,y-r,x+r,y+r,[[0,'#fff3a0'],[.5,'#fbbf24'],[1,'#d97706']]); ell(x,y,r*s,r*s); ctx.fill(); ctx.strokeStyle='#b45309'; ctx.lineWidth=1.4; ctx.stroke(); }
function shieldIcon(x,y,on=true){ ctx.fillStyle=on?'#38bdf8':'rgba(255,255,255,.2)'; ctx.beginPath(); ctx.moveTo(x,y-9); ctx.lineTo(x+8,y-6); ctx.quadraticCurveTo(x+8,y+4,x,y+10); ctx.quadraticCurveTo(x-8,y+4,x-8,y-6); ctx.closePath(); ctx.fill();
  ctx.strokeStyle=on?'#e0f2fe':'rgba(255,255,255,.3)'; ctx.lineWidth=1.5; ctx.stroke(); }
function drawHUD(){
  glass(16,16,286,66);
  text('ĐIỂM',32,40,11,'#94a3b8',undefined,700); text(String(G.score).padStart(5,'0'),32,70,30);
  text('KỶ LỤC',160,40,11,'#94a3b8',undefined,700); text(String(G.best).padStart(5,'0'),160,64,17,'#5eead4');
  const pu=1+G.coinPulse*1.6; G.coinPulse=Math.max(0,G.coinPulse-DT);
  coinIcon(276,49,8,pu); text(String(G.coins),262,54,15,'#fde047','right',800);
  /* trạng thái trang bị */
  let sx=26; const sy=100;
  for(let i=0;i<SAVE.up.shield;i++){ shieldIcon(sx+i*22,sy,i<G.shield); }
  sx+=SAVE.up.shield*22+6;
  if(SAVE.up.dj){ glass(sx-8,sy-11,48,22,8); text('x2 ↑',sx+16,sy+4,11,player&&player.dj?'#64748b':'#5eead4','center',800); sx+=54; }
  if(G.revive>0){ glass(sx-8,sy-11,48,22,8); text('🧿 x1',sx+16,sy+4,11,'#c4b5fd','center',800); sx+=54; }
  if(G.boost>0){ glass(sx-8,sy-11,64,22,8); text('🚀 '+G.boost.toFixed(1)+'s',sx+24,sy+4,11,'#fb923c','center',800); }
  const sp=clamp((G.speed-380)/460,0,1);
  glass(W-216,16,200,44);
  text('TỐC ĐỘ',W-202,34,10,'#94a3b8',undefined,700);
  ctx.fillStyle='rgba(255,255,255,.14)'; rr(W-202,42,172,7,4); ctx.fill();
  ctx.fillStyle=lg(W-202,0,W-30,0,[[0,'#5eead4'],[1,'#fb7185']]); rr(W-202,42,172*Math.max(.04,sp),7,4); ctx.fill();
  glass(W-216,66,200,32,12); coinIcon(W-196,82,8); text('Ví: '+SAVE.wallet,W-180,87,14,'#fde047','left',800);
  
  if(G.pop>0){ ctx.globalAlpha=clamp(G.pop*1.5,0,1); text(String(G.milestone-100),W/2,100-(0.9-G.pop)*20,40,'#fde047','center',900); ctx.globalAlpha=1; }
}
function drawExtra(){
  const dt=(G.paused||SHOP_OPEN)?0:DT, Q=G.quests||[], TS=G.toasts||[];
  const rowH=27, qf=MOB?11.5:10.5, mins=Math.max(0,Math.floor((new Date().setHours(24,0,0,0)-Date.now())/60000));
  glass(W-216,106,200,28+Q.length*rowH,12); text('NHIỆM VỤ HÀNG NGÀY',W-204,121,9,'#94a3b8',undefined,700); text('⏳ '+Math.floor(mins/60)+'g'+String(mins%60).padStart(2,'0'),W-24,121,9,'#94a3b8','right',700);
  Q.forEach((q,i)=>{ const y=140+i*rowH;
    text((q.done?'✓ ':'')+q.label,W-204,y,qf,q.done?'#86efac':'#e2e8f0','left',700); text(q.done?'ĐÃ NHẬN':q.prog+'/'+q.goal,W-24,y,qf-1,q.done?'#86efac':'#94a3b8','right',800);
    text('Thưởng +'+q.rw+' 🪙',W-204,y+13,9,q.done?'#fde68a':'#fbbf24','left',700);
    ctx.fillStyle='rgba(255,255,255,.12)'; rr(W-108,y+6,84,3,2); ctx.fill(); ctx.fillStyle=q.done?'#86efac':'#5eead4'; rr(W-108,y+6,84*clamp(q.prog/q.goal,0,1),3,2); ctx.fill(); });
  if(G.state==='play' && SEA.rem<900 && SEA.rem>0 && G.dist>1){ const nz=SEA.nz, nm=nz===4?'🐸 VÙNG ĐẦM LẦY':SEASONS[nz].icon+' '+SEASONS[nz].name;
    ctx.globalAlpha=.65+.35*Math.abs(Math.sin(performance.now()/180)); glass(W/2-160,116,320,26,12); text('⚠ Sắp tới '+nm+' · còn '+Math.ceil(SEA.rem/M_PX)+' m',W/2,134,12,'#fde047','center',800); ctx.globalAlpha=1; }
  if(G.state==='play' && G.combo>=2 && G.comboT>0){ text('COMBO x'+G.combo,W/2,172,18+Math.min(G.combo,10),'#fb923c','center',900);
    ctx.fillStyle='rgba(255,255,255,.2)'; rr(W/2-40,178,80,3,2); ctx.fill(); ctx.fillStyle='#fb923c'; rr(W/2-40,178,80*G.comboT/1.6,3,2); ctx.fill(); }
  if(cub&&!cub.dead&&G.state==='play'){ glass(W-216,250,200,26,12); text('🦊 Cáo con · tha quà cấp '+(SAVE.up.cubgold|0),W-116,267,12,'#fde68a','center',800); }
  if(G.big){ G.big.life-=dt; if(G.big.life<=0) G.big=null; else { ctx.save(); ctx.shadowColor='rgba(0,0,0,.65)'; ctx.shadowBlur=10; ctx.globalAlpha=clamp(G.big.life*1.5,0,1); text(G.big.t,W/2,236,30,G.big.col,'center',900); ctx.restore(); } }
  for(let i=TS.length-1;i>=0;i--){ TS[i].life-=dt; if(TS[i].life<=0) TS.splice(i,1); }
  TS.slice(-3).forEach((q,i)=>{ const y=H-64-i*34; ctx.globalAlpha=clamp(q.life*2,0,1); glass(W/2-190,y-20,380,28,12); text(q.t,W/2,y-2,13,q.col,'center',800); ctx.globalAlpha=1; }); }
function overlayText(){
  const veil=()=>{ ctx.fillStyle='rgba(3,5,14,.55)'; ctx.fillRect(0,0,W,H); };
  if(G.state==='play' && G.paused){ veil(); text('TẠM DỪNG',W/2,H/2,42,'#fff','center',900); text(MOB?'Chạm màn hình để tiếp tục':'Nhấn P để tiếp tục',W/2,H/2+36,16,'#cbd5e1','center',600); }
  else if(G.state==='ready'){
    glass(W/2-260,110,520,124,18);
    text('NHẤN SPACE HOẶC CHẠM ĐỂ BẮT ĐẦU',W/2,160,26,'#fff','center',900);
    text('↑ / Space nhảy (giữ để cao hơn)  ·  ↓ cúi',W/2,192,15,'#cbd5e1','center',600);
    text('Nhặt xu vàng, mua trang bị ở cửa hàng (B)',W/2,216,13,'#fde047','center',700);
  }
  else if(G.state==='dead'){ veil();
    text(G.won?'HOÀN THÀNH!':'GAME OVER',W/2,196,52,G.won?'#86efac':'#fb7185','center',900);
    text(`${G.score} điểm${G.score>=G.best&&G.score>0?'  ·  KỶ LỤC MỚI!':''}`,W/2,240,22,'#fff','center',800);
    text(`${G.coins} xu đã nhặt  ·  ${SEASONS[SEA.dom].icon} ${SEASONS[SEA.dom].name}`,W/2,268,15,'#fde047','center',700);
    if(G.knowledgeHint) text(G.knowledgeHint,W/2,334,13,'#5eead4','center',700);
    text('Nhấn SPACE / R hoặc chạm để chơi lại',W/2,308,16,'#cbd5e1','center',600); }
}

/* ---------- cửa hàng ---------- */
let SHOP_OPEN=false, shopTab='skin', hoverKey=null;
function openShop(){ sfx('tab'); SHOP_OPEN=true; $('shop').classList.remove('hidden'); renderShop(); }
function closeShop(){ if(SHOP_OPEN&&G.state==='play') G.invuln=Math.max(G.invuln||0,1.2); SHOP_OPEN=false; $('shop').classList.add('hidden'); hoverKey=null; saveGame(); document.activeElement?.blur?.(); }
function cardHTML(cat,it){
  if(cat.id==='charm'){ const key='charm:'+it.id, n=SAVE.stock[it.id];
    return `<div class='card' data-key='${key}'><canvas class='cardcv' width='300' height='190' data-key='${key}'></canvas><div class='nm'>${it.n}</div><div class='ds'>${it.d}</div><div class='lv'>Đang có: ${n}/3</div>`+(n>=3?`<button class='buy done' disabled>Đã đủ 3</button>`:`<button class='buy ${SAVE.wallet>=it.p?'':'poor'}' data-act='${key}'>Mua · 🪙 ${it.p}</button>`)+`</div>`; }
  const key=cat.id+':'+it.id, cv=`<canvas class="cardcv" width="300" height="190" data-key="${key}"></canvas>`;
  if(cat.id==='pu'){
    return `<div class="card" data-key="${key}">${cv}<div class="nm">${it.n}</div><div class="ds">${it.d}</div><div class="tag">⏱ ${PD(it.id)} giây${SAVE.up['d'+it.id]?` (+${2*SAVE.up['d'+it.id]}s nâng cấp)`:''}</div><div class="note">Nhặt ngẫu nhiên khi đang chạy · không mua được bằng xu</div></div>`;
  }
  if(cat.id==='up'){
    const lv=SAVE.up[it.id], max=it.prices.length, price=it.prices[lv];
    return `<div class="card" data-key="${key}">${cv}<div class="nm">${it.n}</div><div class="ds">${it.d}</div><div class="lv">${'●'.repeat(lv)}${'○'.repeat(max-lv)}</div>`+
      (lv>=max?'<button class="buy done" disabled>Tối đa</button>':`<button class="buy ${SAVE.wallet>=price?'':'poor'}" data-act="${key}">Nâng cấp · 🪙 ${price}</button>`)+`</div>`;
  }
  const own=isOwned(cat.id,it), eqd=SAVE.eq[cat.id]===it.id;
  const unq = eqd && SAVE.eq[cat.id]!==DEF_EQ[cat.id];            // đang mặc món không phải mặc định → có nút Gỡ
  const btn = eqd ? '<button class="buy done" disabled>Đang dùng</button>'+(unq?`<button class="buy rm" data-unequip="${cat.id}" type="button">Gỡ ✕</button>`:'')
    : own ? `<button class="buy own" data-act="${key}">Trang bị</button>`
    : `<button class="buy ${SAVE.wallet>=it.p?'':'poor'}" data-act="${key}">Mua · 🪙 ${it.p}</button>`;
  return `<div class="card ${eqd?'eq':''}" data-key="${key}">${cv}<div class="nm">${it.n}</div><div class="ds">${it.d||'&nbsp;'}</div>${btn}</div>`;
}
const DEF_EQ={skin:'orange',hat:'none',cape:'none',trail:'none',frame:'none',cub:'none'};   // trạng thái mặc định của từng mục trang trí
let hoverMute=null;
function shopUnequip(cid){
  if(!(cid in DEF_EQ) || SAVE.eq[cid]===DEF_EQ[cid]) return;
  SAVE.eq[cid]=DEF_EQ[cid];                                         // về mặc định (bộ lông → Cáo Lửa, còn lại → không dùng); món đã mua vẫn giữ
  hoverKey=null; hoverMute=cid+':';                                 // xem thử ngay trạng thái đã gỡ, không bị món đang rê chuột đè lên
  sfx('equip'); saveGame(); renderShop();
}
function renderShop(){
  $('shopWallet').textContent='🪙 '+SAVE.wallet;
  $('tabs').innerHTML=CATS.map(c=>`<button class="tab ${c.id===shopTab?'on':''}" data-tab="${c.id}">${c.icon} ${c.name}</button>`).join('');
  const cat=CATS.find(c=>c.id===shopTab);
  $('grid').innerHTML=cat.items.map(it=>cardHTML(cat,it)).join('');
}
function shopAct(key){
  if(key.startsWith('pu:')) return;
  const [cid,iid]=key.split(':'); const cat=CATS.find(c=>c.id===cid), it=cat.items.find(i=>i.id===iid);
  let ok=false, eqOnly=false;
  if(cid==='charm'){ if(SAVE.stock[iid]<3 && SAVE.wallet>=it.p){ SAVE.wallet-=it.p; SAVE.stock[iid]++; ok=true; } }
  else if(cid==='up'){ const price=it.prices[SAVE.up[iid]]; if(price!==undefined && SAVE.wallet>=price){ SAVE.wallet-=price; SAVE.up[iid]++; ok=true; } }
  else if(isOwned(cid,it)){ SAVE.eq[cid]=iid; ok=true; eqOnly=true; }
  else if(SAVE.wallet>=it.p){ SAVE.wallet-=it.p; SAVE.owned[key]=1; SAVE.eq[cid]=iid; ok=true; }
  if(ok){ sfx(eqOnly?'equip':'buy'); saveGame(); }
  else { beep(160,.2,'sawtooth',.05,-60); const w=$('shopWallet'); w.classList.remove('shake'); void w.offsetWidth; w.classList.add('shake'); }
  renderShop();
}
$('grid').addEventListener('pointerdown',(e)=>{ if(e.pointerType==='mouse') return; const c=e.target.closest('.card'); if(c&&!e.target.closest('button')){ hoverMute=null; hoverKey=c.dataset.key; } });   // cảm ứng: chạm thẻ = xem thử
$('tabs').addEventListener('click',(e)=>{ const b=e.target.closest('[data-tab]'); if(b){ shopTab=b.dataset.tab; hoverKey=null; hoverMute=null; sfx('tab'); renderShop(); } });
$('grid').addEventListener('click',(e)=>{ const u=e.target.closest('[data-unequip]'); if(u){ shopUnequip(u.dataset.unequip); return; } const b=e.target.closest('[data-act]'); if(b){ shopAct(b.dataset.act); b.blur?.(); } });
$('grid').addEventListener('mouseover',(e)=>{ const c=e.target.closest('.card'); const k=c?c.dataset.key:null; if(hoverMute&&k&&k.startsWith(hoverMute)){ hoverKey=null; return; } hoverMute=null; if(c&&k!==hoverKey) sfx('hover'); hoverKey=k; });
$('grid').addEventListener('mouseleave',()=>{ hoverKey=null; hoverMute=null; });
$('shopClose').onclick=closeShop; $('btnShop').onclick=()=>{ openShop(); }; $('btnShop2').onclick=()=>{ openShop(); };
const CARDSIM=new Map();
function animPose(t,spd=9,flat=false){
  const ph=t%2.4, b={x:-19,y:0,gy:0,vy:0,ground:true,duck:false,duckK:0,run:t*spd,landT:0,force:true,t,alpha:1};
  if(!flat && ph>=1.6){ const u=(ph-1.6)/.8; b.y=-Math.sin(u*Math.PI)*36; b.ground=false; b.force=false; b.vy=-Math.cos(u*Math.PI)*600; }
  return b;
}
function drawCardAnim(c,key){
  const [cat,id]=key.split(':'), main=ctx, w=c.width, h=c.height, t=performance.now()/1000, gy=h*.8, fx=w*.36;
  ctx=c.getContext('2d'); ctx.setTransform(1,0,0,1,0,0);
  try{
    ctx.fillStyle=lg(0,0,0,h,[[0,'#1b2a5e'],[.7,'#5f4b9a'],[1,'#e89a6d']]); ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#3f3560'; ctx.fillRect(0,gy,w,h-gy); ctx.fillStyle='#7ed957'; ctx.fillRect(0,gy,w,5);
    const fox=(pose,L,sc=1.5,x=fx)=>{ ctx.save(); ctx.translate(x,gy); ctx.scale(sc,sc); drawFox(pose,L); ctx.restore(); };
    const none={hat:'none',cape:'none',trail:'none'};
    if(cat==='skin') fox(animPose(t),look({...none,skin:id}));
    else if(cat==='hat') fox(animPose(t),look({...none,hat:id}));
    else if(cat==='cape') fox(animPose(t),look({...none,cape:id}));
    else if(cat==='trail'){
      let sim=CARDSIM.get(key); if(!sim){ sim={parts:[],acc:0,last:t}; CARDSIM.set(key,sim); }
      const dt=Math.min(.05,t-sim.last); sim.last=t; sim.acc+=dt;
      while(sim.acc>.035){ sim.acc-=.035; const x=fx-34, y=gy-48+rand(-5,5);
        if(id==='sparkle') sim.parts.push({x,y,vx:-170+rand(-30,30),vy:rand(-50,50),life:.7,max:.7,col:Math.random()<.5?'#fde047':'#ffffff',r:rand(1.5,3.5),g:0});
        else if(id==='flame') sim.parts.push({x:x-6,y:y+8,vx:-150+rand(-30,10),vy:rand(-90,-20),life:.45,max:.45,col:['#fb923c','#ef4444','#fde047'][Math.floor(rand(0,3))],r:rand(3,7),g:-120});
        else if(id==='leaf') sim.parts.push({x,y,vx:-130+rand(-30,30),vy:rand(-30,30),life:.9,max:.9,col:['#86efac','#fbbf24','#fb923c'][Math.floor(rand(0,3))],r:rand(2.5,4.5),g:90});
        else if(id==='bubble') sim.parts.push({x,y,vx:-100+rand(-20,20),vy:rand(-70,-20),life:.9,max:.9,col:'#bae6fd',r:rand(2.5,6),g:-60});
        else if(id==='galaxy') sim.parts.push({x,y:y+rand(-8,8),vx:-140+rand(-30,10),vy:rand(-30,30),life:.8,max:.8,col:['#a78bfa','#60a5fa','#f0abfc','#fff'][Math.floor(rand(0,4))],r:rand(1.2,3),g:0});
        else if(id==='rainbow') for(let k=0;k<5;k++) sim.parts.push({x,y:gy-76+k*7,vx:-230,vy:0,life:.55,max:.55,col:`hsl(${k*55},95%,60%)`,r:3.6,g:0}); }
      for(const q of sim.parts){ q.life-=dt; q.vy+=q.g*dt; q.x+=q.vx*dt; q.y+=q.vy*dt; ctx.globalAlpha=clamp(q.life/q.max,0,1); ctx.fillStyle=q.col; ell(q.x,q.y,q.r,q.r); ctx.fill(); }
      ctx.globalAlpha=1; sim.parts=sim.parts.filter(q=>q.life>0);
      fox(animPose(t,9,true),look({...none}));
    }
    else if(cat==='up' && id==='shield'){
      const u=(t%3)/3, bx=fx+2, by=gy-50, r=64+Math.sin(t*4)*2;
      fox(animPose(t,9,true),look({...none}));
      ctx.fillStyle=rg(bx,by,r*.5,r,[[0,'rgba(125,211,252,.03)'],[1,'rgba(125,211,252,.35)']]); ell(bx,by,r,r); ctx.fill(); ctx.strokeStyle='rgba(186,230,253,.85)'; ctx.lineWidth=2; ctx.stroke();
      if(u<.62){ const rx=lerp(w+20,bx+r*.8,u/.62); ctx.fillStyle='#8b94a6'; ell(rx,gy-14,16,14); ctx.fill(); }
      else { const k=(u-.62)/.38; ctx.strokeStyle=`rgba(186,230,253,${1-k})`; ctx.lineWidth=3; ell(bx+r*.8,gy-30,10+k*40,10+k*40); ctx.stroke();
        for(let i=0;i<8;i++){ const a=i*.785+.3; ctx.fillStyle=`rgba(125,211,252,${1-k})`; ell(bx+r*.8+Math.cos(a)*k*60,gy-30+Math.sin(a)*k*60,3,3); ctx.fill(); } }
    }
    else if(cat==='up' && id==='magnet'){
      fox(animPose(t,9,true),look({...none})); puIcon('magnet',fx+6,gy-142,1.3,t);
      for(let i=0;i<6;i++){ const uu=(t*.55+i/6)%1, ang=i*1.05+.4, d=lerp(120,14,uu*uu); ctx.globalAlpha=clamp((1-uu)*2.2,0,1); coinIcon(fx+6+Math.cos(ang)*d*1.25,gy-46+Math.sin(ang)*d*.7,6); }
      ctx.globalAlpha=1;
    }
    else if(cat==='up' && id==='dj'){
      const ph=(t%3)/3; let y=0, vy=0, air=false;
      if(ph>=.2&&ph<.5){ const u=(ph-.2)/.3; y=-50*Math.sin(u*Math.PI/2); vy=-400; air=true; }
      else if(ph>=.5&&ph<.75){ const u=(ph-.5)/.25; y=-50-45*Math.sin(u*Math.PI/2); vy=-400; air=true; }
      else if(ph>=.75&&ph<.95){ const u=(ph-.75)/.2; y=-95*(1-u*u); vy=400; air=true; }
      fox({x:-19,y,gy:0,vy,ground:!air,duck:false,duckK:0,run:t*9,landT:0,force:!air,t,alpha:1},look({...none}));
      if(ph>=.5&&ph<.72){ const k=(ph-.5)/.22; ctx.strokeStyle=`rgba(186,230,253,${1-k})`; ctx.lineWidth=3; ell(fx,gy-75,12+k*44,(12+k*44)*.35); ctx.stroke(); }
    }
    else if(cat==='charm' && id==='revive'){
      const u=(t%3.4)/3.4, bx=fx+2, by=gy-50, hit=u>=.45&&u<.7, k=(u-.45)/.25;
      if(u<.45){ ctx.fillStyle='#8b94a6'; ell(lerp(w+20,fx+30,u/.45),gy-14,16,14); ctx.fill(); }
      if(!hit || Math.floor(t*14)%2) fox(animPose(t,9,true),look({...none}));
      if(hit){ ctx.strokeStyle=`rgba(196,181,253,${1-k})`; ctx.lineWidth=3; ell(bx,by,20+k*70,20+k*70); ctx.stroke(); ctx.fillStyle=`rgba(196,181,253,${.35*(1-k)})`; ctx.fill();
        for(let i=0;i<8;i++){ const a=i*.785; ctx.fillStyle=`rgba(253,224,71,${1-k})`; ell(bx+Math.cos(a)*k*70,by+Math.sin(a)*k*70,3,3); ctx.fill(); }
        text('HỒI SINH!',bx,gy-120-k*18,15,'#c4b5fd','center',900); }
    }
    else if(cat==='charm' && id==='boost'){
      fox(animPose(t,14,true),look({...none})); ctx.strokeStyle='rgba(255,255,255,.5)'; ctx.lineWidth=2;
      for(let i=0;i<7;i++){ const x=((i*61-t*500)%w+w)%w, y=20+(i*29)%110; ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x+40,y); ctx.stroke(); }
      ctx.fillStyle=rg(fx,gy-50,10,70,[[0,'rgba(251,146,60,.45)'],[1,'rgba(251,146,60,0)']]); ctx.fillRect(fx-70,gy-120,140,140);
      const u=(t%2.2)/2.2;
      if(u<.72){ ctx.fillStyle='#8b94a6'; ell(lerp(w+20,fx+36,u/.72),gy-14,16,14); ctx.fill(); }
      else { const k=(u-.72)/.28; for(let i=0;i<7;i++){ const a=-1.2+i*.4; ctx.fillStyle=`rgba(180,186,200,${1-k})`; ell(fx+36+Math.cos(a)*k*60,gy-20+Math.sin(a)*k*60,3.5,3.5); ctx.fill(); } }
    }
    else if(cat==='cub'){ const m=CUBMAP[id]; fox(animPose(t,11,true),look({...none,...(m?{[m[0]]:m[1]}:{})}),1.1,fx+10); }
    else if(cat==='frame'){ fox(animPose(t,9,true),look({...none})); drawFrame(id,w,h,t); }
    else if(cat==='up'||cat==='charm'){ fox(animPose(t,9,true),look({...none}));
      if(id==='purse'||id==='gold'){ for(let i=0;i<3;i++){ const u=(t*.5+i/3)%1; coinIcon(lerp(w*.7,fx+14,u),gy-40-Math.sin(u*3.1)*14,7); } text(id==='gold'?'x2 XU':'+XU',w*.7,40,16,'#fde047','center',900); }
      else if(id==='cubgold'){ for(let i=0;i<1;i++){ ctx.save(); ctx.translate(fx-52-i*34,gy); ctx.scale(.45,.45); drawFox({x:-19,y:-Math.abs(Math.sin(t*5+i))*24,gy:0,vy:0,ground:true,duck:false,duckK:0,run:t*11+i,landT:0,force:true,t,alpha:1},look({...none})); ctx.restore(); }
        for(let i=0;i<3;i++){ const u=(t*.5+i/3)%1; coinIcon(lerp(w*.8,fx-60,u),gy-32-Math.sin(u*3.1)*22,7); } text('THA VÀNG',w*.74,40,14,'#fde047','center',900); }
      else { puIcon(id.slice(1),w*.7,70,1.8,t); text('+2 giây / cấp',w*.7,120,13,'#fff','center',800); } }
    else if(cat==='pu'){
      const d=PUS[id], ox=w*.8, oy=h*.34, k=1-((t%4)/4);
      fox(animPose(t,id==='slow'?4.5:9,true),look({...none}));
      if(id==='shield'){ const bx=fx+2, by=gy-50, r=66+Math.sin(t*4)*2; ctx.fillStyle=rg(bx,by,r*.5,r,[[0,'rgba(253,224,71,.04)'],[1,'rgba(253,224,71,.38)']]); ell(bx,by,r,r); ctx.fill(); ctx.strokeStyle='rgba(255,240,150,.9)'; ctx.lineWidth=3; ctx.stroke();
        ctx.strokeStyle='rgba(255,255,255,.7)'; ctx.beginPath(); ctx.arc(bx,by,r-6,Math.PI*1.1+t*2.5,Math.PI*1.4+t*2.5); ctx.stroke(); }
      else if(id==='magnet'){ for(let j=0;j<3;j++){ const u=((t*1.1+j/3)%1), r2=24+u*90; ctx.strokeStyle=`rgba(249,115,22,${(1-u)*.6})`; ctx.lineWidth=3; ell(fx,gy-48,r2,r2*.8); ctx.stroke(); }
        for(let i=0;i<5;i++){ const uu=(t*.6+i/5)%1, ang=i*1.3+.2, dd=lerp(110,14,uu*uu); ctx.globalAlpha=clamp((1-uu)*2.2,0,1); coinIcon(fx+Math.cos(ang)*dd*1.2,gy-48+Math.sin(ang)*dd*.7,6); } ctx.globalAlpha=1; }
      else if(id==='x2'){ for(let i=0;i<3;i++){ const uu=(t*.5+i/3)%1, x=lerp(w*.66,fx+14,uu), y=gy-42-Math.sin(uu*3.1)*10; coinIcon(x,y,7);
          if(uu>.88){ const kk=(uu-.88)/.12; ctx.globalAlpha=1-kk; text('+20',fx+14,gy-110-kk*22,15,'#fb923c','center',900); ctx.globalAlpha=1; } } }
      else { ctx.fillStyle='rgba(120,150,255,.16)'; ctx.fillRect(0,0,w,h); ctx.strokeStyle='rgba(200,215,255,.45)'; ctx.lineWidth=2;
        for(let i=0;i<6;i++){ const x=((i*53-t*30)%w+w)%w, y=30+(i*37)%90; ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x+22,y); ctx.stroke(); } }
      drawPickup({type:id,x:ox,y:oy,ph:0});
      ctx.fillStyle='rgba(255,255,255,.18)'; rr(ox-34,oy+38,68,6,3); ctx.fill(); ctx.fillStyle=d.col; rr(ox-34,oy+38,Math.max(3,68*k),6,3); ctx.fill();
      text(Math.ceil(k*PD(id))+' giây',ox,oy+62,12,'#fff','center',800);
    }
  } finally { ctx=main; }
}
function previewLook(){
  if(hoverKey){ const [c,i]=hoverKey.split(':'); if(c==='cub'){ const m=CUBMAP[i]; return m?look({[m[0]]:m[1]}):look(); }
    if(c!=='up'&&c!=='pu'&&c!=='charm') return look({[c]:i}); }
  return look();
}
function drawShopPreview(){
  const c=$('shopCv'), main=ctx; ctx=c.getContext('2d'); ctx.setTransform(1,0,0,1,0,0);
  const w=c.width,h=c.height, t=performance.now()/1000;
  ctx.fillStyle=lg(0,0,0,h,[[0,'#1b2a5e'],[.6,'#6a4fa0'],[1,'#f0a36b']]); ctx.fillRect(0,0,w,h);
  ctx.fillStyle=rg(w/2,h*.55,10,h*.6,[[0,'rgba(255,255,255,.3)'],[1,'rgba(255,255,255,0)']]); ctx.fillRect(0,0,w,h);
  ctx.fillStyle='#4b3a6e'; ctx.fillRect(0,h*.82,w,h*.18); ctx.fillStyle='#7ed957'; ctx.fillRect(0,h*.82,w,9);
  ctx.save(); ctx.translate(w/2,h*.82); ctx.scale(4.2,4.2);
  drawFox({x:-19,y:0,gy:0,vy:0,ground:true,duck:false,duckK:0,run:t*9,landT:0,force:true,t,alpha:1},previewLook());
  ctx.restore(); drawFrame(hoverKey&&hoverKey.startsWith('frame:')?hoverKey.split(':')[1]:SAVE.eq.frame,w,h,t); ctx=main;
}

/* ==========================================================================
 * MAIN LOOP
 * ========================================================================== */
let last=performance.now();
function frame(now){
  requestAnimationFrame(frame);
  const rawDt=(now-last)/1000, dt=Math.min(.05,rawDt); last=now; DT=dt;
  /* máy yếu: trung bình >24ms/khung trong ~60 khung → hạ độ phân giải trước, hết đường hạ thì bỏ bớt hiệu ứng (QL). Không tự tăng lại. */
  if(!G.paused&&!SHOP_OPEN&&G.state==='play'&&rawDt<.25&&(++_fn,_fa+=rawDt)&&_fn>=60){ const avg=_fa/_fn; _fa=0; _fn=0;
    if(avg>.024){ if(_lastQ>.8){ DPR_CAP=Math.max(.75,_lastQ-.25); fit(); } else if(QL<3){ QL++; PERF=Math.max(.25,PERF*.7); } } }
  const dtf=(G.paused||SHOP_OPEN)?0:dt;
  pollInput();
  if(MOB && innerHeight>innerWidth && G.state==='play' && !G.paused) G.paused=true;   // xoay dọc → tự tạm dừng
  if(SHOP_OPEN){ IN.press=false; IN.pressN=0; }

  if(!SHOP_OPEN){
    if(G.state==='ready'){ if(IN.press) reset(); }
    else if(G.state==='dead'){ if(IN.press && performance.now()-G.deadAt>700) reset(); }
    else if(G.state==='play' && !G.paused) update(dt*(G.fx.slow>0?.55:1),dt);
  }

  ctx.setTransform(ctx._dpr,0,0,ctx._dpr,0,0);
  updatePalette(); updateWeather(dtf); updateSand(dtf); updateAmb(dt); $('btnPause').textContent=G.paused?'▶':'⏸'; $('btnMute').textContent=G.muted?'🔇':'🔊';
  try{
  ctx.save();
  if(G.shake>0){ G.shake=Math.max(0,G.shake-dt); ctx.translate(rand(-1,1)*G.shake*22,rand(-1,1)*G.shake*22); }
  drawSky(); if(QL<3){ drawShooting(dtf); drawRainbow(); drawBirds(); drawIslands(); } drawMountains(); drawGround(); if(QL<3) drawDecor(); drawSwamp(); if(QL<1) drawDayLife(); if(QL<1) drawFireflies(); drawRainTint();
  drawObstacles(); drawEgg(); drawCubs();
  player.dead=G.state==='dead'&&!G.won; if(G.state!=='play') player.alpha=1;
  if(player.drown!==undefined) drownStep(dt); if(player.tumble!==undefined) tumbleStep(dt);
  pop(); if(player.drown!==undefined){ ctx.beginPath(); ctx.rect(0,0,W,GROUND+6); ctx.clip(); } drawFox(player,look()); ctx.restore(); drawBubble(); drawParticles(G.paused||SHOP_OPEN?0:dt); drawSeasonFX(G.paused||SHOP_OPEN?0:dt); drawDizzy(); drawSpeedLines(); if(QL<1) drawForeground(); drawRain(dtf); drawSand(G.paused||SHOP_OPEN?0:dt);
  ctx.restore();
  ctx.fillStyle=(_vig||=rg(W/2,H/2,H*.35,H*.95,[[0,'rgba(0,0,20,0)'],[1,'rgba(0,0,20,.42)']])); ctx.fillRect(0,0,W,H);   // vignette
  if(G.fx.slow>0){ ctx.fillStyle=`rgba(120,150,255,${.1+.04*Math.sin(now/200)})`; ctx.fillRect(0,0,W,H); }
  if(G.state!=='menu'){ drawHUD(); drawSeasonHUD(); drawFxBars(); drawExtra(); overlayText(); }
  drawFrame(SAVE.eq.frame,W,H,now/1000);
  } catch(err){   // một hiệu ứng vẽ lỗi (WebView cũ…) không được làm đứng cả khung hình: dọn trạng thái canvas, lần lỗi lặp lại thì chuyển chế độ tối giản
    try{ ctx.setTransform(1,0,0,1,0,0); ctx.globalAlpha=1; ctx.shadowBlur=0; ctx.setLineDash([]); }catch(e2){}
    if(!G._drawErr) console.error('Fox Runner vẽ lỗi:',err); G._drawErr=(G._drawErr||0)+1; if(G._drawErr>20&&QL<3){ QL=3; PERF=Math.min(PERF,.4); }
  }

  if(SHOP_OPEN){ drawShopPreview(); $('shopWallet').textContent='🪙 '+SAVE.wallet;
    /* thẻ vật phẩm trong cửa hàng: chỉ vẽ thẻ đang nhìn thấy, điện thoại ~20 khung/giây (trước đây vẽ TẤT CẢ thẻ mỗi khung → rất nặng) */
    G._cf=(G._cf||0)+1; if(!MOB||G._cf%3===0){ const gr=$('grid').getBoundingClientRect(); document.querySelectorAll('.cardcv').forEach(c=>{ const r=c.getBoundingClientRect(); if(r.bottom>gr.top-20&&r.top<gr.bottom+20&&r.right>0&&r.left<innerWidth) drawCardAnim(c,c.dataset.key); }); } }
  $('btnShop').classList.toggle('hidden', SHOP_OPEN || !(G.state==='ready'||G.state==='dead'));
}

/* ---------- nút điều khiển + bảng xếp hạng ---------- */
const tap=(id,fn)=>$(id).addEventListener('click',(e)=>{ fn(); beep(620,.05,'triangle',.04); e.currentTarget.blur(); });
tap('btnPause',()=>{ if(G.state==='play') togglePause(); });
tap('btnMute',()=>{ G.muted=!G.muted; });
const goFull=async()=>{ try{ if(!document.fullscreenElement) await document.documentElement.requestFullscreen?.(); await screen.orientation?.lock?.('landscape'); }catch{} };
tap('btnFs',()=>{ if(document.fullscreenElement) document.exitFullscreen?.(); else goFull(); });
if(!document.documentElement.requestFullscreen) $('btnFs').classList.add('hidden');
tap('btnLb',()=>{ if(G.state==='play'&&!G.paused) togglePause(); renderLB(); $('lb').classList.remove('hidden'); });
tap('lbClose',()=>$('lb').classList.add('hidden'));
function renderStats(){ const rows=[['🎮 Số ván đã chơi',ST.games],['🪙 Tổng xu đã nhặt',ST.coins],['🏆 Điểm cao nhất',G.best],['📏 Quãng đường xa nhất',(ST.dist|0)+' m'],['🎯 Nhiệm vụ hoàn thành',ST.quests],['🤸 Cú lộn trên không',ST.flips]];
  $('stList').innerHTML=rows.map(([a,b])=>`<li><span>${a}</span><b>${b}</b></li>`).join(''); }
tap('btnSt',()=>{ if(G.state==='play'&&!G.paused) togglePause(); renderStats(); $('st').classList.remove('hidden'); });
tap('stClose',()=>$('st').classList.add('hidden'));
const unlock=()=>{ AC ||= createAudioContext(); if(AC.state==='suspended') AC.resume(); };
addEventListener('pointerdown',unlock); addEventListener('keydown',unlock);
// Leaderboard adapter: no host-specific globals. TKBC/Firebase can be injected through window.FoxRunnerAdapters.
let DB=null, ME=null, LB=[];
function renderLB(){ const ul=$('lbList'); ul.textContent='';
  if(!DB){ const li=document.createElement('li'); li.textContent='Điểm cao nhất của bạn: '+G.best; ul.appendChild(li); $('lbNote').textContent='Bảng xếp hạng trực tuyến chưa được cấu hình.'; return; }
  $('lbNote').textContent=LB.length?'':'Chưa có ai ghi điểm. Hãy là người đầu tiên!';
  LB.forEach((r,i)=>{ const li=document.createElement('li'); if(r.id===ME) li.className='me';
    for(const [c,t] of [['rk',['🥇','🥈','🥉'][i]||String(i+1)],['nm2',(r.name||'Ẩn danh')+(r.id===ME?' (bạn)':'')],['sc',String(r.score)]]){ const s=document.createElement('span'); s.className=c; s.textContent=t; li.appendChild(s); }
    ul.appendChild(li); }); }
function submitScore(){ if(DB&&ME&&G.score>0) Promise.resolve(DB.submitScore({uid:ME,score:G.score})).catch(()=>{}); }
(async()=>{ try{ const adapter=await tkbcBridge.leaderboardAdapter(1500) || (window.FoxRunnerAdapters&&window.FoxRunnerAdapters.leaderboard); if(!adapter) return; DB=adapter; ME=await adapter.getCurrentUserId(); if(!ME) { DB=null; return; } const stop=adapter.subscribeTopScores(rows=>{ LB=Array.isArray(rows)?rows.slice(0,10):[]; renderLB(); }); window.addEventListener('pagehide',()=>{ try{ if(typeof stop==='function') stop(); }catch{} },{once:true}); }catch{ DB=null; } })();

/* ---------- khởi động ---------- */
function begin(){ $('overlay').classList.add('hidden'); reset(); G.state='ready'; }
$('btnPlay').onclick = ()=>{ AC ||= createAudioContext(); if(MOB) goFull(); begin(); };
reset(); G.state='menu'; requestAnimationFrame(frame);
