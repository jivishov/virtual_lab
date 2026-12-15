import {createComparison} from './compare.js';
import {tasks as lewisTasks} from './lewis/model.js';
import {MOLECULES,LETTERS,caseFacts,netOptions,partLabel,newBuild,evaluate,counts} from '../molecular-studio/b06-v2/chemistry.js';
import {bondName,bondSpec,rotationRule} from '../molecular-studio/b06-v2/vsepr-kit.js';
import {electronLedger,assemblyProblem} from '../molecular-studio/b06-v2/vsepr-assembly.js';
import {bySymbol} from '../molecular-studio/b06-v2/periodic-elements.js';
import {ELEMENTS} from '../molecular-studio/b06-v2/molecule-model.js';
import {makeShape,shortName,formulaName,explanation,anglesMeasured,shapeList,angleSummary,anglePairs,defaultPair,pairName,catalog,idealDirections} from './shape-models.js';
import {q,el,all,esc,icon,button,btn,ib,isChecked,disabled,toggle,row,tip,section,panelTitle,withSpeech,panel,
  actionRow,primary,nameplate,steps,option,showDialog,read,save,toast,plural,choiceStrip} from './ui.js';
import {drawScene,measure} from './render.js';
import {colorFor,degreeText,degrees,add,sub,turn,identity} from './optics.js';

const bondKinds=['bond','other'];
const isBond=k=>bondKinds.includes(k);
const validKind=k=>isBond(k)||k==='pair';
const factText=(m,real)=>m.charge?'Ion ('+m.charge+'+)':m.net==='none'?'Nonpolar':'Polar';
const legendItem=(el,count)=>`<span class="legend-item"><i class="swatch ${el==='H'?'white':''}" style="--atom:${colorFor(el)}"></i>${bySymbol.get(el).name}</span>`;
const compactPart=(m,k)=>k==='pair'?'Lone pair':partLabel(m,k);
export function createShapes(app) {
  const comparison=createComparison(app);
  let id='h2o',m=MOLECULES[id],build=null,practice=false,chosen='bond',selected=-1,compare=false;
  let layers={labels:true,angle:true,pairs:false,arrows:false},torsion=60,bondIndex=0,guidePair=0;
  let undo=[],redo=[],shelfStart=0,selectedAngle=0,result=null;
  const completed=new Set(read('shapes.done',[]));
  const scene=()=>{
    const active=!practice||compare;
    let opts={...layers,reference:active,torsion,selected};
    if(practice){
      const sites=compare?m.reference:build.sites;
      opts={...opts,sites,work:build.step===0,numbered:build.step===0||build.step===2,angle:build.step===2,
        pairs:!build.atoms,arrows:build.step===3&&layers.arrows,labels:true,torsion:build.twist??60,
        pick:anglePairs(sites)[selectedAngle],selected:build.step===0?selected:-1};
    }else{
      opts.pick=anglePairs(m.reference)[guidePair];
      opts.numbered=layers.angle&&angleSummary(id).includes('·');
    }
    const model=makeShape(id,opts);
    if(!practice&&layers.angle&&opts.numbered){
      for(const atom of model.atoms)if(!opts.pick?.includes(atom.id))atom.badge=null;
    }
    return model;
  };
  const updateScene=(reset=false)=>app.scene(scene(),reset);
  function persist(){
    if(!build)return;
    const data={...build,undo:[],attempts:[],events:[]};
    save('study.'+id,data);
  }
  function restore(){
    build=read('study.'+id,null);
    if(!build||assemblyProblem(m,build.sites)||!Number.isInteger(build.step)||build.step<0||build.step>3)build=newBuild(m);
    selectedAngle=build.selectedAngle||0;
    chosen=nextKind();selected=-1;compare=false;
    undo=[];redo=[];
    if(build.step===3){result=assess();layers.arrows=true;}
  }
  function assess(){
    // The grading module accepts 3D unit vectors. Use the ideal kit at every
    // attempt, even where the gallery shows a known measured distortion.
    return evaluate(m,build,idealDirections(m));
  }
  function open(next,step) {
    id=Object.hasOwn(MOLECULES,next)?next:'h2o';m=MOLECULES[id];
    practice=step==='practice';layers={labels:true,angle:true,pairs:false,arrows:false};
    guidePair=defaultPair(id);torsion=60;bondIndex=Math.max(0,m.reference.findIndex(k=>m.pieces[k]?.group));
    if(!isBond(m.reference[bondIndex]))bondIndex=m.reference.findIndex(isBond);
    restore();
    const idx=catalog.indexOf(id);
    if(idx<shelfStart||idx>=shelfStart+visibleCount())shelfStart=Math.max(0,idx-2);
  }
  function visibleCount() {
    const w=q('stage').clientWidth||innerWidth;
    return Math.max(2,Math.min(7,innerWidth<=800?Math.floor((w-69)/66)-1:Math.floor((w-158)/101)));
  }
  function tray() {
    const count=visibleCount();
    shelfStart=Math.max(0,Math.min(shelfStart,catalog.length-count));
    const cards=catalog.slice(shelfStart,shelfStart+count).map(key=>{
      const spec=MOLECULES[key];
      return button('choose:'+key,`<canvas width="160" height="100" data-mini="${key}" aria-hidden="true"></canvas><span>${spec.formula}</span>${completed.has(key)?'<i class="done-mark">'+icon('Check',13)+'</i>':''}`,'molecule-tile',
        `aria-label="${esc(formulaName(spec))}" title="${esc(shortName(spec))}" ${isChecked(id===key)}`);
    }).join('');
    return '<div class="strip">'+ib('page:-1','ChevronLeft','Previous molecules','page-arrow')+
      cards+ib('page:1','ChevronRight','More molecules','page-arrow')+
      '<i class="divider"></i>'+button('library',icon('LayoutGrid',24)+'<span>View all</span>','molecule-tile all-tile','aria-label="View all 31 molecules"')+'</div>';
  }
  function paintMinis() {
    for(const canvas of all('[data-mini]')){
      const key=canvas.dataset.mini;
      if(canvas.dataset.painted===key)continue;
      drawScene(canvas,makeShape(key,{angle:false}),{},true);
      canvas.dataset.painted=key;
    }
  }
  function overview(){
    const ideal=!anglesMeasured[id]&&m.hub.key!=='linear'&&!(m.domains===4&&m.pairs===0&&m.ligands.length===1)&&!['bf3','bbr3','sf6','xef4','xef2'].includes(id);
    const facts='<div class="facts">'+row('Molecular shape',m.shape,'Waypoints')+
      row(ideal?'Ideal angles':'Bond angle'+(angleSummary(id).includes('·')?'s':''),angleSummary(id),'Radius')+
      row(m.charge?'Net charge':'Polarity',factText(m),'Zap')+'</div>';
    const bondChoice=anglePairs(m.reference);
    const chooseAngle=layers.angle&&bondChoice.length>1&&angleSummary(id).includes('·')?
      '<label class="select-row">Angle to show<select id="guide-pair">'+bondChoice.map((pair,n)=>option(n,pairName(m,m.reference,pair),n===guidePair)).join('')+'</select></label>':'';
    const pairCount=m.pairs+m.ligands.reduce((n,a)=>n+a.count*a.lonePairs,0);
    const extra=layers.arrows?tip(m.charge?'Turquoise arrows show individual bond pulls. The sum describes the bonds only. The ion keeps its charge.':m.net==='none'?(m.ligands.every(p=>!p.arrow)?'This model omits the small bond pulls. The molecule has no net dipole.':'The turquoise bond arrows cancel. There is no net dipole.'):'Turquoise arrows show individual bond pulls. The purple arrow shows their sum toward '+m.net+'.','MoveUpRight'):'';
    return panel(panelTitle('BookOpen','Molecule guide',ib('read','Volume2','Read aloud','read')),
      '<div class="guide-copy">'+esc(explanation(id))+'</div>'+facts+
      section('Model layers',toggle('layer:labels','Tags','Atom labels',layers.labels)+
        toggle('layer:angle','Radius','Bond angle',layers.angle)+chooseAngle+
        toggle('layer:pairs','CircleDot','Lone pairs',layers.pairs)+
        toggle('layer:arrows','MoveUpRight','Dipole arrows',layers.arrows)+
        (layers.pairs&&!pairCount?tip('There are no lone pairs on this model. Try water or ammonia.','Info'):'')+extra)+
      '<div class="actions workshop-link">'+btn('bond-workshop','Ruler','Bond workshop','text-button')+
      btn('compare-shapes','ArrowRightLeft','Compare','text-button')+'</div>',
      primary('practice',build.step===3?'Review activity':build.sites.some(validKind)?'Resume activity':'Start guided activity'));
  }
  function title() {
    const els=[...new Set([m.center,...m.ligands.map(l=>l.element)])];
    const legend=practice?'<div class="subtitle">'+(compare?'Reference structure':build.step===0?'Ideal VSEPR kit':'Your model · ideal angles')+'</div>':
      '<div class="legend">'+els.map(legendItem).join('')+'</div>';
    return nameplate(shortName(m),m.formula,legend);
  }
  function available(kind){
    return (kind==='pair'?m.pairs:m.pieces[kind]?.count||0)-build.sites.filter(k=>k===kind).length;
  }
  function nextKind(){
    return [...Object.keys(m.pieces),'pair'].find(k=>available(k)>0)||'';
  }
  function kit(){
    const pieces=[...Object.keys(m.pieces),...(m.pairs?['pair']:[])];
    return '<div class="kit">'+pieces.map(k=>{
      const left=available(k),el=m.pieces[k]?.element||'LP';
      return button('piece:'+k,`<span class="kit-art"><i class="mini-ball" style="--atom:${colorFor(el)}"></i>${k==='pair'?'<i class="mini-ball" style="--atom:#8860eb"></i>':''}</span><b>${compactPart(m,k)}</b><small>×${left}</small>`,'kit-piece',
        isChecked(k===chosen)+disabled(!left)+` data-carry="${esc(compactPart(m,k))}"`);
    }).join('')+'<i class="divider"></i>'+ib('undo','Undo2','Undo','float',disabled(!undo.length))+ib('redo','Redo2','Redo','float',disabled(!redo.length))+ib('reset-build','RotateCcw','Reset build','float')+'</div>';
  }
  function buildTask(){
    const {bonds,pairs}=counts(build.sites),ledger=electronLedger(m,build.sites);
    const copy=m.task.replaceAll('; ','. ').replace('sockets','sites').replace('socket','site');
    const have=bonds+pairs;
    return '<h3 class="task-title">Build around '+m.center+'</h3><p>'+esc(copy)+'</p>'+
      '<div class="facts compact">'+row('Sites filled',have+' / '+m.domains)+row('Bonds · Lone pairs',bonds+' · '+pairs)+row('Electrons assigned to '+m.center,ledger.assigned+' / '+ledger.available)+'</div>'+
      section('Placement',`<p class="small-copy">${selected!==-1?'Choose another site to move or swap.':chosen?'Select a letter on the model to place '+esc(compactPart(m,chosen))+'.':'Select any piece to move or remove it.'}</p>
        <div class="chips sites">${build.sites.map((k,i)=>button('site:'+i,LETTERS[i]+'<small>'+(k==='empty'?'+':k==='pair'?'LP':m.pieces[k]?.group?.label||m.pieces[k]?.element)+'</small>','site',isChecked(i===selected)+' title="'+LETTERS[i]+' · '+esc(m.hub.names[i])+'"')).join('')}</div>`+
        (selected>=0?btn('remove-site','Trash2','Remove from '+LETTERS[selected],'small'):'')+
        '<div class="actions">'+btn('bond-workshop','Ruler','Bond workshop','text-button')+
        btn('sketch','PenLine','Sketch','text-button')+
        (Object.hasOwn(lewisTasks,id)?'<a class="text-button" href="#lewis/'+id+'">Lewis Pad</a>':'')+'</div>');
  }
  function predictTask(){
    return '<h3 class="task-title">What shape do you see?</h3><p>Count all the directions around '+m.center+'. Then look only at the atoms to name the shape.</p>'+
      section('Electron domains at '+m.center,'<div class="chips">'+[2,3,4,5,6].map(n=>button('domain:'+n,n,'chip grow',isChecked(+build.domainAnswer===n))).join('')+'</div>')+
      '<label class="field">Molecular shape<select id="guess-shape">'+option('','Choose a shape',!build.shape)+shapeList.map(s=>option(s,s,s===build.shape)).join('')+'</select></label>'+
      '<label class="field">Sum of the bond dipoles<select id="guess-net">'+option('','Choose the result',!build.dipole)+netOptions(m).map(([k,s])=>option(k,s,k===build.dipole)).join('')+'</select></label>'+
      toggle('hide-pairs','Eye','Atoms only',!!build.atoms)+
      '<details class="fold"><summary>How do I predict polarity?</summary><p>A bond arrow points toward the more electronegative atom. Do the arrows balance in three dimensions?</p>'+
      '<p>Pauling electronegativity</p>'+[...new Set([m.center,...m.ligands.map(p=>p.element)])].map(el=>row(bySymbol.get(el).name,EN[el])).join('')+'</details>';
  }
  function observation(){
    const pairs=anglePairs(build.sites);
    const n=build.angles.length;
    return '<h3 class="task-title">One angle, two views</h3><p>Record the same pair from two directions. Turn the model at least 12° between readings.</p>'+
      (anglesMeasured[id]?'<p class="ideal-note">The kit uses ideal directions. The measured angle in '+m.formula+' is about '+anglesMeasured[id]+'°.</p>':'')+
      (pairs.length>1?'<label class="field">Bonded sites<select id="observe-pair">'+pairs.map((pair,i)=>option(i,pairName(m,build.sites,pair),selectedAngle===i)).join('')+'</select></label>':'')+
      '<div class="facts compact">'+row('In 3D','<span id="true-angle">—</span>','Radius')+row('On screen','<span id="projected">—</span>','Monitor')+'</div>'+
      (n<2?'<div class="actions"><input type="number" min="0" max="180" step="any" id="reading" placeholder="3D angle (°)" aria-label="3D angle in degrees">'+btn('record','Plus','Record','secondary')+'</div>':'')+
      '<div class="reading-list">'+build.angles.map((a,i)=>row('View '+(i+1),degreeText(a.trueAngle)+' in 3D · '+degreeText(a.projection)+' flat')).join('')+'</div>'+
      (n?'<div class="actions">'+(n===1?btn('turn-view','Rotate3d','Turn 35°','small'):'')+btn('clear-readings','Undo2','Clear readings','text-button')+'</div>':'')+
      '<label class="field">What changed when you turned it?<textarea id="reflection" rows="2" placeholder="Explain what you noticed.">'+esc(build.reason)+'</textarea></label>'+
      '<details class="fold"><summary>Use a sentence starter</summary>'+['The 3D angle stayed the same, but the flat angle changed.','Both angles looked the same in my two views.','One bond pointed toward me and the atoms overlapped.'].map((s,i)=>button('starter:'+i,esc(s),'starter')).join('')+'</details>';
  }
  function compareTask() {
    const f=caseFacts(m),r=result||assess();
    const checks=[['inventory','Kit pieces'],['geometry','Site arrangement'],['domains','Domain count'],['shape','Molecular shape'],['dipole','Bond dipoles']];
    return '<h3 class="task-title">'+(r.pass?'All five checks passed':'Compare your predictions')+'</h3>'+
      '<div class="checks">'+checks.map(([k,label])=>'<div class="check '+(r[k]?'ok':'retry')+'">'+icon(r[k]?'CircleCheck':'CircleAlert',17)+label+'</div>').join('')+'</div>'+
      tip(esc(r.pass?m.real:r.message),r.pass?'CircleCheck':'Lightbulb',r.pass?'success':'')+
      '<div class="facts compact">'+row('Electron geometry',f.electron)+row('Molecular shape',f.shape)+row('Ideal directions',f.ideal)+row('Bond sum',m.net==='none'?'Cancels':'Toward '+m.net)+
      row('Central bonds',f.sigma+' σ · '+f.pi+' π')+(f.hybrid?row('Hybridization',f.hybrid):'')+'</div>'+
      toggle('compare','Eye','Reference model',compare)+toggle('layer:arrows','MoveUpRight','Dipole arrows',layers.arrows)+
      '<p class="small-copy">'+esc(m.why)+'</p><div class="actions">'+btn('revise','RotateCcw','Revise build','small')+btn('again','RefreshCw','Start over','small')+'</div>';
  }
  function task(){
    const step=build.step;
    const ready=[!build.sites.includes('empty'),build.domainAnswer&&build.shape&&build.dipole,
      build.angles.length>=2&&build.reason.trim(),true][step];
    return panel(panelTitle('GraduationCap','Guided activity',withSpeech(ib('overview','X','Return to molecule guide')))+
      steps(['Build','Predict','Observe','Compare'],step),
      [buildTask,predictTask,observation,compareTask][step](),
      actionRow(ib('back','ArrowLeft','Previous step','secondary')+
        primary('continue',['Make predictions','Observe angles','Check my work','Next molecule'][step],!ready)));
  }
  function refreshReady(){
    const b=el('[data-do="continue"]');
    if(b)b.disabled=build.step===1?!(build.domainAnswer&&build.shape&&build.dipole):!(build.angles.length>=2&&build.reason.trim());
  }
  function snapshot(){
    return JSON.stringify({sites:build.sites,twist:build.twist});
  }
  function remember(){
    undo.push(snapshot());if(undo.length>60)undo.shift();redo=[];
  }
  function changed(){
    selected=-1;build.angles=[];selectedAngle=build.selectedAngle=0;build.reason='';compare=false;
    if(!chosen||available(chosen)<1)chosen=nextKind();
    persist();app.render(false,true);
  }
  function place(i,kind=chosen,source=selected){
    if(i<0||i>=m.domains||!practice||build.step!==0)return;
    if(source===i){selected=-1;chosen=nextKind();app.render(false,true);return;}
    if(source===-1&&build.sites[i]!=='empty'){
      selected=i;chosen='';app.render(false,true);return;
    }
    if(source===-1&&!validKind(kind)){toast('Choose a kit piece first.');return;}
    const copy=[...build.sites];
    if(source!==-1)[copy[i],copy[source]]=[copy[source],copy[i]];
    else copy[i]=kind;
    const err=assemblyProblem(m,copy);
    if(err){toast(err);return;}
    remember();build.sites=copy;changed();
  }
  function stepTo(n){
    app.tools.cancelSpeech();
    build.step=n;compare=false;selected=-1;build.atoms=false;
    if(n===0)chosen=nextKind();
    if(n===3){
      result=assess();layers.arrows=true;
      if(result.pass){completed.add(id);save('shapes.done',[...completed]);}
      app.tools.addEntry(formulaName(m),[
        'My prediction was '+build.domainAnswer+' domains, '+build.shape.toLowerCase()+', '+netOptions(m).find(o=>o[0]===build.dipole)?.[1]+'.',
        ...build.angles.map((a,i)=>'View '+(i+1)+' · '+degreeText(a.trueAngle)+' in 3D, '+degreeText(a.projection)+' projected.'),
        build.reason,result.pass?'All five checks passed. '+m.real:result.message
      ].join('\n'));
    }
    persist();app.render(n===0);
  }
  function record(){
    const reading=measure(app.viewer.scene,app.viewer.camera.basis,app.viewer.positions);
    const direction=app.viewer.camera.basis[2].slice();
    if(!reading)return;
    if(app.sensors.tracking&&!q('reading').value)q('reading').value=+reading.trueAngle.toFixed(1);
    if(!q('reading').value||Math.abs(+q('reading').value-reading.trueAngle)>.55){
      toast('Enter the 3D reading shown on the gauge, within half a degree.');return;
    }
    if(build.angles.length&&degrees(build.angles[0].direction,direction)<11.999){
      toast('Rotate to a different view. Try the Turn 35° button.');return;
    }
    build.angles.push({...reading,direction});persist();app.render(false,true);
  }
  function bondWorkshop(){
    const sites=practice&&!compare?build.sites:m.reference;
    const fitted=sites.flatMap((k,i)=>isBond(k)?[i]:[]);
    if(!fitted.length){toast('Fit a bond first, then open the workshop.');return;}
    if(!fitted.includes(bondIndex))bondIndex=fitted.find(i=>m.pieces[sites[i]].group)??fitted[0];
    const part=m.pieces[sites[bondIndex]], spec=bondSpec(m.center,part),rule=rotationRule(part);
    const current=practice?build.twist??60:torsion;
    showDialog('Bond workshop',
      '<p>Explore a bond in '+esc(m.formula)+'. Each bond direction counts as one electron domain.</p>'+
      choiceStrip(fitted.map(i=>button('bond-index:'+i,LETTERS[i]+' · '+compactPart(m,sites[i]),'chip',isChecked(i===bondIndex))).join(''))+
      '<canvas id="bond-demo" width="840" height="370" aria-label="Current bond view"></canvas>'+
      '<div class="actions">'+btn('bond-look','ScanEye','Along this bond','small')+btn('bond-regular','Rotate3d','Oblique view','small')+'</div>'+
      (rule.enabled?'<label class="field">Turn the CH₃ group <output id="twist-output">'+current+'°</output><input id="twist" type="range" min="0" max="360" value="'+current+'"></label>':'')+
      '<div class="facts compact">'+row(bondName[part.order]+' bond','1 σ · '+(part.order-1)+' π')+
      row(spec.basis,'<a href="'+spec.source+'" target="_blank" rel="noreferrer">'+spec.pm+' pm ↗</a>')+
      row('Terminal lone pairs',part.lonePairs)+'</div>'+tip(esc(rule.detail),'Rotate3d')+
      '<p class="small-copy">A picometer (pm) is one trillionth of a meter. Distances link to the measurement, typical value or covalent radii used for the estimate.</p>','bond-sheet');
    previewWorkshop();
  }
  function previewWorkshop() {
    const canvas=q('bond-demo');if(!canvas)return;
    const sc=scene();sc.angle=null;
    drawScene(canvas,sc,{basis:app.viewer.camera.basis},true);
  }
  function atomInfo(a){
    if(!a||!bySymbol.has(a.el))return;
    app.tools.atomCard(a);
  }
  return {
    get id(){return id;},get practice(){return practice;},get molecule(){return m;},get build(){return build;},
    label:()=>formulaName(m),
    narration(){
      const name=shortName(m)+'. ';
      if(!practice)return name+explanation(id)+' '+m.real;
      switch(build.step){
        case 0:return name+m.task+' Choose a kit piece and then a letter on the model.';
        case 1:return name+'Count the electron domains around the center. Predict its molecular shape and how its bond arrows add up.';
        case 2:return name+'Record the 3D angle. Turn the model at least twelve degrees, then record the same angle again. What changed on the flat screen?';
        default:return name+(result?.pass?'All five checks passed. '+m.real:result?.message||m.why);
      }
    },
    items:()=>catalog.map(k=>({id:k,name:shortName(MOLECULES[k]),formula:MOLECULES[k].formula,group:MOLECULES[k].category,done:completed.has(k),thumbnail:()=>makeShape(k)})),
    open,leave(){persist();},afterRender:paintMinis,
    resize(){
      if(!practice&&app.mode==='shapes'&&all('[data-mini]').length!==visibleCount()){
        q('shelf').innerHTML=tray();paintMinis();
      }
    },
    render(){
      return {type:practice?'practice':'explore',title:title(),panel:practice?task():overview(),scene:scene(),
        shelf:practice?(build.step===0?kit():''):tray(),
        hint:practice&&build.step===0?(icon('MousePointerClick',16)+' Pick a piece, then a letter · Drag empty space to rotate'):''};
    },
    frame(camera){
      if(!practice||build?.step!==2||!q('true-angle'))return;
      const reading=measure(app.viewer.scene,camera.basis,app.viewer.positions);if(!reading)return;
      q('true-angle').textContent=degreeText(reading.trueAngle);
      q('projected').textContent=degreeText(reading.projection);
    },
    pick(a){
      if(practice&&build.step===0&&a&&Number.isInteger(a.id))place(a.id);
      else atomInfo(a);
    },
    move(a,x,y){
      if(!practice||build.step!==0||!a||!Number.isInteger(a.id)||a.kind==='socket')return false;
      app.carry(partLabel(m,build.sites[a.id]),x,y);return true;
    },
    drop(a,x,y){
      const target=app.viewer.hit(x,y,16);
      if(y>=q('shelf').getBoundingClientRect().top){selected=a.id;this.handle('remove-site');}
      else if(Number.isInteger(target?.id))place(target.id,'',a.id);
      else toast('Drop on a letter or return the piece to the kit.');
    },
    dropTool(action,hit){
      if(Number.isInteger(hit?.id))place(hit.id,action.split(':')[1],-1);
      else toast('Drop on a letter to place this piece.');
    },
    input(input){
      if(input.id==='reflection'){build.reason=input.value;persist();refreshReady();}
      if(input.id==='twist'){
        if(practice){
          if(!input.dataset.activeTurn&&build.step===0){remember();input.dataset.activeTurn='1';}
          build.twist=+input.value;
        }else torsion=+input.value;
        q('twist-output').textContent=input.value+'°';
        updateScene();previewWorkshop();persist();
      }
    },
    change(input){
      if(comparison.change(input))return;
      if(input.id==='twist'){
        delete input.dataset.activeTurn;
        if(practice&&build.step===0)app.render(false,true);
      }
      if(input.id==='guide-pair'){guidePair=+input.value;updateScene();}
      if(input.id==='observe-pair'){
        selectedAngle=build.selectedAngle=+input.value;build.angles=[];persist();app.render(false,true);
      }
      if(input.id==='guess-shape'||input.id==='guess-net'){
        build[input.id==='guess-shape'?'shape':'dipole']=input.value;persist();refreshReady();
      }
    },
    escape(){selected=-1;chosen=nextKind();app.render(false,true);},
    handle(key,value) {
      if(comparison.handle(key))return;
      if(key==='compare-shapes'){comparison.show(id);return;}
      switch(key){
        case 'page': {
          const n=visibleCount(),last=catalog.length-n;
          shelfStart=+value<0?(shelfStart===0?last:Math.max(0,shelfStart-n)):(shelfStart===last?0:Math.min(last,shelfStart+n));
          q('shelf').innerHTML=tray();paintMinis();return;
        }
        case 'layer':
          layers[value]=!layers[value];
          if(!practice&&value==='pairs'&&m.pairs&&m.domains===4){
            const old=app.viewer.camera;
            app.render(true,true);
            if(old.zoom!==1)app.viewer.zoom(old.zoom);return;
          }
          app.render(false,true);return;
        case 'overview':app.go('shapes',id);return;
        case 'practice':app.go('shapes',id,'practice');return;
        case 'bond-workshop':bondWorkshop();return;
        case 'bond-index':bondIndex=+value;bondWorkshop();return;
        case 'bond-look': {
          const a=app.viewer.scene.atoms.find(a=>a.id===bondIndex);
          app.viewer.fit('home',a.p);previewWorkshop();return;
        }
        case 'bond-regular':app.viewer.fit();previewWorkshop();return;
      }
      if(!practice)return;
      switch(key){
        case 'piece':chosen=value;selected=-1;app.render(false,true);break;
        case 'site':place(+value);break;
        case 'remove-site':if(selected!==-1){remember();build.sites[selected]='empty';changed();}break;
        case 'reset-build':remember();build.sites=m.reference.map(()=>'empty');build.twist=60;changed();break;
        case 'undo':case 'redo': {
          if(build.step!==0)break;
          const list=key==='undo'?undo:redo;
          if(!list.length)return;
          (key==='undo'?redo:undo).push(snapshot());
          const state=JSON.parse(list.pop());build.sites=state.sites;build.twist=state.twist;changed();break;
        }
        case 'continue':
          if(build.step===3){app.act('next-item');return;}
          stepTo(build.step+1);break;
        case 'back':if(build.step>0)stepTo(build.step-1);else app.go('shapes',id);break;
        case 'revise':stepTo(0);break;
        case 'again':build=newBuild(m);undo=[];redo=[];stepTo(0);break;
        case 'domain':build.domainAnswer=value;persist();app.render(false,true);break;
        case 'hide-pairs':build.atoms=!build.atoms;app.render(false,true);break;
        case 'record':record();break;
        case 'starter':build.reason=all('.starter')[+value].textContent;q('reflection').value=build.reason;refreshReady();persist();break;
        case 'clear-readings':build.angles=[];persist();app.render(false,true);break;
        case 'turn-view':app.viewer.camera.basis=turn(app.viewer.camera.basis,0,35*Math.PI/180);app.viewer.draw();break;
        case 'compare':compare=!compare;app.render(true,true);break;
      }
    }
  };
}
import {ELECTRONEGATIVITY as EN} from '../molecular-studio/b06-v2/chemistry.js';
