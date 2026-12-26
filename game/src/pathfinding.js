'use strict';

// Four-connected land regions tell a mainland trip from a trip to an islet.
// Bridges intentionally have both bits set. The boat never has to climb ashore.
const regionId = new Uint16Array(size);
const shores = [];
const bankSpan=64, bankColumns=Math.ceil(W/bankSpan), bankRows=Math.ceil(H/bankSpan);
const bankZones=Array.from({length:bankColumns*bankRows},()=>({dry:[],wet:[]}));
const zoneOf=p=>Math.floor(p.y/bankSpan)*bankColumns+Math.floor(p.x/bankSpan);
function indexCoast() {
  const queue=new Int32Array(size);
  const directions=[1,-1,cols,-cols];
  let id=0;
  for (let i=0;i<size;i++) {
    if (!(tiles[i]&walk) || regionId[i]) continue;
    let front=0, back=0;
    regionId[i]=++id;
    queue[back++]=i;
    while(front<back) {
      const a=queue[front++];
      for (const d of directions) {
        const b=a+d;
        if ((tiles[b]&walk) && !regionId[b]) {
          regionId[b]=id;
          queue[back++]=b;
        }
      }
    }
  }
  for (let i=0;i<size;i++) {
    if (!regionId[i] || (tiles[i]&water)) continue;
    for (const d of directions) {
      const j=i+d*3;
      if (!(tiles[i+d]&walk) && (tiles[j]&water) && !(tiles[j]&walk)) {
        const bank={dry:center(i), wet:center(j), region:regionId[i]};
        shores.push(bank);
        bankZones[zoneOf(bank.dry)].dry.push(bank);
        bankZones[zoneOf(bank.wet)].wet.push(bank);
        break;
      }
    }
  }
}
function nearestBank(origin, fromBoat, radius=38) {
  let best=null, cost=radius*radius;
  const id=regionId[cell(origin.x,origin.y)];
  const side=fromBoat?'wet':'dry';
  const bx=Math.floor(origin.x/bankSpan),by=Math.floor(origin.y/bankSpan);
  const span=Math.ceil(radius/bankSpan);
  for (let y=Math.max(0,by-span);y<=Math.min(by+span,bankRows-1);y++) {
    for (let x=Math.max(0,bx-span);x<=Math.min(bx+span,bankColumns-1);x++) {
      const group=bankZones[y*bankColumns+x][side];
      for (const bank of group) {
        if (!fromBoat && bank.region!==id) continue;
        const target=bank[side];
        const q=(origin.x-target.x)**2+(origin.y-target.y)**2;
        if (q<cost) { cost=q; best=bank; }
      }
    }
  }
  return best;
}
function nearest(x,y,mode,radius=42) {
  if (allowed(x,y,mode)) return point(x,y);
  const cx=Math.floor(x/G), cy=Math.floor(y/G), r=Math.ceil(radius/G);
  let best=null, cost=radius**2;
  for (let j=Math.max(0,cy-r);j<=Math.min(rows-1,cy+r);j++) {
    for (let k=Math.max(0,cx-r);k<=Math.min(cols-1,cx+r);k++) {
      const i=j*cols+k;
      if (!(tiles[i]&mode)) continue;
      const p=center(i);
      const q=(x-p.x)**2+(y-p.y)**2;
      if (q<cost) { best=p; cost=q; }
    }
  }
  return best;
}
// A* uses a generation counter so a short trip never clears the entire map.
const costs=new Int32Array(size);
const parents=new Int32Array(size);
const seen=new Uint32Array(size), closed=new Uint32Array(size);
let generation=0, path=null;
function search(from,to,mode) {
  const start=cell(from.x,from.y), dest=cell(to.x,to.y);
  if (!(tiles[start]&mode) || !(tiles[dest]&mode)) return [];
  if (start===dest) return [point(to.x,to.y)];
  const gx=dest%cols, gy=Math.floor(dest/cols);
  const heap=[];
  const offsets=[1,-1,cols,-cols,cols+1,cols-1,-cols+1,-cols-1];
  function push(i,priority) {
    let index=heap.length;
    while (index>0) {
      const up=(index-1)>>1;
      if (heap[up].priority<=priority) break;
      heap[index]=heap[up]; index=up;
    }
    heap[index]={i,priority};
  }
  function pop() {
    const first=heap[0], tail=heap.pop();
    if (heap.length) {
      let n=0;
      while (n*2+1<heap.length) {
        let next=n*2+1;
        if (next+1<heap.length && heap[next+1].priority<heap[next].priority) next++;
        if (heap[next].priority>=tail.priority) break;
        heap[n]=heap[next]; n=next;
      }
      heap[n]=tail;
    }
    return first.i;
  }
  generation++;
  seen[start]=generation; costs[start]=0; parents[start]=-1;
  push(start,0);
  while (heap.length) {
    const i=pop();
    if (closed[i]===generation) continue;
    closed[i]=generation;
    if (i===dest) {
      const points=[];
      for (let j=dest;j!==start;j=parents[j]) points.push(center(j));
      points.reverse();
      points.push(point(to.x,to.y));
      return smoothRoute(from,points,mode);
    }
    for (let k=0;k<offsets.length;k++) {
      const offset=offsets[k], j=i+offset;
      if (!(tiles[j]&mode) || closed[j]===generation) continue;
      const diagonal=k>3;
      if (diagonal) {
        const dx=k===4||k===6 ? 1 : -1;
        if (!(tiles[i+dx]&mode) || !(tiles[j-dx]&mode)) continue;
      }
      const cost=costs[i]+(diagonal ? 14 : 10)+(mode===walk && !(tiles[j]&road) ? 5 : 0);
      if (seen[j]===generation && cost>=costs[j]) continue;
      seen[j]=generation;
      costs[j]=cost;
      parents[j]=i;
      const dx=Math.abs(gx-j%cols), dy=Math.abs(gy-Math.floor(j/cols));
      push(j,cost+10*Math.max(dx,dy)+4*Math.min(dx,dy));
    }
  }
  return [];
}
function clearLine(a,b,mode) {
  const n=Math.ceil(distance(a,b)/1.15);
  let previous=cell(a.x,a.y);
  for (let j=1;j<=n;j++) {
    const k=cell(a.x+(b.x-a.x)*j/n,a.y+(b.y-a.y)*j/n);
    if (!(tiles[k]&mode)) return false;
    if (k!==previous && k%cols!==previous%cols && Math.abs(k-previous)>1) {
      const dx=k%cols-previous%cols;
      if (!(tiles[previous+dx]&mode) || !(tiles[k-dx]&mode)) return false;
    }
    previous=k;
  }
  return true;
}
function smoothRoute(from,points,mode) {
  const result=[];
  let a=from;
  for (let i=0;i<points.length;) {
    let j=Math.min(i+9,points.length-1);
    while (j>i && !clearLine(a,points[j],mode)) j--;
    a=points[j];
    result.push(a);
    i=j+1;
  }
  return result;
}
function makeLeg(goal) {
  const mode=travelMode(), targetMode=goal.mode||walk;
  const targetRegion=regionId[cell(goal.x,goal.y)];
  const startRegion=regionId[cell(player.x,player.y)];
  if (mode===targetMode && (mode===water || startRegion===targetRegion)) {
    return {end:goal, transfer:null};
  }
  let best=null, score=Infinity;
  for (const bank of shores) {
    if (bank.region!==(isBoat() ? targetRegion : startRegion)) continue;
    const a=isBoat() ? bank.wet : bank.dry;
    const b=isBoat() ? bank.dry : bank.wet;
    const cost=distance(a,player)*(isBoat() ? .28 : 1)+distance(b,goal)*(isBoat() ? 1 : .65);
    if (cost<score) {score=cost;best=bank;}
  }
  return best ? {end:isBoat() ? best.wet : best.dry, transfer:best} : null;
}
function startRoute(goal,auto=false,act=false) {
  if (!goal) {path=null;return false;}
  const leg=makeLeg(goal);
  const points=leg ? search(player,leg.end,travelMode()) : [];
  if (!points.length) {
    if (auto) notice(tr('No clear path. Try a nearby spot.','前路不通，试试附近的空地。'));
    path=null;
    return false;
  }
  // Show the trip beyond the landing too. A short sea leg can end right by the hull.
  const targetMode=goal.mode||walk;
  const landing=leg.transfer && targetMode!==travelMode()
    ? (targetMode===walk ? leg.transfer.dry : leg.transfer.wet) : null;
  const onward=landing ? [landing,...search(landing,goal,targetMode)] : [];
  path={goal,auto,act,points,onward,index:0,anchor:point(player.x,player.y),mode:travelMode(),...leg};
  lastGuide=clock;
  return true;
}
function guide(force=false) {
  if (path?.auto) return;
  if (!force && clock-lastGuide<.34) return;
  const goal=taskTarget();
  if (!goal) { path=null;lastGuide=clock;return; }
  lastGuide=clock;
  if (!force && path && path.goal===goal && path.mode===travelMode()) {
    if (distance(player,path.anchor)<=11) return;
    // Retain the tail while the next waypoint is still close and unobstructed.
    const limit=Math.min(path.points.length-1,path.index+3);
    for (let j=limit;j>=path.index;j--) {
      const next=path.points[j];
      if (distance(player,next)<=54 && clearLine(player,next,path.mode)) {
        path.index=j;
        path.anchor=point(player.x,player.y);
        return;
      }
    }
  }
  startRoute(goal);
}
function routePoints(includeLanding=true) {
  if (!path) return [];
  const points=[point(player.x,player.y),...path.points.slice(path.index)];
  return includeLanding ? points.concat(path.onward) : points;
}
function stopTravel() {
  path=null;
  guide(true);
}
function arrive() {
  const done=path;
  path=null;
  if (done.transfer) {
    crossBank(done.transfer);
    startRoute(done.goal,true,done.act);
    return;
  }
  if (done.act && done.goal.kind!=='spark') perform(done.goal);
  guide(true);
  refreshContext();
}
function walkPath(budget) {
  let traveled=0;
  while (budget>.0001 && path?.auto) {
    const dest=path.points[path.index];
    const dx=dest.x-player.x, dy=dest.y-player.y, length=hypot(dx,dy);
    if (length>.001) face(dx,dy);
    const amount=Math.min(budget,length);
    if (length>0) {
      player.x+=dx*amount/length;
      player.y+=dy*amount/length;
    }
    traveled+=amount;
    budget-=amount;
    if (length<=amount+.0001) {
      player.x=dest.x;player.y=dest.y;
      if (++path.index>=path.points.length) {arrive();break;}
    }
  }
  return traveled;
}
