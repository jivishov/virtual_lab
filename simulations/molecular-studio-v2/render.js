import {sub, mul, unit, dot, cross, turn, identity, lookAt, transform, coords,
  bounds, material, clamp, darkInk, degrees, degreeText, depthOn, perspective} from './optics.js';
import {frameBox as initialFit} from './framing.js';
import {drawAtomic} from './atomic/draw.js';
import {floorGrid,shadows} from './stage.js';

import {toSurface,paintSurface,hitDepth} from './surface.js';

const tau=Math.PI*2, purple='#6847ed';
const font=(size, weight=650)=>weight+' '+size+'px "DM Sans", Arial, sans-serif';
const circle=(ctx,x,y,r)=>{ctx.beginPath();ctx.arc(x,y,r,0,tau);};
function line(ctx, a, b) {
  ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
}
function pill(ctx, x, y, text, size, color=purple, bg='#ffffffed') {
  ctx.save();
  ctx.font=font(size,750);ctx.textAlign='center';ctx.textBaseline='middle';
  const w=ctx.measureText(text).width+size*1.35, h=size*1.96;
  ctx.shadowColor='#2427561f';ctx.shadowBlur=8;ctx.shadowOffsetY=2;
  ctx.fillStyle=bg;
  ctx.beginPath();ctx.roundRect(x-w/2,y-h/2,w,h/2*2,h/2);ctx.fill();
  ctx.shadowColor='transparent';ctx.fillStyle=color;ctx.fillText(text,x,y+size*.04);ctx.restore();
}
function annotate(ctx,a,scene) {
  const {x,y,r,el}=a;
  // A small paired-dot marker represents each terminal lone pair.
  if(a.pairs && scene.pairs && r>12) {
    const count=a.pairs;
    const delta=Math.min(5,r*.085), rp=clamp(r*.066,1.6,4.1);
    for(let i=0;i<count;i++){
      const theta=(a.outward||0)+(i-(count-1)*.5)*1.44;
      for(const sign of [-1,1]){
        const px=x+Math.cos(theta)*r*.69-sign*Math.sin(theta)*delta;
        const py=y+Math.sin(theta)*r*.69+sign*Math.cos(theta)*delta;
        circle(ctx,px,py,rp);ctx.fillStyle=darkInk(el)?'#343557':'white';ctx.fill();
      }
    }
  }
  if((scene.labels || a.forceLabel || scene.ids || a.selected) && r>7) {
    const label=scene.ids ? (a.fullLabel || el+a.id) : (a.label || el);
    const size=clamp(r*(label.length>3?.53:label.length>1?.61:.705),9,scene.big?43:el==='H'?27:31);
    ctx.save();ctx.font=font(size,710);ctx.fillStyle=darkInk(el)?'#303957':'#fff';
    ctx.textAlign='center';ctx.textBaseline='middle';
    if(!darkInk(el)){
      if(scene.space){
        // A partially exposed atom can place its symbol on a highlight.
        ctx.lineJoin='round';ctx.lineWidth=clamp(size*.106,1.3,3);
        ctx.strokeStyle='#1920408a';ctx.strokeText(label,x,y+size*.035,r*1.62);
      }
      ctx.shadowColor='#2522484a';ctx.shadowBlur=3;ctx.shadowOffsetY=1;
    }
    ctx.fillText(label,x,y+size*.035,r*1.62);ctx.restore();
  }
}
function rod(ctx,a,b,bond,scale,thumb) {
  if(a.z>b.z) [a,b]=[b,a];
  const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
  if(len<.4)return;
  const order=bond.order??1;
  ctx.save();
  ctx.globalAlpha=bond.opacity??1;
  if(order===0||bond.ghost) {
    ctx.strokeStyle=bond.ghost?'#9b8aec':'#717eaa';
    ctx.setLineDash([5,6]);ctx.lineWidth=clamp(scale*.022,1.35,3);line(ctx,a,b);ctx.restore();return;
  }
  ctx.translate(a.x,a.y);
  ctx.rotate(Math.atan2(dy,dx));
  const frac=len/Math.hypot(len,b.z-a.z);
  const endRadius=Math.min(a.r,b.r);
  const radius=Math.min(endRadius*.46,scale*(order===1?.112:order===2?.064:.052))*(thumb?1.16:1);
  const rr=Math.max(1,radius);
  const bright=dx<0; // the top face catches the main overhead softbox
  for(let n=0;n<order;n++) {
    const axis=(n-(order-1)/2)*rr*2.82;
    const from=frac*Math.sqrt(Math.max(a.r*a.r-axis*axis-rr*rr,0))*.98;
    const to=len;
    const q=Math.min(rr*Math.sqrt(Math.max(0,1-frac*frac)),Math.max(0,(to-from)/2));
    if(to<=from)continue;
    ctx.beginPath();
    ctx.moveTo(from,axis-rr);ctx.lineTo(to,axis-rr);ctx.lineTo(to,axis+rr);ctx.lineTo(from,axis+rr);
    if(q>.01)ctx.ellipse(from,axis,q,rr,0,Math.PI*.5,Math.PI*1.5);
    ctx.closePath();
    const grad=ctx.createLinearGradient(0,axis+(bright?rr:-rr),0,axis+(bright?-rr:rr));
    const stops=['#929bb5','#dfe5f1','#ffffff','#e3e9f5','#b6bfd4','#828ca7','#98a0b7'];
    [.0,.12,.28,.48,.68,.9,1].forEach((s,i)=>grad.addColorStop(s,stops[i]));
    ctx.fillStyle=grad;ctx.fill();
    const occ=ctx.createLinearGradient(from-q,0,Math.max(from-q+1,to-b.r*.88),0);
    occ.addColorStop(0,'#191e3c78');occ.addColorStop(.17,'#1e203a22');occ.addColorStop(.5,'#ffffff00');
    occ.addColorStop(.79,'#1d224720');occ.addColorStop(1,'#22223e73');
    ctx.fillStyle=occ;ctx.fill();
    if(bond.selected) {ctx.strokeStyle=purple;ctx.lineWidth=2;ctx.stroke();}
  }
  ctx.restore();
}
function lonePair(ctx, a, center, scale) {
  if(!center)return;
  const dx=a.x-center.x,dy=a.y-center.y,d=Math.hypot(dx,dy);
  const angle=Math.atan2(dy,dx);
  ctx.save();ctx.translate(center.x,center.y);ctx.rotate(angle);
  const r=Math.min(a.r,.27*scale);
  const grad=ctx.createLinearGradient(0,-r,0,r);
  grad.addColorStop(0,'#9674ff39');grad.addColorStop(.4,'#936dff0f');grad.addColorStop(1,'#6a46e651');
  ctx.fillStyle=grad;ctx.strokeStyle='#8465ec90';ctx.lineWidth=1.2;
  const start=Math.min(center.r*.62,d*.56);
  ctx.beginPath();ctx.moveTo(start,0);
  ctx.bezierCurveTo(.51*d,-.1*r,.60*d,-r,d,-r);
  ctx.arc(d,0,r,-Math.PI/2,Math.PI/2);
  ctx.bezierCurveTo(.60*d,r,.51*d,.1*r,start,0);ctx.closePath();ctx.fill();ctx.stroke();
  const e=Math.max(2,r*.29);
  for(const s of [-1,1])ctx.drawImage(material('LP',2*e),d-e,s*r*.41-e,2*e,2*e);
  ctx.restore();
}
function socket(ctx,a) {
  const r=clamp(a.r,15,27);
  circle(ctx,a.x,a.y,r);
  ctx.fillStyle=a.hover?'#6747ee':'#fffffff2';ctx.fill();
  ctx.save();ctx.strokeStyle=a.hover?'#4524cf':'#8265e8';ctx.lineWidth=2;ctx.setLineDash([4,3]);ctx.stroke();ctx.restore();
  ctx.fillStyle=a.hover?'white':'#6044da';ctx.font=font(16,750);ctx.textBaseline='middle';ctx.textAlign='center';
  ctx.fillText(a.label || '+',a.x,a.y+1);
}
function arrow(ctx, start,end,main=false) {
  const dx=end.x-start.x,dy=end.y-start.y,L=Math.hypot(dx,dy);
  if(L<10)return;
  ctx.save();ctx.translate(start.x,start.y);ctx.rotate(Math.atan2(dy,dx));
  ctx.lineCap='round';ctx.lineJoin='round';
  ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(L,0);ctx.lineTo(L-8,-5);ctx.moveTo(L,0);ctx.lineTo(L-8,5);
  if(!main){ctx.moveTo(5,-5);ctx.lineTo(5,5);}
  ctx.strokeStyle='#fff';ctx.lineWidth=main?8:6;ctx.stroke();
  ctx.strokeStyle=main?'#5c35d4':'#047e90';ctx.lineWidth=main?4:2.7;ctx.stroke();
  ctx.restore();
}
export function measure(model, basis, positions) {
  if(!model.angle)return null;
  const [a,c,b]=model.angle.map(id=>model.atoms.find(p=>p.id===id));
  if(!a||!b||!c)return null;
  const u=transform(basis,sub(a.p,c.p)),v=transform(basis,sub(b.p,c.p));
  const screen=model.angle.map(id=>positions?.find(p=>p.id===id));
  // The practice gauge measures the actual projection, including perspective.
  const xy=(p,q)=>[p.x-q.x,p.y-q.y];
  const x=screen.every(Boolean)?xy(screen[0],screen[1]):u.slice(0,2);
  const y=screen.every(Boolean)?xy(screen[2],screen[1]):v.slice(0,2);
  return {trueAngle:degrees(u,v), projection:Math.min(Math.hypot(...x),Math.hypot(...y))<.001?null:degrees(x,y)};
}
// Project an arc lying in the actual bond plane. Its label always gives the
// spatial angle. The separate gauge in practice reads the flat projection.
function angleArc(ctx,scene,map,scale,place) {
  if(!scene.angle)return;
  const [a,c,b]=scene.angle.map(id=>map.get(id));
  if(!a||!c||!b)return;
  const u=unit(sub(a.p,c.p)),v=unit(sub(b.p,c.p));
  const length=Math.min(Math.hypot(...sub(a.p,c.p)),Math.hypot(...sub(b.p,c.p)))*scale;
  const r=length*.63;
  const theta=degrees(u,v), t=theta*Math.PI/180;
  if(r<9||t<.03)return;
  const perp=theta>179.9 ? unit(cross(u,[0,0, u[0]>0?-1:1])) : unit(sub(v,mul(u,dot(u,v))));
  const point=(k,dist=r)=>place({p:c.p.map((v,j)=>v+(dist/scale)*(Math.cos(k)*u[j]+Math.sin(k)*perp[j]))});
  const mid=point(t/2), size=clamp(scale*.108,12,scene.big?23:18);
  let label=point(t/2,r+size*1.52);
  const obstacles=[...map.values()].filter(a=>!a.kind);
  const rect=ctx.canvas.getBoundingClientRect();
  const width=rect.width||ctx.canvas.width, height=rect.height||ctx.canvas.height;
  const gap=(p,margin=0)=>obstacles.reduce((nearest,item)=>{
    const dx=Math.max(Math.abs(item.x-p.x)-margin,0),dy=item.y-p.y;
    const avoid=scene.space?Math.min(item.r*.65,32):item.r;
    return Math.min(nearest,Math.hypot(dx,dy)-avoid);
  },Infinity);
  const spaceAt=p=>Math.min(gap(p,size*1.4)-size*1.05,p.x-size*2.2,width-p.x-size*2.2,p.y-1.5*size,height*.94-p.y-size);
  ctx.save();ctx.lineWidth=clamp(r*.016,1.7,2.6);ctx.strokeStyle='#7755e8';ctx.lineCap='round';
  ctx.beginPath();
  let drawing=false;
  for(let i=0;i<=80;i++) {
    const p=point(t*i/80);
    if(gap(p)<-2){drawing=false;continue;}
    if(drawing)ctx.lineTo(p.x,p.y);else ctx.moveTo(p.x,p.y);drawing=true;
  }
  ctx.stroke();ctx.fillStyle='#7755e8';
  for(const p of [point(0),point(t)])if(gap(p)>=-2){circle(ctx,p.x,p.y,ctx.lineWidth*1.56);ctx.fill();}
  if(spaceAt(label)<0) {
    // Prefer the nearest unobstructed label placement on a series of rings.
    let best=-Infinity;
    for(let ring=1;ring<=9;ring++){
      for(let j=0;j<20;j++){
        const t=j*tau/20;
        const candidate={x:mid.x+size*ring*Math.cos(t),y:mid.y+size*ring*Math.sin(t)};
        const space=spaceAt(candidate);
        const score=Math.min(12,space)-ring*3;
        if(score>best){best=score;label=candidate;}
      }
      if(best>5-ring*3)break;
    }
  }
  if(Math.hypot(label.x-mid.x,label.y-mid.y)>size*2.9&&gap(mid)>=-3){
    ctx.lineWidth=1.3;ctx.setLineDash([3,4]);line(ctx,mid,label);ctx.setLineDash([]);
  }
  pill(ctx,label.x,label.y,degreeText(theta),size,'#5e42cf','#ffffffed');ctx.restore();

}

export function drawScene(canvas, scene, camera={}, thumb=false, output=null) {
  const ctx=canvas.getContext('2d');
  const w=thumb?canvas.width:output?.width??canvas.clientWidth,h=thumb?canvas.height:output?.height??canvas.clientHeight;
  if(!w||!h)return [];
  const dpr=thumb?1:output?.dpr??clamp(window.devicePixelRatio||1,1,2.5);
  if(!thumb) {
    const cw=Math.round(w*dpr),ch=Math.round(h*dpr);
    if(cw!==canvas.width)canvas.width=cw;
    if(ch!==canvas.height)canvas.height=ch;
  }
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
  const standard=turn(identity(),...(scene.pose||[0,0,0]));
  const basis=camera.basis||standard;
  if(!thumb&&!scene.preview)floorGrid(ctx,w,h);
  if(scene.atomic)return drawAtomic(ctx,scene.atomic,camera,basis,w,h,dpr,thumb);
  const box=camera.box||initialFit(scene,standard);
  const center=transform(basis,box.center);
  const lens=depthOn()?box.lens*(thumb?.66:1):0;
  const width=thumb?w*.9:w*(scene.fillX||.69);
  const height=thumb?h*.88:h*(scene.fillY||.63);
  const wide=w>580;
  const projected=coords(scene.atoms,basis);
  const limitItems=scene.fitItems?coords(scene.fitItems,basis):projected;
  const perspectiveBox=bounds(limitItems.map(a=>{
    const [x,y,z]=sub(a.p,center),f=perspective(z,lens);
    return {p:[x*f,y*f,z],r:(a.r??.35)*f};
  }));
  // Account for an enlarged foreground without moving the rotation pivot.
  const fixed=scene.lockFit&&!scene.pathBounds&&camera.framing;
  const adjust=fixed?fixed.adjust:perspectiveBox.center;
  let fit=Math.min(width/(thumb?perspectiveBox.width:box.width),height/(thumb?perspectiveBox.height:box.height),thumb?Infinity:(scene.maxScale||330));
  // A long molecule can turn from landscape to portrait. Limit its default
  // scale only when an atom approaches the edge. Explicit zoom still wins.
  const small=!scene.preview&&!thumb&&canvas.id==='model'&&(w<605||camera.stacked);
  const top=small?Math.min(h*.36,(camera.heading||69)+7):0;
  const bottom=small?Math.min(h*.235,scene.footRoom||42):0;
  const cy=small?(top+h-bottom)/2:h*(thumb?.47:scene.centerY||.52);
  if(scene.preview&&!thumb){
    // The small preview has its own title and footer outside the canvas.
    // Refit continuously when the long axis turns upright.
    fit=Math.min(width/perspectiveBox.width,height/perspectiveBox.height,scene.maxScale||260);
  }else if(!thumb&&(!scene.lockFit||small||scene.pathBounds)){
    const dy=scene.centerY||.52;
    const limitY=small?(h-bottom-top)*.479:Math.min(.895-dy,dy-(h<440?.20:.14))*h;
    const limitX=camera.compact?w*.46:w*.5-(wide?65:w<450?55:59);
    fit=Math.min(fit,2*limitY/perspectiveBox.height,2*limitX/perspectiveBox.width);
  }
  if(fixed)fit=fixed.fit;
  else camera.framing={adjust,fit};
  const scale=Math.max(.01,fit)*(camera.zoom||1);
  const ox=w*.5+(thumb?0:(camera.x||0)+(scene.preview?0:wide?12:small&&w<365?10:0)), oy=cy+(camera.y||0);
  const originX=ox-adjust[0]*scale,originY=oy+adjust[1]*scale;
  const place=a=>{
    const depth=a.p[2]-center[2],factor=perspective(depth,lens),local=scale*factor;
    return {...a,x:originX+(a.p[0]-center[0])*local,y:originY-(a.p[1]-center[1])*local,z:depth*scale,
      r:(a.r??.35)*local,factor,hover:a.id===camera.hover};
  };
  const atoms=projected.map(place);
  const byId=new Map(atoms.map(a=>[a.id,a]));
  const bodies=atoms.filter(a=>!a.kind);
  if(!scene.noShadow)shadows(ctx,bodies,w,h,thumb);
  const bonds=scene.bonds||[],pairs=atoms.filter(a=>a.kind==='pair').sort((a,b)=>a.z-b.z);
  for(const b of bonds){
    const a1=byId.get(b.a),a2=byId.get(b.b);
    if(!a1||!a2)continue;
    a2.outward=Math.atan2(a2.y-a1.y,a2.x-a1.x);
    if(scene.preview)a1.outward=Math.atan2(a1.y-a2.y,a1.x-a2.x);
    if(thumb||b.ghost||b.order===0)rod(ctx,a1,a2,b,scale*(a1.factor+a2.factor)*.5,thumb);
  }
  const front=a=>a.z>(byId.get(a.center)?.z??0);
  for(const a of pairs)if(!front(a))lonePair(ctx,a,byId.get(a.center),scale);
  bodies.sort((a,b)=>a.z-b.z);
  if(thumb){
    for(const {x,y,r,el} of bodies)ctx.drawImage(material(el,2*r),x-r,y-r,2*r,2*r);
  }else{
    for(const {id,x,y,r,selected} of bodies)if(selected||(scene.preview&&camera.trace?.includes(id))){
      circle(ctx,x,y,r+5);
      ctx.strokeStyle='#fff';ctx.lineWidth=6;ctx.stroke();ctx.strokeStyle=purple;ctx.lineWidth=3;ctx.stroke();
    }
    paintSurface(ctx,bodies,bonds,scene.space,scale,w,h,dpr,camera.moving);
  }
  for(const a of pairs)if(front(a))lonePair(ctx,a,byId.get(a.center),scale);
  if(thumb)return atoms;
  for(const a of bodies)if(a.visible)annotate(ctx,{...a,...a.visible},scene);
  if(scene.angle)angleArc(ctx,scene,byId,scale,place);
  for(const a of atoms.filter(a=>a.kind==='socket')) socket(ctx,a);
  for(const mark of scene.arrows||[]) {
    const a=byId.get(mark.a),b=byId.get(mark.b);
    if(!a||!b)continue;
    const direction=unit([b.x-a.x,b.y-a.y,0]);
    const shift=clamp(scale*.145,10,30);
    const point=k=>({x:a.x+(b.x-a.x)*k-direction[1]*shift,y:a.y+(b.y-a.y)*k+direction[0]*shift});
    const length=.3*Math.min(1,Math.abs(mark.pull));
    const sign=Math.sign(mark.pull);
    if(sign)arrow(ctx,point(.54-sign*length),point(.54+sign*length));
  }
  if(scene.net){
    const c=byId.get(scene.net.id),end=place({p:transform(basis,scene.net.p)});
    if(c){
      const u=unit([end.x-c.x,end.y-c.y,0]);
      arrow(ctx,{x:c.x+u[0]*c.r*.46,y:c.y+u[1]*c.r*.46},end,true);
    }
  }
  for(const a of atoms) {
    if(a.badge){
      const point=a.visible||a;
      const size=clamp(point.r*.36,10.5,14);
      const side=a.kind==='pair'&&a.x<ox?-1:1;
      pill(ctx,clamp(point.x+side*point.r*.72,17,w-17),clamp(point.y-point.r*.77,16,h-16),a.badge,size);
    }
  }
  if(scene.electron) {
    const {a,b,t,count}=scene.electron,first=byId.get(a),last=byId.get(b);
    if(first&&last)for(let i=0;i<count;i++) {
      const x=first.x+(last.x-first.x)*t,y=first.y+(last.y-first.y)*t-Math.sin(t*Math.PI)*(54+i*35);
      pill(ctx,x,y,'e⁻',15,'white',purple);
    }
  }
  if(scene.guide && !bodies.length) {
    ctx.save();
    const r=clamp(h*.10,25,64);
    ctx.setLineDash([7,5]);ctx.strokeStyle='#ada4ea';ctx.lineWidth=2;
    circle(ctx,ox,oy-r*.6,r);ctx.stroke();ctx.fillStyle='#ffffff72';ctx.fill();ctx.setLineDash([]);
    ctx.fillStyle='#735bd2';ctx.font=font(36,450);ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('+',ox,oy-r*.6);
    ctx.fillStyle='#626d89';ctx.font=font(w<500?14:16,600);ctx.fillText(scene.guide,ox,oy+r*.4+31,w-50);ctx.restore();
  }
  camera.scale=scale;
  return atoms;
}

export class Viewer {
  constructor(canvas,callbacks) {
    this.canvas=canvas;
    this.callbacks=callbacks;
    this.camera={basis:identity(),zoom:1,x:0,y:0};
    this.scene={atoms:[]};
    this.pointers=new Map();
    this.tool='rotate';
    this.animation=0;
    this.revealFrame=0;
    this.reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
    this.reducedMotion.addEventListener('change',()=>this.endReveal(true));
    const title=document.getElementById('model-title'),tools=document.getElementById('display-tools');
    const observer=new ResizeObserver(()=>{
      // On a narrow portrait stage the single row sits below the title.
      const titleBottom=title.offsetTop+title.offsetHeight;
      this.stacked=tools.offsetTop>=titleBottom&&tools.offsetHeight>0;
      this.heading=Math.max(titleBottom,tools.offsetTop+tools.offsetHeight);
      this.draw();
    });
    for(const node of [canvas,title,tools])observer.observe(node);
    for(const type of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture']){
      canvas.addEventListener(type,e=>this.pointer(e));
    }
    canvas.addEventListener('wheel',e=>{
      e.preventDefault();this.zoom(Math.exp(-.0014*clamp(e.deltaY,-270,270)));
    },{passive:false});
    canvas.addEventListener('contextmenu',e=>{if(this.scene.atomic)e.preventDefault();});
    canvas.addEventListener('dblclick',e=>{if(!this.hit(e.clientX,e.clientY))this.fit();});
    // A programmatic canvas focus after a pointer press can match
    // :focus-visible too. Keep keyboard controls without framing the scene.
    canvas.addEventListener('blur',()=>canvas.removeAttribute('data-pointer'));
    canvas.addEventListener('keydown',e=>{
      canvas.removeAttribute('data-pointer');
      const keys={ArrowLeft:[-32,0],ArrowRight:[32,0],ArrowUp:[0,-32],ArrowDown:[0,32]};
      if(keys[e.key])this.drag(...keys[e.key],e.shiftKey?'pan':this.tool);
      else if(e.key==='+'||e.key==='=')this.zoom(1.18);
      else if(e.key==='-')this.zoom(1/1.18);
      else if(e.key==='0'||e.key==='Home')this.fit();
      else return;
      e.preventDefault();
    });
    document.fonts.ready.then(()=>this.draw());
  }
  set(scene,reset=false) {
    this.endReveal(true);
    const newBond=scene.assembly&&this.scene.atoms.length<2&&scene.atoms.length>=2;
    const newCloud=scene.atomic?.geometry&&!this.scene.atomic?.geometry;
    if(scene.space)scene=toSurface(scene);
    const changed=this.scene.pose!==scene.pose && this.scene.pose?.some((a,i)=>a!==scene.pose?.[i]);
    this.scene=scene;
    if(reset||(scene.assembly&&changed&&this.camera.home&&!scene.lockFit))this.fit();
    else {
      if(!scene.lockFit)this.camera.box=initialFit(scene,turn(identity(),...(scene.pose||[0,0,0])));
      this.draw();
    }
    const ready=!scene.atomic||scene.atomic.model==='bohr'||scene.atomic.geometry;
    if((reset&&ready)||(this.camera.home&&(newBond||newCloud)))this.reveal();
  }
  // A single gentle change in viewpoint helps the eye resolve depth on a
  // flat screen. It leaves the chosen view intact and never moves a target
  // while someone is measuring, selecting, dragging, or playing a reaction.
  reveal(){
    const {atomic,atoms}=this.scene;
    if(!depthOn()||this.reducedMotion.matches||document.hidden||this.animation||
       this.pointers.size||this.scene.guided||this.scene.stableFit||atomic?.section||
       (atomic?!atomic.atom.protons:atoms.length<2))return;
    this.endReveal(true);
    const home=this.resting=this.camera.basis;
    const direction=home[0][2]>0?-1:1;
    const start=performance.now();
    const sweep=now=>{
      const t=clamp((now-start)/1600,0,1);
      if(t===1||document.hidden){this.endReveal(true);return;}
      const arc=Math.sin(Math.PI*t)**2;
      this.camera.basis=turn(home,-.083*arc*Math.cos(Math.PI*t),direction*.31*arc);
      this.draw();this.revealFrame=requestAnimationFrame(sweep);
    };
    this.revealFrame=requestAnimationFrame(sweep);
  }
  endReveal(restore=false){
    if(!this.revealFrame)return;
    cancelAnimationFrame(this.revealFrame);this.revealFrame=0;
    if(restore)this.camera.basis=this.resting;
    this.draw();
  }
  fit(view='home',direction) {
    this.endReveal();
    const basis=turn(identity(),...(this.scene.pose||[0,0,0]));
    const options={home:basis,front:identity(),back:turn(identity(),0,Math.PI),side:turn(identity(),0,Math.PI/2),top:turn(identity(),Math.PI/2,0),oblique:turn(identity(),.39,.59,-.06)};
    const pose=direction ? lookAt(direction) : options[view]||basis;
    this.camera={basis:pose,box:initialFit(this.scene,pose),home:view==='home'&&!direction,
      preset:direction?null:{view,basis:pose},zoom:1,x:0,y:0};
    this.draw();
  }
  draw() {
    this.camera.heading=this.heading;
    this.camera.stacked=this.stacked;
    this.camera.moving=!!(this.revealFrame||this.animation||this.pointers.size);
    this.positions=drawScene(this.canvas,this.scene,this.camera);
    this.callbacks.frame?.(this.camera);
  }
  hit(x,y,margin=5) {
    const box=this.canvas.getBoundingClientRect();
    const candidates=(this.positions||[]).filter(a=>!a.inert).map(a=>({
      ...a,dist:Math.hypot(x-box.left-a.x,y-box.top-a.y)
    })).filter(a=>a.dist<=(a.kind==='socket'?clamp(a.r,15,27):Math.max(a.r,10))+margin);
    return candidates.sort((a,b)=>Number(b.kind==='socket')-Number(a.kind==='socket')||(this.scene.atomic?b.z-a.z:hitDepth(b)-hitDepth(a))||a.dist-b.dist)[0];
  }
  zoom(factor) {
    this.endReveal();
    this.camera.home=false;
    this.camera.zoom=clamp(this.camera.zoom*factor,.28,3.5); this.draw();
  }
  drag(dx,dy,tool=this.tool) {
    this.endReveal();
    this.camera.home=false;
    if(tool==='pan'){
      const c=this.camera;
      c.x=clamp(c.x+dx,-this.canvas.clientWidth*.55,this.canvas.clientWidth*.55);
      c.y=clamp(c.y+dy,-this.canvas.clientHeight*.55,this.canvas.clientHeight*.55);
    }else this.camera.basis=turn(this.camera.basis,-dy*.009,dx*.009);
    this.draw();
  }
  spin(on) {
    const wasMoving=!!this.animation;
    cancelAnimationFrame(this.animation);this.animation=0;
    if(!on){if(wasMoving)this.draw();return;}
    this.endReveal();
    this.camera.home=false;
    let then=performance.now();
    const rotate=now=>{
      this.camera.basis=turn(this.camera.basis,0,.00049*clamp(now-then,0,50));then=now;
      this.draw();this.animation=requestAnimationFrame(rotate);
    };
    this.animation=requestAnimationFrame(rotate);
  }
  pointer(e) {
    const x=e.clientX,y=e.clientY,id=e.pointerId;
    const prev=this.pointers.get(id);
    if(e.type==='pointerdown') {
      const rightPan=e.button===2&&!!this.scene.atomic;
      if(e.button!==0&&!rightPan)return;
      this.endReveal();
      this.canvas.setPointerCapture(id);
      const hit=this.hit(x,y);
      this.pointers.set(id,{x,y,firstX:x,firstY:y,hit,drag:false,rightPan});
      if(this.pointers.size>1) {
        for(const p of this.pointers.values())p.multiple=true;
        this.callbacks.cancel?.();
      }
      this.canvas.setAttribute('data-pointer','');
      this.canvas.focus({preventScroll:true});
      return;
    }
    if(!prev) {
      if(e.type==='pointermove') {
        const a=this.hit(x,y);
        this.canvas.style.cursor=a?'pointer':this.tool==='pan'?'move':'grab';
        if(this.camera.hover!==a?.id){this.camera.hover=a?.id;if(a?.kind==='socket'||this.positions?.some(b=>b.kind==='socket'))this.draw();}
        this.canvas.title=a?.title||'';
      }
      return;
    }
    if(e.type==='pointermove') {
      const dx=x-prev.x,dy=y-prev.y;
      if(this.pointers.size===2) {
        const other=[...this.pointers.values()].find(p=>p!==prev);
        const old=Math.hypot(other.x-prev.x,other.y-prev.y);
        if(old>3)this.zoom(Math.hypot(other.x-x,other.y-y)/old);
        this.drag(dx/2,dy/2,'pan');
      } else if(!prev.multiple) {
        if(Math.hypot(x-prev.firstX,y-prev.firstY)>5)prev.drag=true;
        if(prev.drag){
          if(!e.shiftKey&&this.tool!=='pan'&&this.callbacks.move?.(prev.hit,x,y,dx,dy))prev.moving=true;
          else this.drag(dx,dy,e.shiftKey||prev.rightPan?'pan':this.tool);
          this.canvas.style.cursor='grabbing';
        }
      }
      Object.assign(prev,{x,y});return;
    }
    this.pointers.delete(id);
    if(!this.pointers.size&&this.camera.moving&&prev.drag)this.draw();
    if(e.type!=='pointerup'||prev.multiple){this.callbacks.cancel?.();return;}
    if(prev.moving)this.callbacks.drop?.(prev.hit,x,y);
    else if(!prev.drag&&!prev.rightPan)this.callbacks.pick?.(prev.hit);
    this.canvas.style.cursor=this.tool==='pan'?'move':'grab';
  }
}
