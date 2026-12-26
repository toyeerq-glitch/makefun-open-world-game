'use strict';

const labels=[];
const edgePin=document.createElement('button');
let hudKey='';
let hudBounds=null;
function measureHud() {
  // The labels can change width with the language, time or a newly available action.
  hudBounds=[document.querySelector('.brand'),$('topBar'),$('quest'),$('mini'),$('toolbar')]
    .map(el=>el.getBoundingClientRect());
}
function createLabels() {
  for (const site of sites) {
    const button=document.createElement('button');
    button.id='marker'+site.id;
    button.className='marker';
    button.addEventListener('click',()=>{
      engage(site);
      if (!sheet.open) canvas.focus({preventScroll:true});
    });
    $('names').appendChild(button);
    labels.push(button);
  }
  edgePin.id='edgePin';
  edgePin.hidden=true;
  edgePin.innerHTML='<i></i><span></span>';
  edgePin.addEventListener('click',()=>{
    const t=path?.goal || taskTarget();
    if (t) startRoute(t,true,false);
    canvas.focus({preventScroll:true});
  });
  $('names').appendChild(edgePin);
}
function positionNames() {
  const w=camera.width,h=camera.height,s=camera.scale;
  const current=path?.goal ?? taskTarget();
  if (!hudBounds) measureHud();
  for (const site of sites) {
    const btn=labels[site.id];
    if (!btn) continue;
    const x=screenX(site.x);
    const floor=screenY(site.by);
    const height=sprites[site.art][5]*s;
    const active=current===site;
    const margin=w<600 ? 37 : 62;
    if (x<margin || x>w-margin || floor<28 || floor>h+height*.45) {
      btn.hidden=true; continue;
    }
    const metresAway=round(distance(site,player)/4);
    const key=[player.lang,active,active?metresAway:0,lit(site.id)].join('/');
    if (btn.dataset.state!==key) {
      btn.hidden=false;
      btn.dataset.state=key;
      btn.className='marker'+(active?' active':'')+(lit(site.id)?' done':'');
      btn.innerHTML=useIcon(active?'star':lit(site.id)?'lantern':'pin')+
        '<span>'+label(site.id)+'</span>'+(active?'<em>'+metres(distance(site,player))+'</em>':'');
      btn.title=tr('Go to ','前往')+label(site.id);
      btn.half=btn.offsetWidth/2+8;
    }
    const half=btn.half;
    const tx=clamp(x,half+2,w-half-2);
    const nearby=hudBounds.filter(rect=>tx+half>rect.left && tx-half<rect.right);
    const top=nearby.reduce((limit,b)=>b.top<h*.35 ? Math.max(limit,b.bottom+26) : limit,26);
    const feet=screenY(player.y);
    const safe=v=>v>=top && v<h-25 && v>=floor-height-42 &&
      !nearby.some(b=>v+22>b.top && v-22<b.bottom) &&
      !(Math.abs(tx-screenX(player.x))<half+28 && v>feet-76*s && v<feet+24);
    const above=floor-height-20;
    const options=active ? [above,Math.max(above,top),floor-70,floor+88] :
                            [above,floor+19,Math.max(above,top),floor-height*.76];
    const y=options.find(safe);
    btn.hidden=y===undefined;
    if (!btn.hidden) btn.style.transform='translate('+round(tx)+'px,'+round(y)+'px) translate(-50%,-50%)';
  }
  if (!path) {edgePin.hidden=true;return;}
  const pin=path.onward.length>1 ? path.goal : path.end;
  const x=screenX(pin.x),y=screenY(pin.y);
  if ((x>=12 && x<=w-12 && y>=20 && y<=h-22) || w<310) {
    edgePin.hidden=true;return;
  }
  const a=Math.atan2(y-h/2,x-w/2);
  const r=Math.min((w/2-64)/Math.max(.001,Math.abs(Math.cos(a))),(h/2-63)/Math.max(.001,Math.abs(Math.sin(a))));
  let u=w/2+Math.cos(a)*r, v=h/2+Math.sin(a)*r;
  if (w>620) {
    if (u<300) v=clamp(v,125,Math.max(139,h-208));
    else if (u>w-221) v=clamp(v,86,Math.max(120,h-212));
    else v=Math.min(v,h-138);
  } else v=clamp(v,202,Math.max(220,h-142));
  edgePin.hidden=false;
  edgePin.style.transform='translate('+round(u)+'px,'+round(v)+'px) translate(-50%,-50%)';
  edgePin.firstElementChild.style.transform='rotate('+(a+Math.PI/4)+'rad)';
  const text=metres(distance(player,pin));
  if (edgePin.lastElementChild.textContent!==text) edgePin.lastElementChild.textContent=text;
  edgePin.title=tr('Follow the trail','沿路线自动前进');
}
function caption(id,text) {
  const el=$(id);
  el.title=text; el.setAttribute('aria-label',text);
}
function updateHud() {
  const n=countLit(), f=countStars(), zone=region();
  const key=[player.lang,n,f,player.complete,player.rewarded,player.track,zone,player.day,clockText(),player.vehicle].join('/');
  if (key===hudKey) return;
  hudKey=key;
  hudBounds=null;
  document.documentElement.lang=zh()?'zh-CN':'en';
  $('region').textContent=zone;
  $('day').textContent=zh() ? '第 '+player.day+' 天' : 'Day '+player.day;
  $('clock').textContent=clockText();
  $('timeIcon').setAttribute('href',daylight()>.35?'#i-sun':'#i-moon');
  $('language').textContent=tr('中','EN');
  caption('language',tr('切换中文','Switch to English'));
  caption('time',tr('Change time of day (T)','切换时段 (T)'));
  caption('help',tr('Controls and settings (Esc)','操作与设置 (Esc)'));
  caption('closeSheet',tr('Close (Esc)','关闭 (Esc)'));
  caption('mini',tr('Open valley map (M)','打开山谷地图 (M)'));
  caption('world',tr('Lantern Vale. Move with WASD or click the ground.','灯谷。使用 WASD 或点击地面移动。'));
  $('questType').textContent=player.complete ? tr('Field notes','探索笔记') : tr('Story quest','主线任务');
  $('questName').textContent=player.complete ?
    (player.rewarded ? tr('Festival of Lights','天灯节') : tr('Firefly Keeper','萤火守护者')) : tr('The Lantern Trail','灯火归途');
  let task;
  if (player.rewarded && player.complete) task=tr('All lanterns and fireflies found.','灯火全亮，萤火虫已找齐。');
  else if (player.complete) task=f===sparks.length ? tr('Visit Orchard Fair.','前往果园集市。') : tr('Find the remaining fireflies.','寻找散落的萤火虫。');
  else if (n===5) task=tr('Return to Willow Inn.','返回柳渡客栈。');
  else task=tr('Light the lantern at ','前往')+label(player.track)+tr('.','点灯。');
  $('objective').textContent=task;
  $('beads').innerHTML=skyLights.map(id=>'<span class="'+(lit(id)?'lit':id===player.track?'next':'empty')+'">'+useIcon('lantern')+'</span>').join('');
  $('count').textContent=n+' / 5';
  $('sparkCount').innerHTML=useIcon('star')+f+' / '+sparks.length;
  caption('quest',tr('Quest journal (Q). ','任务簿 (Q)。')+task);
  $('moveHelp').querySelector('span').textContent=tr('Move','移动');
  $('openMap').querySelector('span').textContent=tr('Map','地图');
  $('moveHelp').title=tr('Move with WASD, arrow keys or a click.','用 WASD、方向键或点击地面移动。');
  $('ride').title=isBoat()?tr('Land by a shore (B)','靠岸下船 (B)'):tr('Ride or dismount (R)','骑鹿或下鹿 (R)');
  $('openMap').title=tr('Valley map (M)','山谷地图 (M)');
  refreshContext();
}
// Both maps are painted from the same local miniature and the live trail.
function mapPin(c,x,y,r,fill,outline='#173433') {
  c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=fill;c.fill();
  c.lineWidth=Math.max(1.5,r*.25);c.strokeStyle=outline;c.stroke();
}
function mapHero(c,x,y,s) {
  const dir=isBoat()||isMounted() ? player.side : player.direction;
  c.save();c.translate(x,y);c.rotate((2-dir)*Math.PI/2);
  c.scale(s,s);
  c.fillStyle='#fff6c4';c.strokeStyle='#4c2a26';c.lineWidth=2;c.lineJoin='round';
  c.beginPath();c.moveTo(0,-13);c.lineTo(10,10);c.lineTo(0,6);c.lineTo(-10,10);c.closePath();c.fill();c.stroke();
  c.fillStyle='#d94628';c.beginPath();c.moveTo(0,-8);c.lineTo(5,6);c.lineTo(0,3);c.lineTo(-5,6);c.fill();
  c.restore();
}
function mapRoute(c,project,unit) {
  const points=routePoints();
  if (!points.length) return;
  c.save();c.lineCap='round';c.lineJoin='round';c.beginPath();
  for (const p of points) {
    const q=project(p);
    c.lineTo(q.x,q.y);
  }
  c.lineWidth=unit*5.7;c.strokeStyle='#653819e6';c.stroke();
  c.lineWidth=unit*3.5;c.strokeStyle='#ffed79';
  c.setLineDash([unit*6,unit*4]);c.stroke();
  c.restore();
}
function minimap() {
  const c=$('radar').getContext('2d');
  const radius=180, factor=360/736;
  const project=p=>point(radius+(p.x-player.x)*factor,radius+(p.y-player.y)*factor);
  c.fillStyle='#156a89';c.fillRect(0,0,360,360);
  const top=project(point(0,0));
  c.drawImage(mapArt,top.x,top.y,W*factor,H*factor);
  c.fillStyle='rgba(9,54,44,.09)';c.fillRect(0,0,360,360);
  mapRoute(c,project,2.3);
  for (const site of sites) {
    const p=project(site), active=site===path?.goal;
    const fill=active?'#ffee70':lit(site.id)?'#69f3af':'#ffedc1';
    mapPin(c,p.x,p.y,active?13:9,fill);
    if (active) mapPin(c,p.x,p.y,5,'#cd6029','#fff6b1');
  }
  for (const s of fireflies) if (!captured(s.id)) {
    const p=project(s);mapPin(c,p.x,p.y,5,'#c2ff91');
  }
  for (const d of docks) {
    const p=project(d);mapPin(c,p.x,p.y,6,'#c1fcff','#165374');
  }
  if (path) {
    const p=project(path.end),dx=p.x-radius,dy=p.y-radius;
    const mag=hypot(dx,dy);
    if (mag>radius-16) mapPin(c,radius+dx/mag*156,radius+dy/mag*156,11,'#ffe466');
  }
  const rim=c.createRadialGradient(180,180,125,180,180,180);
  rim.addColorStop(0,'#102a2300');rim.addColorStop(1,'#09272277');
  c.fillStyle=rim;c.fillRect(0,0,360,360);
  mapPin(c,180,180,26,'rgba(25,37,31,.52)','#fff2b4');
  mapHero(c,180,180,1.65);
}
