import {add,sub,mul,dot,cross,unit,identity,turn,coords,perspective,depthOn} from '../optics.js';
import {frameBox} from '../framing.js';
import {ELEMENTS,bondLength} from '../../molecular-studio/b06-v2/molecule-model.js';
import {neighbors,otherEnd,atomFor,superscript} from './model.js';

// Fit the actual student's bonds to an ideal set of electron directions.
// A wedge and a hatch are 2D projections of single bonds, never extra bonds.
// Select the rotation about the first direction that best agrees with the
// remaining marks. A tetrahedron has three possible slots on that cone.
function around(axis,targets,count){
  if(count<=1)return [axis];
  if(count===2)return [axis,mul(axis,-1)];
  const u=unit(cross(axis,Math.abs(axis[2])<.8?[0,0,1]:[0,1,0])),v=cross(axis,u);
  const along=-1/(count-1),radial=Math.sqrt(1-along*along);
  const period=2*Math.PI/(count-1);
  let best=-Infinity,solution;
  for(const sign of [1,-1]){
    let x=0,y=0;
    for(let i=1;i<targets.length;i++){
      const direction=targets[i],a=sign*(i-1)*period;
      const p=dot(u,direction),q=dot(v,direction);
      x+=p*Math.cos(a)+q*Math.sin(a);
      y+=q*Math.cos(a)-p*Math.sin(a);
    }
    const score=Math.hypot(x,y);
    if(score<=best)continue;
    best=score;
    const phase=Math.atan2(y,x);
    solution=[axis];
    for(let i=1;i<count;i++){
      const angle=phase+sign*(i-1)*period;
      solution.push(add(mul(axis,along),add(mul(u,radial*Math.cos(angle)),mul(v,radial*Math.sin(angle)))));
    }
  }
  return solution;
}
function ideal(g,root){
  const positions=new Map([[root.id,[0,0,0]]]),queue=[[root,null]],pairSites=new Map();
  for(const [a,parent] of queue){
    const arms=neighbors(g,a.id).map(b=>{
      const child=atomFor(g,otherEnd(b,a.id));
      const sign=a.id===b.a?1:-1,depth=(b.depth||0)*sign;
      const [x,y]=unit([(child.x-a.x)*(g.layout?.aspect||1.66),a.y-child.y,0]);
      // A kept view has the actual tilt of each bond. Recover the direction
      // in camera space, then fit the current graph to its ideal geometry.
      const radial=Math.sqrt(1-(b.tilt||0)**2);
      const direction=parent===child?unit(sub(positions.get(parent.id),positions.get(a.id))):
        b.tilt==null?unit([x,y,depth*1.75]):[x*radial,y*radial,b.tilt*sign];
      // Fix the axis to the parent, or to an in-plane bond to another center.
      const rank=child===parent?100:(depth?0:10)+neighbors(g,child.id).length;
      return {child,b,direction,rank};
    }).sort((l,r)=>r.rank-l.rank);
    if(!arms.length)continue;
    const targets=arms.map(b=>b.direction);
    const n=arms.length+a.lonePairs;
    const directions=around(targets[0],targets,n);
    if(arms.length>1)pairSites.set(a.id,directions.slice(arms.length));
    for(const [i,{child,b}] of arms.entries()){
      if(positions.has(child.id))continue;
      const length=bondLength(g,a.id,child.id,b.order);
      positions.set(child.id,add(positions.get(a.id),mul(directions[i],length)));
      queue.push([child,a]);
    }
  }
  return {positions,pairSites};
}
function components(g){
  const seen=new Set(),groups=[];
  for(const a of g.atoms){
    if(seen.has(a.id))continue;
    seen.add(a.id);
    const group=[a];
    for(const x of group)for(const b of neighbors(g,x.id)){
      const id=otherEnd(b,x.id);
      if(!seen.has(id)){seen.add(id);group.push(atomFor(g,id));}
    }
    groups.push(group);
  }
  return groups;
}
// Choose a readable home view. The most important constraints are keeping
// the atom labels apart and leaving the solid wedge closer than its base.
// This is a camera operation only. It never distorts ideal angles.
const views=[[-.12,.59,.36],[-.24,-.46,.09],[.19,.35,.07],[-.16,.39,.32],
  [-.51,-.34,.08],[-.53,.26,-.19],[.26,-.57,.23],[.47,.21,.07],
  [-.16,-.61,.09],[.36,.65,-.24],[.58,-.26,-.12],[0,0,0]];
function home(atoms,bonds,hasWedge){
  const preferred=hasWedge?views[0]:views[2];
  const bodies=atoms.filter(a=>!a.kind);
  if(bodies.length<=1)return [0,0,0];
  let best=-Infinity,pose=preferred;
  for(const trial of views){
    const basis=turn(identity(),...trial);
    const box=frameBox({atoms,preview:true},basis);
    const points=coords(atoms.map(a=>({...a,p:sub(a.p,box.center)})),basis);
    const projected=points.map(a=>{
      const [x,y,z]=a.p,f=perspective(z,depthOn()?box.lens:0);
      return {x:x*f,y:y*f,z,r:a.r*f,id:a.id,kind:a.kind};
    });
    const map=new Map(projected.map(p=>[p.id,p]));
    let score=trial===preferred?.14:0;
    for(const b of bonds){
      const a=map.get(b.a),c=map.get(b.b);
      if(b.depth)score+=Math.min(0,(c.z-a.z)*b.depth-.25)*2;
    }
    for(const [i,a] of projected.entries())for(let j=0;j<i;j++){
      const b=projected[j];
      const gap=Math.hypot(a.x-b.x,a.y-b.y)/(a.r+b.r);
      score-=4*Math.max(0,(a.kind||b.kind?1:1.35)-gap)**2;
    }
    if(score>best){best=score;pose=trial;}
  }
  return pose;
}
export function preview(g,selected=null){
  const atoms=[],bonds=g.bonds.map(b=>({...b}));
  const groups=components(g);
  let simplified=false;
  for(const group of groups){
    const degree=a=>neighbors(g,a.id).length;
    const root=group.reduce((x,y)=>degree(x)>=degree(y)?x:y);
    const cycle=group.reduce((s,a)=>s+degree(a),0)>=group.length*2;
    const constrained=group.some(a=>degree(a)+a.lonePairs>4);
    // Invalid drafts can have rings or too many domains. Keep them editable
    // without asserting a VSEPR shape or silently dropping connections.
    const flat=cycle||constrained;
    simplified||=flat;
    const {positions,pairSites}=flat?{
      positions:new Map(group.map(a=>[a.id,[(a.x-root.x)*8,(root.y-a.y)*5,0]])),pairSites:new Map()
    }:ideal(g,root);
    const anchor=groups.length>1?[(root.x-.5)*10,(.5-root.y)*6,0]:[0,0,0];
    for(const a of group){
      const p=add(positions.get(a.id),anchor),el=a.element,r=ELEMENTS[el].r;
      const label=el+superscript(a.charge);
      const sites=pairSites.get(a.id)||[];
      atoms.push({id:a.id,el,p,r,label,title:ELEMENTS[el].name,selected:a.id===selected,
        pairs:sites.length?0:a.lonePairs});
      for(const [i,d] of sites.entries()){
        atoms.push({id:'pair-'+a.id+'-'+i,kind:'pair',el:'LP',center:a.id,r:.245,p:add(p,mul(d,r*2.12)),title:'Lone pair'});
      }
    }
  }
  const hasWedge=bonds.some(b=>b.depth),multiple=groups.length>1;
  const pose=g.layout||multiple||simplified?[0,0,0]:home(atoms,bonds,hasWedge);
  return {atoms,bonds,labels:true,pairs:true,pose,preview:true,assembly:true,simplified,stableFit:!!g.layout,
    fillX:.87,fillY:.88,centerY:.48,maxScale:205};
}
