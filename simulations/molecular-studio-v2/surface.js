// A single visibility buffer for atom surfaces and cylindrical bonds. Using
// the nearer surface at each pixel avoids sorting an entire bond by its
// midpoint, which would make it jump through unrelated atoms during a turn.
import {material,clamp,colorFor} from './optics.js';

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
const buffers=new WeakMap();
const sq=x=>x*x;
function allocate(canvas,w,h){
  let frame=buffers.get(canvas);
  // Reuse tiles as the projected silhouette changes during a turn.
  if(!frame||frame.W<w||frame.H<h){
    const layer=document.createElement('canvas');
    const W=layer.width=Math.ceil((Math.max(frame?.W||0,w))/64)*64;
    const H=layer.height=Math.ceil((Math.max(frame?.H||0,h))/64)*64;
    const context=layer.getContext('2d');
    frame={W,H,layer,context,pixels:context.createImageData(W,H),
      depths:new Float32Array(W*H),owner:new Int16Array(W*H)};
    buffers.set(canvas,frame);
  }
  const n=frame.W*(h+1);
  frame.pixels.data.fill(0,0,4*n);
  frame.depths.fill(-Infinity,0,n);
  frame.owner.fill(-1,0,n);
  return frame;
}
function texture(a){
  const mat=material(a.el,2*a.r),size=mat.width;
  if(!textures.has(mat))textures.set(mat,mat.getContext('2d').getImageData(0,0,size,size).data);
  return {size,tex:textures.get(mat)};
}

// In units of the receiving sphere, precompute its neighbors in the
// direction of the key light and any attached sockets for contact shading.
function lighting(a,items,space){
  const shade=[],joints=[];
  for(const b of items){
    if(a===b)continue;
    const k=a.factor/a.r,mid=(a.factor+b.factor)*.5;
    const x=(b.x-a.x)*k/mid,y=(b.y-a.y)*k/mid,z=(b.z-a.z)*k;
    const r=b.r*k/b.factor,l=Math.hypot(x,y,z);
    if(l<.01)continue;
    const light=-.5*x-.70*y+.51*z;
    if(l>1+r && light>0 && l*l-light*light<sq(1.44+r+.21*light)){
      // The penumbra widens with the separation from a broad studio light.
      const blur=.20*light+.065;
      shade.push({x,y,z,len2:l*l+1,light,outer:sq(r+blur),gain:1/(4*blur*r+.01),
        strength:(a.el==='H'?.29:.42)*clamp(r/(blur+.15),0,1)});
    }
    const bond=space?null:a.contacts.get(b);
    if(bond||l<r+1.43){
      const occlusion=space?clamp((1+r-l)*.46+.15,.1,.57):(bond?.opacity??.65)*.48;
      const limit=space?clamp((l*l+1-r*r)/(2*l)-.42,-.9,.95):1-(bond?.order>1?.255:.19);
      joints.push({x:x/l,y:y/l,z:z/l,limit,gain:1/(1-limit),occlusion});
    }
  }
  return {shade,joints};
}

function drawBall(frame,a,items,space){
  const {W,w,h,depths,owner}=frame,data=frame.pixels.data;
  const {x:x0,y:y0,z:z0,factor,r}=a;
  if(r<.4)return;
  const {size,tex}=texture(a),s=(size-1)/(2*r);
  const {shade,joints}=lighting(a,items,space);
  const air=clamp((1-factor)*.52,0,.185),ink=1-air;
  const ymin=Math.max(0,Math.ceil(y0-r)),ymax=Math.min(h-1,Math.floor(y0+r));
  const invR=1/r;
  for(let y=ymin;y<=ymax;y++){
    const v=y-y0,ny=v*invR,d=r*r-v*v,span=Math.sqrt(Math.max(0,d));
    const start=Math.max(0,Math.ceil(x0-span)),end=Math.min(w-1,Math.floor(x0+span));
    const row=Math.round((v+r)*s)*size;
    for(let x=start;x<=end;x++){
      const u=x-x0,k=y*W+x,d2=Math.max(0,d-u*u),z=Math.sqrt(d2);
      const distance=z0+z/factor;
      const j=k*4,t=(row+Math.round((u+r)*s))*4;
      let seam=1;
      if(space&&owner[k]>=0){
        // Ambient occlusion at the seam of intersecting van der Waals
        // surfaces. Distance tends to zero on the shared contact curve.
        const other=items[owner[k]];
        const gap=Math.abs(distance-depths[k])/Math.min(r/factor,other.r/other.factor);
        if(gap<.57)seam-=.51*sq(1-gap/.57);
      }
      if(distance<=depths[k]){
        if(seam<1){data[j]*=seam;data[j+1]*=seam;data[j+2]*=seam;}
        continue;
      }
      const nx=u*invR,nz=z*invR;
      const key=-.50*nx-.70*ny+.51*nz;
      let value=seam;
      if(key>0)for(let i=0;i<shade.length;i++){
        const b=shade[i],along=b.light-key;
        if(along<=0)continue;
        const transverse=b.len2-2*(nx*b.x+ny*b.y+nz*b.z)-along*along;
        if(transverse>=b.outer)continue;
        const f=Math.min(1,(b.outer-transverse)*b.gain);
        value*=1-b.strength*f*f*(3-2*f)*Math.min(1,key*3);
      }
      for(let i=0;i<joints.length;i++){
        const joint=joints[i],dot=nx*joint.x+ny*joint.y+nz*joint.z;
        if(dot>joint.limit)value*=1-joint.occlusion*sq((dot-joint.limit)*joint.gain);
      }
      // Edge coverage for the nearest sphere, including a partially
      // covered pixel in front of a second surface.
      const cover=Math.min(1,.5+.54*d2*invR);
      const prev=(1-cover)*data[j+3]/255,alpha=cover+prev;
      const m=cover/alpha,q=1-m;
      value=Math.max(.33,value);
      const c=value*ink*m,sky=(1-value)*m;
      data[j]=tex[t]*c+205*air*m+13*sky+data[j]*q;
      data[j+1]=tex[t+1]*c+216*air*m+16*sky+data[j+1]*q;
      data[j+2]=tex[t+2]*c+247*air*m+37*sky+data[j+2]*q;
      data[j+3]=255*alpha;
      depths[k]=distance;owner[k]=a.index;
    }
  }
}

// Evaluate a tapered perspective cylinder in a basis along the projected
// axis. The normalized across-axis distance is also a normal component.
// Recover the axial depth with perspective-correct interpolation before
// comparing the curved surface with the spheres and other bonds.
function drawBond(frame,a,b,bond,scale){
  const {W,w,h,depths,owner}=frame,data=frame.pixels.data;
  const order=bond.order??1,opacity=bond.opacity??1;
  if(opacity<=0||!order||bond.ghost)return;
  const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
  if(len<.5)return;
  const ux=dx/len,uy=dy/len;
  const dz=b.z-a.z;
  const r0=a.r/a.factor,r1=b.r/b.factor;
  const radius=Math.max(1,Math.min(Math.min(r0,r1)*.44,scale*(order===1?.111:order===2?.065:.049)));
  const thickness=radius*(1+(order-1)*1.41)*Math.max(a.factor,b.factor)+1;
  const low=Math.max(0,Math.floor(Math.min(a.y,b.y)-thickness));
  const high=Math.min(h-1,Math.ceil(Math.max(a.y,b.y)+thickness));
  const left=Math.max(0,Math.floor(Math.min(a.x,b.x)-thickness));
  const right=Math.min(w-1,Math.ceil(Math.max(a.x,b.x)+thickness));
  const t0=-(order-1)*.5;
  const parallel=dz*(a.factor+b.factor)*.5;
  const along=len/Math.hypot(len,parallel),tilt=parallel*along/len;
  for(let y=low;y<=high;y++){
    const py=y-a.y;
    for(let x=left;x<=right;x++){
      const px=x-a.x;
      const t=(px*ux+py*uy)/len;
      if(t<0||t>1)continue;
      const f=a.factor+t*(b.factor-a.factor),r=radius*f;
      const offset=(py*ux-px*uy)/r;
      const rail=clamp(Math.round(offset/2.82-t0),0,order-1)+t0;
      const m=offset-rail*2.82;
      if(Math.abs(m)>1+.5/r)continue;
      const c=Math.sqrt(Math.max(0,1-m*m));
      const z=a.z+t*b.factor*dz/f+radius*c/Math.max(.025,along);
      const k=y*W+x;
      if(z<=depths[k])continue;
      // Don't extend a strongly foreshortened cylinder past its end cap.
      const lengthAt=t*b.factor/f + radius*c*tilt*(a.factor+b.factor)*.5/len;
      if(lengthAt<0||lengthAt>1)continue;
      const nx=-uy*m-ux*tilt*c,ny=ux*m-uy*tilt*c,nz=along*c;
      const light=clamp(.49-.50*nx-.70*ny+.51*nz,0,1);
      const highlight=m+.34*(.70*ux-.50*uy);
      const sheen=88/(1+sq(sq(highlight*4.9)))+32/(1+sq(sq((m-.8)*12)));
      const base=63+59*light+80*c+sheen+21*sq(1-c);
      // Dark contact collars and a little reflected color on the metal.
      const d0=(px*px+py*py)/sq(a.factor)+sq(z-a.z);
      const d1=(sq(x-b.x)+sq(y-b.y))/sq(b.factor)+sq(z-b.z);
      const nearA=1/(1+Math.max(0,d0/sq(r0)-1)*3.2);
      const nearB=1/(1+Math.max(0,d1/sq(r1)-1)*3.2);
      const dim=(1-.59*nearA)*(1-.59*nearB);
      const metal=base*dim;
      const j=4*k,coverage=clamp((1-Math.abs(m))*r+.5,0,1)*opacity;
      const prev=data[j+3]/255*(1-coverage),alpha=coverage+prev;
      if(alpha<=0)continue;
      const p=coverage/alpha;
      for(let i=0;i<3;i++){
        const tint=.16*((a.rgb[i]-105)*nearA+(b.rgb[i]-105)*nearB);
        const color=metal+(i===2?22:i===1?8:0)+tint;
        data[j+i]+=(color-data[j+i])*p;
      }
      data[j+3]=alpha*255;
      depths[k]=z;
      if(coverage>.45)owner[k]=-1;
    }
  }
}

function locateLabels(frame,items,ratio,ox,oy,space){
  const {W,owner,w,h}=frame;
  // Move a label only if an occluding object covers its position. Estimate
  // the visible centroid in that case, avoiding half labels at intersections.
  for(const a of items){
    const {x,y,r,index}=a;
    const owns=(x,y)=>x>=0&&x<w&&y>=0&&y<h&&owner[Math.floor(y)*W+Math.floor(x)]===index;
    if(!space&&owns(x,y)&&owns(x-r*.26,y)&&owns(x+r*.26,y)&&owns(x,y-r*.26)&&owns(x,y+r*.26)){
      a.source.visible={x:a.source.x,y:a.source.y,r:a.source.r};
      continue;
    }
    const step=Math.max(1,Math.round(r/38));
    let weight=0,px=0,py=0;
    for(let j=Math.max(0,Math.floor(y-r));j<=Math.min(h-1,y+r);j+=step){
      for(let i=Math.max(0,Math.floor(x-r));i<=Math.min(w-1,x+r);i+=step){
        if(owner[j*W+i]!==index)continue;
        const s=1.25-(sq(i-x)+sq(j-y))/sq(r);
        weight+=s;px+=i*s;py+=j*s;
      }
    }
    const fraction=weight*step*step/(Math.PI*r*r);
    if(fraction<.064)continue;
    // A partially hidden sphere can leave a crescent. Its centroid may
    // be outside it, so find a patch that will actually hold the symbol.
    const cx=px/weight,cy=py/weight;
    let best=0,offset=Infinity,bx=cx,by=cy;
    const room=(px,py)=>{
      if(!owns(px,py))return;
      let rad=0;
      for(let i=1;i<=9;i++){
        const d=r*i/12,v=d*.71;
        if(!owns(px+d,py)||!owns(px-d,py)||!owns(px,py+d)||!owns(px,py-d)||
           !owns(px+v,py+v)||!owns(px-v,py+v)||!owns(px+v,py-v)||!owns(px-v,py-v))break;
        rad=d;
      }
      const d=sq(px-cx)+sq(py-cy);
      if(rad>best||(rad===best&&d<offset)){best=rad;offset=d;bx=px;by=py;}
    };
    room(cx,cy);
    if(best<.49*r){
      for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++)room(x+i*r*.2,y+j*r*.2);
    }
    if(best<.105*r)continue;
    a.source.visible={x:ox+(bx+.5)/ratio,y:oy+(by+.5)/ratio,
      r:Math.min(a.source.r*clamp(Math.sqrt(fraction),.2,.94),best*1.95/ratio)};
  }
}

export function paintSurface(ctx,bodies,bonds,space,scale,w,h,dpr,moving=false){
  if(!bodies.length)return;
  // Anchor the sampling lattice to the viewport. A growing ion must not
  // shift the subpixel coverage of an unrelated, stationary spectator.
  const ratio=moving?Math.min(1.15,Math.sqrt(1100000/(w*h))):Math.min(2,Math.max(1.5,dpr),Math.sqrt(2050000/(w*h)));
  const align=x=>Math.max(0,Math.floor((x-2)*ratio)/ratio);
  const ox=align(Math.min(...bodies.map(a=>a.x-a.r)));
  const oy=align(Math.min(...bodies.map(a=>a.y-a.r)));
  const width=Math.min(w,Math.ceil(Math.max(...bodies.map(a=>a.x+a.r))+2))-ox;
  const height=Math.min(h,Math.ceil(Math.max(...bodies.map(a=>a.y+a.r))+2))-oy;
  if(width<1||height<1)return;
  const dw=Math.ceil(width*ratio),dh=Math.ceil(height*ratio);
  const frame=allocate(ctx.canvas,dw,dh);
  frame.w=dw;frame.h=dh;
  const items=bodies.map((a,index)=>{
    const hex=colorFor(a.el);
    return {source:a,index,x:(a.x-ox)*ratio-.5,y:(a.y-oy)*ratio-.5,z:a.z*ratio,
      r:a.r*ratio,factor:a.factor,el:a.el,contacts:new Map(),
      rgb:[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16))};
  });
  const byId=new Map(items.map(a=>[a.source.id,a]));
  const rods=[];
  if(!space)for(const bond of bonds){
    if(bond.ghost||bond.order===0||bond.opacity===0)continue;
    const a=byId.get(bond.a),b=byId.get(bond.b);
    if(!a||!b)continue;
    a.contacts.set(b,bond);b.contacts.set(a,bond);
    rods.push({a,b,bond});
  }
  for(const a of items.slice().sort((a,b)=>a.z-b.z))drawBall(frame,a,items,space);
  for(const {a,b,bond} of rods)drawBond(frame,a,b,bond,scale*ratio);
  locateLabels(frame,items,ratio,ox,oy,space);
  // Clear one extra texel on each far edge for the bilinear sampler.
  frame.context.putImageData(frame.pixels,0,0,0,0,dw+1,dh+1);
  ctx.drawImage(frame.layer,0,0,dw,dh,ox,oy,dw/ratio,dh/ratio);
}
export function hitDepth(point){
  return point.z+Math.sqrt(Math.max(0,point.r**2-point.dist**2))/(point.factor||1);
}
