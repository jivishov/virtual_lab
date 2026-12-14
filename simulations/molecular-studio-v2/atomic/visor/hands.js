import {studioCamera} from './studio-camera.js';
import {openHandDetector} from '../../../molecular-studio/b06-v2/hand-detector.js';
import {HandGestures, playerFrame, steadyHandMotion, steadyCursor} from './view-gestures.js';
import {cameraRect} from './camera-framing.js';
import {createHandOutliner} from './palm-outline.js';
import {PanelPointer} from './panel-pointer.js';
import {PersonCamera} from './person-camera.js';

const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const owner='atomic-visor', preferenceKey='orbit.1.atoms.visor.camera';
const defaults={scale:80,reach:70,center:{x:.5,y:.5},hand:'Auto'};
function preferences() {
  try {
    const p=JSON.parse(localStorage.getItem(preferenceKey))||{};
    const range=(v,a,b,f)=>Number.isFinite(v)?clamp(v,a,b):f;
    return {scale:range(p.scale,50,100,80),reach:range(p.reach,38,95,70),center:{x:range(p.center?.x,0,1,.5),y:range(p.center?.y,0,1,.5)},hand:['Auto','Left','Right'].includes(p.hand)?p.hand:'Auto'};
  } catch {return {...defaults,center:{...defaults.center}};}
}
function cameraError(error) {
  if(error?.name==='NotAllowedError'||error?.name==='SecurityError')return 'Camera access was declined. Allow camera access in your browser and try Hands again.';
  if(error?.name==='NotFoundError')return 'No webcam found. Connect a webcam and try Hands again.';
  if(error?.name==='NotReadableError')return 'The camera is in use. Close the other camera session and retry.';
  return 'Camera unavailable. Open the preview over HTTPS or localhost, then retry.';
}

export function installVisorHands(root,actions) {
  const $=id=>root.getElementById(id), pref=preferences(), host=$('visor');
  const trace=$('v-trace'), image=$('v-live-image'), cutout=$('v-person'), preview=$('v-preview-image');
  const capture=document.createElement('canvas'), ctx=capture.getContext('2d',{alpha:false});
  const painter=createHandOutliner({cameraImage:false}), tracker=new HandGestures();
  const pointer=new PanelPointer(root,actions.movePanel);
  const person=new PersonCamera(cutout,()=>refresh());
  const palm=$('v-palm'), handButton=$('v-hands'), setupButton=$('v-hand-power');
  let active=false,wantHands=false,backdrop='studio',mode='tools',phase='off',error='',model=null,abort=null;
  let loop=0,epoch=0,acquiring=false,busy=false,lastTime=-1,lastSubmit=0,lastSeen=0,handCount=0,carry=null,anchor=null,span=null;
  let aspect=16/9,area,rect,currentPrimary=null,switchCount=0,pendingOpen=0,frameVideo=null,videoCallback=null,presented=-1,lastPresented=-1;
  let hovered=null,palmCandidate=null,pinchAim=null,pinchFrame=null,tipCursor=null,palmCursor=null,framePoint=null,rangeCalibration=null;
  function store(){try{localStorage.setItem(preferenceKey,JSON.stringify(pref));}catch{}}
  function refresh() {
    if(!active)return;
    actions.backdrop(backdrop);
    actions.setHandTray(wantHands&&phase==='ready'&&mode==='tools');
    actions.setHandFocus(wantHands);
    const ready=!!studioCamera.video&&studioCamera.has(owner);
    handButton.setAttribute('aria-pressed',String(wantHands));setupButton.setAttribute('aria-pressed',String(wantHands));
    setupButton.querySelector('span').textContent=wantHands?'Stop hands':'Start hands';
    $('v-switch-camera').disabled=!ready||switchCount<2;
    $('v-mirror').disabled=!ready;$('v-mirror').setAttribute('aria-pressed',String(studioCamera.mirrored));
    root.querySelectorAll('[data-backdrop]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.backdrop===backdrop)));
    $('v-preview-prompt').hidden=ready;$('v-preview').classList.toggle('live',ready);
    $('v-size').value=pref.scale;$('v-size-out').textContent=pref.scale+'%';
    $('v-reach').value=pref.reach;$('v-reach-out').textContent=pref.reach+'%';$('v-hand-pref').value=pref.hand;
    $('v-tools').setAttribute('aria-pressed',String(mode==='tools'));$('v-view').setAttribute('aria-pressed',String(mode==='view'));
    const status=error||(phase==='opening'?'Opening camera…':phase==='loading'?'Loading hand tracker…':phase==='ready'?(handCount?handCount+(handCount===1?' hand tracked':' hands tracked'):'Show an open palm'):(ready?'Camera on':'Mouse / touch'));
    $('v-mode-state').textContent=status.startsWith('Camera access')||error?'Mouse / touch':status;
    host.dataset.tracking=phase==='ready'?(handCount?'tracking':'looking'):'off';
    $('v-camera-status').textContent=error||(backdrop==='person'&&person.state==='error'?'Cutout unavailable. Choose Camera feed or Detector hall.':backdrop==='person'&&person.state==='loading'?'Loading person cutout…':phase==='off'&&!ready?'Camera off. Video stays on this device.':status+'. Video stays on this device.');
    image.hidden=backdrop!=='room'||!ready;cutout.hidden=backdrop!=='person'||!ready;trace.hidden=!wantHands||phase!=='ready';
  }
  function hoverSource(tool){
    if(hovered===tool)return;
    hovered?.removeAttribute('data-hand-pick');hovered=tool;
    if(tool)tool.dataset.handPick='ready';
  }
  function clearCarry(){
    carry?.source.removeAttribute('data-hand-held');carry=null;palmCandidate=pinchAim=pinchFrame=null;hoverSource(null);
    palm.className='';palm.hidden=true;delete palm.dataset.drop;
    actions.plot.classList.remove('drop-target');actions.carrying('');actions.highlight(0);
  }
  function beginCarry(source,hand,contact,origin,frameOffset=null){
    if(carry||source.disabled||!source.isConnected)return;
    const start=contact==='tip'?tipCursor:palmCursor;
    carry={id:hand.id,kind:source.dataset.particle,source,contact,start,origin:origin||start,travel:0,pos:origin||start,frameOffset};
    actions.prepareDrop();
    actions.carrying(carry.kind);
    pointer.cancel();hoverSource(null);palmCandidate=null;source.dataset.handHeld='true';
    const ball=palm.querySelector('.v-held-ball');
    ball.className='v-held-ball '+source.querySelector('.sphere').className;
    ball.textContent=source.querySelector('.sphere').textContent;
  }
  function cancelInteraction(){pointer.cancel();clearCarry();anchor=span=null;}
  function reset(){
    cancelInteraction();tracker.reset();currentPrimary=null;tipCursor=palmCursor=null;
    framePoint=rangeCalibration=null;handCount=0;lastSeen=0;
  }
  function setMode(next){
    if(mode===next)return;
    mode=next;cancelInteraction();refresh();
    actions.hint(next==='tools'?'Pinch and hold a particle, then release it over the atom.':'Close one hand over the atom to rotate. Spread two closed hands to zoom.');
  }
  function drawTo(out,source){
    if(out.width!==source.width||out.height!==source.height){out.width=source.width;out.height=source.height;}
    out.getContext('2d').drawImage(source,0,0);
  }
  function frame(point){
    if(point!==undefined)framePoint=point;
    const b=host.getBoundingClientRect(),benchAspect=b.width/Math.max(b.height,1);
    // A reach/scale slider must stay under the finger while its value is changing.
    if(pointer.adjustingRange)rangeCalibration??={scale:pref.scale,reach:pref.reach};
    else rangeCalibration=null;
    const calibration=rangeCalibration||pref;
    area=playerFrame(pref.center,calibration.reach/100,aspect,benchAspect);
    rect=cameraRect(aspect,benchAspect,calibration.scale/100,area,framePoint);
    for(const node of [$('v-image-frame'),$('v-trace-frame')]){
      node.style.left=rect.left*100+'%';node.style.top=rect.top*100+'%';node.style.width=rect.width*100+'%';node.style.height=rect.height*100+'%';
      node.style.transform=studioCamera.mirrored?'scaleX(-1)':'none';
    }
    const guide=$('v-reach-frame');
    Object.assign(guide.style,{left:area.left*100+'%',top:area.top*100+'%',width:area.width*100+'%',height:area.height*100+'%'});
    $('v-preview').style.setProperty('--video-aspect',aspect);$('v-preview').style.aspectRatio=aspect;preview.style.transform=studioCamera.mirrored?'scaleX(-1)':'none';
    return p=>({x:b.left+(rect.left+p.x*rect.width)*b.width,y:b.top+(rect.top+p.y*rect.height)*b.height});
  }
  function showPalm(pos,target){
    palm.hidden=false;palm.style.transform='translate3d('+pos.x+'px,'+pos.y+'px,0) translate(-50%,-50%)';
    palm.className=carry?'holding '+carry.kind:'';
    if(!carry)return;
    const name=carry.kind.slice(0,-1);
    const label=target?(target.valid?'Release · '+target.label:target.label):name[0].toUpperCase()+name.slice(1);
    const bubble=palm.querySelector('.v-held-label');
    if(bubble.textContent!==label)bubble.textContent=label;
    palm.dataset.drop=target?(target.valid?'ready':'full'):'outside';
    bubble.classList.toggle('at-top',pos.y<70);bubble.classList.toggle('at-left',pos.x<90);
    bubble.classList.toggle('at-right',pos.x>host.clientWidth-90);
  }
  function placeOrCarry(hand,pos,stamp){
    const pinch=carry.contact==='tip';
    const opening=pinch?hand.pinch>.55:hand.openness>=.7;
    // Pick up where the open finger aimed, then retire the small pinch offset
    // as the student moves away. Both the drop test and held ball use this point.
    const travel=Math.hypot(pos.x-carry.start.x,pos.y-carry.start.y);
    carry.travel=Math.max(carry.travel,travel);
    const offset=1-Math.min(1,carry.travel/36);
    pos={x:pos.x+(carry.origin.x-carry.start.x)*offset,y:pos.y+(carry.origin.y-carry.start.y)*offset};
    if(carry.missing && opening){clearCarry();return;}
    carry.missing=false;
    if(opening){
      // The fingers separate on release. Keep the point where the held ball last touched the model.
      if(carry.releaseSince==null){carry.releaseSince=stamp;carry.releasePos=carry.pos||pos;}
      pos=carry.releasePos;
    }else{carry.releaseSince=null;carry.pos=pos;}
    const over=overStage(hit(pos.x,pos.y));
    const target=over?actions.dropTarget(carry.kind,pos.x,pos.y):null;
    actions.plot.classList.toggle('drop-target',!!target?.valid);actions.highlight(target?.valid?target.shell:0);
    const released=pinch?(opening&&stamp-carry.releaseSince>=65):hand.phase==='release';
    if(released){
      if(target?.valid)actions.drop(carry.kind,pos.x,pos.y);
      else if(target)actions.hint(target.label+'.');
      clearCarry();return;
    }
    showPalm(pos,target);
  }
  function hit(x,y){return root.elementFromPoint(x,y);}
  function overStage(el){return el?.id==='model'||!!el?.closest('#model');}
  function rememberOpenPalm(hand,tool,stamp){
    const same=palmCandidate?.tool===tool;
    palmCandidate={tool,since:same?palmCandidate.since:stamp,seen:stamp,pos:palmCursor,
      palm:hand.palm,frameOffset:{x:hand.indexTip.x-hand.palm.x,y:hand.indexTip.y-hand.palm.y}};
  }
  const handDistance=(a,b)=>Math.hypot((a.x-b.x)*aspect,a.y-b.y);
  function rememberPinchAim(hand,stamp){
    if(!pointer.ready||pointer.press||pinchFrame||hand.pinch<.60||hand.curled[0])return;
    // Keep the last open aim through the approach of thumb and finger.
    if(pinchAim&&stamp-pinchAim.stamp<650&&hand.pinch<pinchAim.gap-.05&&handDistance(hand.palm,pinchAim.palm)<.04)return;
    pinchAim=pointer.aim?.el?{aim:pointer.aim,tip:hand.indexTip,palm:hand.palm,gap:hand.pinch,stamp}:null;
  }
  function pinchOffset(hand,stamp){
    if(pinchFrame){
      if(carry||pointer.press)return pinchFrame.offset;
      pinchFrame.gap=Math.min(pinchFrame.gap,hand.pinch);
      if(stamp-pinchFrame.since<500&&hand.pinch<Math.max(.64,pinchFrame.gap+.14))return pinchFrame.offset;
      pinchFrame=null;
    }
    const a=pinchAim;
    if(!a||stamp-a.stamp>=650||hand.pinch>=.75||a.gap-hand.pinch<.1)return null;
    const palmTravel=handDistance(a.palm,hand.palm);
    // When the fingertip folds toward the thumb over a stationary palm,
    // subsequent movement follows the palm with the original pointing offset.
    if(palmTravel>.04||handDistance(a.tip,hand.indexTip)<1.45*palmTravel+.0025)return null;
    if(pointer.press?pointer.press.el!==a.aim.el:!pointer.retainAim(a.aim))return null;
    const offset={x:a.tip.x-a.palm.x,y:a.tip.y-a.palm.y};
    pinchFrame={offset,since:stamp,gap:hand.pinch};
    return offset;
  }
  function observe(events,visible,stamp){
    const count=visible.length;
    if(count!==handCount){handCount=count;refresh();}
    if(count)lastSeen=performance.now();
    const allowed=e=>pref.hand==='Auto'||e.label===pref.hand;
    if(carry&&events.some(e=>e.id===carry.id&&e.phase==='lost'))clearCarry();
    const owner=carry?.id??currentPrimary;
    const missing=events.some(e=>e.id===owner&&e.phase==='missing');
    const primary=visible.find(e=>e.id===owner)||(!carry&&!missing?visible.find(allowed):null);
    if(!primary){
      pointer.cancel();hoverSource(null);palmCandidate=pinchAim=null;anchor=span=null;
      if(!carry)pinchFrame=null;
      if(carry){
        carry.missing=true;carry.releaseSince=null;delete palm.dataset.drop;
        actions.plot.classList.remove('drop-target');actions.highlight(0);
      }else palm.hidden=true;
      return;
    }
    if(primary.id!==currentPrimary){
      cancelInteraction();currentPrimary=primary.id;tipCursor=palmCursor=null;
    }
    const modal=root.querySelector('dialog[open]');
    // Keep the last open-hand frame while a palm over a swatch closes. Curling
    // stationary fingers must not pan the camera away from that swatch.
    const closingPalm=primary.curled[0]&&(primary.intent==='palm'||primary.grip==='palm');
    const candidate=palmCandidate;
    const palmPickup=!carry&&!modal&&!pointer.press&&candidate&&closingPalm&&
      candidate.seen-candidate.since>=60&&stamp-candidate.seen<550&&
      Math.hypot((primary.palm.x-candidate.palm.x)*aspect,primary.palm.y-candidate.palm.y)<.07&&
      !(primary.pinch<.55&&pointer.aim?.el);
    const palmOffset=carry?.frameOffset||(palmPickup?candidate.frameOffset:null);
    const fingerOffset=palmOffset?null:pinchOffset(primary,stamp);
    const offset=palmOffset||fingerOffset;
    const reference=offset?{x:primary.palm.x+offset.x,y:primary.palm.y+offset.y}:primary.indexTip;
    const map=frame(reference);
    tipCursor=steadyCursor(tipCursor,map(fingerOffset?reference:primary.indexTip),stamp);
    palmCursor=steadyCursor(palmCursor,map(primary.palm),stamp);
    if(carry){
      if(modal){clearCarry();return;}
      placeOrCarry(primary,carry.contact==='tip'?tipCursor:palmCursor,stamp);return;
    }
    if(palmPickup){
      pointer.cancel();hoverSource(candidate.tool);showPalm(palmCursor,null);
      if(primary.phase==='press'){
        beginCarry(candidate.tool,primary,'palm',candidate.pos,candidate.frameOffset);
        placeOrCarry(primary,palmCursor,stamp);
      }
      return;
    }
    const pickParticle=mode==='tools'&&!modal?(source,origin)=>beginCarry(source,primary,'tip',origin):null;
    const used=pointer.update(primary,{...tipCursor,stamp,pickParticle});
    if(carry){placeOrCarry(primary,tipCursor,stamp);return;}
    if(!active||!wantHands||currentPrimary!==primary.id)return;
    rememberPinchAim(primary,stamp);
    const under=hit(palmCursor.x,palmCursor.y);
    const tool=mode==='tools'&&!modal?under?.closest('[data-particle]'):null;
    if(primary.openness>=.7&&primary.pinch>.55){
      if(tool&&!primary.curled[0]&&!pointer.press&&(!pointer.hover||pointer.hover===tool))
        rememberOpenPalm(primary,tool,stamp);
      else palmCandidate=null;
    }else if(candidate&&stamp-candidate.seen>=550)palmCandidate=null;
    if(used||modal){
      hoverSource(pointer.hover?.dataset.particle?pointer.hover:null);
      palm.hidden=true;anchor=span=null;return;
    }
    if(mode==='view'){
      hoverSource(null);palm.hidden=true;
      const held=visible.filter(e=>e.grip&&e.phase!=='release').map(e=>({id:e.id,...map(e.palm)})).filter(p=>overStage(hit(p.x,p.y)));
      if(held.length)pointer.cursor.hidden=true;
      if(held.length===2){
        const distance=Math.hypot(held[0].x-held[1].x,held[0].y-held[1].y);
        if(distance>20){if(span&&Math.abs(distance-span)>2){actions.zoom(distance/span);span=distance;}else if(!span)span=distance;}
        anchor=null;
      }else if(held.length===1){
        span=null;const p=held[0],delta=steadyHandMotion(anchor?.id===p.id?anchor:null,p,3);
        anchor={id:p.id,...delta};if(delta.dx||delta.dy)actions.orbit(delta.dx,delta.dy);
      }else anchor=span=null;
      return;
    }
    hoverSource(palmCandidate?.tool||null);
    palm.hidden=true;
  }
  async function infer(stamp,token,detector,source,mirrored){
    busy=true;
    try{
      const result=await detector.detect(capture,stamp);
      if(token!==epoch||detector!==model||source!==studioCamera.video||mirrored!==studioCamera.mirrored)return;
      const events=tracker.update(result,stamp,aspect,mirrored,carry?.id??(pointer.press?currentPrimary:null));
      const visible=events.filter(e=>e.points);
      observe(events,visible,stamp);
      if(token!==epoch||!active||!wantHands)return;
      if(visible.length||!events.some(e=>e.phase==='missing'))painter(trace,capture,visible,rect?.width*host.clientWidth/capture.width);
      if(backdrop==='room')drawTo(image,capture);
      if($('v-camera-dialog').open){drawTo(preview,capture);preview.getContext('2d').drawImage(trace,0,0,preview.width,preview.height);}
    }catch{
      if(token===epoch&&abort&&!abort.signal.aborted){changeHands(false);error='Hand tracking stopped. Select Hands to retry.';actions.hint(error);refresh();}
    }finally{if(token===epoch)busy=false;}
  }
  function watchFrames(video){
    if(frameVideo===video)return;
    if(videoCallback!=null)frameVideo?.cancelVideoFrameCallback?.(videoCallback);
    frameVideo=video;videoCallback=null;presented=lastPresented=-1;
    if(!video?.requestVideoFrameCallback)return;
    const delivered=(_,info)=>{
      if(video!==frameVideo)return;
      presented=info.presentedFrames;
      videoCallback=video.requestVideoFrameCallback(delivered);
    };
    videoCallback=video.requestVideoFrameCallback(delivered);
  }
  function tick(time) {
    loop=0;
    const video=studioCamera.video;
    if(!active||!studioCamera.has(owner)||!video)return;
    loop=requestAnimationFrame(tick);
    if(video.readyState<2||!video.videoWidth||!video.videoHeight)return;
    aspect=video.videoWidth/video.videoHeight;
    if(backdrop==='person')person.update(video,time);
    if(!busy&&lastSeen&&time-lastSeen>600){
      reset();frame(null);refresh();trace.getContext('2d').clearRect(0,0,trace.width,trace.height);
    }
    // Some browsers round media time or throttle presentation callbacks for a hidden video.
    if(busy||(video.currentTime===lastTime&&presented===lastPresented)||time-lastSubmit<(model?30:55))return;
    lastPresented=presented;
    lastTime=video.currentTime;lastSubmit=time;
    if(!model)frame(null);
    const width=Math.min(video.videoWidth,640),height=Math.round(width/aspect);
    if(capture.width!==width||capture.height!==height){capture.width=width;capture.height=height;}
    ctx.drawImage(video,0,0,width,height);
    if(wantHands&&model)void infer(time,epoch,model,video,studioCamera.mirrored);
    else{if($('v-camera-dialog').open)drawTo(preview,capture);if(backdrop==='room')drawTo(image,capture);}
  }
  function stopModel(){abort?.abort();abort=null;model?.close();model=null;busy=false;epoch++;reset();trace.getContext('2d').clearRect(0,0,trace.width,trace.height);}
  function release(){
    pendingOpen++;acquiring=false;watchFrames(null);cancelAnimationFrame(loop);loop=0;lastTime=-1;stopModel();person.setVideo(null);
    studioCamera.release(owner);phase='off';preview.getContext('2d').clearRect(0,0,preview.width,preview.height);refresh();
  }
  function sync(){
    if(!active)return;
    const video=studioCamera.video;
    if(!wantHands&&(backdrop==='studio'||backdrop==='lab')){if(acquiring||studioCamera.has(owner)||model||abort)release();return;}
    if(!video||!studioCamera.has(owner)){
      if(acquiring)return;
      acquiring=true;const id=++pendingOpen;phase='opening';refresh();
      studioCamera.use(owner).then(()=>{if(id!==pendingOpen)return;acquiring=false;sync();},e=>{
        if(id!==pendingOpen)return;acquiring=false;wantHands=false;backdrop='studio';phase='off';
        error=cameraError(e);actions.hint(error);refresh();
      });
      return;
    }
    watchFrames(video);person.setVideo(backdrop==='person'?video:null);
    if(!loop)loop=requestAnimationFrame(tick);
    if(wantHands&&!abort&&!model){
      phase='loading';abort=new AbortController();const controller=abort;
      Promise.resolve((globalThis.orbitOfflineDetector||openHandDetector)(controller.signal)).then(detector=>{
        if(controller!==abort||controller.signal.aborted){detector.close();return;}
        model=detector;phase='ready';refresh();
      },()=>{
        if(controller!==abort||controller.signal.aborted)return;
        changeHands(false);error='The hand tracker could not load. Select Hands to retry.';actions.hint(error);refresh();
      });
    }else if(!wantHands)phase='off';
    refresh();
  }
  function changeHands(on){error='';wantHands=on;if(on){actions.hint('Point at a control, pinch, then release to select. Hold a particle to drag it to the atom.');}if(!on){stopModel();phase='off';}sync();refresh();}
  function updateBackdrop(value){backdrop=value;error='';if(value==='person'&&person.state==='error')person.setVideo(studioCamera.video,true);sync();refresh();}
  function cameraChanged(){
    if(!active)return;
    const video=studioCamera.video;
    if(studioCamera.has(owner)&&video){
      const initial=video!==cameraChanged.prior;cameraChanged.prior=video;
      if(initial){lastTime=-1;studioCamera.inputs().then(devices=>{switchCount=devices.length;refresh();});}
      reset();frame(null);sync();
    }else if(!acquiring&&!video&&(model||abort||phase==='ready'||backdrop==='person'||backdrop==='room')){
      wantHands=false;backdrop='studio';release();error='Camera stopped. Select Hands to restart.';refresh();
    }
  }
  studioCamera.events.addEventListener('change',cameraChanged);
  $('v-hands').onclick=setupButton.onclick=()=>changeHands(!wantHands);
  $('v-mirror').onclick=()=>{pref.center.x=1-pref.center.x;store();studioCamera.flip();};
  $('v-switch-camera').onclick=async()=>{try{await studioCamera.switchDevice();}catch{error='Could not switch cameras. The previous camera is still selected.';refresh();}};
  root.querySelectorAll('[data-backdrop]').forEach(b=>b.onclick=()=>updateBackdrop(b.dataset.backdrop));
  for(const [id,key] of [['v-size','scale'],['v-reach','reach']])$(id).oninput=e=>{pref[key]=Number(e.target.value);store();frame();refresh();};
  $('v-hand-pref').onchange=e=>{pref.hand=e.target.value;reset();store();};
  function center(x,y){pref.center={x:clamp(x,0,1),y:clamp(y,0,1)};store();frame();}
  $('v-preview').onclick=e=>{const b=e.currentTarget.getBoundingClientRect();if(e.detail||e.clientX||e.clientY)center((e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height);};
  $('v-preview').onkeydown=e=>{const d={ArrowLeft:[-.025,0],ArrowRight:[.025,0],ArrowUp:[0,-.025],ArrowDown:[0,.025]}[e.key];if(d){e.preventDefault();center(pref.center.x+d[0],pref.center.y+d[1]);}if(e.key==='Home')center(.5,.5);};
  $('v-tools').onclick=()=>setMode('tools');$('v-view').onclick=()=>setMode('view');
  new ResizeObserver(()=>{if(active){tipCursor=palmCursor=null;frame();}}).observe(host);
  return {
    enable(on){if(active===on)return;active=on;error='';
      if(on){mode='tools';frame(null);refresh();}
      else{actions.setHandFocus(false);actions.setHandTray(false);wantHands=false;backdrop='studio';release();pointer.releaseLayer();}
    },
    stop(){wantHands=false;backdrop='studio';release();},
    cancel:cancelInteraction, setup(){frame();refresh();}
  };
}
