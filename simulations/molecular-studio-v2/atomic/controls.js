import {esc,icon,button,btn,ib,isChecked,disabled,option,tip,toggle,section,choiceStrip,
  panelTitle,withSpeech,panel,actionRow,primary,showDialog,plural} from '../ui.js';
import {levels,families,limits,byId,byGroup,identity,ionMark,signed,configuration,shellCounts,
  nextOrbital,canSetElectron,needsGroundArrangement} from './atom-model.js';

const kinds=['protons','neutrons','electrons'];
const names=['Protons','Neutrons','Electrons'];
const particles=['Proton','Neutron','Electron'];
const signs=['+','','−'];
const segment=(action,items,value,group)=>
  '<div class="atom-segment" role="group" aria-label="'+group+'">'+
  items.map(([k,label,glyph])=>btn(action+':'+k,glyph,label,'',isChecked(k===value))).join('')+'</div>';
const spins=['· ·','↑ ·','↑ ↓'];

export function isotope(s){
  const i=identity(s.atom);
  return s.atom.protons?'<span class="nuclide" aria-label="Atomic number '+s.atom.protons+', mass number '+i.mass+', charge '+signed(i.charge)+'">'+
    '<span><sup>'+i.mass+'</sup><sub>'+s.atom.protons+'</sub></span><b>'+i.symbol+'</b><sup>'+ionMark(i.charge)+'</sup></span>':'';
}
function title(s){
  const i=identity(s.atom),o=byId.get(s.focus),k=s.atom.occupations[o.id]||0;
  const desc=s.model==='bohr'?i.status+' · '+plural(i.electrons,'electron'):
    s.scope==='whole'?'Whole atom · Electron density':o.label+' · '+(!s.atom.protons?'Reference orbital':k?plural(k,'electron'):'Unoccupied preview');
  return '<button type="button" class="nameplate atom-name" data-do="library" aria-haspopup="dialog"><h1>'+esc(i.title)+'</h1>'+
    isotope(s)+icon('ChevronDown',20)+'</button><div class="subtitle">'+desc+'</div>';
}

function tray(s){
  const a=s.atom,i=identity(a),o=byId.get(s.focus),shell=s.model==='bohr'?s.target:0;
  const specific=s.model==='cloud'&&s.scope==='selected';
  return '<div class="particle-tray" role="group" aria-label="Particle tray">'+kinds.map((kind,j)=>{
    const count=j===2?i.electrons:a[kind];
    const can=delta=>j===2?canSetElectron(a,specific?o:nextOrbital(a,delta,shell),delta):count+delta>=0&&count+delta<=limits[kind];
    const extra=j===2?(specific?' in '+o.label:shell?' in n = '+shell:''):'';
    const action='particle:'+kind+':',name=particles[j].toLowerCase();
    const source=button(action+'1','<i class="sphere '+kind+'" aria-hidden="true">'+signs[j]+'</i><span>'+names[j]+'</span>','particle-source',
      'data-particle="'+kind+'" data-carry="'+particles[j]+'" aria-label="'+names[j]+'. Drag or add '+name+extra+'" title="Click to add or drag a particle onto the atom"'+
      disabled(count>=limits[kind]||j===2&&(specific||shell)&&!can(1)));
    const adjust=delta=>ib(action+delta,delta>0?'Plus':'Minus',(delta>0?'Add ':'Remove ')+name+extra,'',disabled(!can(delta)),17);
    return '<div class="particle-group">'+source+'<div class="particle-stepper">'+adjust(-1)+
      '<output aria-label="'+names[j]+'" data-count="'+kind+'">'+count+'</output>'+adjust(1)+'</div></div>';
  }).join('')+'</div>';
}
function configurationPanel(s){
  const config=configuration(s.atom),o=byId.get(s.focus);
  const chips=config.map(({group,count})=>button('config:'+group.name,group.name+'<sup>'+count+'</sup>','chip config-chip',
    'title="Inspect '+group.name+' with '+plural(count,'electron')+'"'+isChecked(s.model==='cloud'&&s.scope==='selected'&&o.group===group.name))).join('');
  return section('Electron configuration',config.length?choiceStrip(chips):'<small>No electrons yet</small>',
    ib('atomic-notes','CircleHelp','Model notes','note-info','','17'));
}
function atomStats(s){
  const i=identity(s.atom);
  return '<div class="atom-stats"><div><small>Mass number</small><b>'+i.mass+'</b></div>'+
    '<div><small>Net charge</small><b>'+signed(i.charge)+'</b></div></div>';
}
function guide(s){
  const i=identity(s.atom);
  if(!s.atom.protons)return 'Add a proton to define the element. Add neutrons to change its mass number.';
  if(s.model==='cloud'){
    if(s.scope==='whole')return 'Each dot is a possible electron position. A darker region means a higher probability of finding an electron there.';
    const o=byId.get(s.focus);
    if(s.section&&o.l===0&&o.n>1)return 'Look for pale rings between dense regions. Each ring marks a radial node, where the probability drops to zero.';
    return 'The colors show opposite signs of the wavefunction. Both regions belong to the same orbital. Each orbital holds up to two electrons.';
  }
  if(s.target)return 'Electron controls now edit level n = '+s.target+'. Turn automatic filling on to use the usual filling order.';
  if(s.atom.protons===11&&i.charge===1)return 'Sodium has 11 protons. Its ion has 10 electrons, with two filled shells. Add an electron to see where it goes.';
  if(s.atom.protons===17&&i.charge===-1)return 'Chloride has one more electron than protons. Remove one electron to compare its outer shell with neutral chlorine.';
  if(i.charge)return 'This '+(i.charge>0?'positive':'negative')+' ion has '+Math.abs(i.charge)+' '+(i.charge>0?'fewer':'more')+' '+(Math.abs(i.charge)===1?'electron':'electrons')+' than protons. Try making it neutral.';
  if(s.atom.protons===6&&i.mass===12)return 'Add two neutrons to make carbon-14. Which number changes, and which stays the same?';
  if(s.atom.protons===6&&i.mass===13)return 'The mass number rose by one. One more neutron makes carbon-14. Watch the charge as you add it.';
  if(s.atom.protons===6&&i.mass===14)return 'Carbon-14 has two more neutrons than carbon-12. Both have six protons. Now remove an electron and watch the charge.';
  if(s.atom.protons===1&&i.mass<=2)return 'Hydrogen-1 and deuterium both have one proton. Change the neutron count to compare their mass numbers.';
  if(s.atom.protons===8)return 'Open 2p. Oxygen has four electrons to share across three 2p orbitals. Which two electrons pair up?';
  if([24,29].includes(s.atom.protons)&&!needsGroundArrangement(s.atom))return 'Look at 4s and 3d. '+i.name+' has one electron in 4s and a '+(s.atom.protons===24?'half-filled':'filled')+' 3d subshell. This is an exception to the simple filling order.';
  if(s.atom.protons===26)return 'Remove two electrons from iron. Which energy level loses them first? Use Undo to compare the configurations.';
  return 'Change one particle at a time. Protons set the element, neutrons change its isotope, and electrons change its charge.';
}

function energyLevels(s){
  const counts=shellCounts(s.atom);
  const max=Math.max(s.shownLevel,...counts.map((k,j)=>k?j+1:0));
  const rows=levels.slice(0,max).map(n=>{
    const count=counts[n-1],cap=2*n*n;
    return button('shell:'+n,'<span>n = '+n+'</span><span class="level-track"><i style="width:'+100*count/cap+'%"></i></span>'+
      '<b>'+count+' / '+cap+'</b>','shell-row','title="Target n = '+n+', '+count+' of '+cap+' electrons" '+isChecked(s.target===n));
  }).join('');
  const next=max<7?max+1:0;
  return section('Energy levels','<div class="shells">'+rows+'</div>'+
    toggle('auto-shell','WandSparkles','Automatic filling',!s.target),
    btn('shell:'+next,next?'Plus':'Check',next?'Show n = '+next:'All 7 shown','small reveal-shell',disabled(!next)));
}
function scopeControls(s){
  return segment('scope',[['selected','One orbital'],['whole','Whole atom']],s.scope,'Cloud scope');
}
function cloudDisplay(s){
  return (s.scope==='whole'?'':segment('cloud-style',[['surface','Surface','Layers'],['dots','Density dots','CircleDot']],s.style,'Orbital style'))+
    toggle('section-plane','Columns3','Cross section',s.section);
}
function orbital(s){
  const a=s.atom,o=byId.get(s.focus),count=a.occupations[o.id]||0;
  const orientations=byGroup.get(o.group).orbitals.map(v=>{
    const num=a.occupations[v.id]||0;
    return button('orbital:'+v.id,'<span>'+esc(v.orientation||'s')+'</span><b aria-hidden="true">'+spins[num]+'</b><span class="sr-only">'+num+' of 2 electrons</span>',
      'chip orbital-chip','title="'+v.label+', '+num+' of 2 electrons" '+isChecked(v.id===s.focus));
  }).join('');
  const picker='<div class="orbital-picker"><label>Energy level<select data-orbital="level">'+levels.map(n=>option(n,'n = '+n,n===o.n)).join('')+
    '</select></label><label>Subshell<select data-orbital="family">'+[...families.slice(0,o.n)].map((f,k)=>option(k,o.n+f,o.l===k)).join('')+'</select></label></div>';
  const details='<div class="orbital-detail"><span>'+plural(o.n-o.l-1,'radial node')+' · '+o.l+' angular</span><b>'+count+' / 2 e⁻</b></div>';
  return picker+choiceStrip(orientations)+details+actionRow(
    btn('occupy:1',count===2?'Check':'Plus',['Add electron','Pair electron','Orbital full'][count],'secondary grow',disabled(!canSetElectron(a,o,1)))+
    ib('occupy:-1','Minus','Remove orbital electron','secondary',disabled(!canSetElectron(a,o,-1)),18));
}
export function atomicControls(s,canUndo,canRedo,immersed){
  const cloud=s.model==='cloud',i=identity(s.atom);
  const model=segment('atom-model',[['bohr','Bohr model'],['cloud','Electron cloud']],s.model,'Atomic model');
  const particles=tray(s),stats=atomStats(s),config=configurationPanel(s);
  const history=actionRow(ib('undo','Undo2','Undo','secondary',disabled(!canUndo))+ib('redo','Redo2','Redo','secondary',disabled(!canRedo))+
    ib('clear-atom','Trash2','Clear atom','secondary',disabled(!i.mass&&!i.electrons))+
    primary('library','Examples',false,'LayoutGrid'));
  const ground=needsGroundArrangement(s.atom)?btn('ground','RefreshCw','Restore ground state','small ground'):'';
  const controls=cloud?'<section class="section orbital-controls">'+scopeControls(s)+(s.scope==='selected'?orbital(s):'')+'</section>':energyLevels(s);
  const display=cloud?cloudDisplay(s):'';
  const head=panelTitle('Atom','Atomic lab',withSpeech(ib('periodic','Grid3X3','Periodic table')))+model;
  const content=cloud?'<div class="cloud-config">'+config+'</div>'+controls+'<div class="cloud-display">'+display+'</div>'+ground+tip(guide(s))+stats:
    stats+controls+ground+config+tip(guide(s));
  const legend=cloud?'<div class="cloud-legend">'+(s.scope==='whole'?'<span>Electron density</span>':
    '<span>Positive phase</span><span>Negative phase</span>')+
    (i.electrons>1?'<small>Hydrogenic approximation</small>':'')+'</div>':'';
  const hint=cloud?legend:icon('MousePointer2',16)+' Drag particles onto the atom or use + and −';
  return {type:'atomic',title:title(s),shelf:particles,hint,panel:panel(head,content,history),
    visor:immersed?{model,particles,stats,history,controls,display,config,ground,legend,identity:isotope(s)+
      '<div><b>'+i.title+'</b><small>'+i.status+(cloud?' · '+(s.scope==='whole'?'Whole atom':byId.get(s.focus).label):'')+'</small></div>'}:null};
}
export function modelNotes(){
  showDialog('Model notes',
    '<h3>What makes an element?</h3><p>The atomic number is the number of protons. The mass number is protons plus neutrons. The net charge in elementary units is protons minus electrons. Atoms with the same proton count and different neutron counts are isotopes.</p>'+
    '<h3>Bohr model</h3><p>The rings help you count electrons by energy level. Real electrons have no fixed path around a nucleus. The particle sizes and distances are schematic, and the lab allows combinations that may be unstable.</p>'+
    '<h3>Try a manual placement</h3><p>Choose a level to target it with the electron controls. In automatic mode, drop an electron directly on a ring to target that shell or near the center to use the normal filling order. In One orbital, the electron buttons edit the selected orbital. An empty orbital is a preview until you add its first electron.</p>'+
    '<h3>Filling and spin</h3><p>Level n holds up to 2n² electrons. In automatic mode, lower n + ℓ fills first, with lower n breaking ties. Within a subshell, each orbital gets one electron before any pair up. Two electrons sharing an orbital have opposite spins (↑↓).</p>'+
    '<p>For neutral atoms through uranium, the ground state accounts for known exceptions such as chromium and copper. Adding electrons by hand lets you explore excited arrangements. Ion removal starts with the highest n. Ions and elements beyond uranium use a simplified filling model.</p>'+
    '<h3>Electron clouds</h3><p>A dot is one sample from the probability density |ψ|². The surface encloses about 80% of that probability. Teal and orange represent opposite wavefunction signs. Every electron has negative charge. Nodes are places where the probability is zero.</p>'+
    '<p>A cross section removes half the surface or selects a thin slice of the dot cloud near y = 0. An orbital with a node in that plane can have very few dots there. Whole atom adds the probability densities of all occupied orbitals, weighted by electron count.</p>'+
    '<details class="fold"><summary>How the cloud is calculated</summary><p>The simulation evaluates hydrogenic wavefunctions as ψ = Rₙℓ Yℓ, using associated Laguerre polynomials and real spherical harmonics. The whole-atom display sums fᵢ |ψᵢ|² over the orbitals, with fᵢ equal to each orbital’s electron count.</p></details>'+
    '<h3>Distance scale</h3><p>One Bohr radius (a₀) is about 52.9 pm. For a single electron the scale includes the nuclear charge. Other clouds use hydrogen orbitals as a reference, without electron interactions or shielding. Each view fits the model to your screen.</p>'+
    '<p><a href="https://math.nist.gov/DFTdata/atomdata/configuration.html" target="_blank" rel="noreferrer">NIST electron configurations</a> · <a href="https://staff.washington.edu/seattle/physics227/reading/reading-26-27.pdf" target="_blank" rel="noreferrer">Hydrogen wavefunctions</a></p>',
    'help-sheet atom-notes');
}
