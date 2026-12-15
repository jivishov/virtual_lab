import {q,el,all,esc,icon,button,btn,ib,read,save,toast,download,closeDialog,disabled,isChecked} from '../ui.js';
import {clamp} from '../optics.js';
import {ELEMENTS} from '../../molecular-studio/b06-v2/molecule-model.js';
import {tasks,blankDrawing,example,starter,restore,check,feedback,reviewSite,sign,superscript,electronCount,atomAudits,
  atomFor,changeBond,addAtom,removeAtom,placeNear,onPaper} from './model.js';
import {diagram,paperMetrics,sample,diagramFile} from './notation.js';
import {preview} from './preview.js';
import {createRotation,rotationTools} from './rotation.js';
import {projectDrawing,describeBond,keepView,fitDrawing} from './projection.js';
import {snapshot} from './snapshot.js';
import {answerKey,help,review,questions,shapeStep} from './review.js';

const strokes={'1':'Single','2':'Double','3':'Triple',pair:'Lone pair',wedge:'Solid wedge',hash:'Hashed wedge',erase:'Eraser'};
const bonds=['1','2','3','wedge','hash'];
const depth=key=>key==='wedge'?1:key==='hash'?-1:0;
const keyFor=(id,practice)=>'lewis.'+(practice?'practice.':'')+id;
const workedExample=task=>({...example(task),provided:true});
const legend=()=>'<div class="lp-legend">'+[['1','In plane'],['wedge','Toward you'],['hash','Away from you']].map(
  ([shape,label])=>'<span>'+sample(shape)+label+'</span>').join('')+'</div>';
const history=()=>'<div class="lp-history">'+ib('undo','Undo2','Undo')+ib('redo','Redo2','Redo')+
  '<i class="rule"></i>'+ib('clear','FilePlus2','Start a blank drawing')+ib('hint','Lightbulb','Drawing hints')+
  ib('read','Volume2','Read aloud')+'</div>';
function pad(task){
  return '<div class="lp-head">'+
    '<div class="lp-title"><button class="nameplate" data-do="library" aria-haspopup="dialog"><h1>'+esc(task.name)+'</h1>'+
      '<span class="formula">'+task.formula+icon('ChevronDown',18)+'</span></button></div>'+
    '<div class="lp-actions">'+history()+'<output id="lp-count" aria-live="polite"></output>'+
      btn('check','Check','Check drawing','primary')+'</div>'+
    '<div id="lp-prompt"></div>'+
    '</div>'+
    '<div class="lp-surface"><svg id="lp-board" role="group" aria-label="Lewis drawing for '+esc(task.name)+'" tabindex="0" aria-describedby="lp-prompt"></svg>'+
      '<div id="lp-empty" hidden><strong>Place your first atom</strong><span>Choose an element below and tap anywhere here.</span>'+
      btn('start-atoms','CircleDot','Place the atoms for me','secondary')+'</div></div>'+
    '<div class="lp-bottom">'+button('paper:toggle','','lp-rotate secondary','aria-controls="lp-board"')+
      '<div id="lp-options"></div>'+
      (task.charge?button('ion','Ion charge','small lp-ion'):'')+'</div>';
}
function shelf(task){
  const action=(key,label,graphic,title=label,extra='')=>{
    const short={wedge:'Wedge',hash:'Dash'}[key];
    const text=short?'<span class="lp-wide-label">'+esc(label)+'</span><span class="lp-short-label">'+short+'</span>':esc(label);
    const name=extra==='lp-element'?'':' aria-label="'+esc(title+(key==='hash'?' · Dash':''))+'"';
    return button('draw:'+key,graphic+' <span>'+text+'</span>','lp-tool '+extra,
      'data-carry="'+esc(extra==='lp-element'?key:label)+'"'+name+' title="'+esc(title)+'" aria-pressed="false"');
  };
  return '<div class="lp-palette float" role="group" aria-label="Drawing tools">'+task.elements.map(symbol=>
    action(symbol,ELEMENTS[symbol].name,'<b>'+symbol+'</b>',symbol+' '+ELEMENTS[symbol].name+' · Place atom','lp-element')).join('')+
    '<i class="divider"></i>'+Object.entries(strokes).map(([key,label])=>
      action(key,label,key==='erase'?icon('Eraser',29):sample(key),['1','2','3'].includes(key)?label+' bond':label)).join('')+'</div>'+rotationTools();
}
function stepper(action,label,value,signed=false){
  return '<div class="lp-stepper" role="group" aria-label="'+label+'"><span>'+label+'</span>'+
    ib(action+':-1','Minus','Decrease '+label,'',disabled(value<=(signed?-4:0)),16)+
    '<b>'+(signed?sign(value):value)+'</b>'+ib(action+':1','Plus','Increase '+label,'',disabled(value>=(signed?4:6)),16)+'</div>';
}
function selectable(user){
  return '<span class="lp-at-name">'+esc(user.label)+' <small>'+user.electrons+' e⁻</small></span>'+
    stepper('change-pairs','Lone pairs',user.lonePairs)+stepper('charge','Charge',user.charge,true)+
    ib('delete','Trash2','Remove '+user.label)+ib('deselect','X','Deselect atom');
}
function previewTitle(){
  return '<div class="lp-view-title">'+icon('Box',22)+'<h2>3D preview</h2>'+
    ib('fit','RotateCcw','Reset 3D preview','lp-reset','',18)+ib('immerse','Maximize','Expand 3D preview')+'</div>';
}

export function createLewis(app){
  let id='ch3cn',task=tasks[id],g,selected,tool,from,ionOpen,pointer;
  let undo=[],redo=[],question=0,accepted=false,metrics,practice=false;
  const sessions=new Map();
  const atom=()=>atomFor(g,selected);
  const board=()=>q('lp-board');
  const rotation=createRotation(app.viewer,paint);
  let follow=null;
  function open(next,step){
    id=Object.hasOwn(tasks,next)?next:'ch3cn';task=tasks[id];
    practice=step==='practice';
    // A teacher's link keeps its own draft, even after viewing a worked example.
    const key=keyFor(id,practice);
    const session=sessions.get(key);
    const stored=restore(read(key,null),task);
    g=session?.g||stored||(id==='ch3cn'&&!practice?workedExample(task):starter(task));
    undo=session?.undo||[];redo=session?.redo||[];
    selected=from=tool=pointer=null;ionOpen=false;question=0;accepted=false;
  }
  function leave(){
    cancelDrag();
    rotation.close();follow=null;
    sessions.set(keyFor(id,practice),{g,undo,redo});
    observer.disconnect();
    q('stage-tip').hidden=false;
  }
  function render(){
    return {type:'lewis',title:previewTitle(),pad:pad(task),shelf:shelf(task),panel:'',
      scene:scene(),extra:'<div class="lp-preview-empty" hidden>Place an atom on the pad to see it here.</div>',
      hint:icon('Rotate3d',19)+'<span>Drag to rotate</span>'};
  }
  function scene(){return preview(g,selected);}
  function explain(){
    if(rotation.active){
      if(!rotation.spatial)return app.viewer.scene.simplified?'Turn this draft on the page. Check the bonds and lone pairs.':
        'Drag to turn the paper. Connect the atoms to explore their shape.';
      if(metrics?.crowded)return 'Some atoms line up in this view. Turn slightly to separate them.';
      if(follow!=null&&metrics?.bonds)return describeBond(metrics,follow);
      return 'Drag the drawing to rotate. Tap a bond to follow it as you turn.';
    }
    if(from)return 'Tap a second atom to finish the bond.';
    if(tool==='erase')return 'Tap an atom, bond or lone pair to erase it.';
    if(tool==='pair')return 'Tap an atom to add two nonbonding electrons.';
    if(bonds.includes(tool))return 'Tap a bond to change it, or connect two atoms.';
    if(tool)return 'Tap the pad to place '+tool+', or tap an atom to attach '+tool+'.';
    if(ionOpen)return 'Use brackets and set the charge of the whole ion.';
    if(selected)return 'Drag to move. Choose a bond to join another atom.';
    if(g.layout&&metrics?.crowded)return 'Some atoms line up. Drag a symbol aside or rotate the drawing a little.';
    if(!g.atoms.length)return 'Start a new drawing or undo to return to your last one.';
    if(g.atoms.length===1)return 'Add another atom or drag an element here to attach it.';
    if(!g.bonds.length)return 'Choose a bond, then tap two atoms to connect them.';
    if(g.bonds.every(b=>b.order>1))return 'Tap a bond with a tool to change its order. Drag empty paper to rotate.';
    return 'Tap a single bond to change its direction. Drag empty paper to rotate.';
  }
  function paint(){
    const svg=board();if(!svg||app.mode!=='lewis'||!svg.clientWidth||!svg.clientHeight)return;
    const focus=document.activeElement?.dataset.mark;
    metrics=rotation.active?projectDrawing(g,rotation.view,svg.clientWidth,svg.clientHeight):paperMetrics(svg.clientWidth,svg.clientHeight,g);
    const transition=rotation.transition;
    if(transition){
      const {original,t}=transition;
      const interpolate=(a,b)=>a+(b-a)*t;
      metrics.size=interpolate(original.size,metrics.size);
      for(const a of metrics.atoms.values()){
        const before=original.atoms.get(a.id);
        a.x=interpolate(before.x,a.x);a.y=interpolate(before.y,a.y);
      }
      if(t<.5)metrics.bonds=g.bonds;
    }
    svg.setAttribute('viewBox','0 0 '+metrics.w+' '+metrics.h);
    svg.innerHTML=diagram(g,metrics,{selected,from,follow});
    if(rotation.active){
      const prompt=q('lp-prompt'),hint=explain();
      if(prompt.textContent!==hint)prompt.textContent=hint;
      const b=metrics.bonds[follow];
      const active=b?.order===1?(b.depth===1?1:b.depth===-1?2:0):-1;
      all('.lp-legend span').forEach((item,i)=>item.classList.toggle('tracked',active===i));
      if(follow!=null)trace();
    }
    if(focus)(el('[data-mark="'+focus+'"]',svg)||svg).focus({preventScroll:true});
  }
  const observer=new ResizeObserver(paint);
  function optionPanel(){
    if(ionOpen)return button('brackets','[ ] Brackets','small',isChecked(g.brackets))+
      stepper('net','Overall charge',g.ionCharge,true)+ib('deselect','X','Close charge tools');
    if(atom())return selectable(atomAudits(g).find(a=>a.id===selected));
    return legend();
  }
  function syncRotation(){
    const on=rotation.active,spatial=rotation.spatial;
    const toggle=el('.lp-rotate'),tools=el('.lp-turn-tools');
    toggle.classList.toggle('compact',!!(atom()||ionOpen));
    toggle.title=on?'Keep this angle and continue drawing':g.atoms.length<2?'Place two atoms to rotate a drawing':'Rotate drawing';
    toggle.setAttribute('aria-label',on?'Edit this view':'Rotate drawing');
    toggle.disabled=g.atoms.length<2;
    toggle.classList.toggle('active',on);
    toggle.innerHTML=on?icon('PenLine',18)+'<span>Edit this view</span>':icon('Rotate3d',20)+'<span>Rotate drawing</span>';
    el('.lp-palette:not(.lp-turn-tools)').hidden=on;
    tools.hidden=!on;
    tools.classList.toggle('lp-flat',!spatial);
    board().classList.toggle('lp-rotating',on);
    board().setAttribute('aria-label',(on?'Rotating Lewis drawing for ':'Lewis drawing for ')+task.name);
    q('lp-prompt').setAttribute('aria-live',on?'polite':'off');
    if(task.charge)el('.lp-ion').hidden=on;
  }
  function toggleRotation(on){
    if(on===rotation.active||on&&g.atoms.length<2)return;
    if(pointer?.moving)cancelDrag();
    const original=metrics;
    rest();follow=null;
    if(on){
      if(app.viewer.scene.atoms.some(a=>a.selected))app.scene(scene());
      rotation.open(g);
    }else{
      pointer=null;
      rotation.close();
    }
    if(on&&!pointer)rotation.settle(original);
    sync(false);
  }
  function editView(){
    if(!rotation.active)return;
    const revising=q('sheet').open&&q('sheet').classList.contains('lp-results');
    if(q('sheet').open)closeDialog();
    // Finish a pending step before taking the snapshot. One turn is one
    // undo action, independent of how many frames or gestures led to it.
    rotation.stop(true);
    const previous=g;
    g=keepView(g,metrics);
    rotation.close(true);
    pointer=follow=null;
    rest();
    if(revising)selected=reviewSite(check(g,task))?.id;
    record(previous);
  }
  function watch(mark){
    const [kind,key]=(mark||'').split(':');
    const bonds=kind==='atom'||kind==='pair'?g.bonds.filter(b=>b.a===key||b.b===key):[];
    const index=kind==='bond'?+key:bonds.length===1?g.bonds.indexOf(bonds[0]):null;
    follow=follow===index?null:index;
    trace();paint();
  }
  function sync(updateScene=true){
    if(app.mode!=='lewis'||!board())return;
    syncRotation();
    const focus=document.activeElement?.closest('#lp-options')&&document.activeElement.dataset.do;
    const count=electronCount(g),out=q('lp-count');
    out.textContent=count+' of '+task.expected+' valence electrons';
    out.classList.toggle('lp-over',count>task.expected);
    q('lp-prompt').textContent=explain();
    q('lp-empty').hidden=!!g.atoms.length||!!tool;
    el('.lp-preview-empty').hidden=!!g.atoms.length;
    q('stage-tip').hidden=!g.atoms.length;
    el('.lp-actions [data-do="undo"]').disabled=rotation.active||!undo.length;
    el('.lp-actions [data-do="redo"]').disabled=rotation.active||!redo.length;
    el('.lp-actions [data-do="clear"]').disabled=rotation.active||!g.atoms.length&&!g.brackets;
    for(const b of all('.lp-tool'))b.setAttribute('aria-pressed',String(b.dataset.do==='draw:'+tool));
    const options=q('lp-options');
    options.className=ionOpen||atom()?'lp-inspect float':'';
    options.innerHTML=optionPanel();
    if(focus)el('[data-do="'+focus+'"]',options)?.focus({preventScroll:true});
    if(task.charge){
      const b=el('.lp-ion');
      b.textContent='Ion charge'+(g.brackets?'  ['+task.formula.replace(/[⁺⁻]/g,'')+']'+superscript(g.ionCharge):'');
      b.setAttribute('aria-pressed',String(!!ionOpen));
    }
    paint();
    if(updateScene){
      app.viewer.camera.trace=[];
      app.scene(scene());
    }
    const view=app.viewer.scene;
    const tip=el('#stage-tip span');
    if(tip)tip.textContent=rotation.spatial?'Turns with drawing':view.simplified?'Draft · Check bonds':'Drag to rotate';
  }
  function afterRender(){
    observer.disconnect();observer.observe(board());
    // The paper handles gestures through pointer events. Letting a tablet
    // also treat a turn as a fling can swallow the next tap on a control.
    board().addEventListener('touchstart',claimTouch,{passive:false});
    sync(false);
  }
  function claimTouch(e){if(e.cancelable)e.preventDefault();}
  function remember(){
    save(keyFor(id,practice),g);
    question=0;accepted=false;
  }
  function record(previous){
    if(JSON.stringify(previous)!==JSON.stringify(g)) {
      undo.push(previous);if(undo.length>100)undo.shift();
      if(g.provided&&!check(g,task).correct)delete g.provided;
      redo=[];remember();
    }
    if(!atom())selected=from=null;
    sync();
  }
  function edit(change){
    const before=structuredClone(g);change();record(before);
  }
  function rest(){
    selected=from=tool=null;ionOpen=false;
  }
  function restoreHistory(source,dest){
    if(rotation.active)return;
    cancelDrag();if(!source.length)return;
    const changeFrame=!!g.layout!==!!source.at(-1).layout;
    dest.push(g);g=source.pop();rest();remember();sync();
    if(changeFrame)app.viewer.fit();
  }
  function load(next){
    if(q('sheet').open)closeDialog();
    toggleRotation(false);
    edit(()=>{rest();g=next;});
    app.viewer.fit();
  }
  function chooseTool(next){
    if(next===tool){rest();sync();return;}
    ionOpen=false;
    if(next==='pair'&&atom()&&!from){changePairs(selected,1);return;}
    tool=next;from=bonds.includes(tool)?selected:null;
    if(!from)selected=null;
    sync();
  }
  function changePairs(a,delta){
    const site=atomFor(g,a);if(!site)return;
    if(delta>0&&site.lonePairs>=6){toast('This pad allows up to six pairs per atom.');return;}
    edit(()=>{
      site.lonePairs=clamp(site.lonePairs+delta,0,6);
      if(site.pairAngles)site.pairAngles.length=Math.min(site.pairAngles.length,site.lonePairs);
    });
  }
  function touching(id){
    // Compare the actual symbol centers after clamping to the paper.
    const view=paperMetrics(metrics.w,metrics.h,g),a=view.atoms.get(id);
    return [...view.atoms.values()].some(b=>a!==b&&Math.hypot(a.x-b.x,a.y-b.y)<Math.max(36,view.size*1.35));
  }
  function put(symbol,point,parent=null){
    if(!task.elements.includes(symbol))return;
    if(g.atoms.length>=40){toast('There is room for 40 atoms on the pad.');return;}
    edit(()=>{
      const before=g;
      g=fitDrawing(g,metrics.w,metrics.h);
      const pos=parent||!point?placeNear(g,atomFor(g,parent),metrics.w/metrics.h):point;
      const site=addAtom(g,symbol,pos);
      if(touching(site.id)){
        g.atoms.pop();
        g=before;
        toast('Leave a little more space between symbols.');
        return;
      }
      if(parent)changeBond(g,parent,site.id,1);
      selected=from=null;
    });
  }
  function erase(kind,key){
    if(kind==='pair')return changePairs(key,-1);
    edit(()=>{
      if(kind==='atom')removeAtom(g,key);
      else if(kind==='bond')g.bonds.splice(+key,1);
      selected=from=null;
    });
  }
  function join(a,b,style){
    if(a===b){from=selected=null;sync();return;}
    edit(()=>{
      if(!changeBond(g,a,b,+style||1,depth(style)))toast('This drawing has too many bonds.');
      selected=from=null;
    });
  }
  function use(mark,point,chosen=tool){
    if(rotation.active){watch(mark);return;}
    const [kind,key]=(mark||'').split(':');
    if(!kind){
      if(task.elements.includes(chosen)&&point)put(chosen,point);
      else{rest();sync();}
      return;
    }
    ionOpen=false;
    if(chosen==='erase'){erase(kind,key);return;}
    if(kind==='bond'){
      const b=g.bonds[+key];if(!b)return;
      if(bonds.includes(chosen))return join(b.a,b.b,chosen);
      if(chosen==='pair'||task.elements.includes(chosen)){
        toast('Choose an atom for this tool.');return;
      }
      if(b.order!==1){toast('Use a single bond for a wedge. Double and triple bonds keep their order.');return;}
      const next=b.depth===1?'hash':b.depth===-1?'1':'wedge';
      join(b.a,b.b,next);return;
    }
    if(!atomFor(g,key))return;
    if(chosen==='pair'){changePairs(key,1);return;}
    if(task.elements.includes(chosen)){put(chosen,point,key);return;}
    if(bonds.includes(chosen)){
      if(from){join(from,key,chosen);return;}
      from=selected=key;sync();return;
    }
    selected=selected===key?null:key;from=null;sync();
  }
  function at(x,y){
    const rect=board().getBoundingClientRect();
    return {x:(x-rect.left)/rect.width,y:(y-rect.top)/rect.height};
  }
  function markAt(x,y){
    return document.elementFromPoint(x,y)?.closest('#lp-board [data-mark]')?.dataset.mark;
  }
  function start(mark,x,y,shift=false){
    if(pointer)return;
    rotation.stop();
    if(rotation.active)app.viewer.spin(false);
    pointer={mark,x,y,drag:false,tool:tool,previous:structuredClone(g),
      shift,rotate:rotation.active||(!mark&&!tool&&!ionOpen&&g.atoms.length>1)};
  }
  function move(x,y){
    const p=pointer;if(!p)return;
    if(!p.drag&&Math.hypot(x-p.x,y-p.y)<6)return;
    p.drag=true;
    if(p.rotate){
      toggleRotation(true);
      let angle;
      if(!rotation.spatial||p.shift){
        const rect=board().getBoundingClientRect(),cx=rect.left+rect.width/2,cy=rect.top+rect.height/2;
        const u=p.x-cx,v=p.y-cy;
        angle=Math.hypot(u,v)<32?(x-p.x)*.012:Math.atan2(u*(y-cy)-v*(x-cx),u*(x-cx)+v*(y-cy));
      }
      rotation.drag(x-p.x,y-p.y,angle);
      p.x=x;p.y=y;return;
    }
    const [kind,key]=(p.mark||'').split(':');
    if(kind!=='atom')return;
    const point=at(x,y);
    if(!atomFor(g,key))return;
    if(bonds.includes(p.tool)){
      let guide=q('lp-ghost');
      if(!guide){
        guide=document.createElementNS('http://www.w3.org/2000/svg','line');
        guide.id='lp-ghost';
        const pos=metrics.atoms.get(key);
        guide.setAttribute('x1',pos.x);guide.setAttribute('y1',pos.y);
        board().prepend(guide);
      }
      guide.setAttribute('x2',point.x*metrics.w);guide.setAttribute('y2',point.y*metrics.h);
    }else if(!p.tool||task.elements.includes(p.tool)){
      p.moving=true;
      g=fitDrawing(g,metrics.w,metrics.h);
      Object.assign(atomFor(g,key),onPaper(g,point));
      selected=key;
      paint();
    }
  }
  function release(x,y){
    const p=pointer;pointer=null;q('lp-ghost')?.remove();
    if(!p)return;
    const point=at(x,y);
    if(!p.drag)return use(p.mark,point,p.tool);
    if(p.rotate)return;
    const [kind,key]=(p.mark||'').split(':');
    if(p.moving){
      if(touching(key)){g=p.previous;toast('Leave space between symbols. Use a bond tool to join them.');}
      tool=from=null;record(p.previous);return;
    }
    const target=markAt(x,y)?.split(':');
    if(kind==='atom'&&bonds.includes(p.tool)&&target?.[0]==='atom')join(key,target[1],p.tool);
  }
  function cancelDrag(){
    if(!pointer)return;
    if(pointer.moving)g=pointer.previous;
    pointer=null;q('lp-ghost')?.remove();sync(!rotation.active);
  }
  function dropTool(action,hit,x,y){
    if(rotation.active)return;
    const point=at(x,y);
    if(!(point.x>=0&&point.x<=1&&point.y>=0&&point.y<=1))return;
    const mark=markAt(x,y),key=action.split(':')[1];
    if(!mark&&!task.elements.includes(key)){chooseTool(key);return;}
    if(bonds.includes(key)&&mark?.startsWith('atom:')&&!from)tool=key;
    use(mark,point,key);
  }
  const root=q('lewis-pad');
  // Link a mark to its model without committing an edit or moving the camera.
  function trace(mark){
    if(app.mode!=='lewis')return;
    const camera=app.viewer.camera;
    if(follow!=null)mark='bond:'+follow;
    const [kind,key]=(mark||'').split(':');
    const b=kind==='bond'&&g.bonds[+key];
    const ids=b?[b.a,b.b]:key?[key]:[];
    if((camera.trace||[]).join(':')===ids.join(':'))return;
    camera.trace=ids;
    app.viewer.draw();
  }
  root.addEventListener('pointerover',e=>{
    if(!pointer&&!rotation.active&&e.pointerType==='mouse')trace(e.target.closest('[data-mark]')?.dataset.mark);
  });
  root.addEventListener('pointerout',e=>{
    if(!pointer&&!rotation.active&&e.pointerType==='mouse')trace(e.relatedTarget?.closest?.('[data-mark]')?.dataset.mark);
  });
  function previewAim(e){
    if(app.mode!=='lewis'||e.pointerType!=='mouse'||app.immersed)return;
    const hit=e.type==='pointermove'&&!e.buttons&&app.viewer.hit(e.clientX,e.clientY);
    const id=hit&&(hit.center||hit.id);
    const old=el('#lp-board .lp-aim');
    const target=id?el('#lp-board [data-mark="atom:'+id+'"]'):null;
    if(old!==target){old?.classList.remove('lp-aim');target?.classList.add('lp-aim');}
  }
  for(const event of ['pointermove','pointerleave','pointerdown'])q('model').addEventListener(event,previewAim);
  root.addEventListener('focusin',e=>{
    if(rotation.active)return;
    if(e.target.matches('[data-mark]:focus-visible'))trace(e.target.dataset.mark);
    if(e.target===board()&&e.target.matches(':focus-visible')){
      q('lp-prompt').textContent=task.elements.includes(tool)?
        'Press Enter to place '+tool+'. Use the arrow keys to move a focused atom.':
        'Tab to a bond or atom. Press Enter to select it.';
    }
  });
  root.addEventListener('focusout',e=>{
    if(e.target.matches('[data-mark]'))trace();
    if(e.target===board()&&q('lp-prompt'))q('lp-prompt').textContent=explain();
  });
  root.addEventListener('pointerdown',e=>{
    if(e.button!==0||!e.isPrimary||!e.target.closest('#lp-board'))return;
    e.preventDefault();trace();const svg=board();
    svg.setPointerCapture(e.pointerId);
    start(e.target.closest('[data-mark]')?.dataset.mark,e.clientX,e.clientY,e.shiftKey);
    pointer.id=e.pointerId;
  });
  root.addEventListener('pointermove',e=>{if(pointer?.id===e.pointerId)move(e.clientX,e.clientY);});
  root.addEventListener('pointerup',e=>{if(pointer?.id===e.pointerId)release(e.clientX,e.clientY);});
  for(const type of ['lostpointercapture','pointercancel']){
    root.addEventListener(type,e=>{if(pointer?.id===e.pointerId)cancelDrag();});
  }
  root.addEventListener('click',e=>{
    // Screen readers may activate a virtual button without any pointer events.
    const target=e.target.closest('[data-mark]');
    if(!e.detail&&target)use(target.dataset.mark);
  });
  function keydown(e){
    if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='y'){
      e.preventDefault();restoreHistory(redo,undo);return true;
    }
    if(e.ctrlKey||e.altKey||e.metaKey)return false;
    const mark=e.target.closest('[data-mark]')?.dataset.mark,[kind,key]=(mark||'').split(':');
    const onPad=e.target.closest('#lp-board,.lp-rotate,.lp-turn-tools');
    if(!rotation.active&&e.target===board()&&!tool&&e.key.startsWith('Arrow'))toggleRotation(true);
    if(rotation.active&&onPad){
      if(e.key==='Enter'&&e.target===board()){
        e.preventDefault();editView();return true;
      }
      const action=({ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down',Home:'reset','0':'reset',r:'reset',R:'reset'})[e.key];
      if(action){
        e.preventDefault();
        rotation.step(action);
        return true;
      }
      if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();return true;}
    }
    if(['Delete','Backspace'].includes(e.key)&&(mark||atom())){
      e.preventDefault();erase(kind||'atom',key||selected);return true;
    }
    if(!e.target.closest('#lp-board'))return false;
    if(e.key==='Enter'||e.key===' '){
      e.preventDefault();
      if(!mark&&task.elements.includes(tool))put(tool);
      else use(mark);
      return true;
    }
    const offset={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if(kind!=='atom'||!offset)return false;
    e.preventDefault();
    const step=e.shiftKey?24:7;
    edit(()=>{
      const before=g;
      g=fitDrawing(g,metrics.w,metrics.h);
      const a=atomFor(g,key),{x,y}=a;
      Object.assign(a,onPaper(g,{x:x+offset[0]*step/metrics.w,y:y+offset[1]*step/metrics.h}));
      if(touching(key)){a.x=x;a.y=y;g=before;}
    });
    return true;
  }
  function grade(){
    const report=check(g,task);
    const site=reviewSite(report);
    if(site&&!rotation.active){rest();selected=site.id;sync();}
    if(report.correct&&!g.provided){
      save('lewis.done.'+id,true);
      app.tools.addEntry(task.name+' · Lewis Pad',report.expected+' valence electrons. '+task.why);
    }
    review(g,task,report,rotation.active);
  }
  function quiz(){
    if(!check(g,task).correct)return grade();
    accepted=shapeStep(task,question);
  }
  function handle(key,value){
    if(key==='paper'){
      if(value==='draw'||(value==='toggle'&&rotation.active))editView();
      else if(value==='cancel'){
        toggleRotation(false);el('.lp-rotate')?.focus({preventScroll:true});
      }else{
        toggleRotation(true);
        if(value!=='rotate'&&value!=='toggle')rotation.step(value);
      }
      return;
    }
    if(rotation.active&&!['hint','save-diagram','example','start-atoms','check','continue','try-drawing','geometry','predict','advance-shape'].includes(key))return;
    switch(key){
      case 'draw':chooseTool(value);break;
      case 'order':chooseTool(value);break;
      case 'add-pair':if(atom())changePairs(selected,1);else chooseTool('pair');break;
      case 'sub-pair':if(atom())changePairs(selected,-1);break;
      case 'undo':restoreHistory(undo,redo);break;
      case 'redo':restoreHistory(redo,undo);break;
      case 'deselect':rest();sync();break;
      case 'delete':if(selected)erase('atom',selected);break;
      case 'change-pairs':changePairs(selected,+value);break;
      case 'charge':if(atom())edit(()=>{atom().charge=clamp(atom().charge+(+value),-4,4);});break;
      case 'ion':selected=tool=from=null;ionOpen=!ionOpen;sync();break;
      case 'brackets':edit(()=>{g.brackets=!g.brackets;if(!g.brackets)g.ionCharge=0;});break;
      case 'net':edit(()=>{g.brackets=true;g.ionCharge=clamp(g.ionCharge+(+value),-4,4);});break;
      case 'save-diagram':download('lewis-'+id+'.svg',diagramFile(g,task,rotation.view),'image/svg+xml');break;
      case 'clear':load(blankDrawing());break;
      case 'start-atoms':load(starter(task));break;
      case 'example':load(workedExample(task));break;
      case 'try-drawing':
        if(practice)load(starter(task));
        else app.go('lewis',id,'practice');
        break;
      case 'check':case 'continue':grade();break;
      case 'hint':help(task,electronCount(g),rotation.active);break;
      case 'geometry':quiz();break;
      case 'predict':accepted=shapeStep(task,question,+value);break;
      case 'advance-shape':
        if(!accepted)break;
        if(++question>=questions(task).length){
          question=0;accepted=false;closeDialog();
          toast('Shape predictions complete. '+task.shape+'.');
          app.tools.addEntry(task.name+' · Shape predictions',task.why);
        }else quiz();
        break;
    }
  }
  function narration(){
    if(rotation.active)return task.name+'. '+electronCount(g)+' valence electrons. '+explain()+
      ' Each wedge or dash still represents a single bond. Choose Edit this view to keep the angle, or Cancel to go back.';
    const explanation=check(g,task).correct?task.why:feedback(g,task);
    return task.name+'. '+electronCount(g)+' of '+task.expected+' valence electrons. '+explanation+
      ' A solid wedge points toward you. A hashed wedge points away. '+explain();
  }
  return {
    get id(){return id;},get task(){return task;},
    get resumeStep(){return practice?'practice':undefined;},
    get description(){return task.name+' · Lewis Pad';},
    items:()=>Object.values(tasks).map(t=>({id:t.id,group:t.group,name:t.name,formula:t.formula,done:read('lewis.done.'+t.id,false)})),
    label:()=>task.name+' · Lewis Pad',open,leave,render,afterRender,narration,handle,keydown,dropTool,cancelDrag,
    frame:rotation.frame,
    get rotating(){return rotation.active;},
    followBond(n){
      if(!g.bonds[n-1])return false;
      toggleRotation(true);follow=n-1;trace();paint();return true;
    },
    answerKey:()=>answerKey(task),
    capture(){
      snapshot(g,task,app.viewer,rotation.view).catch(()=>toast('Could not save the combined image. Try Save drawing as SVG.'));
    },
    escape(){
      cancelDrag();
      if(rotation.active){toggleRotation(false);el('.lp-rotate')?.focus({preventScroll:true});return;}
      rest();sync();
    },
    pick(hit){
      if(rotation.active){watch(hit?'atom:'+(hit.center||hit.id):'');return;}
      rest();if(hit)selected=hit.center||hit.id;sync();
    },
    handStart:(mark,x,y)=>start(mark,x,y),handMove:move,handEnd:release,
    supports:symbol=>task.elements.includes(symbol),
    voiceAtom(n){
      const a=g.atoms[n-1];if(!a)return false;
      use('atom:'+a.id);return true;
    },
    voiceMark(symbol,n,pair){
      if(rotation.active&&pair)return false;
      const a=g.atoms.filter(a=>a.element===symbol)[n-1];
      if(!a)return false;
      if(pair){rest();changePairs(a.id,1);}
      else use('atom:'+a.id);
      return true;
    },
    voiceAdd(symbol){
      if(rotation.active)return;
      const anchor=selected&&atom();
      put(symbol,null,anchor?.id);
    }
  };
}
