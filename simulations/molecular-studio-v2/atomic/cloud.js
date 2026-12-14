// The worker emits a real 3D isosurface (or a set of probability samples).
// Reproject the original data for each camera movement, including sections.
import {clamp,perspective} from '../optics.js';

const vertex = `#version 300 es
in vec3 point, normal;
in float phase;
uniform mat3 basis;
uniform float lens, radius;
out vec3 n;
out float signPsi, plane, depth;
void main(){
  vec3 p=basis*(point/radius);
  n=basis*normal;
  signPsi=phase; plane=point.y; depth=p.z;
  gl_Position=vec4(p.xy*.78,-p.z*.62,1.-lens*p.z);
}`;
const fragment = `#version 300 es
precision highp float;
in vec3 n;
in float signPsi, plane, depth;
uniform bool section;
out vec4 color;
void main(){
  if(section && plane<0.) discard;
  vec3 v=normalize(n)*(gl_FrontFacing?1.:-1.);
  float d=dot(v,vec3(-.45,.66,.6));
  float s=max(0.,dot(v,normalize(vec3(-.38,.55,1.55))));
  float rim=pow(1.-abs(v.z),2.4);
  float gleam=.44*pow(s,44.)+.14*pow(s,8.)+.45*rim+.18*max(0.,v.x-.5);
  vec3 base=signPsi>0.?vec3(.075,.74,.67):vec3(1.,.50,.19);
  float light=.36+.55*max(d,0.)+.18*abs(v.z)+.1*v.y;
  vec3 shade=base*light+vec3(.045,.067,.15)*(1.-d)+gleam*vec3(.94,.97,1.);
  shade=mix(shade,vec3(.81,.84,1.),max(0.,-depth)*.18);
  if(!gl_FrontFacing)shade*=.74;
  color=vec4(shade,1.);
}`;

function makeRenderer(){
  const canvas=document.createElement('canvas');
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'});
  if(!gl)return null;
  const program=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))return null;
    gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))return null;
  gl.useProgram(program);gl.enable(gl.DEPTH_TEST);
  const attribute=(name,components,type)=>{
    const buffer=gl.createBuffer(),slot=gl.getAttribLocation(program,name);
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.enableVertexAttribArray(slot);
    gl.vertexAttribPointer(slot,components,type,false,0,0);
    return data=>{
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
    };
  };
  const positions=attribute('point',3,gl.FLOAT),normals=attribute('normal',3,gl.FLOAT),phases=attribute('phase',1,gl.BYTE);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  const [matrix,cut,zoom,radius]=['basis','section','lens','radius'].map(name=>gl.getUniformLocation(program,name));
  let current;
  return (data,basis,section,lens,size)=>{
    if(gl.isContextLost())return null;
    if(canvas.width!==size){canvas.width=canvas.height=size;gl.viewport(0,0,size,size);}
    if(current!==data){
      current=data;
      positions(data.xyz);normals(data.normals);phases(data.signs);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,data.indices,gl.STATIC_DRAW);
      gl.uniform1f(radius,data.radius);
    }
    gl.uniformMatrix3fv(matrix,false,[0,1,2].flatMap(i=>basis.map(row=>row[i])));
    gl.uniform1i(cut,section?1:0);gl.uniform1f(zoom,lens);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLES,data.indices.length,gl.UNSIGNED_INT,0);
    return canvas;
  };
}

// Software path for school devices with WebGL disabled. Interpolate vertex
// lighting over the actual triangles and keep the nearest surface per pixel.
let cpu,buffer,depth;
function raster(data,basis,section,lens,size){
  if(!cpu)cpu=document.createElement('canvas').getContext('2d');
  if(!buffer||size!==cpu.canvas.width){
    cpu.canvas.width=cpu.canvas.height=size;
    buffer=cpu.createImageData(size,size);depth=new Float32Array(size*size);
  }
  const pixels=buffer.data;pixels.fill(0);depth.fill(-Infinity);
  const {xyz,normals,indices,signs,radius}=data,[h,v,d]=basis;
  const attr=new Float32Array(signs.length*6);
  for(let i=0;i<signs.length;i++){
    const j=i*3,k=i*6,x=xyz[j]/radius,y=xyz[j+1]/radius,z=xyz[j+2]/radius;
    const t=x*d[0]+y*d[1]+z*d[2],m=perspective(t,lens)*size*.39;
    attr[k]=size*.5+m*(x*h[0]+y*h[1]+z*h[2]);
    attr[k+1]=size*.5-m*(x*v[0]+y*v[1]+z*v[2]);attr[k+2]=t;
    const a=normals[j],b=normals[j+1],c=normals[j+2];
    const nx=a*h[0]+b*h[1]+c*h[2],ny=a*v[0]+b*v[1]+c*v[2],nz=a*d[0]+b*d[1]+c*d[2];
    const light=.36+.55*Math.max(0,-.45*nx+.66*ny+.6*nz)+.18*Math.abs(nz)+.1*ny;
    const spec=Math.max(0,(-.38*nx+.55*ny+1.55*nz)/1.688);
    attr[k+3]=light;attr[k+4]=113*Math.pow(spec,44)+36*Math.pow(spec,8)+113*Math.pow(Math.max(0,1-Math.abs(nz)),2.4);
    attr[k+5]=y;
  }
  for(let j=0;j<indices.length;j+=3){
    const a=6*indices[j],b=6*indices[j+1],c=6*indices[j+2];
    const ax=attr[a],ay=attr[a+1],bx=attr[b],by=attr[b+1],cx=attr[c],cy=attr[c+1];
    const area=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
    if(Math.abs(area)<1e-7||(!section&&area>0))continue;
    const positive=signs[indices[j]]>0;
    const x0=Math.max(0,Math.floor(Math.min(ax,bx,cx))),x1=Math.min(size,Math.ceil(Math.max(ax,bx,cx)));
    const y0=Math.max(0,Math.floor(Math.min(ay,by,cy))),y1=Math.min(size,Math.ceil(Math.max(ay,by,cy)));
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
      const k=y*size+x,u=((by-cy)*(x+.5-cx)+(cx-bx)*(y+.5-cy))/area;
      const f=((cy-ay)*(x+.5-cx)+(ax-cx)*(y+.5-cy))/area,g=1-u-f;
      if(Math.min(u,f,g)<-.000001)continue;
      const z=attr[a+2]*u+attr[b+2]*f+attr[c+2]*g;
      if(depth[k]>=z||(section&&attr[a+5]*u+attr[b+5]*f+attr[c+5]*g<0))continue;
      depth[k]=z;
      const light=(attr[a+3]*u+attr[b+3]*f+attr[c+3]*g)*(area>0?.73:1);
      const extra=attr[a+4]*u+attr[b+4]*f+attr[c+4]*g+Math.max(0,-z)*24;
      pixels[k*4]=(positive?20:255)*light+extra+8;
      pixels[k*4+1]=(positive?188:127)*light+extra+12;
      pixels[k*4+2]=(positive?171:48)*light+extra+21;
      pixels[k*4+3]=255;
    }
  }
  cpu.putImageData(buffer,0,0);
  return cpu.canvas;
}

let gpu;
export function drawCloud(ctx,data,origin,basis,scale,dpr,lens,section){
  const {x:ox,y:oy}=origin;
  if(data.kind==='surface'){
    if(gpu===undefined){
      try{gpu=makeRenderer();}catch{gpu=null;}
    }
    const side=scale*2/.78,pixels=clamp(Math.ceil(side*dpr),280,1536);
    const image=gpu?.(data,basis,section,lens,pixels)||raster(data,basis,section,lens,Math.min(pixels,1050));
    ctx.drawImage(image,ox-side/2,oy-side/2,side,side);
  }else{
    // Each dot is an independent sample of |psi|². Keep transparency
    // per point so denser regions remain visibly darker in the cloud.
    const {signs,xyz,radius}=data,[right,up,front]=basis;
    const base=clamp(scale*.011,1.55,4.5)*(section?1.25:1);
    for(let i=0;i<signs.length;i++){
      const j=i*3,x=xyz[j]/radius,y=xyz[j+1]/radius,z=xyz[j+2]/radius;
      if(section&&Math.abs(y)>.075)continue;
      const t=x*front[0]+y*front[1]+z*front[2],factor=perspective(t,lens),m=scale*factor;
      const px=ox+(x*right[0]+y*right[1]+z*right[2])*m;
      const py=oy-(x*up[0]+y*up[1]+z*up[2])*m;
      const size=base*factor;
      ctx.globalAlpha=clamp((section?.77:.48)+.25*t,.23,.9);
      ctx.fillStyle=signs[i]>0?'#009d92':signs[i]<0?'#f1741b':'#5637e2';
      if(size<2)ctx.fillRect(px-size*.5,py-size*.5,size,size);
      else{ctx.beginPath();ctx.arc(px,py,size*.54,0,Math.PI*2);ctx.fill();}
    }
    ctx.globalAlpha=1;
  }
}
