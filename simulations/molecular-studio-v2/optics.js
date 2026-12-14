// The camera keeps an orthonormal basis, in world coordinates. +z faces
// the viewer. A zero lens gives an orthographic view for measurements.
import {V} from '../molecular-studio/b06-v2/molecule-model.js';
export const {add, sub, dot, unit, cross, mul} = V;
export const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
export const depthOn = () => globalThis.document?.body?.dataset.depth!=='flat';
export const perspective = (z,lens) => 1/(1-clamp(z*lens,-.28,.28));
export const rad = n => n * Math.PI / 180;
export const degrees = (u, v) => Math.acos(clamp(dot(unit(u), unit(v)), -1, 1)) * 180 / Math.PI;
export const degreeText = n => n == null ? 'End-on' : (+n.toFixed(1)) + '°';
export const identity = () => [[1,0,0],[0,1,0],[0,0,1]];
export const transform = (basis, p) => basis.map(row => dot(row, p));
export const unproject = (basis, p) => [0,1,2].map(i => basis.reduce((s, row, j) => s + row[i]*p[j], 0));
export function lookAt(direction) {
  const front = unit(direction);
  const right = unit(cross(Math.abs(front[1]) > .98 ? [0,0,1] : [0,1,0], front));
  return [right, cross(front,right), front];
}
export function turn(basis, ax, ay, az=0) {
  const rows = basis.slice();
  function mix(i,j,a) {
    if (!a) return;
    const s=Math.sin(a), c=Math.cos(a), u=rows[i], v=rows[j];
    rows[i]=add(mul(u,c),mul(v,s));
    rows[j]=sub(mul(v,c),mul(u,s));
  }
  mix(0,2,ay); mix(1,2,ax); mix(1,0,az);
  return rows;
}
export function coords(items, basis) {
  return items.map(a => ({...a, p:transform(basis, a.p)}));
}
export function bounds(items) {
  if (!items.length) return {center:[0,0,0], width:3, height:3, depth:3};
  const min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity];
  for (const {p, r=.3} of items) {
    for (let i=0;i<3;i++) {
      min[i]=Math.min(min[i],p[i]-r); max[i]=Math.max(max[i],p[i]+r);
    }
  }
  return {center:mul(add(max,min),.5), width:max[0]-min[0], height:max[1]-min[1], depth:max[2]-min[2]};
}

export const colors = {
  H:'#f5f8ff', O:'#f72f39', C:'#33394c', N:'#3268f7', F:'#77d989', Cl:'#30b96d',
  S:'#ffca26', P:'#ff832a', B:'#ffa58c', Br:'#ad4431', I:'#8242bb', Si:'#d7ad78',
  Xe:'#51ccde', Se:'#ec8839', Be:'#98c951', Li:'#ab84ef', Na:'#a371f5', Mg:'#65c689',
  K:'#8753d6', Ca:'#25ae92', Fe:'#bc663e', Zn:'#838fbc', Cu:'#dd8747', Ag:'#c7d0dd',
  Ba:'#599a6e', pair:'#8c69fb', LP:'#8662f5', X:'#7497d8',
  protons:'#fa405d', neutrons:'#91a7d3', electrons:'#6242f6'
};
export const colorFor = el => colors[el] || '#7894ce';
export const darkInk = el => ['H','S','F','B','Be','Si','Xe','Ag','Ca','Mg'].includes(el);

// Shading is evaluated on the true sphere surface and cached by material.
// These studio lights stay fixed in camera space as the model turns.
const materials = new Map();
const saturate = x => Math.min(1,Math.max(0,x));
const lightBox = (a,b,k) => {
  const u=a*a, v=b*b;
  const t=u*u+v*v;
  return saturate((1.2-t)*k);
};
function makeMaterial(hex, size) {
  const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
  const pearl = hex===colors.H;
  const dark = hex===colors.C;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d');
  const img=ctx.createImageData(size,size), out=img.data;
  const p = 2/size;
  for (let j=0;j<size;j++) {
    const y=1-(j+.5)*p;
    for (let i=0;i<size;i++) {
      const x=(i+.5)*p-1, d=1-x*x-y*y;
      if (d<=0) continue;
      const z=Math.sqrt(d);
      // Smooth clay diffuse term under a broad softbox and cool skylight.
      const key = -.44*x+.72*y+.53*z;
      const fill = saturate(.42+.58*key);
      const edge = (1-z)**3;
      const ambient = (.55+.45*y);
      // The ceiling, facing softbox, two edge strips and floor are sampled
      // using the reflection direction, not screen-space highlight artwork.
      const rx=2*x*z, ry=2*y*z, rz=2*z*z-1;
      const ux=rx+.54,uy=ry-.68;
      const u=ux*.76-uy*.65, v=uy*.76+ux*.65;
      const softbox=Math.exp(-Math.pow(u/.31,4)-Math.pow(v/.134,4))*saturate((rz-.09)*5);
      const panel=lightBox((x+.38-(y-.53)*.46)/.19,(y-.53+(x+.38)*.48)/.062,1.4);
      const ceiling=Math.exp(-((y-.832)**2*90+(x+.12)**2*3))*saturate(z*2.4);
      const bloom=Math.exp(-((x+.32)**2*14+(y-.405)**2*18));
      const patch=Math.exp(-((x+.315)**2*26+(y-.415)**2*38));
      const softStrip=Math.exp(-((z-.39)**2*315+(y-.23)**2*5.9))*saturate(x*5);
      const longStrip=Math.exp(-((z-.25)**2*1250+(y-.18)**2*8))*saturate(x*6);
      const rimLight=Math.exp(-((z-.20)**2*150+(x+.66)**2*4+(y-.52)**2*9));
      const floor=saturate(-ry*.87-.05)*saturate(-rz*.86+.65);
      const bounce=Math.exp(-((y+.86)**2*19+(x-.06)**2*1.45))*saturate(1.2-z);
      const fresnel=.05+.95*(1-z)**4;
      const reflection=saturate(.57*softbox+.18*patch+.19*bloom+.39*softStrip+.15*ceiling+.26*panel+
        .21*longStrip+.58*rimLight+.39*edge+.118*bounce+.095*floor);
      const shade=pearl?.51+.332*fill+.133*ambient+.078*z:
        dark?.31+.68*fill+.16*ambient+.094*z:.19+.743*fill+.065*ambient+.198*z;
      const idx=(j*size+i)*4;
      for(let k=0;k<3;k++){
        const card=(k===0?235:k===1?240:255);
        const tint=(1-fill)*(pearl?(k===0?7:k===1?12:22):k===0?0:k===1?2:10);
        const base=rgb[k]*shade+tint+(dark?15:6)*bloom+(dark?8:4)*ambient;
        const alpha=reflection*(pearl?.94:dark?.78:1);
        const spec=(softbox*.58+.42)*255+(1-softbox)*.58*card;
        out[idx+k]=base*(1-alpha)+alpha*spec+fresnel*9;
      }
      out[idx+3]=255*saturate(d*size*.27);
    }
  }
  ctx.putImageData(img,0,0);
  return canvas;
}
export function material(el, diameter) {
  const size = diameter<=96 ? 128 : diameter<=280 ? 384 : 640;
  const color=colorFor(el), key=color+size;
  if (!materials.has(key)) {
    if (materials.size>=42) materials.delete(materials.keys().next().value);
    materials.set(key,makeMaterial(color,size));
  }
  return materials.get(key);
}
