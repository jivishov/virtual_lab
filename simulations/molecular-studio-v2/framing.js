import {bounds,coords,identity,turn,unproject,clamp,sub,perspective} from './optics.js';

// Fit the view to a sphere around the full structure. The lens stays fixed
// through a rotation, including animation frames and ionic size changes.
export function frameBox(scene,basis){
  const points=coords(scene.fitItems||scene.atoms,basis);
  const box=bounds(points);
  // Lewis Pad can make the current view the new model axes. A centroid
  // turns with the molecule, keeping the perspective pivot and lens fixed.
  if(scene.preview&&points.length){
    box.center=box.center.map((_,i)=>points.reduce((sum,a)=>sum+a.p[i],0)/points.length);
  }
  let radius=.5;
  for(const a of points)radius=Math.max(radius,Math.hypot(...sub(a.p,box.center))+(a.r??.35));
  return {...box,center:unproject(basis,box.center),lens:.462/radius};
}

// The default VSEPR layout can put a new atom precisely behind its neighbor.
// Look for a view with visible bonds and some front-to-back separation.
// This only changes the camera, never student coordinates or geometry.
const directions=[
  [.38,-.68,-.08],[-.34,.57,.11],[.66,.37,-.11],[.22,-1.04,.13],
  [-.72,-.46,.08],[.54,1.13,-.16],[.09,.42,.24],[-.24,-.25,-.22],
  [.96,-.34,-.24],[-.52,.83,.23],[.48,-1.59,.19],[.29,.91,-.35],
  [-.93,.16,.21],[.12,1.43,-.17],[-.54,-1.27,.33],[.75,-.17,-.65],
  [.62,1.93,.37],[-.55,-2.21,-.31],[.34,2.62,.19],[-.81,2.04,.13],
  [-.21,-2.2,.01],[.41,-2.63,.2],[-.49,-.89,.68],[.49,.43,-.55]
];
const candidates=directions.map(pose=>({pose,basis:turn(identity(),...pose)}));
export function assemblyPose(atoms,bonds,tall=false){
  const items=atoms.filter(a=>!a.kind);
  if(items.length<2||items.length>18)return directions[0];
  let best=-Infinity,pose=directions[0];
  const map=new Map(items.map((a,i)=>[a.id,i]));
  const edges=bonds.map(b=>[map.get(b.a),map.get(b.b)]).filter(e=>e.every(Number.isInteger));
  for(const view of candidates){
    const points=coords(items,view.basis),box=bounds(points);
    let radius=0;
    for(const a of points)radius=Math.max(radius,Math.hypot(...sub(a.p,box.center))+a.r);
    const image=points.map(a=>{
      const [x,y,z]=sub(a.p,box.center),f=perspective(z,.462/radius);
      return {x:x*f,y:y*f,r:a.r*f,f};
    });
    let worst=2.1,penalty=0,contrast=0;
    for(let i=0;i<image.length;i++){
      const a=image[i];
      for(let j=0;j<i;j++){
        const b=image[j];
        const gap=Math.hypot(a.x-b.x,a.y-b.y)/(a.r+b.r);
        worst=Math.min(worst,gap);
        penalty+=Math.max(0,1.22-gap)**2;
      }
    }
    for(const [i,j] of edges){
      const a=image[i],b=image[j],dx=b.x-a.x,dy=b.y-a.y;
      contrast+=Math.min(.26,Math.abs(Math.log(a.f/b.f)));
      for(const c of image){
        if(c===a||c===b)continue;
        const t=clamp(((c.x-a.x)*dx+(c.y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);
        const gap=Math.hypot(c.x-a.x-dx*t,c.y-a.y-dy*t)/c.r;
        penalty+=Math.max(0,1.42-gap)**2;
      }
    }
    const spread=Math.max(...image.map(a=>a.f))/Math.min(...image.map(a=>a.f));
    // Turn a wide assembly lengthwise in a portrait workspace.
    const roll=tall&&box.width>box.height;
    const aspect=roll?box.height/box.width:box.width/box.height;
    const score=1.1*Math.min(1.42,worst)-penalty*3.2+
      .82*Math.min(.56,spread-1)+1.75*contrast/(edges.length||1)-
      .52*Math.abs(Math.log(aspect/(tall?.62:1.43)));
    if(score>best){
      best=score;
      const [x,y,z]=view.pose;
      pose=roll?[x,y,z-Math.PI/2]:view.pose;
    }
  }
  return pose;
}

// The same camera must work for reactants and products, including the
// narrower arrangement used on tablets. Compare candidate views only
// when a reaction plan is made, never while the reaction is playing.
const reactionViews=[
  [-.26,-.41,-.028],[.44,-.57,-.02],[-.26,.57,-.02],[0,-.475,0],[-.53,.095,0],
  [-.09,-.095,0],[-.53,-.47,-.02],[.09,.19,0],[0,.285,-.02],[-.09,.38,-.02],
  [-.35,.095,-.02],[-.264,.095,-.02],[-.18,.285,-.02],
  [-.18,-.095,0],[.34,.3,.04],[-.18,-.22,-.015],[0,0,0]
];
export function reactionPose(fitItems,count){
  const frames=[fitItems.slice(0,count),fitItems.slice(-count)];
  let best=-Infinity,result=reactionViews[0];
  for(const pose of reactionViews){
    const basis=turn(identity(),...pose),box=frameBox({fitItems},basis);
    let gap=1.28,penalty=0,contrast=0;
    for(const frame of frames){
      const points=coords(frame.map(a=>({p:sub(a.p,box.center),r:a.r})),basis);
      for(const lens of [0,box.lens]){
        const image=points.map(({p:[x,y,z],r})=>{
          const f=perspective(z,lens);
          return {x:x*f,y:y*f,r:r*f,f};
        });
        for(let i=0;i<count;i++)for(let j=0;j<i;j++){
          const a=image[i],b=image[j];
          const d=Math.hypot(a.x-b.x,a.y-b.y)/(a.r+b.r);
          gap=Math.min(gap,d);penalty+=Math.max(0,1.06-d)**2;
        }
        const sizes=image.map(p=>p.f);
        contrast+=Math.min(.4,Math.max(...sizes)-Math.min(...sizes));
      }
    }
    if(pose===reactionViews[0]&&gap>1.04)return pose;
    const scale=1/Math.max(box.width,box.height*1.5);
    const score=1.4*gap-penalty-5*Math.max(0,.92-gap)+.9*contrast+5*scale;
    if(score>best){best=score;result=pose;}
  }
  return result;
}
