// Share the original checks, never its storage. Direction belongs to the
// projection of a single bond and has no impact on electron accounting.
import {LEWIS_SPECIES,blankDrawing,normalizeDrawing,evaluateLewis,atomAudits,electronCount}
  from '../../lewis-structure-builder/lewis-chemistry.js';
import {GEOMETRY_TASKS,GEOMETRY_NAMES} from '../../lewis-structure-builder/geometry-tasks.js';
import {clamp} from '../optics.js';
export {blankDrawing,atomAudits,electronCount};
export const superscript=n=>n?(Math.abs(n)===1?'':'⁰¹²³⁴'[Math.abs(n)])+(n>0?'⁺':'⁻'):'';
export const sign=n=>n>0?'+'+n:String(n).replace('-','−');
export const check=(drawing,task)=>evaluateLewis(drawing,task);

function introductory(name,formula,prompt,center,pairs,ends,order=1){
  const graph=blankDrawing();
  graph.atoms.push({id:'center',element:center,x:.5,y:.5,charge:0,lonePairs:pairs});
  for(let i=0;i<ends.length;i++){
    const element=ends[i],id='end'+i;
    graph.atoms.push({id,element,x:.5,y:.5,charge:0,lonePairs:element==='H'?0:2});
    graph.bonds.push({a:'center',b:id,order});
  }
  return {name,formula,prompt,graph,charge:0};
}
const basics={
  h2o:introductory('Water','H₂O','Connect both hydrogen atoms to oxygen. Where do the four remaining electrons go?','O',2,'HH'),
  nh3:introductory('Ammonia','NH₃','Place nitrogen in the middle. How many electrons are left after you form three N–H bonds?','N',1,'HHH'),
  ch4:introductory('Methane','CH₄','Connect each hydrogen to carbon. Can you show which hydrogen points toward you?','C',0,'HHHH'),
  co2:introductory('Carbon dioxide','CO₂','Put carbon between the oxygens. Find a bond order that gives all three atoms an octet.','C',0,'OO',2)
};

// Order follows the atoms in each reference graph. Coordinates are fractions
// of the paper, not bond lengths. Positive depth is out of the page.
const tetra=[[.49,.47],[.39,.133],[.70,.47],[.268,.67,-1],[.54,.863,1]];
const pyramid=[[.50,.41],[.241,.56],[.50,.82,1],[.766,.565,-1]];
const bent=[[.5,.32],[.289,.715],[.711,.715]];
const row=[[.5,.5],[.215,.5],[.785,.5]];
const layouts={
  ch3cn:[[.332,.47],[.604,.47],[.854,.47],[.106,.69,-1],[.218,.135],[.37,.867,1]],
  h2o:bent,nh3:pyramid,ch4:tetra,co2:row,
  sif4:tetra,pcl3:pyramid,scl2:bent,cs2:row,ocs:row,ph4:tetra,
  h2cs:[[.438,.50],[.24,.19],[.24,.81],[.742,.5]]
};
const facts={
  ch3cn:['Tetrahedral and linear','The CH₃ carbon has four bonding directions. The other carbon has two. A triple bond still points in just one direction.'],
  ch4:['Tetrahedral','Four bonding pairs spread out around carbon. The ideal H–C–H angle is 109.5°.'],
  h2o:['Bent','Oxygen has two bonded neighbors and two lone pairs. These four directions give a bent molecule with an H–O–H angle of about 104.5°.'],
  nh3:['Trigonal pyramidal','Three bonds and one lone pair surround nitrogen. The three hydrogen atoms form the base of a pyramid.'],
  co2:['Linear','Each double bond takes one direction. The two directions around carbon are 180° apart. The two bond dipoles cancel.'],
  ph4:['Tetrahedral','Phosphorus has four bonds and no lone pairs here. Its formal charge is +1. The brackets show the charge of the entire ion.']
};
const groups={ch3cn:'Multiple bonds',h2o:'Basics',nh3:'Basics',ch4:'Basics',co2:'Basics',sif4:'Single bonds',pcl3:'Single bonds',
  scl2:'Single bonds',cs2:'Multiple bonds',ocs:'Multiple bonds',h2cs:'Multiple bonds',ph4:'Ions'};
export const tasks=Object.fromEntries(Object.entries(groups).map(([id,group])=>{
  const spec=basics[id]||LEWIS_SPECIES[id],geo=GEOMETRY_TASKS['geometry-'+id];
  const [shape,why]=facts[id]||[GEOMETRY_NAMES[geo.molecularGeometry],geo.explanation];
  const elements=[...new Set(spec.graph.atoms.map(a=>a.element))];
  if(id==='ch3cn')elements.splice(0,3,'C','H','N');
  return [id,{...spec,id,group,shape,why,elements,geo,expected:electronCount(spec.graph)}];
}));
export function example(task){
  const graph=structuredClone(task.graph),layout=layouts[task.id];
  graph.atoms.forEach((a,i)=>{
    [a.x,a.y]=layout[i];
    const bond=graph.bonds.find(b=>b.b===a.id);
    if(layout[i][2]&&bond)bond.depth=layout[i][2];
  });
  return graph;
}
export function starter(task){
  const graph=example(task);
  graph.bonds=[];graph.ionCharge=0;graph.brackets=false;
  for(const a of graph.atoms){a.lonePairs=0;a.charge=0;}
  return graph;
}
export function restore(raw,task){
  const g=normalizeDrawing(raw);
  if(!g||!g.atoms.every(a=>task.elements.includes(a.element)))return null;
  if(raw.provided===true&&check(g,task).correct)g.provided=true;
  // Accept older drafts and keep the extra layout data strictly numeric.
  // The shared normalizer assumes the margins of the original, flat pad.
  const {aspect,size}=raw.layout||{};
  if(Number.isFinite(aspect)&&aspect>0&&aspect<=50&&Number.isFinite(size)&&size>0&&size<=.5){
    g.layout={aspect,size};
    g.atoms.forEach((a,i)=>{
      const {x,y,scale,pairAngles}=raw.atoms[i];
      a.x=clamp(x,0,1);a.y=clamp(y,0,1);
      if(Number.isFinite(scale)&&scale>=.9&&scale<=1.1)a.scale=scale;
      if(Array.isArray(pairAngles)&&pairAngles.length<=a.lonePairs&&pairAngles.every(Number.isFinite))
        a.pairAngles=pairAngles.slice();
    });
  }
  g.bonds.forEach((b,i)=>{
    const {depth:z,tilt}=raw.bonds[i];
    if(b.order===1&&(z===1||z===-1))b.depth=z;
    if(g.layout&&Number.isFinite(tilt)&&Math.abs(tilt)<=1)b.tilt=tilt;
  });
  return g;
}
export const atomFor=(g,id)=>g.atoms.find(a=>a.id===id);
export const neighbors=(g,id)=>g.bonds.filter(b=>b.a===id||b.b===id);
export const otherEnd=(b,id)=>b.a===id?b.b:b.a;
export const bondFor=(g,a,b)=>g.bonds.find(e=>e.a===a&&e.b===b||e.b===a&&e.a===b);
export const bondName=b=>b.depth===1?'Solid wedge':b.depth===-1?'Hashed wedge':['','Single','Double','Triple'][b.order];
export function changeBond(g,a,b,order,depth=0){
  if(a===b||!atomFor(g,a)||!atomFor(g,b))return false;
  const existing=bondFor(g,a,b);
  if(!existing&&g.bonds.length>=80)return false;
  const bond=existing||{a,b};
  if(!existing)g.bonds.push(bond);
  // An explicit change of direction supersedes the projected inclination.
  if((bond.depth||0)!==depth)delete bond.tilt;
  bond.order=order;
  if(depth&&order===1){
    // Aim a wedge out from its central atom, independent of tap order.
    const degree=id=>neighbors(g,id).length;
    if(degree(b)>degree(a)||(degree(a)===degree(b)&&atomFor(g,a).element==='H'))[a,b]=[b,a];
    Object.assign(bond,{a,b,depth});
  }else delete bond.depth;
  return true;
}
export function onPaper(g,point){
  const margin=(g.layout?.size||0)*(g.brackets?1.58:1.08);
  const dx=g.layout?Math.min(.45,margin/g.layout.aspect):.05;
  const dy=g.layout?Math.min(.45,margin):.12;
  return {x:clamp(point.x,dx,1-dx),y:clamp(point.y,dy,1-dy)};
}
export function addAtom(g,el,point){
  if(g.atoms.length>=40)return null;
  let n=1;while(atomFor(g,'a'+n))n++;
  const a={id:'a'+n,element:el,...onPaper(g,point),lonePairs:0,charge:0};
  g.atoms.push(a);
  return a;
}
export function removeAtom(g,id){
  g.atoms=g.atoms.filter(a=>a.id!==id);
  g.bonds=g.bonds.filter(b=>b.a!==id&&b.b!==id);
  if(!g.atoms.length)delete g.layout;
}
export function placeNear(g,anchor,ratio){
  const x=anchor?.x??.5,y=anchor?.y??.5;
  if(!g.atoms.length)return {x,y};
  let chosen,best=-Infinity;
  // Try comfortable bond lengths first, favoring the largest unused angle.
  for(const r of [.36,.26,.51,.16,.68])for(let i=0;i<24;i++){
    const dx=Math.cos(Math.PI*i/12),dy=Math.sin(Math.PI*i/12);
    const p={x:x+r*dx/ratio,y:y+r*dy};
    if(p.x<.09||p.x>.91||p.y<.14||p.y>.86)continue;
    let score=.45-Math.abs(r-.36);
    let gap=1,angle=2;
    for(const a of g.atoms){
      if(a===anchor)continue;
      gap=Math.min(gap,Math.hypot((a.x-p.x)*ratio,a.y-p.y));
      const u=(a.x-x)*ratio,v=a.y-y;
      if(Math.hypot(u,v)>.001)angle=Math.min(angle,1-(u*dx+v*dy)/Math.hypot(u,v));
    }
    score+=Math.min(gap,.36)*4+angle*.44;
    if(score>best){best=score;chosen=p;}
  }
  return chosen||{x,y};
}
// Identify the exact symbol that a student can revise, including when
// there are several atoms of the same element.
export function reviewSite(report){
  const issue=report.criteria.find(c=>!c.ok)?.id;
  if(issue==='charges')return report.atoms.find(a=>a.charge!==a.calculatedCharge);
  if(['electrons','pairs','shells'].includes(issue))
    return report.atoms.find(a=>a.electrons!==(a.element==='H'?2:8));
}
export function feedback(g,task,report=check(g,task)){
  if(report.correct)return task.why;
  if(!g.atoms.length)return 'Choose '+task.elements[0]+' below, then tap the pad to place your first atom.';
  const first=report.criteria.find(c=>!c.ok);
  if(first.id==='formula'){
    for(const el of task.elements){
      const count=graph=>graph.atoms.filter(a=>a.element===el).length;
      const target=count(task.graph),n=count(g);
      if(n!==target)return 'You have '+n+' '+el+' '+(n===1?'atom':'atoms')+'. '+task.formula+' needs '+target+'. '+(n<target?'Place another '+el+' on the pad.':'Use the eraser to remove an extra '+el+'.');
    }
  }
  if(!g.bonds.length)return 'Choose a bond, then tap two atoms to join them. Start with the central atom.';
  if(first.id==='skeleton')return task.prompt;
  if(first.id==='bonds')return 'Count the shared pairs in each bond. Choose a different bond order below and tap a bond to change it.';
  if(first.id==='electrons'||first.id==='pairs'){
    const open=reviewSite(report);
    if(open){
      const missing=open.electrons<(open.element==='H'?2:8);
      return open.label+' has '+open.electrons+' electrons around it. '+(missing?'Add one lone pair there, then count again.':'Remove one lone pair there, then count again.');
    }
  }
  return first.feedback;
}
