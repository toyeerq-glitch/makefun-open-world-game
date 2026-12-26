'use strict';

// Actions share one path for keyboard, map selection, mouse and touch.
function face(dx,dy) {
  if (Math.abs(dx)>.0001) player.side=dx<0 ? 3 : 1;
  player.direction=Math.abs(dx)>Math.abs(dy) ? player.side : dy<0 ? 2 : 0;
}
function ride() {
  if (isBoat()) {
    if (nearestBank(player,true)) launchOrLand();
    else notice(tr('Steer closer to the shore to land.','靠近河岸就能下船。'));
    return;
  }
  player.vehicle=isMounted() ? 'foot' : 'stag';
  burst(player.x,player.y-3,12,'#fff19b');
  save(); refreshContext(); updateHud();
}
function crossBank(bank) {
  const landing=isBoat();
  const target=landing ? bank.dry : bank.wet;
  face(target.x-player.x,target.y-player.y);
  player.x=target.x;player.y=target.y;
  player.vehicle=landing ? 'foot' : 'boat';
  dockedAt=-1;
  burst(player.x,player.y,14,'#c1ffff');
  refreshContext(); updateHud(); save();
}
function launchOrLand() {
  const dock=(!isBoat() && docks.find(p=>distance(p,player)<29));
  if (dock) {perform(dock);return;}
  const bank=nearestBank(player,isBoat());
  if (!bank) {
    notice(isBoat() ? tr('Move closer to the bank.','再靠近岸边一些。') : tr('Find a riverbank or wooden dock.','请前往河岸或木码头。'));
    return;
  }
  path=null;
  crossBank(bank);
  guide(true);
}
function collect(s) {
  if (captured(s.id)) return;
  player.captured|=1<<s.id;
  burst(s.x,s.y-10,19,'#baffaa');
  const n=countStars();
  if (n===sparks.length) notice(tr('All fireflies found! Bring them to Orchard Fair.','萤火虫找齐了！把它们带到果园集市吧。'),4);
  else notice(tr('Firefly found  ·  ','找到萤火虫  ·  ')+n+' / '+sparks.length,1.85);
  save();updateHud();
}
function perform(target) {
  if (!target) {
    if (path?.auto) {stopTravel();return;}
    notice(tr('Approach a landmark, a villager or a boat.','走近地标、村民或木船即可互动。'),2);
    return;
  }
  path=null;
  if (target.kind==='stag') {
    ride();
  } else if (target.kind==='dock') {
    player.vehicle='boat';
    player.x=target.bx;player.y=target.by;
    dockedAt=target.id;
    player.side=target.bx<target.baseX ? 3 : 1;
    burst(player.x,player.y,15,'#bdffee');
    notice(tr('Aboard the skiff. Press B near a bank to land.','已登上木船。靠岸后按 B 下船。'));
  } else if (target.kind==='spark') {
    collect(target);
  } else if (target.kind==='npc') {
    talk(target);
  } else if (target.kind==='site') {
    const id=target.id;
    player.visited|=1<<id;
    if (id===0) {
      if (player.flags===31 && !player.complete) {
        player.complete=true;
        player.minutes=19*60+25;
        celebration=clock+24;
        chooseQuest();
        burst(player.x,player.y-22,45);
        festival();
      } else tavern();
    } else if (id===6) {
      if (countStars()===sparks.length && !player.rewarded) {
        player.rewarded=true;
        burst(player.x,player.y-20,36,'#9dffc2');
      }
      market();
    } else if (!lit(id)) {
      player.flags|=1<<(id-1);
      chooseQuest();
      burst(target.x,target.y-34,40);
      const done=countLit();
      const tail=done===5 ? tr('Return to Willow Inn.','回柳渡客栈交任务。') : tr('Next stop · ','下一站 · ')+label(player.track);
      notice(label(id)+tr(' is glowing!  ','已点亮！  ')+tail,3.4);
    } else {
      notice(lore(id),4);
    }
  }
  save();refreshContext();updateHud();guide(true);
}
function contextualLabel(t) {
  if (!t) return '';
  if (t.kind==='npc') return tr('Talk','交谈');
  if (t.kind==='stag') return tr('Ride','骑鹿');
  if (t.kind==='dock') return tr('Board skiff','上船');
  if (t.kind==='spark') return tr('Catch','捕捉');
  if (t.id===0) return player.flags===31 && !player.complete ? tr('Start festival','放飞天灯') : tr('Visit inn','进客栈');
  if (t.id===6) return countStars()===sparks.length && !player.rewarded ? tr('Claim charm','领取护符') : tr('Visit market','逛集市');
  return lit(t.id) ? tr('Read inscription','读碑文') : tr('Light lantern','点灯');
}
function refreshContext() {
  const nearDock=docks.find(p=>distance(player,p)<28);
  const nearSpeaker=people.find(p=>distance(player,p)<24);
  const nearSite=sites.find(p=>distance(player,p)<31);
  currentAction=isBoat() ? null : nearSite || nearSpeaker || nearDock || null;
  shore=nearestBank(player,isBoat());
  $('boat').hidden=!!nearDock || isBoat() || !shore;
  $('interact').hidden=!currentAction;
  if (currentAction) $('interact').querySelector('span').textContent=contextualLabel(currentAction);
  $('boat').querySelector('span').textContent=tr('Launch skiff','上船');
  const key=$('ride').querySelector('kbd');
  key.textContent=isBoat() ? 'B' : 'R';
  $('ride').querySelector('span').textContent=isBoat() ? tr('Land','靠岸') : isMounted() ? tr('Dismount','下鹿') : tr('Ride','骑鹿');
  $('vehicleIcon').setAttribute('href',isBoat() ? '#i-boat' : isMounted() ? '#i-steps' : '#i-stag');
}
function inspectNearby() {
  if (isBoat()) return;
  for (const s of fireflies) if (!captured(s.id) && distance(s,player)<19) collect(s);
  for (const s of sites) {
    if (!(player.visited & (1<<s.id)) && distance(s,player)<69) {
      player.visited|=1<<s.id;
      save();
    }
  }
}
function engage(t,act=true) {
  if (t.kind==='site' && t.id>0 && t.id<=5 && !lit(t.id)) {
    player.track=t.id;
    updateHud();
  }
  if (!isBoat() && distance(t,player)<(t.kind==='site' ? 31 : 23) && act) {
    perform(t);
    return;
  }
  startRoute(t,true,act);
  save();
}
function objectAt(x,y) {
  if (!isMounted() && !isBoat() && Math.abs(x-idleStag.x)<38 && y>idleStag.y-57 && y<idleStag.y+8) return idleStag;
  for (const t of fireflies) {
    if (!captured(t.id) && hypot(x-t.x,y-t.y+13)<19) return t;
  }
  for (const n of people) if (Math.abs(n.x-x)<15 && n.y-44<y && y<=n.y+4) return n;
  for (const d of docks) {
    if (!isBoat() && (hypot(d.bx-x,d.by-y+10)<33 || distance(d,{x,y})<18)) return d;
  }
  for (const s of sites) {
    const art=sprites[s.art];
    if (Math.abs(s.bx-x)<art[2]*.42 && y>s.by-art[5] && y<s.by+12) return s;
    if (distance(s,{x,y})<18) return s;
  }
  return null;
}
function clickGround(x,y) {
  if (!within(x,y)) return;
  const t=objectAt(x,y);
  if (t) {
    if (t===idleStag) {ride();return;}
    engage(t);
    return;
  }
  const flags=tiles[cell(x,y)];
  let mode=travelMode();
  if (!(flags&mode) && (flags&(walk|water))) mode=mode===water ? walk : water;
  const n=nearest(x,y,mode);
  if (n) startRoute({...n,kind:'point',mode},true);
  else notice(tr('Pick open ground or water.','请选择空地或水面。'));
}
function manualMove(dx,dy,amount) {
  const mode=travelMode();
  const before=point(player.x,player.y);
  const slices=Math.max(1,Math.ceil(amount/1.6));
  const sx=dx*amount/slices, sy=dy*amount/slices;
  for (let i=0;i<slices;i++) {
    if (allowed(player.x+sx,player.y,mode)) player.x+=sx;
    if (allowed(player.x,player.y+sy,mode)) player.y+=sy;
  }
  return distance(before,player);
}
function update(dt) {
  clock+=dt;
  animate=!player.still;
  player.minutes+=dt*.56;
  if (player.minutes>=1440) {player.minutes-=1440; player.day=Math.min(9999,player.day+1);}
  const key=(a,b)=>pressed.has(a)||pressed.has(b)?1:0;
  let dx=key('KeyD','ArrowRight')-key('KeyA','ArrowLeft')+moveX;
  let dy=key('KeyS','ArrowDown')-key('KeyW','ArrowUp')+moveY;
  const norm=hypot(dx,dy);
  const running=pressed.has('ShiftLeft') || pressed.has('ShiftRight');
  const speed=(isBoat()?113:isMounted()?147:76)*(running ? 1.42 : 1);
  let walked=0;
  if (norm>.1) {
    if (path?.auto) path=null;
    dx/=norm;dy/=norm;
    face(dx,dy);
    walked=manualMove(dx,dy,speed*dt*Math.min(norm,1));
  } else if (path?.auto) {
    walked=walkPath(speed*dt);
  }
  velocity=walked/Math.max(dt,.001);
  if (walked>0) steps+=walked;
  playerFrame=velocity>3 && animate ? Math.floor(steps/(isMounted()?12:8))%4 : 0;
  if (walked>0) inspectNearby();
  if (isBoat() && dockedAt>=0 && hypot(player.x-docks[dockedAt].bx,player.y-docks[dockedAt].by)>90) dockedAt=-1;
  if (clock-lastHud>.12) {
    refreshContext();
    updateHud();
    lastHud=clock;
  }
  if (clock-lastSave>4) {save();lastSave=clock;}
  updateCamera(1-Math.exp(-dt*12));
  guide();
  for (let i=particles.length-1;i>=0;i--) {
    const p=particles[i];
    p.life-=dt;
    if (p.life<=0) { particles.splice(i,1);continue; }
    p.x+=p.vx*dt; p.y+=p.vy*dt; p.vy+=37*dt;
  }
}
