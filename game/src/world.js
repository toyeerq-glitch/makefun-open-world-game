'use strict';

// World data and save format. All coordinates below use the native art pixels.
const $ = id => document.getElementById(id);
const data = JSON.parse($('data').textContent);
const sprites = JSON.parse($('atlas').textContent);
const {width: W, height: H, cell: G, objects, piers, lights, fx, sparks} = data;
const cols = W / G, rows = H / G, size = cols * rows;
const walk = 1, road = 2, water = 4;
const TAU = Math.PI * 2;
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const round = Math.round;
const hypot = Math.hypot;
const distance = (a, b) => hypot(a.x - b.x, a.y - b.y);
const point = (x, y) => ({x, y});
const cell = (x, y) => Math.floor(y / G) * cols + Math.floor(x / G);
const within = (x, y) => x >= 0 && x < W && y >= 0 && y < H;
const center = i => point((i % cols + .5) * G, (Math.floor(i / cols) + .5) * G);
const tiles = new Uint8Array(size);
{
  const packed = atob(data.grid);
  let at = 0;
  for (let i = 0; i < packed.length; i += 2) {
    const end = at + packed.charCodeAt(i);
    tiles.fill(packed.charCodeAt(i + 1), at, end);
    at = end;
  }
  if (at !== size) throw new Error('The landscape is incomplete.');
}
const allowed = (x, y, mode) => within(x, y) && !!(tiles[cell(x,y)] & mode);
const placeNames = [
  ['Willow Inn', '柳渡客栈'], ['Bell Shrine', '鸣钟祠'], ['Sunwind Mill', '金风磨坊'],
  ['Moonwatch', '望月灯塔'], ['Lotus Quay', '莲花渡'], ['Pine Temple', '松间古寺'], ['Orchard Fair', '果园集市']
];
const sites = data.places.map(([art, bx, by, x, y], id) => ({kind:'site', art, bx, by, x, y, id}));
const docks = piers.map(([x,y,dx,dy,len,bx,by], id) => ({
  kind:'dock', id, x:x+dx*(len-7), y:y+dy*(len-7), baseX:x, baseY:y, bx, by
}));
const fireflies = sparks.map(([x,y],id) => ({kind:'spark',id,x,y}));
const people = objects.filter(([k]) => ['keeper00','sage00','trader00'].includes(k))
  .map(([art,x,y],id) => ({kind:'npc',id,art,x,y}));
const idleStag = {kind:'stag',x:916,y:854,id:0};
const skyLights = [1,2,3,4,5];
const SAVE_KEY = 'lantern-vale.local.v1';
const defaultState = () => ({
  x:data.start[0], y:data.start[1], direction:0, side:1, vehicle:'foot',
  flags:0, captured:0, visited:1, track:1, complete:false, rewarded:false,
  minutes:16*60+12, day:1, lang:'en', zoom:1,
  still:window.matchMedia('(prefers-reduced-motion: reduce)').matches
});
function loadSave() {
  const s = defaultState();
  try {
    const old = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (!old || typeof old !== 'object') return s;
    for (const k of ['flags','captured','visited','day','minutes','track','direction','side','zoom']) {
      if (Number.isFinite(old[k])) s[k]=old[k];
    }
    s.flags &= 31;
    s.captured &= (1 << sparks.length)-1;
    s.visited = (s.visited|1) & 127;
    s.complete = s.flags===31 && old.complete===true;
    s.rewarded = s.captured===4095 && old.rewarded===true;
    s.lang = old.lang==='zh' ? 'zh' : 'en';
    s.still = typeof old.still==='boolean' ? old.still : s.still;
    s.day = clamp(Math.trunc(s.day),1,9999);
    s.minutes=clamp(s.minutes,0,1439.99);
    s.side = s.side===3 ? 3 : 1;
    s.direction=clamp(round(s.direction),0,3);
    s.zoom=clamp(s.zoom,.8,1.6);
    if (['foot','stag','boat'].includes(old.vehicle) && Number.isFinite(old.x) && Number.isFinite(old.y)
        && allowed(old.x,old.y,old.vehicle==='boat' ? water : walk)) {
      s.x=old.x; s.y=old.y; s.vehicle=old.vehicle;
    }
  } catch { /* Browsers can deny local storage on a file URL. */ }
  return s;
}
let player = loadSave();
let saveEnabled = true;
function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(player)); }
  catch { saveEnabled=false; }
}
const zh = () => player.lang==='zh';
const tr = (en, cn) => zh() ? cn : en;
const label = id => placeNames[id][zh() ? 1 : 0];
const lit = id => id>0 && id<=5 && !!(player.flags & (1<<(id-1)));
const captured = id => !!(player.captured & (1<<id));
const countLit = () => skyLights.filter(lit).length;
const countStars = () => fireflies.filter(s => captured(s.id)).length;
const isBoat = () => player.vehicle==='boat';
const isMounted = () => player.vehicle==='stag';
const travelMode = () => isBoat() ? water : walk;
const metres = length => Math.max(0,round(length/4)) + tr(' m',' 米');
function chooseQuest() {
  if (skyLights.includes(player.track) && !lit(player.track)) return;
  player.track = skyLights.find(id => !lit(id)) ?? (!player.complete ? 0 : -1);
}
chooseQuest();
function taskTarget() {
  if (player.track>=0) return sites[player.track];
  if (countStars()===fireflies.length) return player.rewarded ? null : sites[6];
  return fireflies.filter(s=>!captured(s.id)).sort((a,b)=>distance(player,a)-distance(player,b))[0];
}
function region() {
  const {x,y}=player;
  if (isBoat()) return tr('Jade Waters','碧水湾');
  if (x<642 && y<588) return tr('Pine Heights','青松岭');
  if (x<625 && y<=1045) return tr('Red Orchard','丹果林');
  if (x<1080 && y>1063) return tr('Lotus Marsh','莲花泽');
  if (x>=1080 && y>975) return tr('Moonlit Cape','月光岬');
  if (x>1300 && y<680) return tr('Amber Fields','琥珀原野');
  if (x>1410) return tr('Koi Lagoon','锦鲤湖');
  if (y<555) return tr('Cedar Pass','杉木隘口');
  return tr('Willow Crossing','柳渡口');
}
function clockText() {
  const hh=Math.floor(player.minutes/60), mm=Math.floor(player.minutes%60);
  return String(hh).padStart(2,'0') + ':' + String(mm).padStart(2,'0');
}
function cycleTime() {
  const next = [8*60,16*60+12,18*60+45,21*60].find(t => t>player.minutes+1);
  if (next===undefined) player.day=Math.min(9999,player.day+1);
  player.minutes=next ?? 480;
  updateHud(); save();
}
function daylight() {
  const t=player.minutes/60;
  const sun=clamp(Math.min((t-5)/2.6,(20.6-t)/3.2),0,1);
  return sun*sun*(3-2*sun);
}
const canvas = $('world');
const ctx = canvas.getContext('2d',{alpha:false});
const sheet = $('sheet');
const camera = {x:player.x,y:player.y-28,width:0,height:0,left:0,top:0,scale:1,dpr:1};
let clock=0, steps=0, velocity=0, moveX=0, moveY=0;
let lastFrame=0, lastSave=0, lastHud=0, lastMap=0, lastGuide=0;
let currentAction=null, shore=null, pressed=new Set(), pointer=null;
let animate=true, playerFrame=0, dockedAt=-1;
let groundArt, spriteArt, mapArt;
let toastEnd=0, celebration=0;
const particles=[];
const useIcon = icon => '<svg aria-hidden="true"><use href="#i-'+icon+'"/></svg>';
function notice(text, seconds=2.8) {
  $('notice').textContent=text;
  $('notice').classList.add('visible');
  clearTimeout(toastEnd);
  toastEnd=setTimeout(()=>$('notice').classList.remove('visible'),seconds*1000);
}
function burst(x,y,amount=15,tone='#ffe66f') {
  if (player.still) return;
  for (let i=0;i<amount;i++) {
    const a=Math.random()*TAU, s=8+Math.random()*36;
    particles.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-24,life:.5+Math.random()*.7,tone});
  }
}
function resize(snap=true) {
  hudBounds=null;
  for (const btn of labels) btn.dataset.state='';
  const width=canvas.clientWidth, height=canvas.clientHeight;
  if (!width || !height) return;
  camera.width=width;
  camera.height=height;
  camera.dpr=clamp(window.devicePixelRatio||1,1,2);
  canvas.width=round(width*camera.dpr);
  canvas.height=round(height*camera.dpr);
  const scale=width/height>1.08
    ? Math.min(height/356,width/644)
    : Math.min(height/423,width/330);
  camera.scale=Math.max(scale*player.zoom,1.06,width/W,height/H);
  ctx.imageSmoothingEnabled=false;
  updateCamera(snap ? 1 : .2);
  lastMap=0;
}
function updateCamera(blend) {
  const halfW=camera.width/camera.scale/2;
  const halfH=camera.height/camera.scale/2;
  const shift=camera.width<=620 ? 1 : 28;
  const tx=clamp(player.x,halfW,W-halfW);
  const ty=clamp(player.y-shift,halfH,H-halfH);
  camera.x+=(tx-camera.x)*blend;
  camera.y+=(ty-camera.y)*blend;
  camera.left=clamp(camera.x-halfW,0,W-2*halfW);
  camera.top=clamp(camera.y-halfH,0,H-2*halfH);
}
const screenX = x => (x-camera.left)*camera.scale;
const screenY = y => (y-camera.top)*camera.scale;
const visible = (x,y,r=80) => x>camera.left-r && x<camera.left+camera.width/camera.scale+r
  && y>camera.top-r && y<camera.top+camera.height/camera.scale+r;
function zoomBy(delta) {
  player.zoom=clamp(round((player.zoom+delta)*10)/10,.8,1.6);
  resize();
  save();
  notice(tr('View ','视野 ')+round(player.zoom*100)+'%',1);
}
