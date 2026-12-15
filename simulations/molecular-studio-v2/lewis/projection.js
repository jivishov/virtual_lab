// The paper uses parallel projection so a straight chain stays straight
// as it turns. Only a view explicitly kept for editing changes the draft.
// Both the paper and the ball-and-stick model use the same camera axes.
import {clamp,transform,sub} from '../optics.js';
import {atomAudits,neighbors} from './model.js';

export const canTilt=(g,scene)=>g.atoms.length>1&&!scene.simplified&&g.bonds.length===g.atoms.length-1;

// Aim the narrow end away from a terminal atom even if a student started
// their bond there. A multiple bond always keeps its original line count.
function projectBond(b,points,degree){
  let {a,b:end}=b;
  if(b.order===1&&degree.get(end)>degree.get(a))[a,end]=[end,a];
  const p=points.get(a),q=points.get(end);
  const dz=q.z-p.z,length=Math.hypot(q.x-p.x,q.y-p.y,dz);
  // The precise component toward the viewer lets the preview recover the
  // same angle even for lines and multiple bonds, which carry no depth mark.
  const tilt=length?dz/length:0;
  const bond={a,b:end,order:b.order,tilt};
  // Treat a bond within about 15 degrees of the paper as in the plane.
  if(b.order===1&&Math.abs(tilt)>.26)bond.depth=Math.sign(tilt);
  return bond;
}

// Turn the current projection into ordinary, editable paper coordinates.
// Keep atom IDs and order stable for the checker, narration and voice tools.
export function keepView(g,m){
  // Reconstructing ideal directions can change the last few decimals.
  // Accepting an identical angle must not consume an undo or clear redo.
  const prior=fitDrawing(g,m.w,m.h);
  if(prior.layout&&Math.abs(prior.layout.size*m.h-m.size)<1e-6&&
    prior.atoms.every(a=>{
      const p=m.atoms.get(a.id);
      return Math.hypot(a.x*m.w-p.x,a.y*m.h-p.y,(a.scale||1)-p.scale)<1e-6;
    })&&prior.bonds.every((b,i)=>b.depth===m.bonds[i].depth))return g;
  const atoms=g.atoms.map(a=>{
    const {x,y,scale,pairAngles}=m.atoms.get(a.id);
    const site={...a,x:x/m.w,y:y/m.h,scale};
    if(pairAngles?.length)site.pairAngles=pairAngles.slice();
    else delete site.pairAngles;
    return site;
  });
  return {...g,atoms,bonds:m.bonds.map(b=>({...b})),layout:{aspect:m.w/m.h,size:m.size/m.h}};
}

// Fit the same diagram onto a different screen or export without stretching
// the bond angles. The first move on a resized pad can use the whole page.
export function fitDrawing(g,w,h){
  const aspect=w/h;
  if(!g.layout||g.layout.aspect===aspect)return g;
  // Scale by the pad's shorter usable dimension, then constrain the actual
  // marks. Repeated tablet rotations must not keep shrinking empty margins.
  const {aspect:source,size}=g.layout,margin=size*(g.brackets?1.58:1.08);
  let sy=Math.min(.135,.077*aspect)/Math.min(.135,.077*source);
  for(const a of g.atoms){
    sy=Math.min(sy,.5/(Math.abs(a.y-.5)+margin),.5*aspect/(Math.abs(a.x-.5)*source+margin));
  }
  const sx=sy*source/aspect;
  const atoms=g.atoms.map(a=>({...a,x:.5+(a.x-.5)*sx,y:.5+(a.y-.5)*sy}));
  return {...g,atoms,layout:{aspect,size:size*sy}};
}

// Keep a usefully large and stable drawing. Turning directly along a bond
// must foreshorten it, not make the view zoom infinitely into its end.
export function projectDrawing(g,view,w,h){
  const {scene,basis,roll}=view;
  const spatial=canTilt(g,scene);
  if(!spatial)g=fitDrawing(g,w,h);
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
    return {...a,x:x*c-y*s,y:x*s+y*c,z:0,pairAngles:a.pairAngles?.map(t=>t+roll)};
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
    a.scale=spatial?1+.19*(a.z-z.mid)/Math.max(1,diameter):a.scale||1;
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
