import {T,L,M,bag,col} from './look.js';
/* small figures: the six avatars and the clients */
export const WHO={
 'flat-female':{skin:'#FFCDB6',hair:'#A6E3C6',coat:'#FF8671',shirt:'#A6E3C6',style:'bun',glasses:1},
 'flat-male':{skin:'#FBF0D6',hair:'#352F55',coat:'#A6E3C6',shirt:'#FF8671',style:'crop',glasses:1},
 'pixel-female':{skin:'#FDDC8A',hair:'#F2233A',coat:'#F4F8FF',shirt:'#38E07A',style:'long',gog:'#38EE9D'},
 'pixel':{skin:'#FDC07A',hair:'#C05A2C',coat:'#F4F8FF',shirt:'#26904E',style:'spiky',gog:'#22E0F5'},
 'classic-female':{skin:'#D79A3E',hair:'#26283C',coat:'#FFFFFF',shirt:'#3F7DF0',style:'curly',glasses:1},
 'classic-male':{skin:'#EDBB4C',hair:'#C98F35',coat:'#FFFFFF',shirt:'#E8EEF8',style:'crop'},
 pharm:{skin:'#A8704E',hair:'#2B2240',coat:'white',shirt:'mint',style:'crop',glasses:1},
 field:{skin:'skin',hair:'#B5552F',coat:'blue',shirt:'white',style:'hat'},
 rocket:{skin:'#C98B66',hair:'#2D2233',coat:'dark',shirt:'yel',style:'bobset'},
 board:{skin:'#7A4B38',hair:'#2A2030',coat:'coral',shirt:'white',style:'afro'},inv2:{skin:'#F0C4A8',hair:'#A9A3B5',coat:'dark',shirt:'white',style:'bald'},inv3:{skin:'#EBBD95',hair:'#241A2C',coat:'leaf',shirt:'white',style:'bun',glasses:1},
 petro:{skin:'#B97A56',hair:'#2B1E1E',coat:'#F07A2E',shirt:'yel',style:'hard'},meds:{skin:'#F0C4A8',hair:'#6B4430',coat:'white',shirt:'blue',style:'bun',glasses:1},grove:{skin:'#A9694A',hair:'#2B1E1E',coat:'yel',shirt:'white',style:'cap'},
 crash:{skin:'#8A5A42',hair:'#2A2030',coat:'white',shirt:'yel',style:'bun',glasses:1},rock:{skin:'#EDBE9C',hair:'#C9824A',coat:'leafL',shirt:'white',style:'hat'},
 insp:{skin:'#EDBE9C',hair:'#8C8796',coat:'#F07A2E',shirt:'yel',style:'hard',board:1}};
export function person(id,s=1){const p=WHO[id],g=new T.Group(),b=bag(),dk=L.c.dark;
 const px=L.id=='pixel';b.cyl(-.13,.04,0,.1,.11,.28,dk).cyl(.13,.04,0,.1,.11,.28,dk);for(const e of [-1,1])b.sph(e*.14,.06,.07,.125,p.shoe||(px?'#0A0A40':L.id=='clay'?'#E9EDF6':'#FFF1DF'),{s:[.9,.55,1.4]});b.box(.11,.52,.30,.13,.12,.03,p.coat=='white'||p.coat=='#FFFFFF'||p.coat=='#F4F8FF'?'metal':p.shirt,{r:.015,rot:[-.16,.1,0]});
 b.cyl(0,.24,0,.22,.36,.72,p.coat,{b:.12});b.cyl(0,.9,0,.13,.21,.1,p.coat);b.box(0,.6,.262,.12,.34,.08,p.shirt,{r:.03,rot:[-.16,0,0]});
 const h=new T.Group(),k=bag();h.position.y=.98;k.cyl(0,-.04,0,.09,.1,.14,p.skin);k.sph(0,.27,0,.3,p.skin,{s:[1,1.04,.96]});
 const ek=bag();for(const e of [-1,1]){ek.sph(e*.112,0,.262,px?.052:.05,dk,{s:[1,1.35,.6]});ek.sph(e*.112+.016,.03,px?.294:.288,px?.024:.016,'#FFFFFF')}k.sph(0,.2,.3,.035,p.skin);k.tor(0,.155,.268,.062,px?.018:.013,'#7A3B3B',{arc:Math.PI,rot:[.25,0,Math.PI]});for(const e of [-1,1])k.sph(e*.19,.165,.21,.05,'#FF8F7E',{s:[1,.62,.45]});const eyes=new T.Group();eyes.position.y=.27;
 if(p.glasses)for(const e of [-1,1])k.tor(e*.115,.27,.29,.085,.016,dk);
 const H=p.hair;
 if(p.style=='bun'||p.style=='crop'||p.style=='bobset'||p.style=='long'||p.style=='hat'){k.add(new T.SphereGeometry(.325,L.id=='flat'?9:24,L.id=='flat'?6:16,0,6.3,0,1.75),H,0,.3,-.02,{rot:[-.42,0,0]})}
 if(p.style=='bun')k.sph(0,.62,-.16,.13,H);
 if(p.style=='bobset'){k.sph(-.2,.16,-.1,.17,H).sph(.2,.16,-.1,.17,H).tor(0,.3,0,.34,.025,'white',{arc:Math.PI}).sph(-.33,.27,.02,.07,'yel').sph(.33,.27,.02,.07,'yel')}
 if(p.style=='long'){k.cap(-.23,.02,-.06,.12,.34,H).cap(.23,.02,-.06,.12,.34,H).box(0,-.2,-.24,.46,.6,.14,H,{r:.07})}
 if(p.style=='curly'){for(let i=0;i<22;i++){const a=i*2.4,y=1-i/21*1.35,r=Math.sqrt(Math.max(0,1-Math.min(1,y*y)));const x=Math.cos(a)*r,z=Math.sin(a)*r;if(z>.35&&y<.62)continue;k.sph(x*.31,.3+y*.27,z*.3-.03,.115,H)}k.sph(-.27,-.02,-.06,.12,H).sph(.27,-.02,-.06,.12,H)}
 if(p.style=='spiky'){k.sph(0,.4,-.06,.29,H);for(let i=0;i<13;i++){const a=i*2.4,q=.35+i/13*1.1;k.add(new T.ConeGeometry(.12,.3,L.id=='flat'?4:7),i%3?H:'#A65A3C',Math.cos(a)*Math.sin(q)*.34,.4+Math.cos(q)*.3,Math.sin(a)*Math.sin(q)*.3-.06,{rot:[Math.sin(a)*q,0,-Math.cos(a)*q]})}}
 const up=new T.Group();if(p.gog){const q=bag();q.tor(0,.44,0,.315,.035,'dark',{rot:[1.35,0,0]});for(const e of [-1,1]){q.cyl(e*.12,.4,.25,.1,.1,.08,'blue',{rot:[1.2,0,0]});q.cyl(e*.12,.41,.275,.075,.075,.08,p.gog,{rot:[1.2,0,0]})}up.add(q.mesh())}
 if(p.style=='afro'){k.sph(0,.42,-.06,.4,H,{d:2}).sph(-.24,.3,-.06,.2,H).sph(.24,.3,-.06,.2,H)}
 if(p.style=='bald'){k.add(new T.SphereGeometry(.325,L.id=='flat'?9:22,L.id=='flat'?6:14,0,6.3,1.75,1.4),H,0,.27,.0,{rot:[.25,0,0]});for(const e of [-1,1])k.sph(e*.27,.32,-.06,.1,H)}
 if(p.style=='hard'){k.add(new T.SphereGeometry(.35,L.id=='flat'?9:24,L.id=='flat'?5:12,0,6.3,0,1.5),'yel',0,.33,-.01).cyl(0,.34,.03,.42,.42,.05,'yel').box(0,.6,0,.1,.1,.5,'yel',{r:.04});for(const e of [-1,1])k.sph(e*.27,.2,-.08,.09,H)}
 if(p.style=='cap'){k.add(new T.SphereGeometry(.335,L.id=='flat'?9:24,L.id=='flat'?5:12,0,6.3,0,1.45),'leaf',0,.31,-.01).box(0,.36,.3,.4,.05,.3,'leaf',{r:.02});for(const e of [-1,1])k.sph(e*.26,.18,-.1,.1,H)}
 if(p.style=='hat'){k.cyl(0,.42,0,.56,.56,.045,'#D9A35B').cyl(0,.45,0,.23,.3,.24,'#E6B774',{b:.08}).cyl(0,.46,0,.302,.306,.06,'#8A4A2B');k.sph(-.24,.1,-.08,.12,H).sph(.24,.1,-.08,.12,H)}
 const gg=new T.Group();{const q=bag();if(p.gog){q.tor(0,0,0,.318,.035,'dark',{arc:Math.PI,rot:[-Math.PI/2,0,0]});for(const e of [-1,1])q.cyl(e*.125,0,.215,.125,.125,.07,'dark',{rot:[Math.PI/2,0,0]}).cyl(e*.125,0,.235,.095,.095,.07,p.gog,{rot:[Math.PI/2,0,0]})}else q.box(0,.19,.27,.46,.2,.1,'#BFE9FF',{r:.07}).tor(0,.29,0,.32,.03,'dark',{rot:[Math.PI/2,0,0]});gg.add(q.mesh())}gg.visible=false;if(p.gog)gg.position.y=.27;eyes.add(ek.mesh('solid',false));h.add(k.mesh(),gg,up,eyes);g.add(b.mesh(),h);
 const arms=[-1,1].map(e=>{const a=new T.Group(),q=bag();q.cap(0,-.2,0,.075,.26,p.coat);q.sph(0,-.4,0,.085,p.skin);a.add(q.mesh());a.position.set(e*.25,.86,.02);a.rotation.z=e*.28;g.add(a);return a});
 if(p.board){const q=bag();q.box(0,0,0,.34,.44,.04,'soilD',{r:.02}).box(0,.04,.025,.28,.36,.02,'white',{r:.01});const m=q.mesh();m.position.set(.1,.42,.42);m.rotation.x=-.5;g.add(m)}
 g.scale.setScalar(s);const st={t:Math.random()*9,pose:'idle',hop:0,vy:0};g.userData={h,arms,st,gog:{get visible(){return gg.visible},set visible(v){gg.visible=v;up.visible=!v}}};
 g.userData.jump=(v=3)=>{st.vy=v};
 g.userData.step=dt=>{st.t+=dt;const t=st.t,bl=t%4.1;eyes.scale.y=bl<.07||bl>.2&&bl<.26&&t%8.2>4.1?.1:1;st.vy-=11*dt;st.hop=Math.max(0,st.hop+st.vy*dt);if(!st.hop&&st.vy<0){if(st.pose=='cheer')st.vy=2.6;else st.vy=0}g.position.y=(g.userData.y0??(g.userData.y0=g.position.y))+st.hop;const br=Math.sin(t*2.2)*.018;g.scale.set(s*(1-br*.5),s*(1+br),s*(1-br*.5));h.rotation.z=Math.sin(t*.9)*.05;h.rotation.y=Math.sin(t*.53)*.28;h.rotation.x=st.pose=='sad'?.32:0;
  const w=Math.sin(t*9)*.35,c=Math.sin(t*11)*.2,k=Math.sin(t*7)*.16,W={idle:[-.28-br,0,.28+br,0],wave:[-.28,0,2.55+w,0],cheer:[-2.7-c,0,2.7+c,0],sad:[-.1,-.5,.1,-.5],work:[-.2,-1.15+k,.2,-1.15-k],point:[-.28,0,1.75+Math.sin(t*4)*.05,0]}[st.pose],q=Math.min(1,dt*10);arms.forEach((a,i)=>{a.rotation.z+=(W[i*2]-a.rotation.z)*q;a.rotation.x+=(W[i*2+1]-a.rotation.x)*q})};
 return g}
