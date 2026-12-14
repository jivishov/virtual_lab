import {visorTemplate} from './template.js';
import {installVisorHands} from './hands.js';
import {q as $,el,all,btn,ib,toggle,isChecked,actionRow} from '../../ui.js';
import {depthOn} from '../../optics.js';

export function installVisor(app,actions){
  const root=document,bench=el('.bench'),board=$('stage');
  document.body.insertAdjacentHTML('beforeend',visorTemplate);
  board.insertAdjacentHTML('afterbegin','<div class="v-environment" aria-hidden="true"><div id="v-image-frame"><canvas id="v-live-image" hidden></canvas><canvas id="v-person" hidden></canvas></div></div>');
  $('visor').insertAdjacentHTML('afterbegin','<div id="v-trace-frame"><canvas id="v-trace" hidden></canvas></div>');
  const header=el('.v-top'),wings=['left','right'],positions=new Map();
  const compact=matchMedia('(max-width: 950px), (max-height: 595px)');
  const handShelf=$('v-hand-shelf'),sources=$('v-hand-sources');
  let active=false,hintTimer=0,shownModel=null,focused=false;
  const replace=(id,html)=>{
    const node=$(id);
    if(node._html===html)return;
    node._html=html;
    const scroll=node.scrollTop;
    node.innerHTML=html;node.scrollTop=scroll;
  };
  function setHandTray(on){
    handShelf.hidden=!on;
    $('visor').classList.toggle('hand-tray-on',on);
    $('fold-left').querySelector('strong').textContent=on?'Atom controls':'Particle tray';
  }
  function backdrop(name){
    if(document.body.dataset.backdropScene===name)return;
    document.body.dataset.backdropScene=name;
    document.body.classList.toggle('has-backdrop',name!=='studio');
    app.viewer.draw();
  }
  function hint(text){
    if(!active)return;
    const el=$('v-feedback');clearTimeout(hintTimer);el.textContent=text;el.hidden=false;
    hintTimer=setTimeout(()=>{el.hidden=true;},5500);
  }
  const wing=side=>$('body-'+side).parentElement;
  function fold(side,open){
    if(compact.matches&&open){const other=side==='left'?'right':'left';if(!$('body-'+other).hidden)fold(other,false);}
    const el=wing(side);el.dataset.open=String(open);$('body-'+side).hidden=!open;
    el.querySelector('.v-fold').setAttribute('aria-expanded',String(open));
    if(open&&positions.has(side))movePanel(side,0,0);
  }
  function prepareDrop(){
    if(active&&compact.matches&&!handShelf.hidden)for(const side of wings)fold(side,false);
  }
  function movePanel(side,dx,dy){
    const el=wing(side),rect=el.getBoundingClientRect(),bounds=$('visor').getBoundingClientRect();
    const body=$('body-'+side),content=body.hidden?rect:body.getBoundingClientRect();
    const left=Math.min(rect.left,content.left),right=Math.max(rect.right,content.right);
    const bottom=Math.max(rect.bottom,content.bottom);
    const val=positions.get(side)||{x:0,y:0};
    val.x+=Math.max(bounds.left+4-left,Math.min(bounds.right-4-right,dx));
    val.y+=Math.max(bounds.top+4-rect.top,Math.min(bounds.bottom-4-bottom,dy));
    positions.set(side,val);el.style.setProperty('--move-x',val.x+'px');el.style.setProperty('--move-y',val.y+'px');
  }
  function resetLayout(){for(const side of wings){positions.delete(side);wing(side).style.removeProperty('--move-x');wing(side).style.removeProperty('--move-y');fold(side,!compact.matches);}}
  const disclosure=$('v-lab-controls'),brand=header.querySelector('.v-brand');
  const secondary=disclosure.getAttribute('aria-controls').split(' ').map($);
  let layoutBeforeHands=null;
  function showLabControls(show){
    for(const el of secondary)el.hidden=!show;
    disclosure.setAttribute('aria-expanded',String(show));
    bench.classList.toggle('hand-controls-closed',!show);
    focused=!show;
    if(app.viewer.scene.atomic){app.viewer.scene.atomic.focusView=focused;app.viewer.draw();}
  }
  disclosure.onclick=()=>showLabControls(disclosure.getAttribute('aria-expanded')==='false');
  function setHandFocus(on){
    if(on===!!layoutBeforeHands)return;
    const previous=layoutBeforeHands,wasFocused=root.activeElement===disclosure;
    layoutBeforeHands=on?{compact:compact.matches,panels:wings.map(side=>({
      side,open:!$('body-'+side).hidden,offset:{x:0,y:0,...positions.get(side)}
    }))}:null;
    brand.hidden=on;disclosure.hidden=!on;
    showLabControls(!on);
    if(on||!active)return;
    resetLayout();
    if(previous.compact===compact.matches){
      for(const {side,open,offset} of previous.panels){
        fold(side,open);
        if(offset.x||offset.y)movePanel(side,offset.x,offset.y);
      }
    }
    if(wasFocused)$('v-hands').focus({preventScroll:true});
  }
  for(const side of wings){
    const head=wing(side).querySelector('header'),tab=head.querySelector('.v-fold');
    tab.onclick=()=>fold(side,$('body-'+side).hidden);
    const grip=head.querySelector('[data-grip]');let drag=null;
    grip.addEventListener('pointerdown',e=>{if(e.button!==0)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY};grip.setPointerCapture(e.pointerId);});
    grip.addEventListener('pointermove',e=>{if(drag?.id!==e.pointerId)return;movePanel(side,e.clientX-drag.x,e.clientY-drag.y);drag.x=e.clientX;drag.y=e.clientY;});
    for(const type of ['pointerup','pointercancel','lostpointercapture'])grip.addEventListener(type,()=>{drag=null;});
    grip.onkeydown=e=>{const d={ArrowLeft:[-16,0],ArrowRight:[16,0],ArrowUp:[0,-16],ArrowDown:[0,16]}[e.key];if(d){e.preventDefault();movePanel(side,...d);}if(e.key==='Home')resetLayout();};
  }
  compact.addEventListener('change',()=>{if(active)resetLayout();});
  const hands=installVisorHands(root,{...actions,
    plot:$('model'),setHandFocus,setHandTray,prepareDrop,movePanel,hint,backdrop,
    orbit:(x,y)=>app.viewer.drag(x,y,'rotate'),zoom:r=>app.viewer.zoom(r)
  });
  function modal(id){
    hands.cancel();
    const el=$(id);if(!el.open)el.showModal();
    el.querySelector('.v-close')?.focus({preventScroll:true});
  }
  for(const id of ['v-camera-dialog','v-display-dialog']){
    const el=$(id);el.querySelector('.v-close').onclick=()=>el.close();
    el.addEventListener('click',e=>{if(e.target!==el)return;const b=el.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)el.close();});
  }
  const setupTabs=Array.from($('v-camera-dialog').querySelectorAll('[role="tab"]'));
  function chooseSetup(tab,focus=false){
    for(const item of setupTabs){
      const selected=item===tab;
      item.setAttribute('aria-selected',String(selected));item.tabIndex=selected?0:-1;
      $(item.getAttribute('aria-controls')).hidden=!selected;
    }
    if(focus)tab.focus({preventScroll:true});
  }
  for(const [index,tab] of setupTabs.entries()){
    tab.onclick=()=>chooseSetup(tab);
    tab.onkeydown=e=>{
      const next={ArrowRight:1-index,ArrowLeft:1-index,Home:0,End:1}[e.key];
      if(next!==undefined){e.preventDefault();chooseSetup(setupTabs[next],true);}
    };
  }
  $('v-setup').onclick=()=>{modal('v-camera-dialog');hands.setup();};
  $('v-display').onclick=()=>modal('v-display-dialog');
  $('v-reset-layout').onclick=()=>{resetLayout();$('v-display-dialog').close();};
  $('v-model-notes').onclick=()=>{$('v-display-dialog').close();app.act('atomic-notes');};
  $('v-fit').onclick=()=>app.viewer.fit();
  $('v-exit').dataset.do='immerse';
  function sync(html,s){
    if(!active)return;
    const cloud=s.model==='cloud';
    if(shownModel!==null&&shownModel!==cloud)hands.cancel();
    shownModel=cloud;
    wing('right').querySelector('.v-fold strong').textContent=cloud?'Orbital builder':'Energy levels';
    $('v-render-options').hidden=!cloud;
    replace('v-identity',html.identity);
    replace('v-model-slot',html.model);
    replace('body-left',html.particles+html.stats+html.history);
    replace('body-right',html.controls+html.ground);
    replace('v-readout-slot',html.config);
    replace('v-legend',html.legend);
    replace('v-render-slot',html.display);
    const play=app.viewer.animation;
    replace('v-camera-slot',actionRow(
      ib('zoom-out','Minus','Zoom out','secondary')+ib('zoom-in','Plus','Zoom in','secondary')+
      btn('spin',play?'Pause':'Orbit',play?'Pause':'Rotate','secondary grow',isChecked(!!play))+
      ib('fit','Scan','Fit view','secondary'))+
      toggle('depth','Layers3','Perspective depth',depthOn())+
      toggle('atom-axes','Move3d','Axes & labels',s.axes));
    if(sources._particles!==html.particles){
      sources._particles=html.particles;
      sources.replaceChildren(...all('#body-left [data-particle]').map(b=>b.cloneNode(true)));
    }
    for(const side of wings)if(positions.has(side))movePanel(side,0,0);
  }
  function enter(){
    if(active)return;
    active=true;focused=false;$('visor').hidden=false;
    hands.enable(true);resetLayout();
    $('v-exit').focus({preventScroll:true});
  }
  function leave(){
    if(!active)return;
    active=false;
    for(const d of all('.visor-panel[open]'))d.close();
    hands.enable(false);backdrop('studio');shownModel=null;
    $('visor').hidden=true;clearTimeout(hintTimer);$('v-feedback').hidden=true;
    requestAnimationFrame(()=>el('[data-do=immerse]')?.focus({preventScroll:true}));
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&active)hands.stop();});
  return {enter,leave,sync,hint,prepareDrop,get focused(){return focused;},
    resize(){if(active)for(const side of wings)if(positions.has(side))movePanel(side,0,0);}
  };
}
