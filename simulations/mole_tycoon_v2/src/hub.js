import {T,L,M,bag,col,lathe,sky} from './look.js';
import {person} from './people.js';
/* glassware shared by the scenes */
export const flask=(b,gl,x,y,z,s,c)=>{b.cyl(x,y+.02*s,z,.2*s,.3*s,.28*s,c,{b:.04*s});gl.cyl(x,y,z,.09*s,.34*s,.58*s,'white',{sharp:1});gl.cyl(x,y+.58*s,z,.085*s,.085*s,.24*s,'white',{sharp:1});b.tor(x,y+.82*s,z,.095*s,.02*s,'white',{rot:[Math.PI/2,0,0]})};
export const beaker=(b,gl,x,y,z,s,c)=>{b.cyl(x,y+.02*s,z,.22*s,.22*s,.3*s,c,{b:.04*s});gl.cyl(x,y,z,.25*s,.25*s,.55*s,'white',{sharp:1});b.tor(x,y+.55*s,z,.25*s,.018*s,'white',{rot:[Math.PI/2,0,0]})};
export function island(w,d,h=.55,c='base',c2='baseB'){const b=bag();b.box(0,-h,0,w,h,d,c,{r:.18});b.box(0,-h-.42,0,w-.9,.46,d-.9,c2,{r:.16});b.box(0,-h-.86,0,w-2.2,.48,d-2.2,c2,{r:.16});return b.mesh()}
export function plant(b,x,z,s=1,y=0){b.cyl(x,y,z,.3*s,.22*s,.42*s,'white',{b:.05});b.cyl(x,y+.38*s,z,.26*s,.26*s,.05*s,'soilD');for(let i=0;i<9;i++){const a=i*2.4,t=.35+(i%3)*.28;b.add(new T.SphereGeometry(.17*s,L.id=='flat'?4:10,L.id=='flat'?3:8),i%2?'leaf':'leafL',x+Math.cos(a)*Math.sin(t)*.42*s,y+(.72+Math.cos(t)*.34)*s,z+Math.sin(a)*Math.sin(t)*.42*s,{s:[.55,2.1,.55],rot:[Math.sin(a)*t,0,-Math.cos(a)*t]})}}
export function hub(state){
 const g=new T.Group(),c=L.c,b=bag(),gl=bag(),gw=bag(),an=[];g.add(island(8.2,8.2));const F=3.55;
 // floor
 for(let i=0;i<6;i++)for(let k=0;k<6;k++)b.box(-F+.62+i*1.18,0,-F+.62+k*1.18,1.14,.09,1.14,(i+k)%2?'floor':'floorB',{r:.03});
 // walls with a window
 b.box(-F-.14,0,0,.28,3.7,7.4,'wall',{r:.06});
 b.box(-1.55,0,-F-.14,4.3,3.7,.28,'wallB',{r:.06});b.box(3.25,0,-F-.14,.9,3.7,.28,'wallB',{r:.06});b.box(1.7,0,-F-.14,2.3,1.35,.28,'wallB',{r:.04});b.box(1.7,3.15,-F-.14,2.3,.55,.28,'wallB',{r:.04});
 b.box(1.7,1.3,-F-.08,2.4,.1,.42,'white',{r:.03}).box(1.7,3.08,-F-.1,2.4,.1,.34,'white',{r:.03}).box(.58,1.35,-F-.1,.1,1.8,.34,'white',{r:.03}).box(2.82,1.35,-F-.1,.1,1.8,.34,'white',{r:.03}).box(1.7,1.35,-F-.12,.07,1.8,.14,'white',{r:.02}).box(1.7,2.2,-F-.12,2.2,.07,.14,'white',{r:.02});
 // skirting and top caps
 b.box(-F+.03,.08,0,.1,.22,7.1,'white',{r:.03}).box(0,.08,-F+.03,7.1,.22,.1,'white',{r:.03});b.box(-F-.14,3.7,0,.4,.14,7.5,'white',{r:.05}).box(.02,3.7,-F-.14,7.5,.14,.4,'white',{r:.05});
 // bench along the back wall
 const bx=-1.35;b.box(bx,.09,-F+.62,4.1,.86,1,'wood',{r:.06});for(let i=0;i<4;i++){b.box(bx-1.52+i*1.015,.22,-F+1.13,.93,.62,.06,i%2?'woodD':'wood',{r:.03});b.box(bx-1.52+i*1.015,.66,-F+1.19,.3,.05,.06,'white',{r:.02})}b.box(bx,.95,-F+.62,4.3,.12,1.14,'top',{r:.05});const by=1.07;
 flask(b,gl,-2.75,by,-F+.7,1,'blue');flask(b,gl,-2.2,by,-F+.45,.8,'coral');beaker(b,gl,-1.72,by,-F+.78,.9,'mint');
 // burette stand
 b.box(-1.05,by,-F+.55,.55,.06,.42,'metalD',{r:.02}).cyl(-1.22,by,-F+.5,.025,.025,1.35,'metalD').box(-1.05,by+.95,-F+.5,.42,.05,.05,'metalD',{r:.01});gl.cyl(-.88,by+.42,-F+.5,.06,.06,.82,'white',{sharp:1});b.cyl(-.88,by+.42,-F+.5,.045,.045,.5,'yel',{sharp:1}).cyl(-.88,by+.28,-F+.5,.02,.05,.16,'white');flask(b,gl,-.88,by,-F+.52,.42,'yel');
 // monitor
 b.box(.05,by,-F+.5,.5,.05,.34,'metalD',{r:.02}).box(.05,by,-F+.5,.09,.32,.08,'metalD').box(.05,by+.26,-F+.48,1.0,.68,.09,'dark',{r:.05});gw.box(.05,by+.31,-F+.535,.9,.58,.02,'screen',{r:.001});for(let i=0;i<5;i++)gw.box(-.28+i*.16,by+.38,-F+.552,.1,.1+[.18,.3,.12,.36,.24][i],.01,['beam','yel','coral','mint','beam'][i],{r:.001});b.box(.05,by,-F+.95,.7,.05,.24,'white',{r:.02});
 // shelf and bottles
 b.box(-1.75,2.5,-F+.24,2.9,.09,.46,'white',{r:.03});[['coral',.5],['mint',.42],['yel',.56],['blue',.38],['white',.5],['coral',.36],['mint',.52],['yel',.4]].forEach(([k,h],i)=>{const x=-2.98+i*.35;b.cyl(x,2.59,-F+.24,.115,.13,h,k,{b:.05}).cyl(x,2.59+h,-F+.24,.06,.06,.1,i%2?'dark':'white')});
 // left wall: poster of the periodic table, phone, cabinet
 b.box(-F+.05,1.55,-1.55,.06,1.65,2.6,'white',{r:.03});/* seven periods and the f block: 2, 8, 8, 18, 18, 32, 32 elements */const rows=['1................1','11..........111111','11..........111111','111111111111111111','111111111111111111','111111111111111111','111111111111111111','','..11111111111111..','..11111111111111..'];rows.forEach((r,i)=>[...r].forEach((q,k)=>{if(q=='1')b.box(-F+.1,2.95-i*.142+(i>7?.05:0),-1.55+1.12-k*.132,.03,.118,.108,i>7?'leafL':k==17?'blue':k<2?'coral':k<12?'yel':'mint',{r:.001})}));
 b.box(-F+.55,.09,1.9,.95,.9,2.5,'metal',{r:.06}).box(-F+.55,.99,1.9,1.1,.1,2.65,'top',{r:.04});for(let i=0;i<3;i++)b.box(-F+1.05,.2,1.1+i*.8,.05,.68,.7,'white',{r:.03}).box(-F+1.1,.75,1.1+i*.8,.05,.05,.24,'metalD',{r:.01});
 // microscope
 {const x=-F+.6,z=2.65,y=1.09;b.box(x,y,z,.5,.08,.4,'dark',{r:.03}).box(x-.17,y,z,.12,.62,.14,'white',{r:.05}).box(x+.02,y+.28,z,.36,.05,.3,'dark',{r:.02}).cyl(x+.02,y+.4,z,.07,.06,.34,'white',{rot:[0,0,-.18]}).cyl(x+.09,y+.7,z,.05,.05,.16,'dark',{rot:[0,0,-.18]}).cyl(x-.02,y+.34,z,.03,.04,.1,'blue')}
 beaker(b,gl,-F+.55,1.09,1.0,.8,'coral');
 // table in the middle with a balance
 b.box(1.55,.09,.55,2.1,.1,1.3,'metal',{r:.04});for(const [x,z] of [[.65,.05],[2.45,.05],[.65,1.05],[2.45,1.05]])b.box(x,.09,z,.12,.78,.12,'metalD',{r:.03});b.box(1.55,.86,.55,2.3,.12,1.5,'top',{r:.05});b.box(2.1,.98,.5,.72,.16,.6,'white',{r:.05}).cyl(2.1,1.14,.43,.23,.23,.04,'metal');gw.box(2.1,1.02,.802,.36,.09,.01,'beam',{r:.001});
 // rug, stool, crate, plant
 b.cyl(.2,.085,1.9,1.25,1.25,.03,'mint',{n:L.id=='flat'?16:40,b:.01}).cyl(.2,.11,1.9,.95,.95,.015,'white',{n:L.id=='flat'?16:40,b:.005});b.cyl(-1.3,.7,.25,.28,.26,.1,'coral',{b:.04}).cyl(-1.3,.09,.25,.05,.05,.62,'metalD').cyl(-1.3,.09,.25,.24,.28,.05,'metalD');
 plant(b,3.0,-2.9,1.25,.09);plant(b,-2.95,3.05,.0001,.09);
 // phone that rings
 const ph=new T.Group(),pb=bag();pb.box(0,0,0,.46,.14,.4,'coral',{r:.05}).cyl(0,.14,.02,.13,.15,.04,'white').box(0,.21,-.02,.62,.09,.13,'coral',{r:.04}).box(-.25,.13,-.02,.12,.1,.13,'coral',{r:.03}).box(.25,.13,-.02,.12,.1,.13,'coral',{r:.03});ph.add(pb.mesh());ph.position.set(1.0,.98,.85);ph.rotation.y=.5;ph.scale.setScalar(1.25);g.add(ph);const ri=[0,1].map(i=>{const q=new T.Mesh(new T.TorusGeometry(.5,.028,6,30,1.3),new T.MeshBasicMaterial({color:col('yel'),transparent:true,toneMapped:false}));q.userData.noEdge=1;q.position.set(1.0,1.5,.85);g.add(q);return q});
 an.push((dt,t)=>{const on=state().ring&&Math.sin(t*2.2)>-.1;ph.rotation.z=on?Math.sin(t*46)*.07:0;ph.position.y=.98+(on?Math.abs(Math.sin(t*23))*.03:0);ri.forEach((q,i)=>{const k=(t*1.6+i*.5)%1;q.visible=on;q.scale.setScalar(.5+k*.9);q.material.opacity=1-k;q.rotation.set(0,Math.PI/4,Math.PI/2-.65)})});
 // slow molecule model
 const mm=new T.Group(),mb=bag();[[0,0,0,.2,'#E8473A'],[.34,-.2,0,.14,'#FFFFFF'],[-.34,-.2,0,.14,'#FFFFFF']].forEach(([x,y,z,r,k])=>mb.sph(x,y,z,r,k,{d:2}));mm.add(mb.mesh('shiny'));mm.position.set(-3,1.78,1.75);g.add(mm);const sd=bag();sd.cyl(-3,1.09,1.75,.16,.2,.07,'dark').cyl(-3,1.1,1.75,.025,.025,.45,'metalD');g.add(sd.mesh());an.push((dt,t)=>{mm.rotation.y=t*.7});
 // ceiling lamp
 const la=new T.Group(),lb=bag(),lg=bag();lb.cyl(0,.2,0,.02,.02,3,'dark').cyl(0,0,0,.12,.42,.3,'yel',{b:.03});lg.sph(0,0,0,.17,'glow');la.add(lb.mesh(),lg.mesh('glow'));la.position.set(-1.2,3.25,-.6);
 // what each solved job adds
 const add=(k,f)=>{const q=new T.Group(),u=bag(),w=bag(),z=bag();f(u,w,z,q);if(u.g.length)q.add(u.mesh());if(w.g.length)q.add(w.mesh('glass'));if(z.g.length)q.add(z.mesh('glow'));q.userData.k=k;q.scale.setScalar(state().has(k)?1:.0001);g.add(q);an.push(dt=>{const s=state().has(k)?1:.0001,n=q.scale.x+(s-q.scale.x)*Math.min(1,dt*5);q.scale.setScalar(n);q.visible=n>.01})};
 add('pharm',(u,w)=>{u.box(3.0,.09,.9,.9,.1,2,'white',{r:.04});for(const y of [.75,1.5,2.2])u.box(3.05,y,.9,.8,.07,2,'white',{r:.03});for(const z of [-.05,1.85])u.box(3.05,.09,z,.8,2.2,.08,'metalD',{r:.03});for(let i=0;i<15;i++)u.cyl(3.05,[.82,1.57,.19][i%3],.2+Math.floor(i/3)*.34,.11,.12,.36+(i%4)*.05,['coral','mint','yel','blue','white'][i%5],{b:.04})});
 add('field',(u)=>{u.box(-1.2,.09,3.05,2.6,.55,.8,'wood',{r:.06}).box(-1.2,.6,3.05,2.4,.08,.62,'soilD',{r:.02});for(let i=0;i<7;i++){const x=-2.2+i*.34;u.cyl(x,.66,3.05,.025,.035,.8,'leaf');for(const e of [-1,1])u.add(new T.SphereGeometry(.12,L.id=='flat'?4:8,L.id=='flat'?3:6),'leafL',x+e*.13,1.12,3.05,{s:[.35,1.9,.4],rot:[0,0,-e*.75]});u.cap(x,1.42,3.05,.06,.16,'yel')}});
 add('rocket',(u,w,z)=>{const x=-2.55,q=-.1;u.cyl(x,.09,q,.42,.5,.16,'dark').add(lathe([[0,0],[.2,0],[.27,.35],[.27,1.0],[.2,1.35],[.08,1.6],[0,1.68]]),'white',x,.4,q);u.cyl(x,1.72,q,.0,.2,.36,'coral',{sharp:1});for(let i=0;i<3;i++){const a=i*2.094;u.box(x+Math.cos(a)*.3,.32,q+Math.sin(a)*.3,.26,.5,.06,'coral',{r:.02,rot:[0,-a,0]})}u.sph(x+.15,1.35,q+.15,.11,'blue')});
 add('board',(u)=>{for(const [y,c] of [[3.42,'coral'],[3.12,'blue']]){u.tube([[-F+.12,y,3.4],[-F+.12,y,-F+.12],[3.4,y,-F+.12]],.075,c);for(const z of [2,-.6])u.box(-F+.08,y-.1,z,.16,.2,.1,'metalD',{r:.02});for(const x of [-2.6,.2,2.6])u.box(x,y-.1,-F+.08,.1,.2,.16,'metalD',{r:.02})}u.cyl(.95,.98,.2,.16,.2,.1,'dark').cyl(.95,1.08,.2,.05,.07,.16,'yel').cyl(.95,1.22,.2,.22,.1,.3,'yel',{b:.03}).tor(1.17,1.4,.2,.09,.025,'yel').tor(.73,1.4,.2,.09,.025,'yel')});
 add('petro',(u)=>{u.box(2.15,.09,-1.7,1.15,.1,.95,'woodD',{r:.02}).box(2.15,.19,-1.7,1,.55,.8,'#FFD23F',{r:.03})});add('meds',(u)=>{u.cyl(.95,1.07,-F+.62,.25,.25,.52,'white',{b:.05}).cyl(.95,1.2,-F+.62,.256,.256,.24,'coral',{sharp:1}).cyl(.95,1.58,-F+.62,.19,.19,.14,'coral',{b:.03})});
 add('grove',(u)=>{u.cyl(3.05,.09,2.95,.4,.3,.5,'wood',{b:.05}).cyl(3.05,.55,2.95,.06,.08,.7,'soilD');for(const [x,y,z,r] of [[0,1.5,0,.48],[.25,1.75,.05,.32],[-.24,1.72,-.05,.3]])u.sph(3.05+x,y,2.95+z,r,'leaf');for(let i=0;i<7;i++){const a=i*2.4;u.sph(3.05+Math.cos(a)*.46,1.35+i%3*.2,2.95+Math.sin(a)*.46,.09,'#FF9A2E')}});
 // what the safety inspector finds
 const hz={},fx=k=>state().insp||(state().fixed||[]).includes(k),mk=(k,f)=>{const q=new T.Group(),u=bag();f(u,q);if(u.g.length)q.add(u.mesh());g.add(q);hz[k]={q,v:0}};
 mk('cup',u=>{u.cyl(-.42,1.07,-F+.98,.11,.1,.2,'yel',{b:.02}).tor(-.3,1.17,-F+.98,.07,.02,'yel').cyl(-.42,1.24,-F+.98,.09,.09,.015,'soilD').cyl(-.14,1.07,-F+1.02,.19,.17,.03,'white').tor(-.14,1.14,-F+1.02,.09,.05,'coral',{rot:[Math.PI/2,0,0]})});
 mk('flame',(u,q)=>{const f=new T.Mesh(new T.ConeGeometry(.09,.42,L.id=='flat'?6:14),new T.MeshBasicMaterial({color:L.id=='pixel'?'#f0a02e':'#FF9A3A',toneMapped:false}));f.position.set(-2.72,1.66,1.36);f.userData.noEdge=1;q.add(f);hz.f=f});b.cyl(-2.72,1.09,1.36,.15,.17,.06,'dark').cyl(-2.72,1.14,1.36,.05,.05,.32,'metalD').cyl(-3.2,1.09,1.38,.14,.15,.36,'coral',{b:.04}).cyl(-3.2,1.44,1.38,.06,.06,.12,'dark').box(-3.09,1.18,1.42,.04,.16,.17,'yel',{r:.005});
 b.cyl(-3.12,.09,-1.6,.07,.09,.85,'metalD').cyl(-3.12,.9,-1.6,.32,.2,.14,'green',{b:.03}).sph(-3.2,1.12,-1.68,.05,'white').sph(-3.04,1.12,-1.52,.05,'white').box(-F+.06,.85,-1.6,.05,.5,.5,'green',{r:.02}).box(-F+.1,1.05,-1.6,.03,.1,.34,'white',{r:.004}).box(-F+.1,.93,-1.6,.03,.34,.1,'white',{r:.004});
 mk('box',u=>{u.box(-2.62,.09,-1.45,.72,.6,.72,'#D9A35B',{r:.03}).box(-2.62,.36,-1.45,.74,.08,.74,'#B97F3E',{r:.01}).box(-2.6,.69,-1.42,.6,.5,.6,'#E0B06C',{r:.03}).box(-2.6,.9,-1.42,.62,.07,.62,'#B97F3E',{r:.01})});
 const ins=person('insp',1.12);ins.position.set(2.45,.09,2.85);ins.rotation.y=.35;g.add(ins);let inx=0;
 an.push((dt,t)=>{const s=state(),on=s.inspect?1:0;for(const k of ['cup','flame','box']){const h=hz[k];h.v+=((fx(k)?1:0)-h.v)*Math.min(1,dt*5)}hz.cup.q.visible=hz.cup.v<.97;hz.cup.q.position.y=hz.cup.v*3;hz.cup.q.scale.setScalar(1);hz.f.scale.set(1-hz.flame.v,(1-hz.flame.v)*(.9+Math.sin(t*23)*.14),1-hz.flame.v);hz.flame.q.visible=hz.flame.v<.95;hz.box.q.position.set(-.35*hz.box.v,Math.sin(hz.box.v*3.14)*.35,1.25*hz.box.v);inx+=(on-inx)*Math.min(1,dt*3.2);ins.visible=inx>.02;ins.position.x=2.45+(1-inx)*3.4;ins.userData.step(dt);ins.userData.st.pose=s.inspect?(s.fixed.length>3?'cheer':'point'):'idle';me.userData.gog.visible=!!(s.insp||(s.fixed||[]).includes('gog'))});
 // people
 const me=person(state().avatar,1.12),pal=person(state().partner,1.12);me.position.set(.05,.1,1.95);me.rotation.y=.55;pal.position.set(-1.75,.09,1.25);pal.rotation.y=.95;g.add(me,pal);an.push(dt=>{me.userData.step(dt);pal.userData.step(dt)});pal.userData.st.pose='wave';setTimeout(()=>{pal.userData.st.pose='idle'},3000);
 const S={flat:['#FFB8A0','#FFD9BE','#FFF0DC'],pixel:['#120a52','#3b2a7e','#843174','#e0559a'],clay:['#BFD8FB','#E3EEFD','#F7FAFF']}[L.id];
 g.add(b.mesh(),gl.mesh('glass'),gw.mesh('glow'));
 // the view outside
 const ou=bag();ou.box(1.7,1.35,-F-.5,2.3,1.8,.05,{flat:'#CBEAF0',pixel:'#ff8a7a',clay:'#9CCBFA'}[L.id],{r:.001});const o2=bag();o2.sph(1.2,2.62,-F-.42,.2,'glow');for(let i=0;i<6;i++)o2.box(.8+i*.36,1.35,-F-.42,.28,.3+[.3,.62,.42,.78,.36,.55][i],.06,{flat:'#8FCBD0',pixel:'#672b75',clay:'#6FA6E8'}[L.id],{r:.001});g.add(ou.mesh('glow'),o2.mesh('glow'));
 return {root:g,cs:S,focus:{c:[0,1.35,0],w:11.6,h:8.9},spots:{gog:[.05,1.5,1.95],cup:[-.3,1.25,-2.55],flame:[-2.72,1.55,1.36],box:[-2.6,.75,-1.45]},me,pal,update(dt,t){an.forEach(f=>f(dt,t))}}}
