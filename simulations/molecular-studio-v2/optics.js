// The camera keeps an orthonormal basis, in world coordinates. +z faces
// the viewer. A zero lens gives an orthographic view for measurements.
import {V} from '../molecular-studio/b06-v2/molecule-model.js';
export const {add, sub, dot, unit, cross, mul} = V;
export const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
export const depthOn = () => globalThis.document?.body?.dataset.depth!=='flat';
export const perspective = (z,lens) => 1/(1-clamp(z*lens,-.5,.48));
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
const square = x=>x*x;
const strip = k=>1/(1+square(square(k)));
// A lacquered teaching model lit by a broad overhead key, two studio cards
// and the cool light returned by the tabletop. The normal and reflected
// direction are evaluated at each point, with the same light for every ball.
function makeMaterial(hex,size){
  const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
  const pearl=hex===colors.H,carbon=hex===colors.C;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d'),img=ctx.createImageData(size,size),out=img.data;
  const specularColor=[247,250,255],sky=[195,216,255];
  const step=2/size;
  for(let j=0;j<size;j++){
    const y=1-(j+.5)*step;
    for(let i=0;i<size;i++){
      const x=(i+.5)*step-1,d=1-x*x-y*y;
      if(d<=0)continue;
      const z=Math.sqrt(d);
      const key=-.50*x+.70*y+.51*z;
      const fill=saturate(.46+.57*key);
      const diffuse=fill*fill*(3-2*fill);
      // A soft rectangle reflected near the upper-left pole.
      const rx=2*x*z,ry=2*y*z,rz=2*d-1;
      const ux=rx+.59,uy=ry-.695;
      const u=ux*.84-uy*.54,v=uy*.84+ux*.54;
      const lit=saturate((rz+.04)*5);
      const keyBox=lit*strip(u/.345)*strip(v/.134);
      const header=lit*strip((u-.022)/.255)*strip((v-.20)/.034);
      const bloom=1/square(1+square(u*2.12)+square(v*2.9)+square((rz-.4)*1.6));
      const soft=1/square(1+square((x+.39)*2.85)+square((y-.48)*2.85));
      // Opposite cards and a subtle band of light along the lower rim.
      const side=strip((z-.34)/.092)*strip((y-.25)/.46)*saturate(x*3);
      const back=strip((z-.16)/.063)*strip((y-.14)/.535)*saturate(x*4);
      const left=strip((z-.22)/.10)*strip((y-.40)/.43)*saturate(-x*3);
      const ceiling=strip((ry-.56)/.24)*strip((rx+.06)/.81)*saturate(-rz*1.7);
      const fresnel=square(square(1-z));
      const lower=strip((y+.83)/.15)*saturate((1-z)*1.3);
      const floor=strip((ry+.725)/.41)*saturate(-rz*2+.25);
      const keyStrength=.82*keyBox+.40*header+.29*bloom+.18*soft;
      const edge=(pearl?.24:.55)*side+.37*back+.63*left+
        (carbon?.19:.13)*ceiling+.40*fresnel+.07*lower+.115*floor;
      const value=pearl?.394+.473*diffuse+.092*z+.047*y:
        carbon?.146+.78*diffuse+.083*z+.047*y:
        .205+.765*diffuse+.126*z+.053*y;
      const k=4*(j*size+i);
      for(let c=0;c<3;c++){
        const ambient=(1-diffuse)*(c===2?pearl?38:21:c===1?pearl?22:6:pearl?16:4);
        const pigment=rgb[c]*value+ambient+(carbon?22:9)*soft;
        const tip=mixLight(pigment,sky[c],saturate(edge));
        out[k+c]=mixLight(tip,specularColor[c],saturate(keyStrength))+
          keyBox*25+(carbon?7:4)*bloom;
      }
      out[k+3]=255*saturate(d*size*.29);
    }
  }
  ctx.putImageData(img,0,0);
  return canvas;
}
function mixLight(v,color,amount){return v+(color-v)*amount;}
export function material(el, diameter) {
  const size = diameter<=96 ? 128 : diameter<=280 ? 384 : 640;
  const color=colorFor(el), key=color+size;
  if (!materials.has(key)) {
    if (materials.size>=42) materials.delete(materials.keys().next().value);
    materials.set(key,makeMaterial(color,size));
  }
  return materials.get(key);
}
