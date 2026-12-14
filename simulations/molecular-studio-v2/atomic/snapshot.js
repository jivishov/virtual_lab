import {levels,orbitals,byId,blankAtom,cloneAtom,validAtom,examples} from './atom-model.js';

export function restore(saved){
  if(!validAtom(saved?.atom)||!byId.has(saved.focus))return null;
  const target=levels.includes(saved.target)?saved.target:0;
  const lastTarget=target||(levels.includes(saved.lastTarget)?saved.lastTarget:0);
  const shownLevel=Math.max(lastTarget,levels.includes(saved.shownLevel)?saved.shownLevel:1);
  return {atom:cloneAtom(saved.atom),focus:saved.focus,id:examples.some(e=>e.id===saved.id)?saved.id:'work',
    model:saved.model==='cloud'?'cloud':'bohr',style:saved.style==='dots'?'dots':'surface',scope:saved.scope==='whole'?'whole':'selected',
    target,lastTarget,shownLevel,axes:saved.axes!==false,section:saved.section===true};
}
// Encode only chemistry and view settings for assignments and saved notes.
// No storage keys, browser permissions, or camera preferences enter the URL.
export function atomLink(s){
  const {atom:a}=s;
  const occ=orbitals.map(o=>a.occupations[o.id]||0).join('').replace(/0+$/,'');
  const view=[s.model==='cloud',s.style==='dots',s.scope==='whole',s.axes,s.section].map(Number).join('');
  return ['lab',a.protons,a.neutrons,occ,s.focus,view,s.target,s.lastTarget,s.shownLevel].join('.');
}
export function fromAtomLink(link){
  if(typeof link!=='string'||!/^lab\.\d{1,3}\.\d{1,3}\.[012]{0,140}\.[1-7][spdfghi]-\d\d?\.[01]{5}\.[0-7]\.[0-7]\.[1-7]$/.test(link))return null;
  const [,p,n,occ,focus,view,target,lastTarget,shownLevel]=link.split('.');
  const a=blankAtom();a.protons=+p;a.neutrons=+n;
  for(let i=0;i<occ.length;i++)if(+occ[i])a.occupations[orbitals[i].id]=+occ[i];
  return restore({atom:a,focus,model:+view[0]?'cloud':'bohr',style:+view[1]?'dots':'surface',scope:+view[2]?'whole':'selected',
    axes:!!+view[3],section:!!+view[4],target:+target,lastTarget:+lastTarget,shownLevel:+shownLevel});
}
