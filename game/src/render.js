'use strict';

// Draw the valley in art coordinates. The HUD and cartography use CSS pixels.
function ellipse(x,y,rx,ry,fill) {
  ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,TAU);
  ctx.fillStyle=fill;ctx.fill();
}
function sprite(key,x,y,c=ctx) {
  const [sx,sy,w,h,ax,ay]=sprites[key];
  c.drawImage(spriteArt,sx,sy,w,h,round(x-ax),round(y-ay),w,h);
}
function makeGlow(stops) {
  const img=document.createElement('canvas');
  img.width=img.height=128;
  const c=img.getContext('2d');
  const g=c.createRadialGradient(64,64,0,64,64,64);
  for (const [pos,col] of stops) g.addColorStop(pos,col);
  c.fillStyle=g;c.fillRect(0,0,128,128);
  return img;
}
const amber=makeGlow([[0,'#fff5b6'],[.15,'#ffb938ad'],[.45,'#ff891a54'],[1,'#ff5d0000']]);
const mint=makeGlow([[0,'#eeffba'],[.3,'#9dffafaa'],[1,'#3dff8a00']]);
function glow(x,y,r,opacity,img=amber) {
  ctx.save();
  ctx.globalAlpha*=clamp(opacity,0,1);
  ctx.globalCompositeOperation='screen';
  ctx.drawImage(img,x-r,y-r,2*r,2*r);
  ctx.restore();
}
function twinkle(x,y,s,color) {
  ctx.fillStyle=color;
  ctx.fillRect(round(x)-s,round(y),2*s+1,1);
  ctx.fillRect(round(x),round(y)-s,1,s*2+1);
  if (s>2) ctx.fillRect(round(x)-1,round(y)-1,3,3);
}
function waterDetails(t) {
  const x0=Math.floor(camera.left/36)-1;
  const y0=Math.floor(camera.top/24)-1;
  for (let a=x0;a<=x0+camera.width/camera.scale/36+2;a++) {
    for (let b=y0;b<=y0+camera.height/camera.scale/24+2;b++) {
      const seed=((a*83)^(b*271))&65535;
      const x=a*36+(seed%31), y=b*24+(seed%17);
      if (!allowed(x,y,water) || allowed(x,y,walk)) continue;
      const v=Math.sin(seed*1.3+t*1.55);
      const w=round(4+v*3);
      ctx.fillStyle='rgba(220,255,237,'+(.43+v*.25)+')';
      ctx.fillRect(round(x+v*4),y,w,1);
      ctx.fillRect(round(x+v*4)-3,y+1,3,1);
      if (v>.81 && seed%2) twinkle(x+5,y-2,v>.92?2:1,'#f1ffdf');
    }
  }
  // Koi circle in the sheltered pools.
  for (const [x,y] of [[1116,703],[1138,894],[1284,1044],[709,997],[1020,1275],[1773,755]]) {
    if (!visible(x,y,54)) continue;
    for(let j=0;j<3;j++) {
      const a=t*(.48+j*.09)+j*2.3+x;
      const u=x+Math.sin(a)*(13+j*4), v=y+Math.cos(a)*(19+j*4);
      if (!allowed(u,v,water)) continue;
      ctx.save();ctx.translate(round(u),round(v));ctx.rotate(1.4-a);
      ctx.globalAlpha=.72;
      ellipse(0,0,2,5,j===2?'#fff5c9':'#ff9451');
      ellipse(0,-2,2,2,j===1?'#fff4c2':'#e75837');
      ctx.fillStyle='#ffce89';
      ctx.fillRect(-2,4,1,3);ctx.fillRect(1,4,1,3);
      ctx.restore();
    }
  }
}
function paintString(def,t) {
  const [x,y,x2,y2,n]=def;
  if (!visible(x,y,205)) return;
  const arc=f=>point(x+(x2-x)*f,y+(y2-y)*f+Math.sin(f*Math.PI)*9);
  ctx.beginPath();
  ctx.moveTo(x,y);
  for (let j=1;j<=n*4;j++) {
    const p=arc(j/(n*4));ctx.lineTo(p.x,p.y);
  }
  ctx.strokeStyle='#49392a';ctx.lineWidth=1;ctx.stroke();
  for(let j=0;j<n;j++) {
    const p=arc((j+.5)/n);
    ctx.save();ctx.translate(p.x,p.y);ctx.rotate(Math.sin(t*1.5+j*.5)*.13);
    ctx.fillStyle='#652b28';ctx.fillRect(-1,0,2,4);
    ellipse(0,6,3.6,4.3,'#923724');
    ellipse(-.4,5.5,2.8,3.5,'#ff6b22');
    ctx.fillStyle='#ffdb58';ctx.fillRect(-2,3,2,5);
    ctx.fillStyle='#fff1a1';ctx.fillRect(-2,4,1,3);
    ctx.fillStyle='#702728';ctx.fillRect(-2,2,4,1);ctx.fillRect(-2,9,4,1);
    ctx.fillStyle='#ffb031';ctx.fillRect(0,10,1,3);
    ctx.restore();
  }
}
function atmosphere(t) {
  for (const f of fx) {
    if (f.length>2) {paintString(f,t);continue;}
    const [x,y]=f;
    if (!visible(x,y)) continue;
    for (let j=0;j<5;j++) {
      const k=(j*.2+t*.18)%1;
      const u=x+6*k+Math.sin(k*8)*4, v=y-39*k;
      ctx.globalAlpha=(1-k)*.42;
      ellipse(u,v,2+k*7,2+k*4,'#fff8dc');
      ellipse(u+k*5,v+1,2+k*4,2+k*5,'#fff8dc');
    }
    ctx.globalAlpha=1;
  }
}
function leaves(t) {
  const x0=Math.floor(camera.left/82)-1, y0=Math.floor(camera.top/62)-1;
  for (let a=x0;a<=x0+camera.width/camera.scale/82+2;a++) {
    for (let b=y0;b<=y0+camera.height/camera.scale/62+2;b++) {
      const v=Math.abs((a*487)^(b*1201));
      const k=(t*(.085+(v%5)*.018)+(v%97)/97)%1;
      const x=a*82+v%53+32*k+8*Math.sin(k*TAU+v);
      const y=b*62+90*k-24;
      if (!visible(x,y,3)) continue;
      ctx.globalAlpha=.82*Math.sin(k*Math.PI);
      ctx.fillStyle=v%3===0 ? '#ffc1b4' : '#fff099';
      ctx.fillRect(round(x),round(y),round(1.7+Math.sin(t*2+v)),1.2);
      ctx.fillRect(round(x)+1,round(y)-1,1,1);
    }
  }
  ctx.globalAlpha=1;
}
function drawGround(t) {
  ctx.drawImage(groundArt,0,0);
  waterDetails(t);
  for (const d of docks) {
    if (dockedAt===d.id || !visible(d.bx,d.by) || (isBoat() && hypot(d.bx-player.x,d.by-player.y)<70)) continue;
    const key=d.bx<d.baseX ? 'boatL' : 'boatR';
    const bob=Math.sin(t*1.7+d.id);
    ellipse(d.bx,d.by-2,34,7,'#085a7b77');
    sprite(key,d.bx,d.by+bob);
    glow(d.bx+(key==='boatL'?-32:32),d.by-22+bob,16,.52);
  }
}
function drawStag(x,y,side,frame) {
  ellipse(x+2,y,25,5,'#422d235c');
  sprite('stag'+side+frame,x,y);
}
function drawPlayer(t) {
  const {x,y,side,direction}=player;
  const bob=round(Math.sin(t*2.5)*.65);
  const stride=playerFrame;
  if (isBoat()) {
    const wake=velocity>1? (t*3%1)*8 : 0;
    for (let i=1;i<=3;i++) {
      ctx.strokeStyle='rgba(195,255,243,'+(.59-i*.13)+')';
      ctx.lineWidth=1.1;
      ctx.beginPath();
      ctx.ellipse(x,y-3,31+i*4+wake,7+i*2+wake*.36,0,.2,Math.PI*.97);
      ctx.stroke();
    }
    ellipse(x,y-3,34,6,'#093e5475');
    sprite(side===3?'boatL':'boatR',x,y+bob);
    sprite('hero'+direction+'0',x,y-9+bob);
    glow(x+(direction===3?-14:14),y-17+bob,13,.32);
    // The bridge deck is above the skiff. Keep a faint silhouette underneath.
    for (const [cx,cy,w] of data.bridges) {
      if (Math.abs(x-cx)<w+25 && Math.abs(y-cy)<83) {
        ctx.save();ctx.globalAlpha=.77;
        ctx.drawImage(groundArt,cx-w,cy-33,2*w,60,cx-w,cy-33,2*w,60);
        ctx.restore();
      }
    }
    for (const [cx,cy,h] of data.ford) {
      if (Math.abs(x-cx)<65 && Math.abs(y-cy)<h+47) {
        ctx.save();ctx.globalAlpha=.77;
        ctx.drawImage(groundArt,cx-24,cy-h,48,2*h,cx-24,cy-h,48,2*h);
        ctx.restore();
      }
    }
  } else if (isMounted()) {
    drawStag(x,y,side,stride);
    sprite('heroSeat'+side+stride,x,y-21-stride%2);
    glow(x+(side===3?-14:14),y-30,14,.32);
  } else {
    ellipse(x+2,y+1,13,4,'#39212169');
    ellipse(x,y,9,2.5,'#311c243e');
    sprite('hero'+direction+stride,x,y+(velocity>1?0:bob));
    glow(x+(direction===3?-14:14),y-9+bob,14,.4);
  }
  if (player.rewarded) {
    const u=x-24+Math.cos(t*2.2)*7,v=y-35+Math.sin(t*2.7)*6;
    glow(u,v,14,.86,mint);twinkle(u,v,3,'#f3ffab');
  }
}
function entities(t) {
  const layers=[];
  for (const row of objects) {
    if (visible(row[1],row[2],202)) layers.push(row);
  }
  layers.push(['player',player.x,player.y]);
  if (player.vehicle==='foot' && distance(player,idleStag)>44 && visible(idleStag.x,idleStag.y)) {
    layers.push(['idleStag',idleStag.x,idleStag.y]);
  }
  layers.sort((a,b)=>a[2]-b[2]);
  for (const [k,x,y] of layers) {
    if (k==='player') {drawPlayer(t);continue;}
    if (k==='idleStag') {drawStag(x,y,1,0);continue;}
    const [, ,w, , ,ay]=sprites[k];
    const reach=isBoat()?34:isMounted()?23:10;
    const covers=y>player.y+1 && y-ay<player.y-2 && Math.abs(x-player.x)<w*.45+reach;
    if (covers) ctx.globalAlpha=isBoat() ? .11 : .19;
    const npc=k.endsWith('00');
    sprite(k,x,y+(npc ? round(Math.sin(t*2.5+x)*.6) : 0));
    if (k==='mill') {
      ctx.save();ctx.translate(x,y-88);ctx.rotate(t*.32-.42);sprite('sails',0,0);ctx.restore();
    }
    if (covers) ctx.globalAlpha=1;
  }
  atmosphere(t);
}
function lighting(t) {
  const dark=1-daylight();
  const dusk=Math.max(0,1-Math.abs(player.minutes-1110)/130);
  const left=camera.left, top=camera.top, width=camera.width/camera.scale, height=camera.height/camera.scale;
  if (dusk>0) {
    ctx.fillStyle='rgba(255,114,44,'+dusk*.175+')';
    ctx.fillRect(left-1,top-1,width+2,height+2);
  }
  if(dark>.001) {
    const haze=ctx.createRadialGradient(player.x,player.y-24,12,player.x,player.y-24,84);
    haze.addColorStop(0,'rgba(22,22,53,'+dark*.17+')');
    haze.addColorStop(1,'rgba(14,25,70,'+dark*.64+')');
    ctx.fillStyle=haze;
    ctx.fillRect(left-1,top-1,width+2,height+2);
    glow(player.x,player.y-20,67,dark*.18);
    glow(player.x,player.y-18,28,dark*.14);
  }
  for (const [x,y,r] of lights) {
    if (visible(x,y,r*2)) {
      const pulse=Math.sin(t*3+x)*.04;
      glow(x,y,r*(1+dark*.85+pulse),.36+dark*.55);
      if (dark>.17) glow(x,y,r*.44,.35+dark*.63);
    }
  }
  for (const s of sites) {
    if (!lit(s.id) || !visible(s.bx,s.by,220)) continue;
    const x=s.x,y=s.by-23;
    glow(x,y,60,.64);
    sprite('goldLight',x,y+Math.sin(t+s.id)*2);
    glow(x,y-15,22,.62);
    for(let i=0;i<9;i++) {
      const k=(t*.3+i/9)%1;
      const u=x+Math.sin(k*5+i*39)*(9+k*20), v=y-18-78*k;
      ctx.globalAlpha=1-k;twinkle(u,v,i%2+1,'#ffe998');
    }
    ctx.globalAlpha=1;
  }
  for (const f of fireflies) {
    if (captured(f.id) || !visible(f.x,f.y,44)) continue;
    const v=f.y+Math.sin(t*2.4+f.x)*3;
    ellipse(f.x,f.y+2,6,2,'#214d3744');
    glow(f.x,v-8,22,.64,mint);
    sprite('spark',f.x,v);
    twinkle(f.x+7,v-15,1,'#fff7bf');
  }
  if (player.complete && (dark>.12 || celebration>clock)) {
    for (let j=0;j<16;j++) {
      const k=(j*.125+t*.042)%1;
      const x=left+((j*337)%997)/997*width+13*Math.cos(j+k*6);
      const y=top+(1.12-k*1.28)*height;
      ctx.save();ctx.globalAlpha=.9*Math.sin(k*Math.PI);
      ctx.translate(x,y);ctx.scale(.32+.35*(j%3)/2,.32+.35*(j%3)/2);
      sprite('goldLight',0,0);glow(0,-15,38,.9);ctx.restore();
    }
  }
}

function drawTrail(points,onWater,t,offset) {
  const guideColor=onWater ? '#abffed' : '#fff695';
  const under=onWater ? '#09547a' : '#91441e';
  let along=0, index=0, next=offset;
  for(let i=1;i<points.length;i++) {
    const a=points[i-1], b=points[i];
    const length=distance(a,b);
    if (length<.001) continue;
    while(next<=along+length) {
      const f=(next-along)/length, x=a.x+(b.x-a.x)*f, y=a.y+(b.y-a.y)*f;
      const behindRider=Math.abs(x-player.x)<(isBoat()?41:isMounted()?34:18)
        && y>=player.y-(isMounted()?70:isBoat()?56:48) && y<=player.y+4;
      if (visible(x,y,9) && !behindRider && hypot(x-player.x,y-player.y)>(isBoat()?30:isMounted()?20:11)) {
        const active=(index-Math.floor(t*5))%7===0;
        if (active) glow(x,y,11,.83);
        ctx.save();
        ctx.translate(x,y);
        if (index%5===3) {
          ctx.rotate(Math.atan2(b.y-a.y,b.x-a.x));
          ctx.lineCap='round';ctx.lineJoin='round';
          ctx.beginPath();ctx.moveTo(-1.8,-3.8);ctx.lineTo(2.8,0);ctx.lineTo(-1.8,3.8);
          ctx.strokeStyle=under;ctx.lineWidth=4.2;ctx.stroke();
          ctx.strokeStyle=guideColor;ctx.lineWidth=2.25;ctx.stroke();
        } else {
          ctx.rotate(Math.PI/4);
          ctx.fillStyle=under;ctx.fillRect(-2.6,-2.6,5.2,5.2);
          ctx.fillStyle=active ? '#ffffff' : guideColor;
          ctx.fillRect(-1.85,-1.85,3.7,3.7);
        }
        ctx.restore();
      }
      index++;next+=10.5;
    }
    along+=length;
  }
}
function traceRoute(t) {
  if (!path) return;
  const change=path.onward.length>1;
  if (change) {
    drawTrail(path.onward,!isBoat(),t,5);
    if (distance(player,path.end)>44) {
      const p=path.end;
      ellipse(p.x,p.y,7,4,'#0d5068');
      ellipse(p.x,p.y,5,2.5,'#9cfff1');
    }
  }
  drawTrail(routePoints(false),isBoat(),t,isBoat()?32:isMounted()?22:14);
  const waterGoal=change ? !isBoat() : isBoat();
  const guideColor=waterGoal ? '#abffed' : '#fff695';
  const under=waterGoal ? '#09547a' : '#91441e';
  const {x,y}=change ? path.goal : path.end;
  if (!visible(x,y,35)) return;
  const close=distance(player,path.end)<25;
  const radius=11+Math.sin(t*3)*1.4;
  ctx.beginPath();ctx.ellipse(x,y,radius,radius*.51,0,0,TAU);
  ctx.lineWidth=3.5;ctx.strokeStyle=under;ctx.stroke();
  ctx.lineWidth=1.8;ctx.strokeStyle=guideColor;ctx.stroke();
  if (path.goal.kind==='point' && !path.transfer) return;
  const v=y-(close?67:23)+Math.sin(t*2.9)*2.8;
  glow(x,v,27,.84);
  ctx.save();ctx.translate(x,v);
  ctx.rotate(Math.PI/4);ctx.lineJoin='round';
  ctx.fillStyle='#93441e';
  ctx.strokeStyle='#532c23';ctx.lineWidth=1.5;
  ctx.fillRect(-9,-9,18,18);ctx.strokeRect(-9,-9,18,18);
  ctx.fillStyle='#ffd350';ctx.fillRect(-8,-8,16,16);
  ctx.fillStyle='#d77c18';ctx.fillRect(-5.6,-5.6,11.2,11.2);
  ctx.rotate(-Math.PI/4);
  ctx.fillStyle='#fff9ba';ctx.fillRect(-1.4,-5,2.8,6.3);ctx.fillRect(-1.3,2.6,2.6,2.4);
  ctx.restore();
}
function draw() {
  const t=animate ? clock : 0;
  const s=camera.scale*camera.dpr;
  ctx.setTransform(s,0,0,s,round(-camera.left*s),round(-camera.top*s));
  drawGround(t);
  entities(t);
  lighting(t);
  leaves(t);
  traceRoute(t);
  for (const p of particles) {
    ctx.globalAlpha=Math.min(p.life*2,1);
    twinkle(p.x,p.y,p.life>.5 ? 2 : 1,p.tone);
  }
  ctx.globalAlpha=1;
  positionNames();
  if (lastMap===0 || clock-lastMap>.075) {
    minimap();
    lastMap=clock;
  }
}
