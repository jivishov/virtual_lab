import {q,el,read,save,toast,menuItem,icon,plural} from './ui.js';
import {bySymbol} from '../molecular-studio/b06-v2/periodic-elements.js';
import {atomLink,fromAtomLink,restore} from './atomic/snapshot.js';
import {levels,families,limits,byId,byGroup,blankAtom,cloneAtom,makeExample,validAtom,identity,signed,
  examples,shellCounts,nextOrbital,changeParticle,canSetElectron,setElectron,finishAutomaticNeutral,referenceOccupations,
  needsGroundArrangement} from './atomic/atom-model.js';
import {atomicControls,modelNotes} from './atomic/controls.js';
import {locateDrop} from './atomic/draw.js';
import {installVisor} from './atomic/visor/immersive.js';

const shellDefaults={target:0,lastTarget:0,shownLevel:1};
function home(s){
  if(s.model==='bohr')return [.824,-.38,-.175];
  if(s.section)return [Math.PI/2,0,0];
  const o=byId.get(s.focus);
  // View axial orbitals from the side so the second lobe is visible.
  if(s.scope==='selected'&&(o.orientation==='z²'||o.orientation==='z'))return [1.19,-.19,-.13];
  if(s.scope==='selected'&&o.l===1)return [.35,-.43,-.21];
  return [.4,-.31,-.14];
}
function example(id){
  const {atom,focus,excited}=makeExample(id);
  return {atom,focus,id,model:excited?'cloud':'bohr',style:id==='2s'?'dots':'surface',scope:'selected',
    ...shellDefaults,axes:true,section:id==='2s'};
}
export function createAtoms(app){
  let s=restore(read('atoms',null))||example('c'),active=false,visor=null;
  let worker=null,localOnly=false,busy=false,wanted=null,failed='';
  const history=[],redo=[],cache=new Map(),previews=new Map();
  const snapshot=()=>({...s,atom:cloneAtom(s.atom)});
  const label=()=>identity(s.atom).title;
  const selected=()=>byId.get(s.focus);
  const specific=()=>s.model==='cloud'&&s.scope==='selected';
  function remember(){
    if(history.length>=40)history.shift();
    history.push(snapshot());redo.length=0;
  }
  function announce(message,visible=false){
    q('stage-events').textContent=message;
    if(app.immersed)visor?.hint(message);
    else if(visible)toast(message);
  }
  function refresh(reset=false){
    save('atoms',s);
    // Keep a reload from discarding edits after opening a named example.
    if(location.hash.startsWith('#atoms/')&&location.hash!=='#atoms/work'){
      try{window.history.replaceState(null,'','#atoms/work');}catch{}
    }
    app.render(reset,!reset);
  }
  function change(mutator,msg){
    const old=snapshot();
    if(!mutator())return;
    if(history.length>=40)history.shift();
    history.push(old);redo.length=0;s.id='work';
    refresh(old.model!==s.model);
    announce(typeof msg==='function'?msg():msg);
  }
  function open(id){
    active=true;
    if(id&&id!=='work'){
      const item=examples.find(e=>e.id===id),loaded=item?example(item.id):fromAtomLink(id);
      if(loaded){remember();s=loaded;save('atoms',s);}
      else toast('That atom link was incomplete. Your current model is still here.');
    }
  }
  function items(){
    return examples.map(item=>{
      const preset=example(item.id),{atom}=preset;
      const i=identity(atom);
      return {id:item.id,name:item.label,group:item.excited?'Orbitals':i.charge?'Ions':'Isotopes',
        formula:item.excited?selectedText(preset):i.symbol+' · '+atom.protons+' p⁺ · '+atom.neutrons+' n · '+i.electrons+' e⁻',
        thumbnail:()=>{
          const preview={atoms:[],pose:home(preset),atomic:{...preset}};
          if(!item.excited)return preview;
          const key=preset.style+'/'+preset.focus;
          if(cache.has(key)){preview.atomic.geometry=cache.get(key);return preview;}
          // The library and the main stage share the same orbital calculations.
          if(!previews.has(key)){
            let resolve;
            const promise=new Promise(done=>{resolve=done;});
            previews.set(key,{key,request:{kind:preset.style,id:preset.focus},promise,resolve});
            prepareCloud();
          }
          return previews.get(key).promise.then(geometry=>({...preview,atomic:{...preset,geometry}}));
        }};
    });
  }
  function selectedText(preset){return ({'2s':'Density cross section','3d':'Two lobes and a ring','4f':'Eight lobes'})[preset.id];}
  function prepareCloud(){
    if(!active||busy)return;
    const task=wanted&&!cache.has(wanted.key)&&failed!==wanted.key?wanted:previews.values().next().value;
    if(!task)return;
    busy=true;
    const complete=(key,data,error)=>{
      busy=false;
      if(error)failed=key;
      else{
        cache.set(key,data);
        while(cache.size>7)cache.delete(cache.keys().next().value);
      }
      const preview=previews.get(key);
      if(preview){previews.delete(key);preview.resolve(data);}
      if(active&&wanted?.key===key)app.scene(scene());
      prepareCloud();
    };
    const local=()=>import('./atomic/hydrogenic.js').then(m=>m.computeGeometry(task.request))
      .then(data=>complete(task.key,data),error=>complete(task.key,null,error));
    if(!localOnly&&!globalThis.orbitOfflineDetector){
      try{
        worker??=new Worker(new URL('./atomic/geometry-worker.js',import.meta.url),{type:'module'});
        worker.onmessage=({data})=>complete(data.key,data.result,data.error);
        worker.onerror=event=>{event.preventDefault();worker?.terminate();worker=null;localOnly=true;local();};
        worker.postMessage(task);return;
      }catch{localOnly=true;}
    }
    local();
  }
  function scene(){
    const atomic={...s,immersed:app.immersed,focusView:visor?.focused};
    wanted=null;
    if(s.model==='cloud'){
      const whole=s.scope==='whole',info=identity(s.atom);
      if(whole&&(!info.electrons||!s.atom.protons)){
        atomic.message=info.electrons?'Add a proton to define an element':'Add an electron to see the cloud';
      }else{
        const key=whole?'whole/'+JSON.stringify(s.atom.occupations):s.style+'/'+s.focus;
        wanted={key,request:whole?{kind:'whole',occupations:{...s.atom.occupations}}:{kind:s.style,id:s.focus}};
        if(cache.has(key))atomic.geometry=cache.get(key);
        else{atomic.message=failed===key?'Choose another orbital to retry':'Calculating orbital…';prepareCloud();}
      }
    }
    q('model').dataset.atomicView=atomic.geometry?.kind||s.model;
    return {atoms:[],atomic,pose:home(s)};
  }
  function editParticle(kind,delta,shell){
    if(!Object.hasOwn(limits,kind)||Math.abs(delta)!==1)return;
    if(kind==='electrons'&&specific()){
      const o=selected();
      if(!canSetElectron(s.atom,o,delta)){
        announce(delta<0?o.label+' is empty.':s.atom.occupations[o.id]===2?o.label+' is full.':'Electron limit reached.',true);return;
      }
      change(()=>setElectron(s.atom,o,delta),()=>o.label+' now contains '+plural(s.atom.occupations[o.id]||0,'electron')+'.');
      return;
    }
    const level=shell??(s.model==='bohr'?s.target:0);
    let promotion;
    change(()=>{
      const id=changeParticle(s.atom,kind,delta,level);
      if(!id){
        announce(kind==='electrons'&&level?'Level n = '+level+(delta>0?' is full.':' is empty.'):
          delta>0?'Particle limit reached.':'No particle to remove.',true);
        return false;
      }
      if(kind==='electrons'&&delta>0){
        if(!level)promotion=finishAutomaticNeutral(s.atom);
        s.focus=promotion||id;
      }
      return true;
    },()=>label()+'. '+(delta>0?'Added':'Removed')+' one '+kind.slice(0,-1)+'.'+(promotion?' Ground configuration applied.':''));
  }
  function dropTarget(kind,x,y){
    const hit=locateDrop(app.viewer,kind,s.atom,x,y);
    if(!hit)return null;
    if(kind!=='electrons'){
      const valid=s.atom[kind]<limits[kind];
      return {valid,label:valid?'Nucleus':'Particle limit',shell:0};
    }
    if(identity(s.atom).electrons>=limits.electrons)return {valid:false,label:'Electron limit',shell:0};
    if(specific()){
      const valid=canSetElectron(s.atom,selected(),1);
      return {valid,label:selected().label+(valid?' orbital':' is full'),shell:0};
    }
    const shell=s.model==='bohr'?s.target||hit.shell:0;
    const next=nextOrbital(s.atom,1,shell);
    return {valid:!!next,label:next?(s.model==='bohr'?'Level n = '+next.n:next.label+' orbital'):'Level n = '+shell+' is full',shell};
  }
  function drop(kind,x,y){
    const target=dropTarget(kind,x,y);
    if(target?.valid)editParticle(kind,1,target.shell);
    else announce(target?.label||'Drop '+(kind==='electrons'?'an electron on the model.':'the particle near the center.'),true);
  }
  function highlight(key,value){
    const c=app.viewer.camera;
    if(c[key]!==value){c[key]=value;app.viewer.draw();}
  }
  function cancelDrag(){
    highlight('particle','');highlight('shellHover',0);
    q('model').classList.remove('drop-target');
  }
  function setShell(n){
    if(n!==0&&!levels.includes(n))return;
    const reset=s.model!=='bohr';s.model='bohr';s.target=n;
    if(n){s.lastTarget=n;s.shownLevel=Math.max(n,s.shownLevel);}
    refresh(reset);announce(n?'Electron target is n = '+n+'.':'Automatic filling on.');
  }
  function selectOrbital(id){
    if(!byId.has(id))return;
    const reset=s.model!=='cloud';
    s.model='cloud';s.scope='selected';s.focus=id;
    refresh(reset);
  }
  function periodicAtom(symbol){
    const element=bySymbol.get(symbol);if(!element)return;
    const z=element.number;
    // Round the table value to generate an illustrative isotope, never a
    // fractional neutron count. A bracketed value is already a mass number.
    const mass=Math.round(parseFloat(element.weight.replace('[','')));
    const a=blankAtom();a.protons=z;a.neutrons=mass-z;
    if(z<=92)a.occupations={...referenceOccupations(z)};
    else for(let j=0;j<z;j++)changeParticle(a,'electrons',1);
    if(!validAtom(a))return;
    remember();s={...example('c'),id:'work',atom:a,focus:Object.keys(a.occupations).at(-1)};
    refresh(true);announce('Built '+label()+' with '+z+' electrons.',true);
  }
  function immerse(on){
    if(on){
      const track=app.sensors.tracking;
      app.sensors.suspendCamera();
      visor??=installVisor(app,{dropTarget,drop,
        carrying:kind=>highlight('particle',kind),highlight:n=>highlight('shellHover',n)});
      visor.enter();
      if(track)q('v-hands').click();
    }else visor?.leave();
    if(active)app.render(false,true);
  }
  return {
    open,items,label,immerse,periodicAtom,
    get id(){return s.id;},get shareId(){return atomLink(s);},get atom(){return s.atom;},
    get info(){return identity(s.atom);},get orbital(){return selected();},
    get description(){
      return label()+', '+(s.model==='bohr'?'Bohr model':s.scope==='whole'?'whole-atom electron density':selected().label+' orbital');
    },
    narration(){
      const i=identity(s.atom);
      return label()+'. '+i.status+'. '+plural(s.atom.protons,'proton')+', '+plural(s.atom.neutrons,'neutron')+
        ' and '+plural(i.electrons,'electron')+'. Mass number '+i.mass+'. Net charge '+signed(i.charge)+'. '+
        (s.model==='bohr'?'Electrons per level, starting from the nucleus. '+shellCounts(s.atom).slice(0,Math.max(1,shellCounts(s.atom).findLastIndex(n=>n)+1)).join(', '):
        s.scope==='whole'?'Whole atom. Look for regions where electrons are more likely to be found.':selected().label+' orbital. '+plural(s.atom.occupations[s.focus]||0,'electron')+'. ')+
        '. '+(el('#panel .tip')?.textContent||'');
    },
    render(){
      const html=atomicControls(s,history.length,redo.length,app.immersed);
      if(html.visor)visor?.sync(html.visor,s);
      q('orient').hidden=!s.axes;
      return {...html,scene:scene()};
    },
    displayMenu(){
      const check=flag=>flag?icon('Check',17):'';
      return menuItem('atom-model:bohr','Orbit','Bohr model',check(s.model==='bohr'))+
        menuItem('atom-model:cloud','Layers','Electron cloud',check(s.model==='cloud'))+
        menuItem('atom-axes','Move3d','Axes & labels',check(s.axes));
    },
    dragTool(action,x,y){
      const kind=action.split(':')[1];if(!Object.hasOwn(limits,kind))return;
      visor?.prepareDrop();highlight('particle',kind);
      const hit=dropTarget(kind,x,y);highlight('shellHover',hit?.valid?hit.shell:0);
      q('model').classList.toggle('drop-target',!!hit?.valid);
    },
    dropTool(action,hit,x,y){cancelDrag();drop(action.split(':')[1],x,y);},
    cancelDrag,
    pick(p){
      if(!p)return;
      if(p.kind==='electrons')setShell(p.n);
      else announce(p.kind==='protons'?'A proton has charge +1. The proton count sets the element.':
        'A neutron has no charge. Changing its count changes the isotope.',true);
    },
    change(input){
      const type=input.dataset.orbital,n=+input.value,old=selected();
      if(type==='level'&&levels.includes(n)){
        const group=byGroup.get(n+families[Math.min(n-1,old.l)]);
        selectOrbital((group.orbitals.find(v=>v.orientation===old.orientation)||group.orbitals[0]).id);
      }else if(type==='family')selectOrbital(byGroup.get(old.n+families[n])?.orbitals[0].id);
      if(type)el((app.immersed?'#visor':'#panel')+' [data-orbital="'+type+'"]')?.focus({preventScroll:true});
    },
    handle(key,value,other){
      switch(key){
        case 'particle':editParticle(value,+other);break;
        case 'occupy':editParticle('electrons',+value);break;
        case 'shell':setShell(+value);break;
        case 'auto-shell':setShell(s.target?0:s.lastTarget||nextOrbital(s.atom,1)?.n||1);break;
        case 'config':{
          const group=byGroup.get(value);if(!group)break;
          selectOrbital((group.orbitals.find(o=>s.atom.occupations[o.id])||group.orbitals[0]).id);break;
        }
        case 'orbital':selectOrbital(value);break;
        case 'atom-model':if(['bohr','cloud'].includes(value)&&s.model!==value){s.model=value;refresh(true);}break;
        case 'scope':if(['whole','selected'].includes(value)){const reset=s.model!=='cloud';s.model='cloud';s.scope=value;refresh(reset);}break;
        case 'cloud-style':if(['dots','surface'].includes(value)){const reset=s.model!=='cloud';s.model='cloud';s.scope='selected';s.style=value;refresh(reset);}break;
        case 'section-plane':s.section=value?value==='on':!s.section;refresh(true);break;
        case 'atom-axes':s.axes=!s.axes;refresh();break;
        case 'atomic-notes':modelNotes();break;
        case 'ground':change(()=>{
          if(!needsGroundArrangement(s.atom))return false;
          s.atom.occupations={...referenceOccupations(s.atom.protons)};
          if(!s.atom.occupations[s.focus])s.focus=Object.keys(s.atom.occupations).at(-1);
          s.target=0;return true;
        },'Neutral ground state restored.');break;
        case 'clear-atom':case 'clear':
          if(identity(s.atom).mass||identity(s.atom).electrons)change(()=>{
            s.atom=blankAtom();s.focus='1s-0';s.model='bohr';Object.assign(s,shellDefaults);return true;
          },'Atom cleared. Use Undo to restore it.');break;
        case 'undo':case 'redo':{
          const from=key==='undo'?history:redo,to=key==='undo'?redo:history;
          if(from.length){to.push(snapshot());const old=s;s=from.pop();refresh(old.model!==s.model);announce(label()+' restored.');}break;
        }
      }
    },
    resize(){visor?.resize();},
    leave(){
      active=false;wanted=null;cancelDrag();
      for(const preview of previews.values())preview.resolve(null);
      previews.clear();
      if(app.immersed)visor?.leave();
      q('orient').hidden=false;delete q('model').dataset.atomicView;
    }
  };
}
