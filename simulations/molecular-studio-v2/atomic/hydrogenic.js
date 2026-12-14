// Distances use a0/Z. Orbital-dependent normalization cancels when sampling
// one orbital. Each orbital is sampled independently before mixing occupations.
import {byId} from './atom-model.js';
const TAU=2*Math.PI;
const factorial=[1];
for(let i=1;i<=14;i++)factorial.push(factorial[i-1]*i);
export function laguerre(k,a,x){
  if(!k)return 1;
  let prev=1,cur=1+a-x;
  for(let j=2;j<=k;j++)[prev,cur]=[cur,((2*j-1+a-x)*cur-(j-1+a)*prev)/j];
  return cur;
}
export function radial(n,l,r){
  const rho=2*r/n;
  return Math.exp(-rho/2)*Math.pow(rho,l)*laguerre(n-l-1,2*l+1,rho);
}
export function angular(o,u,phi) {
  const {l,m,kind}=o;
  // Real tesseral basis, with a freely chosen overall sign for each orbital.
  let p=1;
  const sine=Math.sqrt(Math.max(0,1-u*u));
  for(let j=1;j<=m;j++)p*=(2*j-1)*sine;
  if(l>m){
    let prev=p;p=(2*m+1)*u*prev;
    for(let j=m+2;j<=l;j++)[prev,p]=[p,((2*j-1)*u*p-(j+m-1)*prev)/(j-m)];
  }
  const norm=Math.sqrt((2*l+1)/(4*Math.PI)*factorial[l-m]/factorial[l+m]*(m?2:1));
  return norm*p*(m?(kind==='s'?Math.sin(m*phi):Math.cos(m*phi)):1);
}
const radialTables=new Map();
export function radialTable(n,l){
  const key=n+'-'+l;
  if(radialTables.has(key))return radialTables.get(key);
  const max=2*n*n+17*n+6, bins=2400, step=max/bins;
  const cumulative=new Float64Array(bins+1);
  let prev=0;
  for(let i=1;i<=bins;i++){
    const r=i*step,v=Math.pow(r*radial(n,l,r),2);
    cumulative[i]=cumulative[i-1]+(prev+v)*step*.5;prev=v;
  }
  for(let i=1;i<=bins;i++)cumulative[i]/=cumulative[bins];
  function quantile(p){
    let lo=0,hi=bins;
    while(hi-lo>1){const mid=(hi+lo)>>1;if(cumulative[mid]<p)lo=mid;else hi=mid;}
    return (lo+(p-cumulative[lo])/(cumulative[hi]-cumulative[lo]||1))*step;
  }
  const table={max,step,quantile};radialTables.set(key,table);return table;
}
function random(seed){
  let state=seed>>>0;
  return ()=>{state+=0x6d2b79f5;let t=Math.imul(state^(state>>>15),1|state);t=(t+Math.imul(t^(t>>>7),61|t))^t;return ((t^(t>>>14))>>>0)/4294967296;};
}
function samples(o,amount,withAmplitudes=false){
  const rand=random(300001*o.n+1009*o.l+109*o.m+(o.kind==='s'?11:1));
  const table=radialTable(o.n,o.l), bound=(2*o.l+1)/(4*Math.PI);
  const xyz=new Float32Array(amount*3),signs=new Int8Array(amount),amps=withAmplitudes?[]:null;
  for(let i=0;i<amount;i++){
    let u,phi,Y;
    do{u=2*rand()-1;phi=TAU*rand();Y=angular(o,u,phi);}while(rand()*bound>Y*Y);
    const r=table.quantile(rand()),d=r*Math.sqrt(1-u*u);
    xyz[i*3]=d*Math.cos(phi);xyz[i*3+1]=d*Math.sin(phi);xyz[i*3+2]=r*u;
    const v=Y*radial(o.n,o.l,r);signs[i]=v>=0?1:-1;if(amps)amps.push(Math.abs(v));
  }
  return {xyz,signs,amps};
}
const tetra=[[0,5,1,6],[0,1,2,6],[0,2,3,6],[0,3,7,6],[0,7,4,6],[0,4,5,6]];
function mesh(o,iso){
  const table=radialTable(o.n,o.l),maxAngular=Math.sqrt((2*o.l+1)/(4*Math.PI));
  let radius=table.quantile(.98);
  for(let r=table.max;r>=0;r-=table.step){if(Math.abs(radial(o.n,o.l,r))*maxAngular>=iso){radius=r;break;}}
  radius*=1.075;
  const N=43+2*(o.n-1), pitch=N*N;
  const values=new Float32Array(N*N*N),norms=new Float32Array(values.length*3);
  // Resolve inner radial nodes without sampling the entire orbital at the finest pitch.
  const warp=Math.min(.86,.25*(o.n-o.l-1));
  const coord=Array.from({length:N},(_,i)=>{
    const t=2*i/(N-1)-1;
    return radius*t*(1-warp+warp*Math.abs(t));
  });
  function amplitude(x,y,z){
    const r=Math.hypot(x,y,z);
    return radial(o.n,o.l,r)*angular(o,r?z/r:1,Math.atan2(y,x));
  }
  for(let k=0;k<N;k++)for(let j=0;j<N;j++){
    const y=coord[j],z=coord[k];
    for(let i=0;i<N;i++){
      values[i+N*j+pitch*k]=amplitude(coord[i],y,z);
    }
  }
  for(let k=1;k<N-1;k++)for(let j=1;j<N-1;j++)for(let i=1;i<N-1;i++){
    const v=i+N*j+pitch*k;
    norms[3*v]=(values[v+1]-values[v-1])/(coord[i+1]-coord[i-1]);
    norms[3*v+1]=(values[v+N]-values[v-N])/(coord[j+1]-coord[j-1]);
    norms[3*v+2]=(values[v+pitch]-values[v-pitch])/(coord[k+1]-coord[k-1]);
  }
  const offsets=[0,1,N+1,N,pitch,pitch+1,pitch+N+1,pitch+N];
  const vertices=[],normals=[],tags=[],indices=[];
  let extent=0;
  for(const sign of [1,-1]){
    const edgeCache=new Map();
    function vertex(a,b){
      const low=Math.min(a,b),high=Math.max(a,b),key=low*values.length+high;
      if(edgeCache.has(key))return edgeCache.get(key);
      const ax=coord[a%N],ay=coord[Math.floor(a/N)%N],az=coord[Math.floor(a/pitch)];
      const dx=coord[b%N]-ax,dy=coord[Math.floor(b/N)%N]-ay,dz=coord[Math.floor(b/pitch)]-az;
      let lo=0,hi=1,flo=sign*values[a]-iso,fhi=sign*values[b]-iso;
      let t=flo/(flo-fhi);
      // Follow the analytic wavefunction along the edge, especially near steep inner nodes.
      for(let iteration=0;iteration<13;iteration++){
        const f=sign*amplitude(ax+t*dx,ay+t*dy,az+t*dz)-iso;
        if(Math.abs(f)<iso*.001||hi-lo<1e-6)break;
        if((f>=0)===(flo>=0)){lo=t;flo=f;}else{hi=t;fhi=f;}
        const fraction=flo/(flo-fhi);
        t=lo+(hi-lo)*(iteration%3===2?.5:fraction);
      }
      const s=1-t,x=ax+t*dx,y=ay+t*dy,z=az+t*dz;
      const d=[0,1,2].map(c=>-sign*(s*norms[a*3+c]+t*norms[b*3+c])),length=Math.hypot(...d)||1;
      const index=tags.length;vertices.push(x,y,z);normals.push(...d.map(v=>v/length));tags.push(sign);extent=Math.max(extent,Math.hypot(x,y,z));edgeCache.set(key,index);return index;
    }
    function tri(a,b,c){
      const ix=a*3,j=b*3,k=c*3,ux=vertices[j]-vertices[ix],uy=vertices[j+1]-vertices[ix+1],uz=vertices[j+2]-vertices[ix+2],vx=vertices[k]-vertices[ix],vy=vertices[k+1]-vertices[ix+1],vz=vertices[k+2]-vertices[ix+2];
      const facing=(uy*vz-uz*vy)*normals[ix]+(uz*vx-ux*vz)*normals[ix+1]+(ux*vy-uy*vx)*normals[ix+2];
      if(facing<0)indices.push(a,c,b);else indices.push(a,b,c);
    }
    for(let k=0;k<N-1;k++)for(let j=0;j<N-1;j++)for(let i=0;i<N-1;i++){
      const v=i+j*N+k*pitch;
      const above=sign*values[v]>=iso;
      if(offsets.every(off=>(sign*values[v+off]>=iso)===above))continue;
      for(const t of tetra){
        const inside=[],outside=[];
        for(const m of t){const id=v+offsets[m];(sign*values[id]>=iso?inside:outside).push(id);}
        if(inside.length===1)tri(...outside.map(b=>vertex(inside[0],b)));
        else if(outside.length===1)tri(...inside.map(a=>vertex(a,outside[0])));
        else if(inside.length===2){
          const [a,b]=inside,[c,d]=outside;
          const ac=vertex(a,c),ad=vertex(a,d),bc=vertex(b,c),bd=vertex(b,d);
          tri(ac,ad,bc);tri(bc,ad,bd);
        }
      }
    }
  }
  return {xyz:new Float32Array(vertices),normals:new Float32Array(normals),signs:new Int8Array(tags),indices:new Uint32Array(indices),radius:extent||radius};
}
export function computeGeometry(request){
  if(request.kind==='whole'){
    const rows=Object.entries(request.occupations).filter(([id,e])=>byId.has(id)&&e>0);
    const total=rows.reduce((s,[,e])=>s+e,0),xyz=[],radii=[];
    let emitted=0,weight=0;
    for(const [id,e] of rows){
      weight+=e;const target=Math.round(15000*weight/total),part=samples(byId.get(id),target-emitted);emitted=target;
      for(let i=0;i<part.xyz.length;i+=3){const x=part.xyz[i],y=part.xyz[i+1],z=part.xyz[i+2];xyz.push(x,y,z);radii.push(Math.hypot(x,y,z));}
    }
    radii.sort((a,b)=>a-b);
    return {kind:'points',xyz:new Float32Array(xyz),signs:new Int8Array(emitted).fill(0),radius:radii[Math.floor(radii.length*.95)]||1};
  }
  const o=byId.get(request.id),s=samples(o,13000,request.kind==='surface');
  if(request.kind==='surface'){
    s.amps.sort((a,b)=>a-b);
    // Threshold chosen with probability-weighted samples: about 80% lies inside.
    return {kind:'surface',...mesh(o,s.amps[Math.floor(s.amps.length*.2)])};
  }
  return {kind:'points',xyz:s.xyz,signs:s.signs,radius:radialTable(o.n,o.l).quantile(.95)};
}
