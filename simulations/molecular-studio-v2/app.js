import {q,el,all,esc,icon,button,btn,ib,isChecked,menuItem,read,save,toast,showDialog,closeDialog,
  popover,hidePopover,closePopoverAndFocus,nameText,tip} from './ui.js';
import {Viewer,drawScene} from './render.js';
import {displayBar} from './display.js';
import {clamp,turn} from './optics.js';
import {MOLECULES} from '../molecular-studio/b06-v2/chemistry.js';
import {createAtoms} from './atoms.js';
import {createLewis} from './lewis/pad.js';
import {createShapes} from './shapes.js';
import {createBuilder} from './builder.js';
import {createReactions} from './reactions.js';
import {createTools} from './tools.js';
import {createSensors} from './sensors.js';

document.body.dataset.depth=read('perspective',true)?'deep':'flat';
const modeLinks=all('#modes a');
for(const link of modeLinks)link.insertAdjacentHTML('afterbegin',icon(link.dataset.icon,18));
// Mouse and gesture users can page through long lists without swiping.
customElements.define('choice-strip',class extends HTMLElement{
  connectedCallback(){
    const [prev,row,next]=this.children;
    const buttons=()=>{
      prev.disabled=row.scrollLeft<=1;
      next.disabled=row.scrollLeft+row.clientWidth>=row.scrollWidth-1;
    };
    row.onscroll=buttons;
    this.observer=new ResizeObserver(()=>{
      if(!this.clientWidth)return;
      this.removeAttribute('overflow');
      if(row.scrollWidth>this.clientWidth+1){
        const widest=Math.max(...[...row.children].map(item=>item.offsetWidth));
        this.setAttribute('overflow','');
        const gap=parseFloat(getComputedStyle(row).columnGap);
        const available=row.clientWidth-2*parseFloat(getComputedStyle(row).paddingLeft);
        const count=Math.max(1,Math.floor((available+gap)/(widest+gap)));
        this.style.setProperty('--columns',count);
        this.pageWidth=available+gap;
      }
      const active=row.querySelector(':focus')||row.querySelector('[aria-pressed=true]');
      if(active&&this.hasAttribute('overflow')){
        const offset=active.getBoundingClientRect().left-row.getBoundingClientRect().left;
        if(offset<0||offset+active.offsetWidth>row.clientWidth)
          row.scrollLeft+=offset+(active.offsetWidth-row.clientWidth)/2;
      }
      buttons();
    });
    this.observer.observe(this);
  }
  disconnectedCallback(){this.observer.disconnect();}
});
let mode='atoms', active, sensors, tools;
const display=displayBar(q('display-tools'));
const viewer=new Viewer(q('model'),{
  frame(camera){
    display.frame(camera);
    active?.frame?.(camera);
    if(q('orbit-compass')) {
      const {basis}=camera,axes=['x','y','z'];
      for(const [n,id] of axes.entries()){
        const axis=q('axis-'+id),x=basis[0][n]*21,y=-basis[1][n]*21;
        axis.setAttribute('transform','translate('+x+','+y+')');
        q('axis-line-'+id).setAttribute('x2',x);q('axis-line-'+id).setAttribute('y2',y);
      }
    }
  },
  pick:a=>active.pick?.(a),
  move:(...args)=>active.move?.(...args),
  drop:(...args)=>{clearCarry();active.drop?.(...args);},
  cancel:()=>{clearCarry();active?.cancelDrag?.();}
});
function carry(label,x,y) {
  const c=q('carry');c.hidden=false;c.textContent=label;
  c.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-50%)';
  const hover=viewer.hit(x,y,14)?.id;
  if(hover!==viewer.camera.hover){viewer.camera.hover=hover;viewer.draw();}
}
function clearCarry(){
  q('carry').hidden=true;
  if(viewer.camera.hover!=null){viewer.camera.hover=null;viewer.draw();}
}
const studio={
  viewer,carry,clearCarry,render,go,act,display:'ball',get mode(){return mode;},get active(){return active;},
  get sensors(){return sensors;}, get tools(){return tools;},
  activities(name){return modules[name].items();},
  get immersed(){return document.body.classList.contains('immersed');},
  scene(scene,reset=false){
    scene.space=mode!=='atoms'&&this.display==='space';
    scene.guided=mode==='shapes'&&active.practice;
    scene.big=document.body.classList.contains('projector');
    viewer.canvas.setAttribute('aria-label',(active.description||active.label?.()||'Model')+'. Interactive 3D view. Drag or use arrow keys to rotate, plus and minus to zoom. Use the guide for keyboard controls.');
    viewer.set(scene,reset);
  }
};
const modules={atoms:createAtoms(studio),lewis:createLewis(studio),shapes:createShapes(studio),builder:createBuilder(studio),reactions:createReactions(studio)};
tools=createTools(studio);
sensors=createSensors(studio);

function renderNav(){
  for(const link of modeLinks){
    const id=link.dataset.do.split(':')[1];
    link.setAttribute('href',route(id).hash);
    if(mode===id)link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  }
  q('tools').innerHTML=btn('voice','Mic','Voice','sensor',isChecked(sensors.listening)+' aria-label="Voice mode" title="Voice mode"')+
    btn('hands','Hand','Hands','sensor',isChecked(sensors.tracking)+' aria-label="Hands · Hand gestures" title="Hand gestures"')+
    '<i class="rule"></i>'+ib('notes','NotebookPen','Field notes')+ib('menu','Ellipsis','More tools','', 'aria-haspopup="true"',23);
}
function displayTools() {
  display.render(studio);
  el('#model-keys span').textContent=viewer.tool==='pan'?'Pan':'Rotate';
  q('view-tools').innerHTML=ib('rotate','Rotate3d','Rotate model','',isChecked(viewer.tool==='rotate'),22)+
    ib('pan','Move','Pan view','',isChecked(viewer.tool==='pan'))+'<i class="rule"></i>'+
    ib('zoom-in','Plus','Zoom in')+ib('zoom-out','Minus','Zoom out')+ib('fit','Scan','Fit view · Reset to home')+
    '<i class="rule"></i>'+button('projection','3D','ib depth-tool',isChecked(document.body.dataset.depth==='deep')+
       ' aria-label="3D perspective depth" title="3D perspective · Toggle near and far size cues"')+
    ib('spin',viewer.animation?'Pause':'Orbit',viewer.animation?'Pause rotation':'Auto-rotate','',isChecked(!!viewer.animation),21);
}
// Explain the comparison in the existing hint area, leaving the tools free.
function projectionHint(deep){
  const tip=q('stage-tip'),hint=document.createElement('strong');
  const original=[...tip.childNodes];
  hint.className='projection-hint';
  hint.textContent=deep?'3D view · Closer atoms look larger':'Flat view · Distance no longer changes size';
  tip.replaceChildren(hint);
  if(tip.getAttribute('aria-live')!=='polite')q('stage-events').textContent=hint.textContent;
  setTimeout(()=>{if(hint.isConnected)tip.replaceChildren(...original);},2800);
}
function compass(){
  const axes=['x','y','z'];
  q('orient').innerHTML=`<svg id="orbit-compass" width="76" height="76" viewBox="-38 -38 76 76" aria-hidden="true">
    ${axes.map(k=>`<line class="axis ${k}" id="axis-line-${k}" x1="0" y1="0" x2="0" y2="0" stroke-width="2.2"/>`).join('')}
    ${axes.map(k=>`<g class="axis ${k}" id="axis-${k}"><circle r="8"/><text y="3.4" text-anchor="middle">${k.toUpperCase()}</text></g>`).join('')}
    <circle r="2.2" fill="#919abb" opacity="0.2"/></svg>`;
}
function setContent(target,html) {if(q(target).innerHTML!==html)q(target).innerHTML=html;}
function render(reset=false,keep=false){
  const focus=document.activeElement?.dataset?.do;
  const inPanel=document.activeElement?.closest('#panel');
  const stepper=!!document.activeElement?.closest('.particle-stepper');
  const scroll=keep?el('.panel-body')?.scrollTop||0:0;
  const expanded=keep?all('#panel details[open] > summary').map(s=>s.textContent):[];
  if(reset){
    viewer.spin(false);viewer.tool='rotate';clearCarry();
    q('atom-card').hidden=true;
    hidePopover();
  }
  document.body.dataset.mode=mode;
  renderNav();displayTools();
  const view=active.render();
  document.body.dataset.view=view.type||'';
  setContent('lewis-pad',view.pad||'');
  setContent('model-title',view.title);
  q('model-title').classList.toggle('long-name',el('#model-title h1')?.textContent.length>13);
  setContent('panel',view.panel);
  setContent('shelf',view.shelf||'');
  setContent('stage-extra',view.extra||'');
  q('shelf').hidden=!view.shelf;
  q('stage-tip').innerHTML=view.hint||`<span class="desktop-tip">${icon('Mouse',16)} Drag to rotate <b>·</b> Scroll to zoom</span><span class="touch-tip">${icon('Hand',15)} Drag to rotate · Pinch to zoom</span>`;
  if(view.scene)studio.scene(view.scene,reset);
  for(const summary of all('#panel details > summary'))if(expanded.includes(summary.textContent))summary.parentElement.open=true;
  active.afterRender?.();
  tools.speakerUI();
  if(el('.panel-body'))el('.panel-body').scrollTop=scroll;
  // The atomic model switch appears in both the panel and the display bar.
  // Preserve the invoking control when switching models resets the camera.
  if(focus&&(keep||focus.startsWith('atom-model:'))&&!q('sheet').open){
    const candidates=all((stepper?'.particle-stepper ':'')+'[data-do="'+CSS.escape(focus)+'"]',inPanel||document);
    candidates.find(b=>!b.disabled&&b.getClientRects().length&&(!el('dialog[open]')||b.closest('dialog[open]')))?.focus({preventScroll:true});
  }
  document.title=active.label()+' · Molecular Studio';
  if(!keep&&innerWidth<=800&&scrollY>0&&mode==='shapes'&&active.practice){
    const edge=q('panel').getBoundingClientRect().top;
    const top=getComputedStyle(q('stage')).position==='sticky'?q('stage').clientHeight:10;
    if(edge<top)window.scrollBy({top:edge-top-10,behavior:'instant'});
  }
}
function switchMode(next,id,step) {
  if(!Object.hasOwn(modules,next))next='shapes';
  if(q('sheet').open)closeDialog();
  hidePopover();display.clear();toast('');q('atom-card').hidden=true;
  const sameImmersive=studio.immersed&&mode==='atoms'&&next===mode;
  if(studio.immersed&&next!==mode)immerse(false);
  if(!sameImmersive)active?.leave?.();
  tools.cancelSpeech();
  mode=next;active=modules[mode];
  active.open(id,step);
  q('stage-tip').setAttribute('aria-live',mode==='builder'&&active.id==='transfer'?'polite':'off');
  studio.display='ball';
  render(true);
  if(window.scrollY)window.scrollTo({top:0,behavior:'instant'});
}
function route(next,id,step){
  const validMode=Object.hasOwn(modules,next)?next:'shapes';
  if(!id&&!step)step=modules[validMode].resumeStep;
  const item=id||(validMode==='atoms'?'work':modules[validMode].id);
  const hash='#'+validMode+'/'+item+(step?'/'+step:'');
  return {validMode,item,step,hash};
}
function go(next,id,stage){
  const {validMode,item,step,hash}=route(next,id,stage);
  if(location.hash!==hash){
    try{history.pushState(null,'',hash);}
    catch{location.hash=hash;return;}
  }
  switchMode(validMode,item,step);
}
function fromHash(){
  const [next,id,step]=location.hash.slice(1).split('/');
  switchMode(next==='atomic'?'atoms':next||'atoms',id,step);
  if(next==='atomic'&&!studio.immersed)immerse(true);
}
function immerse(value=!studio.immersed){
  if(value===studio.immersed)return;
  document.body.classList.toggle('immersed',value);
  active.immerse?.(value);
  displayTools();viewer.draw();
}
async function fullscreen() {
  try{
    if(document.fullscreenElement)await document.exitFullscreen();
    else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();
    else {immerse(true);toast('Full screen is unavailable here. Immersive view is on.');}
  }catch{immerse(true);toast('The browser blocked full screen. Immersive view is on.');}
}
function menu() {
  return menuItem('notes','NotebookPen','Field notes')+
    menuItem('periodic','Grid3X3','Periodic table')+
    menuItem('teacher','GraduationCap','Teacher view')+'<hr>'+
    menuItem('room','Camera',sensors.room?'Hide my room':'In my room')+
    menuItem('fullscreen','Fullscreen',document.fullscreenElement?'Exit full screen':'Full screen')+
    (mode==='lewis'?menuItem('save-diagram','FileDown','Save drawing as SVG'):'')+
    menuItem('capture','Download',mode==='lewis'?'Save 2D + 3D image':'Save model image')+
    menuItem('help','CircleHelp','Help & shortcuts');
}
let filter='All',query='';
function library(){
  filter='All';query='';
  const items=active.items();
  const categories=[...new Set(items.map(x=>x.group))];
  const heading=mode==='atoms'?'Atom examples':mode==='lewis'?'Lewis Pad exercises':mode==='shapes'?'Molecule library':mode==='builder'?'Choose a bench':'Reaction library';
  showDialog(heading,`
    <div class="search">${icon('Search',19)}<input type="search" id="search" autocomplete="off" aria-label="Search activities" placeholder="Search by name or formula"></div>
    <div id="filters" class="chips">${['All',...categories].map((c,i)=>button('filter:'+i,esc(c)+(i===0?' ('+items.length+')':''),'chip',isChecked(i===0))).join('')}</div>
    <div id="library-items" class="library-items"></div>`,'library-dialog');
  libraryItems();
}
function libraryItems(){
  const normalized=s=>nameText(s).toLowerCase().replace(/[^a-z0-9]/g,'');
  const list=active.items().filter(o=>(filter==='All'||o.group===filter)&&normalized([o.name,o.formula,o.group,o.id].join(' ')).includes(normalized(query)));
  q('library-items').scrollTop=0;
  q('library-items').innerHTML=list.map(item=>button('choose:'+item.id,
    (item.thumbnail?'<canvas width="200" height="118" aria-hidden="true"></canvas>':'')+
    '<strong>'+esc(item.name)+'</strong><small>'+esc(item.formula)+'</small>'+(item.done?'<span class="done-mark">'+icon('CircleCheck',17)+'</span>':''),
    'library-tile',isChecked(active.id===item.id))).join('')||'<p>No matches. Try a different name or formula.</p>';
  for(const [i,item] of list.entries())if(item.thumbnail){
    const canvas=q('library-items').children[i].querySelector('canvas');
    const draw=scene=>{if(canvas.isConnected&&q('sheet').open)drawScene(canvas,scene,{},true);};
    const preview=item.thumbnail();
    if(preview?.then)preview.then(draw);else draw(preview);
  }
}
function act(action,target=null) {
  if(!action)return;
  viewer.endReveal(true);
  const [key,value,other]=action.split(':');
  if(key!=='menu')hidePopover();
  if(key!=='dismiss-atom')q('atom-card').hidden=true;
  switch(key){
    case 'mode':go(value);break;
    case 'choose':go(mode,value);break;
    case 'library':library();break;
    case 'filter': {
      filter=['All',...new Set(active.items().map(x=>x.group))][+value];
      all('#filters button').forEach((b,i)=>b.setAttribute('aria-pressed',i===+value));libraryItems();break;
    }
    case 'close':closeDialog();break;
    case 'scroll-choices':{
      const row=target.parentElement.querySelector('.chips');
      row.scrollBy({left:+value*target.parentElement.pageWidth,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});
      break;
    }
    case 'menu':popover(target,menu());break;
    case 'projection':
    case 'depth':{
      const deep=value?value==='on':document.body.dataset.depth!=='deep';
      document.body.dataset.depth=deep?'deep':'flat';save('perspective',deep);
      render(false,true);
      if(key==='projection')projectionHint(deep);
      if(deep&&key==='projection')viewer.reveal();
      break;
    }
    case 'style':if(mode!=='atoms'){studio.display=value;render(false,true);}break;
    case 'view':
      if(viewer.animation){viewer.spin(false);displayTools();}
      viewer.fit(value);break;
    case 'roll':viewer.camera.home=false;viewer.camera.basis=turn(viewer.camera.basis,0,0,Math.PI/6);viewer.draw();break;
    case 'pan':case 'rotate':case 'move':
      viewer.tool=key==='pan'?'pan':'rotate';
      if(mode==='builder'&&key!=='pan')active.setMoving(key==='move');
      else if(key==='move')toast(mode==='shapes'&&active.practice?'Drag a piece to a different site.':'Drag to turn the model. Choose Pan to move the whole view.');
      displayTools();break;
    case 'fit':viewer.fit();break;
    case 'zoom-in':viewer.zoom(1.2);break;
    case 'zoom-out':viewer.zoom(1/1.2);break;
    case 'spin':viewer.spin(!viewer.animation);displayTools();if(mode==='atoms'&&studio.immersed)render(false,true);break;
    case 'fullscreen':fullscreen();break;
    case 'immerse':immerse();break;
    case 'dismiss-atom':q('atom-card').hidden=true;break;
    case 'previous':case 'next-item': {
      const list=active.items(),n=list.findIndex(x=>x.id===active.id);
      go(mode,list[(n+(key==='previous'?-1:1)+list.length)%list.length].id);break;
    }
    default:
      if(sensors.handle(key,value,target)||tools.handle(key,value,target))break;
      active.handle(key,value,other,target);
  }
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-do]');
  if(!b||b.disabled||b.inert)return;
  if(b.matches('a[href]')){
    // Preserve native open-in-new-tab and download gestures.
    if(e.defaultPrevented||e.button||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    e.preventDefault();
  }
  // Suppress only the pointer click generated by a drag. The source button
  // may be replaced before that click, leaving a later keyboard tap to handle.
  if(blockClick===b&&e.detail>0){blockClick=null;return;}
  act(b.dataset.do,b);
});
document.addEventListener('input',e=>{
  const input=e.target;
  if(input.id==='search'){query=input.value;libraryItems();}
  else if(!tools.input(input)&&!sensors.input(input))active.input?.(input);
});
document.addEventListener('change',e=>{
  if(!tools.change(e.target)&&!sensors.change(e.target))active.change?.(e.target);
});
let carrying=null,blockClick=null;
document.addEventListener('pointerdown',e=>{
  blockClick=null;
  if(e.target!==q('model'))viewer.endReveal(true);
  if(!e.target.closest('#popover,[aria-expanded="true"]'))hidePopover();
  if(!e.target.closest('#atom-card,#model'))q('atom-card').hidden=true;
  if(e.target===q('sheet')){
    const {left,right,top,bottom}=q('sheet').getBoundingClientRect();
    if(e.clientX<left||e.clientX>right||e.clientY<top||e.clientY>bottom)closeDialog();
  }
  const b=e.target.closest('[data-carry]:not(:disabled)');
  if(!b||e.button!==0)return;
  carrying={b,id:e.pointerId,x:e.clientX,y:e.clientY};
  b.setPointerCapture(e.pointerId);
},true);
document.addEventListener('pointermove',e=>{
  if(!carrying||carrying.id!==e.pointerId)return;
  if(Math.hypot(carrying.x-e.clientX,carrying.y-e.clientY)>6)carrying.moved=true;
  if(carrying.moved){active.dragTool?.(carrying.b.dataset.do,e.clientX,e.clientY);carry(carrying.b.dataset.carry,e.clientX,e.clientY);}
});
function stopCarrying(e) {
  if(!carrying||e.pointerId!==carrying.id)return;
  const {moved,b}=carrying;carrying=null;clearCarry();
  if(!moved||e.type!=='pointerup'){active.cancelDrag?.();return;}
  blockClick=b;
  const x=e.clientX,y=e.clientY,r=q('model').getBoundingClientRect();
  if(mode==='lewis'){active.dropTool(b.dataset.do,null,x,y);return;}
  if(x<r.left||x>r.right||y<r.top||y>r.bottom){active.cancelDrag?.();return;}
  active.dropTool?.(b.dataset.do,viewer.hit(x,y,17),x,y);
}
document.addEventListener('pointerup',stopCarrying);
document.addEventListener('pointercancel',stopCarrying);
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){
    if(el('dialog[open]'))return;
    if(!q('popover').hidden){closePopoverAndFocus();return;}
    if(!q('atom-card').hidden){q('atom-card').hidden=true;return;}
    if(studio.immersed){immerse(false);return;}
    active.escape?.();clearCarry();carrying=null;return;
  }
  if(e.target.matches('input,textarea,select,[contenteditable]')||el('dialog[open]'))return;
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();active.handle(e.shiftKey?'redo':'undo');return;}
  if(active.keydown?.(e))return;
  if(e.altKey||e.metaKey||e.ctrlKey)return;
  if(e.key.toLowerCase()==='f')immerse();
  if(e.key==='?')act('help');
  if(e.key.toLowerCase()==='r')viewer.fit();
});
q('sheet').addEventListener('close',()=>{if(!q('sheet').open){tools.onClose();sensors.onClose();}});
addEventListener('resize',()=>{hidePopover();active?.resize?.();});
addEventListener('hashchange',fromHash);
addEventListener('pagehide',()=>{sensors.stop();tools.cancelSpeech();active?.leave?.();});
compass();
fromHash();
