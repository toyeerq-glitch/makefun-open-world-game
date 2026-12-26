'use strict';

function releaseInputs() {
  pressed.clear();
  moveX=moveY=0;
  if (pointer && canvas.hasPointerCapture(pointer.id)) canvas.releasePointerCapture(pointer.id);
  pointer=null;
  $('stick').hidden=true;
}
function inputStart(e) {
  if (sheet.open || pointer || !e.isPrimary || e.button!==0) return;
  canvas.focus({preventScroll:true});
  pointer={id:e.pointerId,x:e.clientX,y:e.clientY,drag:false};
  canvas.setPointerCapture(e.pointerId);
}
function inputDrag(e) {
  if (!pointer || pointer.id!==e.pointerId) return;
  const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y,length=hypot(dx,dy);
  if (!pointer.drag && length<10) return;
  pointer.drag=true;
  const stick=$('stick');
  stick.hidden=false;
  stick.style.left=pointer.x+'px';stick.style.top=pointer.y+'px';
  moveX=dx/Math.max(39,length);
  moveY=dy/Math.max(39,length);
  stick.firstElementChild.style.transform='translate('+round(moveX*31)+'px,'+round(moveY*31)+'px)';
}
function inputEnd(e) {
  if (!pointer || pointer.id!==e.pointerId) return;
  const single=!pointer.drag && e.type==='pointerup';
  const rect=canvas.getBoundingClientRect();
  const x=camera.left+(e.clientX-rect.left)/camera.scale;
  const y=camera.top+(e.clientY-rect.top)/camera.scale;
  releaseInputs();
  if (single) clickGround(x,y);
}
const directions=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight','ShiftLeft','ShiftRight']);
function keyboard(e) {
  if (e.metaKey || e.altKey || e.ctrlKey || e.isComposing) return;
  if (sheet.open) {
    if (e.code==='KeyM' || e.code==='KeyQ') {
      e.preventDefault();
      if (e.repeat) return;
      const kind=e.code==='KeyM'?'map':'journal';
      if (sheet.dataset.view===kind) closeSheet();
      else if (kind==='map') openMap();
      else openJournal();
    }
    return;
  }
  if (e.code==='Space' && e.target instanceof HTMLButtonElement) return;
  if (directions.has(e.code)) {
    e.preventDefault();
    pressed.add(e.code);
    return;
  }
  if (e.repeat) return;
  switch(e.code) {
    case 'Space':case 'KeyE': refreshContext();perform(currentAction);break;
    case 'KeyR':ride();break;
    case 'KeyB':launchOrLand();break;
    case 'KeyM':openMap();break;
    case 'KeyQ':openJournal();break;
    case 'KeyT':cycleTime();break;
    case 'Equal':case 'NumpadAdd':zoomBy(.1);break;
    case 'Minus':case 'NumpadSubtract':zoomBy(-.1);break;
    case 'Digit0':player.zoom=1;resize();save();break;
    case 'Escape':
      if (path?.auto) stopTravel();
      else openGuide();
      break;
    case 'Slash':case 'F1':openGuide();break;
    default:return;
  }
  e.preventDefault();
}
function bind() {
  for (const [id,fn] of [
    ['openMap',openMap],['mini',openMap],['quest',openJournal],['closeSheet',closeSheet],
    ['ride',ride],['boat',launchOrLand],['interact',()=>{refreshContext();perform(currentAction);}],
    ['time',cycleTime],['help',openGuide],['moveHelp',openGuide],
    ['language',()=>{
      player.lang=zh()?'en':'zh';updateHud();save();
      $('notice').classList.remove('visible');
    }]
  ]) {
    $(id).addEventListener('click',()=>{
      fn();
      if (!sheet.open) canvas.focus({preventScroll:true});
    });
  }
  sheet.addEventListener('cancel',e=>{e.preventDefault();closeSheet();});
  sheet.addEventListener('click',e=>{
    if (e.target!==sheet) return;
    const box=sheet.getBoundingClientRect();
    if (e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom) closeSheet();
  });
  canvas.addEventListener('pointerdown',inputStart);
  canvas.addEventListener('pointermove',inputDrag);
  canvas.addEventListener('pointerup',inputEnd);
  canvas.addEventListener('pointercancel',inputEnd);
  canvas.addEventListener('lostpointercapture',e=>{if(pointer?.id===e.pointerId)releaseInputs();});
  canvas.addEventListener('contextmenu',e=>{e.preventDefault();stopTravel();});
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();
    if (!sheet.open && e.deltaY!==0) zoomBy(-Math.sign(e.deltaY)*.1);
  },{passive:false});
  window.addEventListener('keydown',keyboard);
  window.addEventListener('keyup',e=>pressed.delete(e.code));
  window.addEventListener('resize',()=>{resize();draw();});
  window.addEventListener('blur',()=>{releaseInputs();save();});
  window.addEventListener('pagehide',save);
  document.addEventListener('visibilitychange',()=>{
    releaseInputs();lastFrame=0;
    if (document.hidden) save();
  });
}
function frame(ms) {
  const dt=lastFrame ? Math.min(.05,Math.max(0,(ms-lastFrame)/1000)) : 0;
  lastFrame=ms;
  if (!sheet.open && !document.hidden) {
    update(dt);draw();
  }
  requestAnimationFrame(frame);
}
function loadArt(filename) {
  return new Promise((resolve,reject)=>{
    const image=new Image();
    image.onload=()=>resolve(image);
    image.onerror=()=>reject(new Error('Cannot decode '+filename));
    image.src='./art/'+filename;
  });
}
async function boot() {
  [groundArt,spriteArt,mapArt]=await Promise.all([
    loadArt('terrain.webp'),loadArt('sprites.png'),loadArt('map.webp')
  ]);
  indexCoast();
  createLabels();
  resize();
  guide(true);
  updateHud();
  bind();
  draw();
  $('loading').hidden=true;
  canvas.focus({preventScroll:true});
  requestAnimationFrame(frame);
}
boot().catch(error=>{
  $('loadText').textContent='Unable to open the valley. '+error.message;
  console.error(error);
});
