// A view of the student's graph, never a replacement for it. The paper
// uses parallel projection so a straight chain stays straight as it turns.
// Both the paper and the ball-and-stick model use the same camera axes.
import {clamp,transform,sub} from '../optics.js';
import {atomAudits,neighbors} from './model.js';

export const canTilt=(g,scene)=>g.atoms.length>1&&!scene.simplified&&g.bonds.length===g.atoms.length-1;

// Aim the narrow end away from a terminal atom even if a student started
// their bond there. A multiple bond always keeps its original line count.
function projectBond(b,points,degree){
  if(b.order!==1)return b;
  let {a,b:end}=b;
  if(degree.get(end)>degree.get(a))[a,end]=[end,a];
  const p=points.get(a),q=points.get(end);
  const dz=q.z-p.z,length=Math.hypot(q.x-p.x,q.y-p.y,dz);
  // Treat a bond within about 15 degrees of the paper as in the plane.
  return {a,b:end,order:1,depth:Math.abs(dz)>length*.26?Math.sign(dz):0};
}

// Keep a usefully large and stable drawing. Turning directly along a bond
// must foreshorten it, not make the view zoom infinitely into its end.
export function projectDrawing(g,view,w,h){
  const {scene,basis,roll}=view;
  const spatial=canTilt(g,scene);
  const coords=new Map();
  if(spatial)for(const a of scene.atoms){
    if(a.kind)continue;
    const [x,y,z]=transform(basis,a.p);
    coords.set(a.id,{x,y:-y,z,pairAngles:[]});
  }
  // Central nonbonding domains are part of the same rigid model. Only their
  // direction is needed here, since the dots belong beside the parent symbol.
  if(spatial)for(const a of scene.atoms){
    if(a.kind!=='pair')continue;
    const parent=scene.atoms.find(b=>b.id===a.center);
    const [x,y]=transform(basis,sub(a.p,parent.p));
    coords.get(a.center).pairAngles.push(Math.atan2(-y,x));
  }
  const degree=new Map();
  const sites=atomAudits(g).map(a=>{
    degree.set(a.id,neighbors(g,a.id).length);
    if(spatial)return {...a,...coords.get(a.id)};
    // A disconnected draft only has paper positions. Rotate that layout
    // as a whole, leaving its labels upright and its bond marks alone.
    const c=Math.cos(roll),s=Math.sin(roll),x=(a.x-.5)*w,y=(a.y-.5)*h;
    return {...a,x:x*c-y*s,y:x*s+y*c,z:0};
  });
  const bonds=spatial?g.bonds.map(b=>projectBond(b,coords,degree)):g.bonds;
  const extent=key=>{
    const values=sites.map(a=>a[key]);
    const lo=Math.min(...values),hi=Math.max(...values);
    return {mid:(hi+lo)*.5,span:hi-lo};
  };
  const x=extent('x'),y=extent('y'),z=extent('z');
  const maxSize=clamp(Math.min(w*.077,h*.135),22,92);
  const inset=g.brackets?1.58:1.23;
  const width=Math.max(1,w-2*maxSize*inset),height=Math.max(1,h-2*maxSize*inset);
  let nearest=Infinity,diameter=0;
  for(let i=0;i<sites.length;i++)for(let j=0;j<i;j++){
    const a=sites[i],b=sites[j],d=Math.hypot(a.x-b.x,a.y-b.y);
    nearest=Math.min(nearest,d);
    diameter=Math.max(diameter,Math.hypot(d,a.z-b.z));
  }
  const scale=Math.min(width/(x.span||1e-6),height/(y.span||1e-6),
    spatial?Math.min(width,height*1.78)/Math.max(1,diameter):1);
  const size=clamp(nearest*scale*.445,Math.max(19,maxSize*.58),maxSize);
  const atoms=new Map();
  for(const a of sites.sort((a,b)=>a.z-b.z)){
    a.x=w*.5+(a.x-x.mid)*scale;
    a.y=h*.5+(a.y-y.mid)*scale;
    a.scale=1+.19*(a.z-z.mid)/Math.max(1,diameter);
    atoms.set(a.id,a);
  }
  const crowded=nearest*scale<size*1.72;
  return {w,h,size,atoms,bonds,crowded,spatial};
}

export function describeBond(m,index){
  const b=m.bonds[index];
  if(!b)return '';
  const a=m.atoms.get(b.a),end=m.atoms.get(b.b);
  const depth=b.depth>0?'Toward you':b.depth<0?'Away from you':'In the plane';
  const kind=b.order===1?depth:b.order===2?'Double bond':'Triple bond';
  return a.element+['','–','=','≡'][b.order]+end.element+' · '+kind+' · '+b.order+' shared '+(b.order===1?'pair':'pairs');
}
