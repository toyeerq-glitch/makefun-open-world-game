'use strict';

// Modal pages pause simulation. All text and button actions are supplied locally.
function openSheet(kind,kicker,title) {
  releaseInputs();
  sheet.dataset.view=kind;
  $('sheetKicker').textContent=kicker;
  $('sheetTitle').textContent=title;
  const body=$('paper');
  body.replaceChildren();
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop=0;
  $('closeSheet').focus({preventScroll:true});
  return body;
}
function closeSheet() {
  if (sheet.open) sheet.close();
  sheet.dataset.view='';
  releaseInputs();
  lastFrame=0;
  canvas.focus({preventScroll:true});
}
function addText(root,tag,text,className='') {
  const el=document.createElement(tag);
  if (className) el.className=className;
  el.textContent=text;
  root.appendChild(el);
  return el;
}
function choices(root) {return addText(root,'div','','choices');}
function choice(root,title,run,css='') {
  const btn=addText(root,'button',title,'choice '+css);
  btn.addEventListener('click',run);
  return btn;
}
function travelButton(root,goal,title,act=true) {
  return choice(root,title,()=>{ closeSheet(); engage(goal,act); },'hot');
}
function openMap() {
  const root=openSheet('map',region(),tr('Map of Lantern Vale','灯谷地图'));
  const chart=document.createElement('canvas');
  chart.id='chart';
  chart.width=1280;chart.height=960;
  chart.tabIndex=0;
  chart.setAttribute('aria-label',tr('Select a location to travel. Use Q for a list of destinations.','点击地点出发，也可按 Q 从任务列表中选择目的地。'));
  root.appendChild(chart);
  const note=addText(root,'div','','');
  note.id='mapNote';
  addText(note,'span',tr('Select a place or a trail to travel there.','点击地点或道路，沿路线自动前进。'));
  choice(note,tr('Journal','任务簿'),openJournal);
  note.lastElementChild.style.flexGrow='0';
  const c=chart.getContext('2d');
  const factor=chart.width/W;
  const project=p=>point(p.x*factor,p.y*factor);
  const hit=[];
  c.drawImage(mapArt,0,0,chart.width,chart.height);
  c.fillStyle='rgba(12,50,40,.13)';c.fillRect(0,0,1280,960);
  mapRoute(c,project,1.65);
  for (const d of docks) {
    const p=project(d);
    mapPin(c,p.x,p.y,10,'#c5f5ff','#176385');
    hit.push([p.x-15,p.y-15,30,30,d]);
  }
  for (const f of fireflies) {
    if (captured(f.id)) continue;
    const p=project(f);
    mapPin(c,p.x,p.y,7,'#deff88');
    hit.push([p.x-14,p.y-14,28,28,f]);
  }
  for (const site of sites) {
    const p=project(site), active=site===path?.goal;
    const title=label(site.id)+(lit(site.id)?' ✓':'');
    const color=active?'#ffdd69':lit(site.id)?'#adf3a8':'#fff4c5';
    c.font='700 23px "Segoe UI", sans-serif';
    c.textAlign='center';c.textBaseline='middle';
    const width=c.measureText(title).width+34, height=41;
    const x=p.x-width/2, y=p.y-84;
    c.fillStyle='#102e2ff5';c.strokeStyle=color;c.lineWidth=2;
    c.beginPath();c.roundRect(x,y,width,height,10);c.fill();c.stroke();
    c.fillStyle=color;c.fillText(title,p.x,y+height/2);
    c.strokeStyle=color;c.lineWidth=3;c.beginPath();
    c.moveTo(p.x,y+height);c.lineTo(p.x,p.y-8);c.stroke();
    mapPin(c,p.x,p.y,12,color);
    mapPin(c,p.x,p.y,5,active?'#d55422':'#265342',color);
    hit.unshift([x,y,width,102,site]);
  }
  const p=project(player);
  mapPin(c,p.x,p.y,19,'#243c38','#fff4b8');
  mapHero(c,p.x,p.y,1.5);
  chart.addEventListener('click',ev=>{
    const rect=chart.getBoundingClientRect();
    const x=(ev.clientX-rect.left)*chart.width/rect.width;
    const y=(ev.clientY-rect.top)*chart.height/rect.height;
    const marker=hit.find(([u,v,w,h])=>x>=u && x<=u+w && y>=v && y<=v+h);
    closeSheet();
    if (marker) engage(marker[4]);
    else clickGround(x/factor,y/factor);
  });
}
function openJournal() {
  const root=openSheet('journal',tr('Travel journal','旅行日志'),tr('The Lantern Trail','灯火归途'));
  addText(root,'p',player.complete ?
    tr('The sky lanterns are aloft. The valley stays open for travel.','天灯已升空。你仍可以在灯谷自由探索。') :
    tr('Light five lanterns in any order. Return to Willow Inn to begin the festival. Select a stop to follow the trail.',
       '任选顺序点亮五盏灯，回柳渡客栈开启天灯节。点击地点即可沿路线出发。'));
  const list=addText(root,'div','','list');
  for (const id of [...skyLights,0]) {
    const row=document.createElement('button');
    const done=id===0?player.complete:lit(id);
    row.className='listRow'+(done?' checked':'')+(player.track===id?' chosen':'');
    row.innerHTML=useIcon(done?'star':id===0?'pin':'lantern');
    addText(row,'strong',label(id));
    const state=done ? tr('Done','完成') : metres(distance(player,sites[id]));
    addText(row,'span',state,'detail');
    row.addEventListener('click',()=>{closeSheet();engage(sites[id]);});
    list.appendChild(row);
  }
  const f=countStars();
  addText(root,'h3',tr('Firefly Keeper','萤火守护者')+'   '+f+' / '+sparks.length);
  addText(root,'p',player.rewarded ? tr('The jade light charm follows you.','翠光护符会跟随你发光。') :
    tr('Gather the glowing fireflies and bring them to Orchard Fair. Green dots mark their locations on your map.',
       '收集萤火虫后，前往果园集市领取翠光护符。地图上的绿色圆点标出了它们的位置。'));
  const bar=choices(root);
  const nearestFly=fireflies.filter(f=>!captured(f.id)).sort((a,b)=>distance(player,a)-distance(player,b))[0];
  if (nearestFly) travelButton(bar,nearestFly,tr('Find a firefly','寻找萤火虫'));
  travelButton(bar,sites[6],label(6));
  choice(bar,tr('Map','地图'),openMap);
}
function openGuide() {
  const root=openSheet('guide',tr('Paused','已暂停'),tr('Field guide','旅行指南'));
  const dl=document.createElement('dl');dl.className='controls';
  root.appendChild(dl);
  const items=[
    ['WASD / ↑↓←→',tr('Move freely. Hold Shift to run.','自由移动，按住 Shift 加速。')],
    [tr('Click / tap','点击或轻触'),tr('Walk to a spot, light a lantern or speak.','前往指定地点、点灯或交谈。')],
    [tr('Drag','拖动'),tr('Steer with a virtual stick.','按住并拖动控制方向。')],
    ['E / Space',tr('Interact when nearby.','与附近目标互动。')],
    ['R',tr('Call the stag or dismount.','召唤坐骑或下鹿。')],
    ['B',tr('Launch or land a skiff near the bank.','在岸边上下船。')],
    ['M / Q',tr('Open the map or journal.','打开地图或任务簿。')],
    ['T',tr('Cycle through morning, afternoon, sunset and night.','切换早晨、午后、黄昏和夜晚。')],
    [tr('Wheel / + −','滚轮 / + −'),tr('Zoom the view in or out.','缩放视野。')],
    ['Esc',tr('Cancel a route, close a page or pause.','取消自动前进、关闭面板或暂停。')]
  ];
  for (const [k,v] of items) {addText(dl,'dt',k);addText(dl,'dd',v);}
  addText(root,'p',saveEnabled ?
    tr('Progress is saved in this browser when local storage is available.','浏览器允许本地存储时会自动保存进度。') :
    tr('Local storage is unavailable. Progress lasts for this session.','当前浏览器不允许本地存储，本次进度只在当前页面有效。'));
  const bar=choices(root);
  choice(bar,tr('Resume','继续游戏'),closeSheet,'hot');
  choice(bar,player.still ? tr('Enable motion','开启动画') : tr('Reduce motion','减少动态效果'),()=>{
    player.still=!player.still;save();openGuide();
  });
  choice(bar,tr('Reset journey','重置旅程'),confirmReset);
}
function confirmReset() {
  const root=openSheet('reset',tr('Local progress','本地进度'),tr('Start a new journey?','重新出发？'));
  addText(root,'p',tr('This resets the traveler, all five lanterns and the firefly collection in this browser.','这会清空当前浏览器的点灯与收集进度，并让旅人回到起点。'));
  const bar=choices(root);
  choice(bar,tr('Keep playing','保留进度'),openGuide,'hot');
  choice(bar,tr('Reset journey','确认重置'),()=>{
    const {lang,still}=player;
    player={...defaultState(),lang,still};
    path=null;celebration=0;steps=0;dockedAt=-1;
    particles.length=0;
    $('notice').classList.remove('visible');
    closeSheet();
    hudKey='';updateHud();save();resize();guide(true);
  },'warn');
}
function lore(id) {
  return [
    '',
    tr('A single bronze note calls the ferries home.','一声铜钟，唤归渡船。'),
    tr('The mill turns in the breeze from the eastern fields.','东原送来细风，磨坊带来新麦。'),
    tr('Boats follow this light through the sea mist.','穿过海雾，沿这束灯光归港。'),
    tr('Lotus petals drift downstream to the festival.','莲瓣顺流而下，去赴一场灯会。'),
    tr('When the pines fall quiet, the lanterns rise.','松涛静时，天灯升起。')
  ][id];
}
function talk(npc) {
  const sage=npc.art==='sage00', vendor=npc.art==='trader00';
  const name=sage?tr('Tao, the bell keeper','守钟人陶伯'):vendor?tr('Ren, the orchard trader','果商阿任'):tr('Lin, the ferrymaster','船娘小林');
  const root=openSheet('dialogue',region(),name);
  const body=addText(root,'div','','talk');
  const p=document.createElement('canvas');
  p.width=66;p.height=66;p.id='portrait';body.appendChild(p);
  const c=p.getContext('2d');
  c.imageSmoothingEnabled=false;c.scale(1.58,1.58);
  sprite(npc.art,21,49,c);
  addText(body,'p',sage ? tr('The five lanterns share one flame. Bring them all to life, then speak to the innkeeper.','五盏灯，共一团火。点亮它们，再回客栈找掌柜吧。') :
    vendor ? tr('Green marks on the map are fireflies. A dozen of them will wake the jade charm at the fair.','地图上的绿点是萤火虫。集齐十二只，就能唤醒集市里的翠光护符。') :
    tr('Look for the little blue marks on the map. They are our docks. You can also launch a boat from any quiet bank.','地图上的蓝点是码头。河岸平缓的地方也能放船。'));
  const bar=choices(root);
  choice(bar,tr('Back to the trail','继续上路'),closeSheet,'hot');
  choice(bar,tr('Open map','打开地图'),openMap);
}
function tavern() {
  const root=openSheet('inn',region(),label(0));
  addText(root,'p',player.complete ?
    tr('The innkeeper left a seat for you by the fire. Stay until morning or release another flight of sky lanterns.','掌柜在炉边留了一个位置。住到天亮，也可以再放一回天灯。') :
    tr('The lantern festival begins here once all five lights are burning. You can rest until morning.','等五处灯火都亮起来，客栈就会举办天灯节。你可以在此歇到天明。'));
  const bar=choices(root);
  choice(bar,tr('Rest until morning','歇到天亮'),()=>{
    player.day=Math.min(9999,player.day+1);player.minutes=8*60;
    closeSheet();save();updateHud();
  },'hot');
  if (player.complete) choice(bar,tr('Release lanterns','放天灯'),()=>{
    player.minutes=19*60+25;celebration=clock+24;closeSheet();save();updateHud();
  });
  else choice(bar,tr('Quest journal','任务簿'),openJournal);
}
function market() {
  const root=openSheet('fair',region(),label(6));
  addText(root,'h3',tr('Firefly Keeper','萤火守护者')+'  '+countStars()+' / '+sparks.length);
  addText(root,'p',player.rewarded ?
    tr('The fireflies have awakened a jade charm. Its green light will travel with you.','萤火虫唤醒了翠光护符。清亮的绿光会陪你走遍灯谷。') :
    tr('Find twelve fireflies in the meadows and bring them back for a glowing jade charm.','在草地上找齐十二只萤火虫带回来，就能获得发光的翠光护符。'));
  const bar=choices(root);
  choice(bar,tr('Continue','继续'),closeSheet,'hot');
  choice(bar,tr('Quest journal','任务簿'),openJournal);
}
function festival() {
  const root=openSheet('festival',tr('Story complete','主线完成'),tr('A sky full of lanterns','满天灯火'));
  addText(root,'p',tr('Five lights shine from the pines to the sea. The innkeeper opens the gates and the first lantern drifts over Willow Crossing.','从松林到海岸，五盏灯都亮了。掌柜推开木门，第一盏天灯飘过柳渡口。'));
  if (!player.rewarded) addText(root,'p',tr('There are still fireflies to bring to Orchard Fair.','别忘了把萤火虫带去果园集市。'));
  choice(choices(root),tr('Watch the lanterns','一起看天灯'),closeSheet,'hot');
}
