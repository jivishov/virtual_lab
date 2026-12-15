import {assemblyPose} from './framing.js';
import * as M from '../molecular-studio/b06-v2/molecule-model.js';
import * as I from '../molecular-studio/b06-v2/ionic-model.js';
import {CHALLENGES,assessChallenge} from '../molecular-studio/b06-v2/challenges.js';
import {periodicTable,bySymbol} from '../molecular-studio/b06-v2/periodic-elements.js';
import {q,el,all,esc,icon,button,btn,ib,isChecked,disabled,toggle,row,tip,section,panelTitle,withSpeech,panel,actionRow,
  primary,nameplate,option,read,save,toast,showDialog,closeDialog,download,bondLabel,plural,choiceStrip} from './ui.js';
import {colorFor,add,sub,mul,unproject,degreeText,clamp,unit} from './optics.js';

const choices=Object.keys(CHALLENGES);
const names={free:'Free build',ionic:'Ionic compounds',transfer:'Electron transfer'};
const starters={free:'C',acetonitrile:'C',carbonylFluoride:'C',hydrazine:'N',hof:'O',methanimine:'C',dimethylSulfide:'S',ketene:'C',ionic:'Na',transfer:'Na'};
const nameOf=key=>CHALLENGES[key]?.name||names[key];
const symbol=a=>a.element+a.id;
const elements=g=>[...new Set(g.atoms.map(a=>a.element))];
const count=(g,elem)=>g.atoms.filter(a=>a.element===elem).length;
const remaining=(g,elem)=>M.ELEMENTS[elem].electrons;
const positioned=g=>g.atoms.every(a=>a.position!=null);
const light=el=>['H','B','F','S','Be','Xe','Si'].includes(el);
function placed(g) {
  // Build a fresh VSEPR layout after a graph edit. A freehand positional edit
  // keeps its own coordinates until the next edit or an explicit rearrange.
  for(const a of g.atoms){delete a.position;delete a.pairDirections;}
  return M.materialize(g);
}
function toScene(g,{selected,labels=true,pairs=true,angle,focus=null,move=false,showIds=false,tall=false}={}) {
  const ions=g.kind==='ionic',atoms=[],bonds=[],fitItems=[];
  const addDots=g.atoms.length<34;
  for(const a of g.atoms){
    const el=a.element;
    const charge=ions?I.atomCharge(g,a.id):0;
    const label=ions?I.ionLabel(el,charge):el;
    const r=M.ELEMENTS[el].r*I.chargeRadiusScale(el,charge);
    const ball={id:a.id,el,p:a.position,r,label,selected:a.id===selected,fullLabel:ions?label:symbol(a),forceLabel:ions,
      title:bySymbol.get(el).name+' · '+(ions?label:symbol(a))};
    atoms.push(ball);
    // Reserve the larger of the neutral and ionic sizes throughout the
    // exercise. Refitting the camera as ions grow would also resize spectators.
    if(g.transfers){
      const scale=I.chargeRadiusScale(el,I.ionFor(el).charge);
      fitItems.push({...ball,r:M.ELEMENTS[el].r*Math.max(1,scale)});
    }else fitItems.push(ball);
    if(!ions&&a.pairs) {
      const terminal=M.neighbors(g,a.id).length===1;
      if(terminal&&a.id!==focus)ball.pairs=a.pairs;
      else if(pairs&&addDots) {
        for(const [n,d] of a.pairDirections.entries()){
          const p=add(a.position,mul(d,r*1.95));
          const pair={id:'lp-'+a.id+'-'+n,el:'LP',kind:'pair',center:a.id,p,r:.235,title:'Lone pair on '+symbol(a)};
          atoms.push(pair);fitItems.push(pair);
        }
      }
    }
  }
  for(const b of g.bonds)bonds.push({...b});
  for(const t of g.transfers||[])bonds.push({a:t.donor,b:t.acceptor,order:0});
  return {atoms,bonds,labels,pairs,angle,fitItems,stableFit:!!g.transfers,ids:showIds,assembly:!ions,pose:ions?[.38,0,0]:assemblyPose(atoms,bonds,tall),
    fillX:.735,fillY:.644,maxScale:ions?137:153,footRoom:82,centerY:.535,guide:'',lockFit:move};
}

export function elementButton(el,act='add',label=el,tip='',extra=''){
  return button(act+':'+el,`<i class="mini-ball" style="--atom:${colorFor(el)}"></i><span>${esc(label)}</span>`,'element-btn',
    `aria-label="Add ${esc(label)} · ${esc(bySymbol.get(el).name)}" title="${esc(tip||bySymbol.get(el).name)}" data-carry="${esc(label)}" ${extra}`);
}
export function orderButtons(active,ionic=false){
  return '<div class="bond-orders" role="group" aria-label="Bond order">'+[1,2,3,...(ionic?[0]:[])].map(n=>{
    const text=bondLabel(n);
    return button('order:'+n,'<i class="rails '+(n?'':'dashed')+'">'+('<i></i>'.repeat(n||1))+'</i><small>'+text+'</small>','order',isChecked(active===n)+' title="'+text+' connection"'+(!ionic?' data-carry="'+text+' bond"':''));
  }).join('')+'</div>';
}

export function createBuilder(app) {
  let id='acetonitrile',g=M.fresh(),c=CHALLENGES[id],selected=null,order=1,undo=[],redo=[],hintIndex=0;
  let checks=[],joining=false,dragging=false,angleIndex=-1,pairs=true,labels=true,showIds=false,added=[],anim=0;
  let moving=false,ghosts=[],lastGeometry=false,selectedControls=false,transition=null;
  // Persist one complete edit for undo and reload, but keep the original
  // charge ledger on screen until the travelling electrons arrive.
  function shownGraph(){
    if(!transition)return g;
    const count=transition.index+(transition.flight===1?1:0);
    return {...g,transfers:g.transfers.slice(0,count)};
  }
  const completed=new Set(read('builder.done',[]));
  const ionic=()=>g.kind==='ionic',transfer=()=>!!g.transfers;
  const atom=()=>M.atom(g,selected);
  const nb=()=>selected?M.neighbors(g,selected):[];
  const label=()=>c?c.name+' · '+c.formula:nameOf(id);
  const persist=()=>{save('bench.'+id,g);};
  function open(next){
    id=Object.hasOwn(CHALLENGES,next)||Object.hasOwn(names,next)?next:'acetonitrile';
    c=CHALLENGES[id];
    const draft=read('bench.'+id,null);
    try {g=draft?M.validate(draft):M.fresh(id);if(!positioned(g))placed(g);else M.materialize(g);}
    catch{g=M.fresh(id);}
    selected=g.atoms[0]?.id??null;undo=[];redo=[];checks=[];order=1;hintIndex=0;joining=dragging=false;
    angleIndex=-1;labels=pairs=true;showIds=false;added=read('palette.'+id,[]).filter(k=>bySymbol.has(k));
    lastGeometry=selectedControls=false;ghosts=[];
  }
  function saveUndo(){
    undo.push({g:M.clone(g),selected});if(undo.length>80)undo.shift();redo=[];
  }
  function afterEdit(reset=false,lastCount=null){
    // Keep consecutive transfers in order, even when the next pair is
    // selected quickly. Undo, graph replacement or deletion cancels the queue.
    const nextCount=g.transfers?.length??0;
    if(lastCount===null||nextCount<lastCount)stopTransfer();
    persist();checks=[];angleIndex=-1;joining=false;ghosts=[];moving=false;
    if(!atom())selected=null;
    if(!transition&&lastCount!==null&&nextCount>lastCount)animateTransfer(lastCount);
    app.render(reset,true);
  }
  // Edits are transactional so a rejected valence or ion assignment cannot
  // consume an atom, a student action, or an undo step.
  function edit(operation,arrange=true,reset=false){
    const graph=M.clone(g);
    try{
      const next=operation(graph);
      if(arrange)placed(graph);
      if(graph.atoms.some(a=>!a.position?.every(Number.isFinite)))throw Error('Try placing this atom in a different direction.');
      const lastCount=g.transfers?.length;
      saveUndo();g=graph;
      if(next!==undefined)selected=next;
      afterEdit(reset,lastCount);return true;
    }catch(error){toast(error.message);return false;}
  }
  function pairsOfNeighbors(){
    return nb().flatMap((n,i)=>nb().slice(i+1).map(p=>[n.id,selected,p.id]));
  }
  function scene(){
    const angle=pairsOfNeighbors()[angleIndex];
    const graph=shownGraph();
    const stage=q('stage');
    const sc=toScene(graph,{selected,labels,pairs,angle,showIds,focus:lastGeometry?selected:null,move:moving,
      tall:stage.clientWidth<stage.clientHeight*.8});
    if(transition){
      const {index,flight,resize}=transition,t=g.transfers[index];
      if(flight<1)sc.electron={a:t.donor,b:t.acceptor,t:flight,count:t.electrons};
      else for(const id of [t.donor,t.acceptor]){
        const ball=sc.atoms.find(a=>a.id===id);
        const initial=M.ELEMENTS[ball.el].r*I.chargeRadiusScale(ball.el,priorCharge(graph,t,id));
        ball.r=initial+(ball.r-initial)*resize;
      }
    }
    if(!g.atoms.length)sc.guide='Select an '+(ionic()&&!transfer()?'ion':'atom')+' below to begin';
    for(const ghost of ghosts){
      sc.atoms.push(ghost);sc.bonds.push({a:ghost.target,b:ghost.id,ghost:true});
    }
    return sc;
  }
  function inventory(){
    return '<div class="inventory">'+elements(c.target).map(el=>{
      const placed=count(g,el),want=count(c.target,el);
      return `<div class="count ${placed===want?'match':''}"><i class="swatch" style="--atom:${colorFor(el)}"></i><b>${el}</b> ${placed}/${want}</div>`;
    }).join('')+'</div>';
  }
  function formulaText(){
    if(!g.atoms.length)return 'Empty bench';
    const formula=M.formula(shownGraph());
    return formula+' · '+plural(g.atoms.length,ionic()&&!transfer()?'ion':'atom');
  }
  function chooser(){
    return '<div class="segment">'+[['acetonitrile','Challenges',!!c],['ionic','Ionic',ionic()],['free','Free build',id==='free']].map(([key,label,active])=>
      button(active?'library':'choose:'+key,label,'',isChecked(active))).join('')+'</div>';
  }
  function hint(){
    return (hintIndex?tip(esc(c.hints[hintIndex-1])):'')+
      '<div class="actions">'+btn('hint','Lightbulb',hintIndex===3?'Hide hint':hintIndex?'Next hint':'Show hint','text-button')+
      btn('library','LayoutGrid','All challenges','text-button')+'</div>';
  }
  function palette(){
    const list=ionic()?['Na','Cl','Mg','O','Ca','F','K','S']:c?elements(c.target):['C','H','O','N','Cl','F'];
    const atoms=[...new Set([...added,...list])].slice(0,ionic()?9:7);
    return '<div class="builder-kit"><div class="element-tray">'+atoms.map(e=>elementButton(e,'add',ionic()&&!transfer()?I.ionLabel(e):e)).join('')+
      ib('periodic','Grid3X3','Periodic table','periodic-open')+'</div>'+
      (!ionic()?'<i class="divider"></i>'+orderButtons(order)+button('add-pair','<span class="pair-glyph"><i></i><i></i></span><small>Lone pair</small>','order',disabled(!atom())+' data-carry="Lone pair"'):'')+'</div>';
  }
  function selection(){
    const a=atom();
    if(!a)return '';
    const label=ionic()?I.particleLabel(shownGraph(),selected):symbol(a);
    let text='';
    if(ionic()){
      const current=I.atomCharge(shownGraph(),a.id),goal=I.ionFor(a.element).charge,delta=goal-current;
      text='<div class="facts compact">'+row('Current charge',M.signed(current))+
        (transfer()?row('Can '+(delta>=0?'give':'accept'),Math.abs(delta)+' e⁻'):'')+'</div>';
    }else{
      const env=M.environment(g,selected),fc=M.formalCharge(g,selected);
      text='<div class="selection-copy">'+plural(env.neighbors.length,'neighbor')+' · '+plural(env.pairs,'lone pair')+
        (fc>0?' · '+fc+' e⁻ to assign':fc===0?' · Formal charge 0':'')+'</div>';
      if(!M.ELEMENTS[a.element].looseOnly)text+='<div class="actions edit-atom">'+
        btn('join','Link2',joining?'Cancel':'Join','small',disabled(g.atoms.length<2)+isChecked(joining))+
        btn('sub-pair','Minus','Pair','small',disabled(!a.pairs))+
        btn('geometry','Radius','Inspect','small')+'</div>';
    }
    const controls=nb().map(n=>{
      const other=M.atom(g,n.id);
      return `<div class="connection"><strong>${symbol(a)} – ${symbol(other)}</strong><select data-link="${n.id}" aria-label="Bond to ${symbol(other)}">${[1,2,3,0].map(k=>option(k,k?bondLabel(k):'Unlink',k===n.order)).join('')}</select></div>`;
    }).join('');
    return '<div class="selection"><div class="selection-head"><b><i class="swatch" style="--atom:'+colorFor(a.element)+'"></i>'+
      esc(bySymbol.get(a.element).name)+' · '+label+'</b><div>'+ib('delete','Trash2','Remove selected atom','', '',17)+ib('deselect','X','Deselect atom','', '',17)+'</div></div>'+
      text+(controls?'<details class="fold connections" '+(selectedControls?'open':'')+'><summary>Edit bonds</summary>'+controls+'</details>':'')+'</div>';
  }
  function inspector(){
    const a=atom();if(!a||ionic())return;
    const env=M.environment(g,selected),tally=M.bondTally(g,selected),fc=M.formalCharge(g,selected);
    const angles=pairsOfNeighbors();
    const status=M.pairPlacementIssue(g,selected);
    const guide=env.balanced?M.expectedAngles(g,selected):'';
    const angle=angles[angleIndex];
    showDialog('Geometry at '+symbol(a),
      '<p>Count one direction for each neighbor and one for each lone pair.</p>'+
      choiceStrip(g.atoms.map(b=>button('inspect:'+b.id,symbol(b),'chip',isChecked(b.id===selected))).join(''))+
      '<div class="facts">'+row('Occupied domains',env.neighbors.length+env.pairs)+row('Lone pairs',env.pairs)+
      row('Electron geometry',env.balanced?env.electron:'Incomplete')+row('Local shape',env.balanced?env.shape:'Incomplete')+
      row('Hybridization',env.balanced?M.hybridization(env)||'—':'—')+row('Bonds',tally.sigma+' σ · '+tally.pi+' π')+
      row(env.balanced?'Formal charge':'Formal charge so far',fc===null?'—':M.signed(fc))+'</div>'+
      '<p class="small-copy">Formal charge = '+M.ELEMENTS[a.element].electrons+' valence electrons − '+(2*env.pairs)+' nonbonding electrons − '+env.used+' shared pairs.</p>'+
      (status?tip(esc(status),'CircleAlert'):'')+
      (angles.length?section('Bond angle',choiceStrip(angles.map(([a,b,c],i)=>button('measure:'+i,
        [a,b,c].map(v=>symbol(M.atom(g,v))).join('–'),'chip',isChecked(angleIndex===i))).join(''))+
        (angle?row('Your model',degreeText(M.bondAngle(g,selected,angle[0],angle[2])),'Radius'):'')+
        (env.balanced?row('Ideal directions',env.angles)+row('Typical trend',guide||'—'):'')+
        '<p class="small-copy">Angles are classroom estimates. Hybridization labels describe the introductory model for two to four domains.</p>'):''),
      'inspect-sheet',btn('close','Eye','View on model','primary grow'));
  }
  function ionTask(){
    const graph=shownGraph(),summary=I.ionicComposition(graph);
    const msg=transition?.flight<1?'Watch the transfer. Which atom will get smaller?':summary.advice;
    const complete=transfer()?summary.complete:summary.units>0;
    return '<div class="chips ion-switch">'+button('choose:ionic','Balance ions','chip grow',isChecked(!transfer()))+button('choose:transfer','Transfer electrons','chip grow',isChecked(transfer()))+'</div>'+
      '<h3 class="task-title">'+(transfer()?'Move valence electrons':'Balance the charges')+'</h3>'+
      '<p>'+(transfer()?'Add neutral atoms. Select a metal and a nonmetal on the model, or drag one onto the other.':'Add positive and negative ions until their charges add up to zero. Try magnesium and chlorine.')+'</p>'+
      '<div class="facts compact">'+row('Net charge',M.signed(summary.netCharge))+
      (transfer()?row('Electrons moved',summary.electronsTransferred):'')+
      row('Formula units',summary.units)+(summary.formula?row('Simplest formula',summary.formula):'')+'</div>'+
      tip(esc(msg),complete?'CircleCheck':'Lightbulb',complete?'success':'')+
      (complete?'<p>'+esc(summary.name)+'. Ionic solids form extended lattices. This model shows the smallest whole-number ratio.</p>':'')+
      (graph.transfers?.length?'<details class="fold"><summary>Transfer history</summary>'+graph.transfers.map(t=>row(symbol(M.atom(graph,t.donor))+' → '+symbol(M.atom(graph,t.acceptor)),t.electrons+' e⁻')).join('')+
      '<p>Dashed lines track transfers. Losing electrons makes the metal ion smaller. Gaining electrons makes the nonmetal ion larger. Sizes illustrate the trend and are not to scale.</p></details>':'');
  }
  function freeTask(){
    return '<h3 class="task-title">Build your own molecule</h3><p>Add an atom, then choose another to bond it to the selection. Tap empty space to start a separate group.</p>'+
      section('Editable examples','<div class="chips">'+M.EXAMPLES.map(([key,f,n])=>button('example:'+key,f,'chip grow','title="'+n+'"')).join('')+'</div>')+
      '<div class="actions">'+btn('fill-h','WandSparkles','Fill hydrogens','text-button',disabled(!g.atoms.length))+btn('open-graph','Upload','Open model','text-button')+'</div>';
  }
  function feedback(){
    if(!checks.length)return '';
    const bad=checks.find(k=>!k.pass);
    return '<div class="feedback">'+tip(esc(bad?bad.detail:c.real),bad?'CircleAlert':'CircleCheck',bad?'':'success')+
      '<details class="fold"><summary>'+checks.filter(k=>k.pass).length+' checks passed</summary>'+checks.map(k=>'<p class="check '+(k.pass?'ok':'retry')+'">'+icon(k.pass?'CircleCheck':'CircleAlert',17)+esc(k.label)+'</p><small>'+esc(k.detail)+'</small>').join('')+'</details></div>';
  }
  function modelTools(){
    const action=(key,glyph,verb,noun,attrs='')=>btn(key,glyph,verb+'<span class="object"> '+noun+'</span>','small',
      'aria-label="'+verb+' '+noun+'" title="'+verb+' '+noun+'" '+attrs);
    return '<div class="chips model-actions">'+btn('arrange','WandSparkles','Arrange','small')+
      action('save-graph','Download','Save','model',disabled(!g.atoms.length))+
      action('open-graph','Upload','Open','model')+
      (atom()?action('replace','Replace','Replace','atom'):'')+'</div>';
  }
  function task(){
    const title=panelTitle('Blocks','Workbench',withSpeech(ib('library','LayoutGrid','Choose a bench')))+chooser();
    const copy=ionic()?ionTask():c?'<h3 class="task-title">'+c.name+'</h3><p>'+esc(c.brief)+'</p>'+inventory()+hint():freeTask();
    const keyboard=g.atoms.length?'<details class="fold"><summary>Choose an atom by ID</summary>'+choiceStrip(g.atoms.map(a=>button('atom:'+a.id,symbol(a),'chip',isChecked(a.id===selected))).join(''))+'</details>':'';
    const body=copy+feedback()+selection()+keyboard+
      '<details class="fold"><summary>Model tools</summary>'+
      (!ionic()?toggle('labels','Tags','Atom labels',labels)+toggle('pairs','CircleDot','Lone pairs',pairs)+toggle('show-ids','List','Show atom IDs',showIds):'')+
      toggle('drag-atoms','Move','Move atoms by hand',dragging)+
      modelTools()+'<p class="small-copy">Graph edits reapply the ideal layout. Move atoms afterward to compare your placement with the prediction.</p></details>';
    const ready=checks.length&&checks.every(k=>k.pass);
    let end=c?(ready?primary('next-bench','Next challenge'):primary('check','Check structure',!g.atoms.length,'Check')):ionic()?primary('periodic','Choose from table',false,'Grid3X3'):primary('save-graph','Save model',!g.atoms.length,'Download');
    return panel(title,body,end);
  }
  function addAtom(element,parent=selected,point=null){
    if(ionic())parent=null;
    const previous=atom();
    const ok=edit(graph=>{
      const newId=M.addAtom(graph,element,parent,order);
      const a=M.atom(graph,newId);
      a.pairs=0;
      if(ionic())return null;
      if(parent!==null&&point) {
        a.position=point;
        M.materialize(graph);
      }
      if(parent!==null&&M.capacity(graph,newId)===0)return parent;
      return newId;
    },!point);
    if(ok&&order!==1){order=1;app.render(false,true);}
    if(ok&&transfer()&&previous&&parent===null)toast('Select both partners on the model to transfer electrons.');
  }
  function addPair(target=selected){
    if(target==null){toast('Select an atom to receive the lone pair.');return;}
    edit(graph=>{M.changePairs(graph,target,1);return target;});
  }
  function stopTransfer(){
    cancelAnimationFrame(anim);
    anim=0;transition=null;
  }
  function priorCharge(graph,t,id){
    return I.atomCharge(graph,id)+(id===t.donor?-t.electrons:t.electrons);
  }
  function transferHint(){
    if(transition?.flight<1){
      const t=g.transfers[transition.index],graph=shownGraph();
      return I.particleLabel(graph,t.donor)+' gives '+plural(t.electrons,'electron')+' to '+I.particleLabel(graph,t.acceptor);
    }
    const graph=shownGraph(),t=graph.transfers.at(-1);
    if(!t||selected)return 'Drag a metal onto a nonmetal';
    const from=id=>I.ionLabel(M.atom(graph,id).element,priorCharge(graph,t,id));
    return from(t.donor)+' loses '+t.electrons+' e⁻ and shrinks · '+from(t.acceptor)+' gains '+t.electrons+' e⁻ and grows';
  }
  function recordTransfer(){
    const graph=shownGraph(),summary=I.transferSummary(graph);
    if(summary.complete)app.tools.addEntry('Electron transfer',summary.advice+' '+plural(summary.electronsTransferred,'electron')+' transferred. Net charge stays zero.');
  }
  function animateTransfer(index){
    toast('');
    if(matchMedia('(prefers-reduced-motion:reduce)').matches){recordTransfer();return;}
    transition={index,flight:0,resize:0};
    const start=performance.now();
    let arrived;
    const loop=now=>{
      transition.flight=clamp((now-start)/1000,0,1);
      if(transition.flight===1&&arrived===undefined){
        arrived=now;
        app.render(false,true);
        recordTransfer();
      }else{
        if(arrived!==undefined){
          const f=clamp((now-arrived)/680,0,1);
          transition.resize=f*f*(3-2*f);
          if(f===1){
            transition=null;anim=0;
            if(index+1<g.transfers.length){
              animateTransfer(index+1);
              app.render(false,true);
              return;
            }
          }
        }
        app.scene(scene());
      }
      if(transition)anim=requestAnimationFrame(loop);
    };
    anim=requestAnimationFrame(loop);
  }
  function exchange(a,b,newElement){
    edit(graph=>{
      I.addTransfer(graph,newElement?M.addAtom(graph,newElement):a,b);
      return null;
    },!!newElement);
  }
  function pick(a){
    const target=a?.kind==='pair'?a.center:a?.id;
    if(!g.atoms.length&&!a){addAtom(starters[id]);return;}
    if(joining&&target&&target!==selected){
      const next=target;
      if(edit(graph=>{M.connect(graph,selected,next,order);return next;})){order=1;app.render(false,true);}return;
    }
    if(transfer()&&selected!=null&&target!=null&&selected!==target){
      const sign=I.ionFor(atom().element).charge*I.ionFor(M.atom(g,target).element).charge;
      if(sign<0){exchange(selected,target);return;}
    }
    joining=false;angleIndex=-1;lastGeometry=false;
    selected=target===selected?null:target??null;
    app.render(false,true);
  }
  function check(){
    checks=assessChallenge(c,g);
    const success=checks.every(k=>k.pass);
    if(success){
      completed.add(id);save('builder.done',[...completed]);
      app.tools.addEntry(label(),'Structure checked. '+c.real);
    }
    app.render(false,false);
    el('.feedback')?.scrollIntoView({block:'nearest',behavior:'smooth'});
  }
  function setGraph(graph){
    saveUndo();g=positioned(graph)?M.materialize(graph):placed(graph);selected=g.atoms[0]?.id??null;
    order=1;afterEdit(true);
  }
  function addToPalette(e){
    if(!this.supports(e)){toast('This element is for reference in this bench.');return;}
    added=[e,...added.filter(el=>el!==e)].slice(0,5);
    save('palette.'+id,added);
    app.render(false,true);
  }
  return {
    get id(){return id;},get graph(){return g;},get challenge(){return c;},get currentAtom(){return atom();},
    get status(){return checks;},label,open,addToPalette,
    supports:e=>ionic()?!!I.ionFor(e):!!M.ELEMENTS[e]&&e!=='At',
    narration:()=>nameOf(id)+'. '+(checks.find(k=>!k.pass)?.detail||checks.length&&c?.real||c?.brief||el('#panel .panel-body p')?.textContent||''),
    items:()=>[
      ...choices.map(k=>({id:k,name:nameOf(k),formula:CHALLENGES[k].formula,group:'Covalent',done:completed.has(k),thumbnail:()=>toScene(placed(M.validate({version:1,...CHALLENGES[k].target})))})),
      {id:'ionic',name:names.ionic,formula:'Balance charges',group:'Ionic'},
      {id:'transfer',name:names.transfer,formula:'From atoms to ions',group:'Ionic'},
      {id:'free',name:names.free,formula:'Open bench',group:'Free build'}
    ],
    setMoving(on){
      if(on!==dragging){dragging=on;app.render(false,true);}
      if(on)toast('Drag an atom to reposition it. Drag elsewhere to rotate.');
    },
    leave(){stopTransfer();persist();},
    render(){

      const current=atom();
      const help=joining?'Choose a second atom to connect.':dragging?'Drag atoms to move them · Drag empty space to rotate':transfer()?transferHint():ionic()?'Add ions to balance the charges':current?'New bonds start at '+symbol(current)+' · Tap empty space to deselect':'Select any atom below or drag it onto another atom';
      return {type:'build',title:nameplate(nameOf(id),c?.formula||'','<div class="subtitle">'+esc(formulaText())+'</div>'),
        panel:task(),shelf:palette(),scene:scene(),hint:esc(help),
        extra:'<div class="quick-edits">'+ib('undo','Undo2','Undo','',disabled(!undo.length))+ib('redo','Redo2','Redo','',disabled(!redo.length))+
          '<i class="rule"></i>'+ib('arrange','WandSparkles','Arrange model','',disabled(!g.atoms.length))+ib('clear','Trash2','Clear bench','',disabled(!g.atoms.length))+'</div>'};
    },
    pick,
    move(a,x,y,dx,dy){
      if(!a||a.kind)return false;
      if(transfer()&&!dragging){app.carry(a.el,x,y);return true;}
      if(!dragging&&!ionic())return false;
      const camera=app.viewer.camera;
      if(!moving){saveUndo();moving=true;selected=a.id;}
      const scale=camera.scale*(a.factor||1);
      const change=unproject(camera.basis,[dx/scale,-dy/scale,0]);
      const current=M.atom(g,a.id);
      current.position=add(current.position,change).map(v=>clamp(v,-70,70));
      app.scene(scene());return true;
    },
    drop(a,x,y){
      if(transfer()&&!dragging){
        const target=app.viewer.hit(x,y);
        if(target&&target.id!==a.id)exchange(a.id,target.id);
        else toast('Drop on a metal or nonmetal partner.');
      } else afterEdit();
    },
    dragTool(action,x,y){
      if(ionic()||!g.atoms.length||ghosts.length||action.startsWith('order:'))return;
      const [kind,sym]=action.split(':');
      const source=kind==='add-pair'?{kind:'pair'}:{kind:'atom',element:sym,order};
      const center=atom()||g.atoms[0];
      if(!center)return;
      ghosts=M.snapSites(g,center.id,source).map((s,n)=>({...s,p:s.position,id:'socket'+n,r:.16,label:'+',kind:'socket'}));
      if(ghosts.length)app.scene(scene());
    },
    cancelDrag(){if(ghosts.length||moving){ghosts=[];moving=false;app.scene(scene());persist();}},
    dropTool(action,hit,x,y){
      const [kind,sym]=action.split(':');ghosts=[];
      const target=hit?.kind==='socket'?hit.target:hit?.kind==='pair'?hit.center:hit?.id;
      if(kind==='order'){
        if(!selected||!target||target===selected)toast('Select the first atom, then drag a bond to a different atom.');
        else edit(graph=>{M.connect(graph,selected,target,+sym);return selected;});
      }else if(kind==='add-pair'){
        if(hit?.kind==='socket')edit(graph=>{M.placePair(graph,target,hit.direction);return target;},false);
        else addPair(target??selected);
      }
      else if(transfer()&&target!=null){
        exchange(null,target,sym);
      }else if(kind==='add')addAtom(sym,target??null,hit?.kind==='socket'?hit.pOriginal||hit.position:null);
      app.scene(scene());
    },
    async change(input){
      if(input.dataset.link){
        const other=+input.dataset.link,n=+input.value;
        selectedControls=true;
        if(!edit(graph=>{
          if(!n)graph.bonds=graph.bonds.filter(b=>!((b.a===selected&&b.b===other)||(b.b===selected&&b.a===other)));
          else M.connect(graph,selected,other,n);
        }))app.render(false,true);
      } else if(input.id==='open-file'&&input.files?.length){
        const file=input.files[0];input.value='';
        try{
          if(file.size>200000)throw Error('Choose a model file smaller than 200 KB.');
          const raw=JSON.parse(await file.text()),graph=M.validate(raw);
          const key=graph.transfers?'transfer':graph.kind==='ionic'?'ionic':(Object.hasOwn(CHALLENGES,raw.bench)?raw.bench:'free');
          if(key!==id)app.go('builder',key);
          setGraph(graph);toast('Model opened. You can edit every atom.');
        }catch(e){toast('Could not open the model. '+e.message);}
      }
    },
    escape(){joining=false;selected=null;angleIndex=-1;app.render(false,true);},
    handle(key,value){
      switch(key){
        case 'add':addAtom(value);break;
        case 'order':order=+value;app.render(false,true);break;
        case 'add-pair':addPair();break;
        case 'sub-pair':if(atom())edit(graph=>{M.changePairs(graph,selected,-1);});break;
        case 'atom':pick({id:+value});break;
        case 'deselect':this.escape();break;
        case 'delete':if(atom())edit(graph=>{M.removeAtom(graph,selected);return null;});break;
        case 'join':joining=!joining;app.render(false,true);break;
        case 'geometry':lastGeometry=true;angleIndex=nb().length>=2?0:-1;app.scene(scene());inspector();break;
        case 'inspect':selected=+value;angleIndex=nb().length>=2?0:-1;app.render(false,true);inspector();break;
        case 'measure':angleIndex=+value;app.scene(scene());inspector();break;
        case 'hint':hintIndex=(hintIndex+1)%4;app.render(false,true);break;
        case 'check':if(c)check();break;
        case 'next-bench':app.go('builder',choices[(choices.indexOf(id)+1)%choices.length]);break;
        case 'arrange':edit(()=>{},true,true);break;
        case 'clear':setGraph(M.fresh(id));break;
        case 'example':setGraph(M.example(value));break;
        case 'fill-h':edit(graph=>{const n=M.fillHydrogens(graph);if(!n)throw Error('No unfilled hydrogen positions remain.');});break;
        case 'pairs':pairs=!pairs;app.render(false,true);break;
        case 'labels':labels=!labels;app.render(false,true);break;
        case 'show-ids':showIds=!showIds;app.render(false,true);break;
        case 'drag-atoms':app.viewer.tool='rotate';this.setMoving(!dragging);break;
        case 'replace':showDialog('Replace '+symbol(atom()),'<p>Choose the new element. Existing connections must fit its valence.</p>'+choiceStrip(periodicTable.filter(a=>this.supports(a.symbol)).map(a=>button('replace-with:'+a.symbol,a.symbol,'chip')).join('')));break;
        case 'replace-with':closeDialog();edit(graph=>{M.replaceAtom(graph,selected,value);M.atom(graph,selected).pairs=0;});break;
        case 'undo':case 'redo': {
          const arr=key==='undo'?undo:redo;
          if(!arr.length)break;
          (key==='undo'?redo:undo).push({g:M.clone(g),selected});
          ({g,selected}=arr.pop());afterEdit();break;
        }
        case 'open-graph':q('open-file').click();break;
        case 'save-graph':download('orbit-'+id+'.json',JSON.stringify({...g,bench:id},null,2));break;
      }
    }
  };
}
