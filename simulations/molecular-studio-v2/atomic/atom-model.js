import {periodicTable} from '../../molecular-studio/b06-v2/periodic-elements.js';

export const families = 'spdfghi';
export const limits = {protons:118, neutrons:200, electrons:118};
export const levels = [1,2,3,4,5,6,7];
const orientations = [
  [[0,'','']],
  [[1,'c','x'],[1,'s','y'],[0,'','z']],
  [[2,'s','xy'],[1,'s','yz'],[0,'','z²'],[1,'c','xz'],[2,'c','x²−y²']],
  [[2,'s','xyz'],[3,'c','x(x²−3y²)'],[3,'s','y(3x²−y²)'],[2,'c','z(x²−y²)'],[1,'c','x(5z²−r²)'],[1,'s','y(5z²−r²)'],[0,'','z(5z²−3r²)']]
];
function basis(l) {
  if (orientations[l]) return orientations[l];
  const rows = [[0,'','m0']];
  for (let m=1; m<=l; m++) rows.push([m,'c','cos '+m+'φ'],[m,'s','sin '+m+'φ']);
  return rows;
}
export const subshells = levels.flatMap(n => Array.from({length:n}, (_,l) => {
  const name=n+families[l];
  const orbitals=basis(l).map(([m,kind,orientation],i) => ({
    id:name+'-'+i, n,l,m,kind,orientation, group:name, label:name+(orientation?' '+orientation:'')
  }));
  return {n,l,name,orbitals};
}));
export const orbitals = subshells.flatMap(s=>s.orbitals);
export const byId = new Map(orbitals.map(o=>[o.id,o]));
export const byGroup = new Map(subshells.map(s=>[s.name,s]));
const fillOrder=[...subshells].sort((a,b)=>(a.n+a.l)-(b.n+b.l)||a.n-b.n);
const removalOrder=[...subshells].sort((a,b)=>b.n-a.n||b.l-a.l);
export const blankAtom = () => ({protons:0,neutrons:0,occupations:{}});
export const electronCount = a => Object.values(a.occupations).reduce((sum,k)=>sum+k,0);
export const shellCounts = a => levels.map(n=>orbitals.reduce((k,o)=>k+(o.n===n?(a.occupations[o.id]||0):0),0));
export const configuration = a => subshells.map(group=>({group, count:group.orbitals.reduce((k,o)=>k+(a.occupations[o.id]||0),0)})).filter(row=>row.count);
export const cloneAtom = a => ({...a, occupations:{...a.occupations}});
export function canSetElectron(a,orbital,change){
  if(!orbital)return false;
  const count=(a.occupations[orbital.id]||0)+change;
  return count>=0&&count<=2&&(change<0||electronCount(a)<limits.electrons);
}
export function setElectron(a, orbital, change) {
  if(!canSetElectron(a,orbital,change))return false;
  const count=(a.occupations[orbital.id]||0)+change;
  if (count) a.occupations[orbital.id]=count;
  else delete a.occupations[orbital.id];
  return true;
}
export function nextOrbital(a, change, shell=0) {
  const order=change>0?fillOrder:removalOrder;
  for(const g of order) {
    if(shell&&g.n!==shell)continue;
    const sequence=change>0?g.orbitals:[...g.orbitals].reverse();
    for (const amount of change>0?[0,1]:[2,1]) {
      const o=sequence.find(v=>(a.occupations[v.id]||0)===amount);
      if(o)return o;
    }
  }
  return null;
}
export function changeParticle(a, kind, change, shell=0) {
  if(kind==='electrons') {
    const o=nextOrbital(a,change,shell);
    return o&&setElectron(a,o,change)?o.id:null;
  }
  const next=a[kind]+change;
  if(next<0||next>limits[kind])return null;
  a[kind]=next;return kind;
}
export function identity(a) {
  const z=a.protons, mass=z+a.neutrons, electrons=electronCount(a), charge=z-electrons;
  const el=periodicTable[z-1];
  const title=el?el.name+'-'+mass:mass||electrons?'Unbound particles':'Empty workbench';
  const status=!z?'No element':charge>0?'Positive ion':charge<0?'Negative ion':'Neutral atom';
  return {symbol:el?.symbol||'—',name:el?.name||'',title,charge,mass,electrons,status};
}
export const signed = q => q===0?'0':q>0?'+'+q:'−'+Math.abs(q);
export const ionMark = q => q===0?'':(Math.abs(q)===1?'':Math.abs(q))+(q>0?'+':'−');
export const examples=[
  {id:'h',label:'Hydrogen-1',p:1,n:0,e:1},
  {id:'d',label:'Hydrogen-2 (deuterium)',p:1,n:1,e:1},
  {id:'c',label:'Carbon-12',p:6,n:6,e:6,focus:'2p-0'},
  {id:'c14',label:'Carbon-14',p:6,n:8,e:6,focus:'2p-0'},
  {id:'o',label:'Oxygen-16',p:8,n:8,e:8,focus:'2p-0'},
  {id:'na',label:'Sodium-23 ion (Na⁺)',p:11,n:12,e:10,focus:'2p-2'},
  {id:'cl',label:'Chlorine-35 ion (Cl⁻)',p:17,n:18,e:18,focus:'3p-0'},
  {id:'fe',label:'Iron-56',p:26,n:30,e:26,focus:'3d-2'},
  {id:'cr',label:'Chromium-52',p:24,n:28,e:24,focus:'3d-0'},
  {id:'cu',label:'Copper-63',p:29,n:34,e:29,focus:'3d-4'},
  {id:'2s',label:'Hydrogen · 2s radial node',p:1,n:0,excited:'2s-0'},
  {id:'3d',label:'Hydrogen · 3d z² orbital',p:1,n:0,excited:'3d-2'},
  {id:'4f',label:'Hydrogen · 4f xyz orbital',p:1,n:0,excited:'4f-0'}
];
export function makeExample(id) {
  const example=examples.find(x=>x.id===id)||examples[2];
  const atom=blankAtom();atom.protons=example.p;atom.neutrons=example.n;
  if(example.excited) setElectron(atom,byId.get(example.excited),1);
  else {
    for(let i=0;i<example.e;i++)changeParticle(atom,'electrons',1);
    if(example.e===example.p&&example.p<=92)atom.occupations={...referenceOccupations(example.p)};
  }
  return {atom,focus:example.excited||example.focus||'1s-0',excited:!!example.excited};
}
export function validAtom(a) {
  if(!a||!Number.isInteger(a.protons)||!Number.isInteger(a.neutrons)||a.protons<0||a.protons>limits.protons||a.neutrons<0||a.neutrons>limits.neutrons||!a.occupations||typeof a.occupations!=='object'||Array.isArray(a.occupations))return false;
  return Object.entries(a.occupations).every(([k,v])=>byId.has(k)&&(v===1||v===2))&&electronCount(a)<=limits.electrons;
}

/* Neutral-atom departures from the n + l sequence, through U, from the NIST
   Electronic Configurations of the Elements table linked in Model notes. */
const promotions = new Map();
for(const [from,to,atoms] of [
  ['4s','3d',[24,29]], ['5s','4d',[41,42,44,45,46,47]], ['4f','5d',[57,58,64]],
  ['6s','5d',[78,79]], ['5f','6d',[89,90,91,92]]
])for(const z of atoms)promotions.set(z,{from,to,times:z===46||z===90?2:1});
const references=new Map(),unpromoted=new Map();
function applyPromotion(a,rule){
  const from=byGroup.get(rule.from).orbitals,to=byGroup.get(rule.to).orbitals;
  let added;
  for(let i=0;i<rule.times;i++){
    const remove=from.findLast(o=>a.occupations[o.id]===2)||from.findLast(o=>a.occupations[o.id]===1);
    added=to.find(o=>!a.occupations[o.id])||to.find(o=>a.occupations[o.id]===1);
    setElectron(a,remove,-1);setElectron(a,added,1);
  }
  return added.id;
}
function samePopulations(left,right){
  // Permuting orbitals within a degenerate subshell does not change the configuration.
  return subshells.every(group=>{
    const populations=occ=>group.orbitals.map(o=>occ[o.id]||0).sort().join('');
    return populations(left)===populations(right);
  });
}
export function referenceOccupations(z){
  if(z<1||z>92)return null;
  if(references.has(z))return references.get(z);
  const a=blankAtom();
  for(let e=0;e<z;e++)changeParticle(a,'electrons',1);
  const rule=promotions.get(z);
  if(rule){
    unpromoted.set(z,Object.freeze({...a.occupations}));
    applyPromotion(a,rule);
  }
  references.set(z,Object.freeze(a.occupations));return a.occupations;
}
export function finishAutomaticNeutral(a){
  const z=a.protons,rule=promotions.get(z);
  if(!rule||electronCount(a)!==z)return null;
  referenceOccupations(z);
  // Keep deliberate excitations and orbital orientations outside the promoted pair.
  return samePopulations(a.occupations,unpromoted.get(z))?applyPromotion(a,rule):null;
}
export function needsGroundArrangement(a){
  if(a.protons!==electronCount(a))return false;
  const ref=referenceOccupations(a.protons);if(!ref)return false;
  return !samePopulations(a.occupations,ref);
}
