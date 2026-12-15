import * as R from '../molecular-studio/b06-v2/reaction-model.js';
import {bySymbol} from '../molecular-studio/b06-v2/periodic-elements.js';
import {elementButton,orderButtons} from './builder.js';
import {q,el,all,esc,icon,button,btn,ib,isChecked,disabled,toggle,row,tip,section,panelTitle,withSpeech,panel,actionRow,
  primary,nameplate,option,read,save,toast,showDialog,closeDialog,plural,bondLabel,choiceStrip} from './ui.js';
import {colorFor,clamp,add,unproject} from './optics.js';
import {reactionPose} from './framing.js';

const stops=[0,.15,.5,.86,1];
const phases=['Reactants','Break','Rearrange','Form','Products'];
const captions=[
  'Look at each starting particle. Tap an atom to follow it.',
  'Changing connections fade. The other connections stay in place.',
  'Follow the same atoms into their new groups.',
  'New connections appear between the product atoms.',
  'Compare the products with the starting particles. Every atom is accounted for.'
];
const at=t=>t<.06?0:t<.24?1:t<.76?2:t<.96?3:4;
const familyOf=r=>R.TYPES.find(([key])=>key===r.type);
const eq=(rx,show=true)=>R.sideText(rx.reactants)+(rx.reversible?' ⇌ ':' → ')+(show?R.sideText(rx.products):'?');
const readable=(n,unit)=>n===1?unit:n+' '+unit;
const nameFor=(s,id)=>s.atoms.find(a=>a.id===id)?.el+id;
function columns(n,aspect){
  if(aspect<.8)return n<=3?1:2;
  if(n<=3)return Math.min(n,aspect>=1.15?3:2);
  return Math.min(n,Math.max(2,Math.round(Math.sqrt(n*clamp(aspect,.86,2.3)))));
}
function layout(state,aspect=1.5) {
  const groups=R.components(state);
  if(groups.length)R.arrange(state,columns(groups.length,aspect),1.52);
  return state;
}
function displayFrame(state,track,ids,selected=[],manual=false,fitItems=null) {
  const atoms=state.atoms.map(a=>{
    const p=state.particles?.find(k=>k.ids.includes(a.id));
    const charge=p?.charge&&p.ids[0]===a.id;
    const label=charge&&p.ids.length===1?a.el+R.chargeText(p.charge):a.el;
    return {...a,label,fullLabel:a.el+a.id,forceLabel:!!charge,selected:a.id===track||selected.includes(a.id),
      title:bySymbol.get(a.el).name+' · '+a.el+a.id+(p?' · '+R.particleText(p):''),
      badge:charge&&p.ids.length>1?R.sub(p.formula)+R.chargeText(p.charge):a.id===track&&!ids?a.el+a.id:null,
      r:R.atomRadius(a.el)};
  });
  return {atoms,bonds:state.bonds,labels:true,ids:ids||manual,fitItems:fitItems||atoms,pose:[-.26,-.41,-.028],pathBounds:!!fitItems,maxScale:manual?114:180,
    fillX:.79,fillY:.653,centerY:.526,guide:manual?'Add atoms below to build the reactants':''};
}
function summedTerms(terms,factors) {
  const result={};
  for(const [n,[id]] of terms.entries()){
    for(const [el,count] of Object.entries(R.counts(R.SPECIES[id].atoms)))result[el]=(result[el]||0)+factors[n]*count;
  }
  return result;
}

export function createReactions(app) {
  let rx=R.REACTIONS[0],plan,state=R.empty(),fitItems=null,progress=0,playing=false,manual=false;
  let pose;
  let ids=false,reveal=true,stepped=false,speed=1,track=null,selected=[],order=1,added=[],undo=[],redo=[];
  let animation=0,lastTime=0,nextStop=1,phase=0,coeffs=[],finished=false,dragging=false;
  const seen=new Set(read('reactions.done',[]));
  const aspect=()=>q('stage').clientWidth/Math.max(q('stage').clientHeight,1);
  const frame=()=>plan?R.frame(plan,progress):state;
  function scene(){
    const sc=displayFrame(frame(),track,ids,selected,manual,fitItems);
    sc.lockFit=!!plan||dragging;
    if(plan)sc.pose=pose;
    return sc;
  }
  function stop(){
    cancelAnimationFrame(animation);playing=false;animation=0;
  }
  function ready(raw) {
    stop();dragging=false;
    state=raw||layout(R.batch(rx.reactants),aspect());
    const n=R.components(R.batch(rx.products)).length;
    plan=R.planReaction(state,rx,{columns:columns(n,aspect())});
    // The camera must not breathe in and out as atoms cross the workspace.
    // Sample the full path, preserving real radii and the same atom order
    // at both endpoints. Empty corners in a tilted box used to waste space.
    fitItems=plan.samples.filter((_,i)=>i%8===0||i===plan.samples.length-1)
      .flatMap(sample=>sample.map((p,i)=>{
        const el=plan.start.atoms[i].el;
        return {p,el,r:R.atomRadius(el)};
      }));
    pose=reactionPose(fitItems,plan.start.atoms.length);
    selected=[];track=null;manual=false;progress=0;phase=0;finished=false;
  }
  function open(id){
    rx=R.REACTIONS.find(r=>r.id===id)||R.REACTIONS[0];
    added=[];ids=false;reveal=true;stepped=false;speed=1;order=1;undo=[];redo=[];
    ready();
  }
  function enterManual(blank=true){
    stop();
    manual=true;fitItems=null;plan=null;progress=0;phase=0;track=null;selected=[];undo=[];redo=[];
    if(blank)state=R.empty();
    else state=read('reaction.'+rx.id,null)||layout(R.batch(rx.reactants),aspect());
    state.particles=[];
    persist();app.render(true);
  }
  function persist(){if(manual)save('reaction.'+rx.id,state);}
  function complete(){
    if(finished)return;
    finished=true;seen.add(rx.id);save('reactions.done',[...seen]);
    app.tools.addEntry(rx.name,R.equation(rx)+'\n'+rx.lesson+(track?'\n'+trackingText():''));
  }
  function jump(t,redraw=true){
    if(!plan)return;
    const before=phase;
    progress=clamp(t,0,1);phase=at(progress);
    if(progress>=1){stop();complete();}
    if(redraw||phase!==before){
      if(redraw)app.render(false,true);
      else {
        const content=railContent();
        const body=el('#panel .panel-body');
        const scroll=body.scrollTop;
        const expanded=el('#panel .fold[open]')!=null;
        body.innerHTML=content;body.scrollTop=scroll;
        if(expanded&&el('#panel .fold'))el('#panel .fold').open=true;
        sync();
      }
    }
    if(!redraw){app.scene(scene());sync();}
  }
  function tick(now){
    if(!playing||!plan)return;
    const dt=clamp(now-lastTime,0,125);
    lastTime=now;
    const target=progress+dt*speed/7900;
    if(target>=nextStop-.0001){
      stop();jump(nextStop);return;
    }
    jump(target,false);
    animation=requestAnimationFrame(tick);
  }
  function play(){
    if(manual){
      const correct=R.validate(state,rx,{checkGeometry:false});
      if(!correct.ok){toast(correct.message,4700);return;}
      R.tidyReactants(state,rx);ready(state);app.render(true);
    }
    if(playing){stop();sync();return;}
    if(progress>=1){progress=0;phase=0;app.render(false,true);}
    nextStop=stepped?stops.find(n=>n>progress+.001)??1:1;
    playing=true;lastTime=performance.now();
    sync();animation=requestAnimationFrame(tick);
  }
  function playLabel(){
    return manual?'Check & react':playing?'Pause':progress>=1?'Replay':stepped?'Next step':progress?'Resume':'Play reaction';
  }
  function sync(){
    if(!q('scrub'))return;
    q('scrub').value=String(Math.round(progress*1000));
    q('scrub').style.setProperty('--p',progress*100+'%');
    q('progress-caption').textContent=Math.round(progress*100)+'%';
    el('[data-do="step-back"]').disabled=progress===0;
    el('[data-do="step-next"]').disabled=progress===1;
    if(!reveal){
      const equation=eq(rx,phase===4),title=el('#model-title .rx-equation');
      if(title&&title.textContent!==equation)title.textContent=equation;
    }
    all('.time-stops button').forEach((b,i)=>{b.className=i===phase?'current':i<phase?'passed':'';b.setAttribute('aria-pressed',i===phase);});
    const playButton=el('#panel [data-do=play]');
    if(playButton&&playButton.textContent!==playLabel())playButton.innerHTML='<span>'+playLabel()+'</span>'+icon(playing?'Pause':'Play',19);
    const iconButton=el('#stage-extra [data-do=play]');
    if(iconButton&&iconButton.title!==playLabel()){
      iconButton.innerHTML=icon(playing?'Pause':'Play');iconButton.title=playLabel();iconButton.setAttribute('aria-label',playLabel());
    }
    const msg=el('#stage-tip');if(msg)msg.textContent=phase===0?'Select an atom to follow it through the reaction':'These paths show atom accounting only.';
  }
  function timeline(){
    return `<div class="timeline">
      <div class="scrubber">${ib('step-back','StepBack','Previous view','',disabled(progress===0),18)}
      <input id="scrub" type="range" min="0" max="1000" step="1" aria-label="Reaction progress" value="${Math.round(progress*1000)}">
      <output id="progress-caption">${Math.round(progress*100)}%</output>
      ${ib('step-next','StepForward','Next view','',disabled(progress===1),18)}</div>
      <div class="time-stops">${phases.map((name,i)=>button('stop:'+i,'<i></i><span>'+name+'</span>',phase===i?'current':'')).join('')}</div>
    </div>`;
  }
  function tally(){
    const counts=R.counts(state.atoms),goal=R.counts(R.batch(rx.reactants).atoms);
    const current=frame();
    const chips=[...new Set([...Object.keys(goal),...Object.keys(counts)])].map(elem=>{
      const have=counts[elem]||0,want=goal[elem]||0;
      return `<div class="count ${manual&&have===want?'match':''}"><i class="swatch" style="--atom:${colorFor(elem)}"></i><b>${elem}</b> ${have}${manual?'/'+want:''}</div>`;
    });
    return '<div class="inventory">'+chips.join('')+'</div>'+
      (!manual?'<div class="account">'+icon('CircleCheck',16)+' '+plural(state.atoms.length,'atom')+' · net charge '+R.totalCharge(plan.start)+' throughout</div>':'')+
      (current.particles?.length&&current.particles.some(p=>p.charge)&&(phase===0||phase===4)?'<p class="small-copy particles">'+esc(R.particleSummary(current.particles))+'</p>':'');
  }
  function trackingText(){
    if(!track||!plan)return '';
    const find=s=>s.particles.find(p=>p.ids.includes(track));
    const a=find(plan.start),b=find(plan.end);
    return nameFor(state,track)+' · '+R.particleText(a)+' → '+(!reveal&&phase<4?'?':R.particleText(b)+(a.spectator?' · spectator ion':''));
  }
  function trackPicker(){
    return (track?tip(esc(trackingText()),'Crosshair'):'')+
      '<details class="fold"><summary>'+(manual?'Select by atom ID':'Track an atom by ID')+'</summary>'+choiceStrip(
      state.atoms.map(a=>button('rx-atom:'+a.id,a.el+a.id,'chip',isChecked(manual?selected.includes(a.id):track===a.id))).join(''))+'</details>';
  }
  function guide(){
    let result='';
    const batch=R.batch(rx.reactants);
    for(const p of R.components(batch)){
      const list=p.bonds.map(b=>nameFor(batch,b.a)+[' ⋯ ','–','=','≡'][b.order]+nameFor(batch,b.b));
      result+='<li>'+esc(list.length?list.join(', '):nameFor(batch,p.atoms[0].id)+' · separate particle')+'</li>';
    }
    return '<ol class="connection-guide">'+result+'</ol><p class="small-copy">IDs here follow the example order. Any numbering works. Dotted connections represent ionic solids. Leave dissolved ions separate.</p>';
  }
  function manualTask(){
    const valid=R.validate(state,rx,{checkGeometry:false});
    return '<h3 class="task-title">Build the reactants</h3><p>Add atoms below. Select two, set the bond order, then connect them.</p>'+
      tally()+section('Connection',orderButtons(order,true))+
      '<div class="actions controls">'+btn('connect','Link2','Connect','small grow',disabled(selected.length!==2))+
      btn('disconnect','Unlink','Unlink','small',disabled(selected.length!==2))+ib('delete','Trash2','Delete selected atoms','secondary',disabled(!selected.length))+'</div>'+
      '<p class="small-copy">'+(selected.length?'Selected '+selected.map(n=>nameFor(state,n)).join(' & '):'No atoms selected')+'</p>'+
      tip(esc(valid.message),valid.ok?'CircleCheck':'Lightbulb',valid.ok?'success':'')+
      '<details class="fold"><summary>Connection guide</summary>'+guide()+'</details>'+trackPicker()+
      section('Add a full reactant','<div class="chips">'+rx.reactants.map(([f,n,phase])=>btn('species:'+f,'Plus',R.sub(f)+'('+phase+')','chip')).join('')+'</div>')+
      btn('load','WandSparkles','Load all reactants','text-button');
  }
  function railContent(){
    if(manual)return manualTask();
    const help=phase===0?familyOf(rx)[2]:phase===4?rx.lesson:captions[phase];
    return '<div class="rx-heading"><h3 class="task-title">'+(phase===0?'Reactants ready':phase===4?'Products formed':captionsFor[phase])+'</h3></div>'+
      '<p>'+esc(help)+'</p>'+section('Atom inventory',tally())+
      (phase===0?'<div class="actions">'+btn('manual','Blocks','Build by hand','text-button')+
        btn('balance','Scale','Balance equation','text-button')+'</div>':'')+
      (phase===4&&rx.netIonic?tip(esc(rx.netIonic),'Zap'):'')+
      (phase===4?btn('balance','Pencil','Practice balancing','text-button'):'')+
      (phase===0&&read('reaction.'+rx.id,null)?.atoms?.length?btn('resume-manual','History','Resume hand-built reactants','text-button'):'')+
      '<div class="speed"><label for="speed">Playback</label><select id="speed">'+[.25,.5,.75,1,1.25,1.5,2].map(n=>option(n,n+'×',speed===n)).join('')+'</select></div>'+
      toggle('stepped','StepForward','Stop at each view',stepped)+
      toggle('ids','Tags','Atom IDs',ids)+toggle('reveal','Eye','Reveal products',reveal)+trackPicker()+
      '<p class="small-copy">This animation follows atoms. Its speed and paths do not describe the reaction rate or mechanism.</p>';
  }
  const captionsFor=['','Changing bonds','Atoms on the move','Forming connections'];
  function rail(){
    return panel(panelTitle('FlaskConical',familyOf(rx)[1],withSpeech(ib('rx-info','Info','Reaction details'))),
      railContent(),
      actionRow((manual?ib('load','RotateCcw','Load standard reactants','secondary'):ib('rewind','RotateCcw','Return to reactants','secondary'))+
        primary('play',playLabel(),false,playing?'Pause':'Play')));
  }
  function controls(){
    return '<div class="reaction-tools">'+button('library',icon('LayoutGrid',17)+'<span>All reactions</span>','float browse')+
      (manual?ib('undo','Undo2','Undo','float',disabled(!undo.length))+
        ib('redo','Redo2','Redo','float',disabled(!redo.length))+ib('arrange','WandSparkles','Arrange','float')+ib('clear','Trash2','Clear bench','float'):
        ib('previous','ChevronLeft','Previous reaction','float')+ib('next-item','ChevronRight','Next reaction','float'))+'</div>'+
        (!manual?'<div class="immersive-time">'+ib('play',playing?'Pause':'Play',playLabel(),'float')+ib('rewind','RotateCcw','Rewind','float')+'</div>':'');
  }
  function manualShelf(){
    const list=[...new Set([...Object.keys(R.counts(R.batch(rx.reactants).atoms)),...added])];
    return '<div class="builder-kit"><div class="element-tray">'+list.map(e=>elementButton(e,'rx-add')).join('')+
      ib('periodic','Grid3X3','Other elements','periodic-open')+'</div></div>';
  }
  function edit(fn,arrange=true){
    try {
      const copy=R.clone(state);
      fn(copy);
      if(copy.atoms.length>64)throw Error('The reaction bench holds up to 64 atoms.');
      copy.particles=[];
      if(arrange)layout(copy,aspect());
      undo.push(R.clone(state));if(undo.length>80)undo.shift();
      redo=[];state=copy;selected=[];persist();app.render(false,true);
    }catch(e){toast(e.message);}
  }
  function addAtom(sym){
    if(!this.supports(sym))return;
    edit(s=>{s.atoms.push({el:sym,id:s.nextId++,p:[0,0,0]});});
  }
  function pick(a){
    if(!manual){
      track=track===a?.id?null:a?.id??null;
      app.render(false,true);
      if(track)toast(trackingText());return;
    }
    const id=a?.id;
    if(!id)selected=[];
    else if(selected.includes(id))selected=selected.filter(k=>k!==id);
    else selected=[...selected,id].slice(-2);
    app.render(false,true);
  }
  function connect(disconnect=false){
    if(selected.length!==2)return;
    const [a,b]=selected;
    edit(s=>{
      s.bonds=s.bonds.filter(l=>!(l.a===a&&l.b===b||l.a===b&&l.b===a));
      if(!disconnect)s.bonds.push({a,b,order});
    },false);
  }
  function balance(){
    const split=rx.reactants.length, terms=rx.reactants.concat(rx.products);
    const left=summedTerms(rx.reactants,coeffs),right=summedTerms(rx.products,coeffs.slice(split));
    const keys=Object.keys(left);
    const even=keys.every(k=>left[k]===right[k]);
    const smallest=terms.every(([,n],i)=>n===coeffs[i]);
    showDialog('Balance the equation','<p>Change the numbers in front of the formulas. Aim for equal atom counts with the smallest whole numbers.</p>'+
      '<div class="coefficients">'+terms.map(([sym,n],i)=>
        (i?'<b>'+(i===split?'→':'+')+'</b>':'')+'<div class="coefficient"><strong>'+coeffs[i]+' '+R.sub(sym)+'</strong>'+
        '<div>'+ib('coeff:'+i+':-1','Minus','Decrease '+sym,'',disabled(coeffs[i]===1),15)+ib('coeff:'+i+':1','Plus','Increase '+sym,'',disabled(coeffs[i]>=20),15)+'</div></div>'
      ).join('')+'</div><div class="facts">'+row('Element','Left · Right')+keys.map(k=>row(k,left[k]+'   ·   '+right[k],left[k]===right[k]?'CircleCheck':'CircleAlert')).join('')+'</div>'+
      tip(smallest?'Balanced. Every atom is accounted for.':even?'Balanced. Can you divide all the coefficients by a common factor?':'Compare the counts for '+keys.find(k=>left[k]!==right[k])+'. Adjust one coefficient and check both sides.',smallest?'CircleCheck':'Lightbulb',smallest?'success':''),
      'balance-dialog',btn('balance-reset','RotateCcw','Reset','secondary')+primary('balanced','Use equation',!smallest));
  }
  function details(){
    showDialog(rx.name,'<strong class="rx-equation">'+esc(R.equation(rx))+'</strong>'+
      '<h3>Conditions</h3><p>'+esc(rx.condition)+'</p><h3>What to notice</h3><p>'+esc(rx.lesson)+'</p>'+
      (rx.netIonic?'<h3>Net ionic equation</h3><p>'+esc(rx.netIonic)+'</p>':'')+
      '<h3>Before and after</h3><p>'+esc(R.particleSummary(R.batch(rx.reactants).particles))+' → '+esc(R.particleSummary(R.batch(rx.products).particles))+'</p>'+
      '<details class="fold"><summary>Build the reactants</summary>'+guide()+'</details>'+
      '<p>Solid ionic compounds are shown as formula units with dotted links. Dissolved strong electrolytes separate into ions. Labels on groups apply to the whole ion.</p>'+
      '<p>States are solid (s), liquid (l), gas (g) and aqueous (aq). This is a balanced atom count. It does not predict a reaction mechanism, equilibrium, yield or speed.</p>');
  }
  return {
    get id(){return rx.id;},get reaction(){return rx;},get manual(){return manual;},get progress(){return progress;},
    get playing(){return playing;},get current(){return state;},label:()=>rx.name,
    narration:()=>rx.name+'. '+(manual?'Use the tray to build the starting particles. Select two atoms, set the bond order and connect them.':phase===4?rx.lesson:phase===0?familyOf(rx)[2]+' '+captions[0]:captions[phase]),
    open,leave(){stop();persist();},
    items:()=>R.REACTIONS.map(r=>({id:r.id,name:r.name,formula:eq(r),group:familyOf(r)[1],done:seen.has(r.id),
      thumbnail:()=>displayFrame(layout(R.batch(r.reactants)),null,false)})),
    render(){
      return {type:manual?'reactant-build':'react',title:nameplate(rx.name,'','<div class="rx-equation">'+esc(eq(rx,reveal||phase===4))+'</div>'),
        scene:scene(),shelf:manual?manualShelf():timeline(),extra:controls(),panel:rail(),
        hint:manual?'Drag atoms to move them · Select two to connect':'Select an atom to follow it through the reaction'};
    },
    afterRender:sync,pick,addAtom,
    supports:el=>Object.values(R.SPECIES).some(s=>s.atoms.some(a=>a.el===el)),
    addToPalette(sym){added=[sym,...added.filter(k=>k!==sym)].slice(0,5);app.render(false,true);},
    input(input){
      if(input.id==='scrub'){stop();jump(+input.value/1000,false);}
    },
    change(input){
      if(input.id==='speed')speed=+input.value;
      if(input.id==='scrub')jump(+input.value/1000);
    },
    move(a,x,y,dx,dy){
      if(!manual||!a)return false;
      if(!dragging){undo.push(R.clone(state));redo=[];dragging=true;}
      const current=state.atoms.find(b=>a.id===b.id),camera=app.viewer.camera;
      const scale=camera.scale*(a.factor||1);
      current.p=add(current.p,unproject(camera.basis,[dx/scale,-dy/scale,0]));
      app.scene(scene());return true;
    },
    drop(){dragging=false;persist();app.render(false,true);},
    cancelDrag(){if(dragging){dragging=false;persist();app.render(false,true);}},
    dropTool(action,hit,x,y){if(manual)this.addAtom(action.split(':')[1]);},
    escape(){selected=[];track=null;app.render(false,true);},
    handle(key,value,other){
      switch(key){
        case 'play':play();break;
        case 'rewind':stop();jump(0);break;
        case 'step-back':stop();jump([...stops].reverse().find(n=>n<progress-.001)??0);break;
        case 'step-next':stop();jump(stops.find(n=>n>progress+.001)??1);break;
        case 'stop':stop();jump(stops[+value]);break;
        case 'ids':ids=!ids;app.render(false,true);break;
        case 'stepped':stepped=!stepped;stop();app.render(false,true);break;
        case 'reveal':reveal=!reveal;app.render(false,true);break;
        case 'manual':enterManual();break;
        case 'resume-manual':enterManual(false);break;
        case 'load':ready();app.render(true);break;
        case 'rx-info':details();break;
        case 'rx-add':this.addAtom(value);break;
        case 'rx-atom':pick({id:+value});break;
        case 'species':edit(s=>R.addSpecies(s,value,rx.reactants.find(([f])=>f===value)[2]));break;
        case 'order':order=+value;app.render(false,true);break;
        case 'connect':connect();break;
        case 'disconnect':connect(true);break;
        case 'delete':edit(s=>{s.atoms=s.atoms.filter(a=>!selected.includes(a.id));s.bonds=s.bonds.filter(e=>!selected.includes(e.a)&&!selected.includes(e.b));});break;
        case 'clear':edit(s=>Object.assign(s,R.empty()));break;
        case 'arrange':edit(s=>{R.tidyReactants(s,rx);},false);break;
        case 'undo':case 'redo':{
          const list=key==='undo'?undo:redo;
          if(!manual||!list.length)break;
          (key==='undo'?redo:undo).push(state);state=list.pop();selected=[];persist();app.render(false,true);break;
        }
        case 'balance':case 'balance-reset':coeffs=rx.reactants.concat(rx.products).map(()=>1);balance();break;
        case 'coeff':coeffs[+value]=clamp(coeffs[+value]+Number(other),1,20);balance();break;
        case 'balanced':closeDialog();ready();app.tools.addEntry('Balanced equation',R.equation(rx));app.render(true);break;
      }
    }
  };
}
