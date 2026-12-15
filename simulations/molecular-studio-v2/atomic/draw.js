import {clamp,depthOn,material,perspective,transform} from '../optics.js';
import {electronCount,shellCounts} from './atom-model.js';
import {drawCloud} from './cloud.js';
import {shadows} from '../stage.js';

const TAU=Math.PI*2;
const seeds=[];
for(let a=-7;a<=7;a++)for(let b=-7;b<=7;b++)for(let c=-7;c<=7;c++)if((a+b+c)%2===0)seeds.push([a,b,c]);
seeds.sort((a,b)=>a.reduce((s,x)=>s+x*x,0)-b.reduce((s,x)=>s+x*x,0)||Math.sin(a[0]*17+a[1]*7+a[2]*13)-Math.sin(b[0]*17+b[1]*7+b[2]*13));
function nucleus(p,n,radius){
  const total=p+n;if(!total)return [];
  const base=seeds.slice(0,total),mean=[0,1,2].map(i=>base.reduce((sum,a)=>sum+a[i],0)/total);
  const positions=base.map(a=>a.map((x,i)=>x-mean[i]));
  const max=Math.max(...positions.map(pos=>Math.hypot(...pos)))+.73,scale=radius/max;
  return positions.map(([x,y,z],i)=>{
    // A rotated close-packed lattice gives distinct contacts through a full turn.
    const u=.375*x+.927*y,v=-.927*x+.375*y;
    const isProton=Math.round((i+1)*p/total)>Math.round(i*p/total);
    return {x:u*scale,y:(.85*v-.526*z)*scale,z:(.526*v+.85*z)*scale,r:.73*scale,kind:isProton?'protons':'neutrons'};
  });
}

function halo(ctx,x,y,rx,ry,color){
  ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);
  const gradient=ctx.createRadialGradient(0,0,0,0,0,1);
  gradient.addColorStop(0,color);gradient.addColorStop(1,color.slice(0,7)+'00');
  ctx.fillStyle=gradient;ctx.fillRect(-1,-1,2,2);ctx.restore();
}

function tag(ctx,x,y,text,active=false,size=12){
  ctx.save();
  ctx.font='700 '+size+'px "DM Sans",sans-serif';
  ctx.textBaseline='middle';ctx.textAlign='center';
  const w=ctx.measureText(text).width+17,h=size+11;
  ctx.fillStyle=active?'#6341e8':'#ffffffed';
  ctx.shadowColor='#292f671f';ctx.shadowBlur=7;ctx.shadowOffsetY=2;
  ctx.beginPath();ctx.roundRect(x-w/2,y-h/2,w,h,9);ctx.fill();ctx.shadowColor='transparent';
  ctx.fillStyle=active?'white':'#4b5282';ctx.fillText(text,x,y+.25);ctx.restore();
}

function particle(ctx,p,thumb){
  const {x,y,r,kind}=p,electron=kind==='electrons';
  if(electron)halo(ctx,x,y,r*2.05,r*2.05,'#6942ee48');
  else if(!thumb&&r>=5)halo(ctx,x+1.5,y+2,r*1.32,r*1.32,'#141b4982');
  ctx.drawImage(material(kind,r*(thumb?2:4)),x-r,y-r,r*2,r*2);
  if(p.factor<1||(!electron&&p.z<0)){
    ctx.save();ctx.beginPath();ctx.arc(x,y,r,0,TAU);
    ctx.globalAlpha=electron?(1-p.factor)*1.18:clamp(-p.z/r*.06,0,.28);
    ctx.fillStyle=electron?'#d8dcff':'#0b1544';ctx.fill();ctx.restore();
  }
  if(r>6&&(kind==='protons'||electron)&&!thumb){
    ctx.save();
    const s=Math.min(r*.39,13);
    ctx.lineCap='round';ctx.strokeStyle='#fffffffa';ctx.lineWidth=clamp(r*.145,1.55,4.6);
    ctx.beginPath();ctx.moveTo(x-s,y+.5);ctx.lineTo(x+s,y+.5);
    if(!electron){ctx.moveTo(x,y-s+.5);ctx.lineTo(x,y+s+.5);}
    ctx.stroke();ctx.restore();
  }
}
function ring(ctx,r,front,active,thumb,photo){
  const {points,count}=r;
  ctx.save();ctx.lineCap='round';
  const near=depthOn()&&!thumb;
  const width=thumb?1:active?3.75:front?(near?3.15:2.15):1.5;
  let stroke=front?'#8977e9':'#ada6e3';
  if(near){
    // Depth varies continuously around a tilted shell. Fade the far arc
    // towards the light and give the foreground arc a stronger edge.
    let close=points[0],far=points[0];
    for(const p of points){
      if(p.z>close.z)close=p;
      if(p.z<far.z)far=p;
    }
    if(Math.hypot(close.x-far.x,close.y-far.y)>2&&close.factor-far.factor>.065){
      stroke=ctx.createLinearGradient(far.x,far.y,close.x,close.y);
      stroke.addColorStop(0,'#aaa7df');stroke.addColorStop(.43,'#9689df');
      stroke.addColorStop(1,'#6349dc');
    }
  }
  if(!count)ctx.setLineDash([4,6]);
  ctx.beginPath();let drawing=false;
  for(let i=1;i<points.length;i++){
    const p=points[i],q=points[i-1];
    if((p.z+q.z>=0)!==front){drawing=false;continue;}
    if(!drawing)ctx.moveTo(q.x,q.y);
    ctx.lineTo(p.x,p.y);drawing=true;
  }
  ctx.lineWidth=width+(thumb?0:2.1);
  ctx.strokeStyle=photo?'#1f185f94':front?'#ffffffb0':'#ffffff82';ctx.stroke();
  ctx.lineWidth=width;
  ctx.strokeStyle=active?(photo?'#ffbe72':'#4d23dc'):photo?(front?'#eeeaff':'#c6ccffe0'):stroke;
  if(!thumb&&front){ctx.shadowColor='#5641cb45';ctx.shadowBlur=4;ctx.shadowOffsetY=1.4;}
  ctx.stroke();
  if(near&&front&&count){
    ctx.shadowColor='transparent';ctx.translate(0,-.73);ctx.lineWidth=.85;
    ctx.strokeStyle='#ffffff8f';ctx.stroke();
  }
  ctx.restore();
}
function shellLabels(ctx,rings,particles,chosen,w,h,origin){
  // Put the principal number on the longest free arc. Avoid hiding an
  // electron, the nucleus or another shell label as the model turns.
  const blocked=[...particles,{...origin,r:54}];
  for(const r of rings){
    if(rings.length>4&&r!==rings.at(-1)&&chosen!==r.n)continue;
    let best=0,position;
    for(let i=0;i<r.points.length;i+=4){
      const p=r.points[i];
      if(p.x<79||p.x>w-34||p.y<60||p.y>h-46)continue;
      const gap=Math.min(...blocked.map(a=>Math.hypot((p.x-a.x)*.71,p.y-a.y)-a.r));
      const score=Math.min(27,gap)-13+((r.n%2?1:-1)*(p.x-origin.x)-(p.y-origin.y))*.018;
      if(score>best){position=p;best=score;}
    }
    if(position){
      tag(ctx,position.x,position.y,'n = '+r.n,chosen===r.n);
      blocked.push({...position,r:25});
    }
  }
}

function scaleMarker(ctx,atom,scale,radius,x,y,photo){
  const single=atom.protons>0&&electronCount(atom)===1;
  const physical=62*radius/(scale*(single?atom.protons:1));
  const decade=10**Math.floor(Math.log10(physical));
  const step=[1,2,5,10].reduce((best,n)=>Math.abs(n*decade-physical)<Math.abs(best*decade-physical)?n:best,1)*decade;
  const width=62*step/physical;
  ctx.save();
  ctx.textAlign='left';ctx.font='650 12px "DM Sans",sans-serif';
  ctx.fillStyle=ctx.strokeStyle=photo?'#fff':'#474f7a';ctx.lineWidth=1.5;
  if(photo){ctx.shadowColor='#14152f';ctx.shadowBlur=4;}
  ctx.beginPath();ctx.moveTo(x,y-5);ctx.lineTo(x,y);ctx.lineTo(x+width,y);ctx.lineTo(x+width,y-5);ctx.stroke();
  ctx.fillText(+step.toPrecision(2)+' a₀'+(single?'':' · H reference'),x,y-10);ctx.restore();
}

// Sample the lower silhouette of the rotating isosurface. The cast
// shadow follows both lobes and the clipped surface in section view.
function cloudShadow(ctx,geometry,project,origin,scale,section,w,h){
  const {xyz,radius}=geometry,columns=Array(14).fill(null);
  const jump=Math.max(1,Math.floor(xyz.length/6000))*3;
  for(let j=0;j<xyz.length;j+=jump){
    if(section&&xyz[j+1]<0)continue;
    const p=project(xyz[j]/radius,xyz[j+1]/radius,xyz[j+2]/radius);
    const i=clamp(Math.floor((p.x-origin.x)*6/scale)+7,0,13);
    if(!columns[i]||columns[i].y<p.y)columns[i]=p;
  }
  const proxies=[];
  for(const [i,p] of columns.entries())if(p){
    const r=scale*.137*p.factor;
    proxies.push({x:origin.x+(i-6.5)*scale/6,y:p.y-r,r,factor:p.factor});
  }
  if(proxies.length)shadows(ctx,proxies,w,h);
}

export function drawAtomic(ctx,scene,camera,basis,w,h,dpr,thumb){
  const {atom,model,geometry,axes,section,target,shownLevel}=scene;
  const cloud=model==='cloud',deep=depthOn(),visor=scene.immersed&&!thumb;
  const lens=deep?(cloud?.377:.425):0,photo=visor&&document.body.classList.contains('has-backdrop');
  const compact=w<550&&!thumb,heading=camera.heading||62;
  const panelSpace=visor&&!scene.focusView&&w>950?Math.min(.273*w,322):0;
  const side=visor?Math.max(w*.39,w-2*panelSpace):w-(compact?78:90);
  const stacked=!visor&&!thumb&&camera.stacked;
  const top=stacked?Math.min(h*.36,heading+8):0;
  const height=stacked?h-top-42:h-(visor?122:Math.min(heading,85));
  const available=thumb?Math.min(w*.39,h*.437):Math.min(side*.445,height*(cloud?.402:.445));
  const scale=Math.max(20,available)*(camera.zoom||1)*(deep&&!cloud?.952:1);
  const origin={x:w*.5+(visor||thumb?0:compact?20:10)+(camera.x||0),
    y:(stacked?top+height*.5:h*(thumb?.48:visor?.51:.523)+(compact?9:0))+(camera.y||0)};
  const project=(x,y,z)=>{
    const [u,v,t]=transform(basis,[x,y,z]),factor=perspective(t,lens);
    return {x:origin.x+u*scale*factor,y:origin.y-v*scale*factor,z:t*scale,factor};
  };
  const rings=[],particles=[],counts=shellCounts(atom);
  const max=Math.max(shownLevel||1,target||0,...counts.map((n,i)=>n?i+1:0));
  const radius=n=>.25+.75*n/max;
  const nucleusR=Math.min(radius(1)*.63,.235+.047*Math.cbrt(atom.protons+atom.neutrons));
  const chosen=camera.shellHover||target;
  const body=nucleus(atom.protons,atom.neutrons,nucleusR);
  camera.scale=scale;camera.atomic={origin,rings,nucleusR,scale};
  ctx.save();
  if(cloud){
    if(geometry){
      if(deep&&geometry.kind==='surface'&&!thumb)cloudShadow(ctx,geometry,project,origin,scale,section,w,h);
      else halo(ctx,origin.x,origin.y+scale*.92,scale*.86,scale*.109,'#453aa22c');
      drawCloud(ctx,geometry,origin,basis,scale,dpr,lens,section);
      if(geometry.kind==='points'&&atom.protons){
        ctx.beginPath();ctx.arc(origin.x,origin.y,3.2,0,TAU);
        ctx.fillStyle='#ffec91';ctx.strokeStyle='#474379';ctx.lineWidth=1;ctx.fill();ctx.stroke();
      }
      if(axes&&!thumb)scaleMarker(ctx,atom,scale,geometry.radius,visor?w*.5-40:11,visor?h-91:h-(w<630?68:17),photo);
    }else if(scene.message){
      tag(ctx,origin.x,origin.y,scene.message,false,w<460?12:14);
    }
  }else{
    if(atom.protons){
      for(let n=1;n<=max;n++){
        const count=counts[n-1],r=radius(n),points=[];
        const onShell=t=>project(r*Math.cos(t),r*Math.sin(t),0);
        const total=thumb?64:176;
        for(let j=0;j<=total;j++)points.push(onShell(TAU*j/total));
        rings.push({n,points,count});
        const eSize=clamp(.087-(max-1)*.0074-Math.max(0,count-8)*.00095,.016,.084);
        for(let j=0;j<count;j++){
          const p=onShell(TAU*j/count+(n-1)*.83+.28);
          particles.push({...p,id:'electron-'+n+'-'+j,n,kind:'electrons',title:'Electron · n = '+n,
            r:Math.max(thumb?1.6:2.2,eSize*p.factor*scale)});
        }
      }
    }
    for(const [i,s] of body.entries()){
      const p=project(s.x,s.y,s.z);
      particles.push({...p,id:'core-'+i,kind:s.kind,title:s.kind==='protons'?'Proton · +1':'Neutron · 0',r:s.r*p.factor*scale});
    }
    if(particles.length){
      if(deep&&!thumb){
        // The core casts one soft shadow. The nearest few electrons leave
        // individual footprints at the projected level of the outer shell.
        const electrons=particles.filter(p=>p.kind==='electrons');
        const rim=rings.at(-1)?.points;
        const ground=rim?.reduce((a,p)=>p.y>a.y?p:a);
        const footprint=[{...origin,r:nucleusR*scale,factor:1}];
        if(ground)footprint.push({...ground,r:.025*scale,guide:true});
        footprint.push(...electrons.sort((a,b)=>b.y-a.y).slice(0,7));
        shadows(ctx,footprint,w,h);
      }else{
        const floor=Math.max(...particles.map(p=>p.y+p.r),...rings.map(r=>Math.max(...r.points.map(p=>p.y))))+scale*.1;
        halo(ctx,origin.x,floor,scale*.92,scale*.117,photo?'#0c123c80':'#49349137');
      }
      halo(ctx,origin.x,origin.y,scale*nucleusR*1.35,scale*nucleusR*1.35,'#6e66c92a');
    }
    particles.sort((a,b)=>a.z-b.z);
    for(const r of rings)ring(ctx,r,false,chosen===r.n,thumb,photo);
    for(const p of particles)if(p.kind==='electrons'&&p.z< -p.r)particle(ctx,p,thumb);
    for(const p of particles)if(p.kind!=='electrons')particle(ctx,p,thumb);
    for(const r of rings)ring(ctx,r,true,chosen===r.n,thumb,photo);
    for(const p of particles)if(p.kind==='electrons'&&p.z>= -p.r)particle(ctx,p,thumb);
    if(!thumb&&axes)shellLabels(ctx,rings,particles,chosen,w,h,origin);
    if(!body.length&&!thumb&&!camera.particle){
      tag(ctx,origin.x,origin.y,'Add a proton to start a nucleus',false,14);
    }
  }
  if(camera.particle){
    const r=captureRadius(camera.atomic,camera.particle,atom);
    ctx.beginPath();ctx.arc(origin.x,origin.y,r,0,TAU);ctx.setLineDash([5,6]);
    ctx.strokeStyle=photo?'white':'#7752f0';ctx.lineWidth=2;ctx.stroke();
  }
  ctx.restore();
  return particles;
}
function captureRadius(view,kind,atom){
  return kind==='electrons'&&atom.protons?Math.max(50,view.scale*1.07+17):Math.max(42,view.scale*view.nucleusR+18);
}

export function locateDrop(viewer,kind,atom,x,y){
  const view=viewer.camera.atomic;
  if(!view)return null;
  const box=viewer.canvas.getBoundingClientRect();
  x-=box.left;y-=box.top;
  if(Math.hypot(x-view.origin.x,y-view.origin.y)>captureRadius(view,kind,atom))return null;
  let nearest=0,distance=clamp(view.scale*.1,13,28);
  if(kind==='electrons')for(const r of view.rings)for(const p of r.points){
    const gap=Math.hypot(x-p.x,y-p.y);
    if(gap<distance){distance=gap;nearest=r.n;}
  }
  return {shell:nearest};
}
