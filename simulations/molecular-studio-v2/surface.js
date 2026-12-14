// A space-filling model has intersecting spheres. Sorting whole spheres by
// their centers would make the entire contact line jump as the model turns.
// Instead cast parallel rays into the spheres and keep the nearest surface.
import {material,clamp} from './optics.js';

// Common classroom van der Waals radii (pm), scaled with the same length unit
// as the bond workshop. The other two benches use illustrative distances.
const radii={H:120,Be:153,B:192,C:170,N:155,O:152,F:147,Si:210,P:180,S:180,Cl:175,
  Se:190,Br:185,I:198,Xe:216};
export function toSurface(scene) {
  const convert=a=>{
    if(a.kind||!a.el)return a;
    const r=scene.pmScale&&radii[a.el]?scene.pmScale*radii[a.el] : a.r*1.66;
    return {...a,r};
  };
  const atoms=scene.atoms.map(convert);
  const fitItems=scene.fitItems?.map(convert)||atoms;
  // Electron regions are overlays, not part of the van der Waals surface.
  return {...scene,atoms,fitItems,space:true};
}
const textures=new WeakMap();
let raster;
function buffer(w,h){
  if(!raster||raster.w!==w||raster.h!==h) {
    const layer=document.createElement('canvas');
    layer.width=w;layer.height=h;
    const context=layer.getContext('2d');
    raster={layer,context,w,h,pixels:context.createImageData(w,h),
      z:new Float32Array(w*h),next:new Float32Array(w*h),owner:new Int16Array(w*h)};
  }
  raster.pixels.data.fill(0);raster.z.fill(-1e8);raster.next.fill(-1e8);raster.owner.fill(-1);
  return raster;
}
export function paintSurface(ctx,bodies,w,h,dpr) {
  if(!bodies.length)return;
  // Limit the number of rays on high-density classroom displays.
  const ratio=Math.min(1.65,dpr,Math.sqrt(1480000/(w*h)));
  const W=Math.max(1,Math.round(w*ratio)),H=Math.max(1,Math.round(h*ratio));
  const {layer,context,pixels,z,next,owner}=buffer(W,H);
  const data=pixels.data;
  const scores=bodies.map(a=>({weight:0,x:0,y:0}));
  const ox=bodies.map(a=>a.x*ratio),oy=bodies.map(a=>a.y*ratio),radii=bodies.map(a=>a.r*ratio);
  for(let n=0;n<bodies.length;n++){
    const a=bodies[n],r=radii[n],x0=ox[n]-.5,y0=oy[n]-.5,z0=a.z*ratio;
    if(r<.4)continue;
    const mat=material(a.el,2*r),size=mat.width;
    if(!textures.has(mat))textures.set(mat,mat.getContext('2d').getImageData(0,0,size,size).data);
    const tex=textures.get(mat),step=(size-1)/(2*r);
    const low=Math.max(0,Math.ceil(y0-r)),high=Math.min(H-1,Math.floor(y0+r));
    for(let y=low;y<=high;y++) {
      const v=y-y0,d=r*r-v*v,span=Math.sqrt(d);
      const start=Math.max(0,Math.ceil(x0-span)),end=Math.min(W-1,Math.floor(x0+span));
      const row=Math.floor((v+r)*step)*size;
      for(let x=start;x<=end;x++) {
        const u=x-x0,k=y*W+x,dep=z0+Math.sqrt(Math.max(0,d-u*u));
        if(dep<=z[k]){if(dep>next[k])next[k]=dep;continue;}
        const j=k*4,t=(row+Math.floor((u+r)*step))*4;
        if(tex[t+3]<28)continue;
        next[k]=z[k];z[k]=dep;owner[k]=n;
        data[j]=tex[t];data[j+1]=tex[t+1];data[j+2]=tex[t+2];data[j+3]=Math.max(data[j+3],tex[t+3]);
      }
    }
  }
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const k=y*W+x,n=owner[k];if(n<0)continue;
    const j=k*4,r=radii[n];
    const gap=(z[k]-next[k])/r;
    if(gap<.54){
      const f=1-.37*(1-gap/.54)**2;
      data[j]*=f;data[j+1]*=f;data[j+2]*=f;
    }
    const s=scores[n];
    // Place the label on the visible patch, favoring the center of each atom.
    const weight=1.25-((x-ox[n])**2+(y-oy[n])**2)/(r*r);
    s.weight+=weight;s.x+=x*weight;s.y+=y*weight;
  }
  context.putImageData(pixels,0,0);
  ctx.drawImage(layer,0,0,w,h);
  for(const [n,a] of bodies.entries()){
    const s=scores[n],f=clamp(s.weight/(Math.PI*radii[n]**2),0,1);
    if(f<.052)continue;
    const x=s.x/s.weight,y=s.y/s.weight;
    if(owner[Math.round(y)*W+Math.round(x)]!==n)continue;
    a.visible={x:x/ratio,y:y/ratio,r:a.r*clamp(Math.sqrt(f)*.98,.2,.94)};
  }
}

// Orthographic hit testing uses the same depth function as the color pass.
export function hitDepth(point){
  return point.z+Math.sqrt(Math.max(0,point.r**2-point.dist**2));
}
