/* Chemistry core. Every number in the game's practice is computed from the atomic masses here. */
export const AM={H:1.008,C:12.01,N:14.01,O:16.00,Na:22.99,Mg:24.31,Al:26.98,P:30.97,S:32.06,Cl:35.45,Ca:40.08,Fe:55.85,Cu:63.55};
export const NA=6.022e23,VM=22.4;
const memo={};
export const atoms=f=>memo[f]||(memo[f]=(()=>{const st=[{}];for(const m of f.matchAll(/([A-Z][a-z]?)(\d*)|(\()|\)(\d*)/g)){if(m[1])st[st.length-1][m[1]]=(st[st.length-1][m[1]]||0)+(+m[2]||1);else if(m[3])st.push({});else{const t=st.pop(),k=+m[4]||1;for(const e in t)st[st.length-1][e]=(st[st.length-1][e]||0)+t[e]*k}}return st[0]})());
export const mm=f=>+Object.entries(atoms(f)).reduce((t,[e,n])=>t+AM[e]*n,0).toFixed(4);
/* molar mass the way it is written on a tile: four figures or two decimals */
export const mt=f=>{const m=mm(f);return m<10?m.toFixed(3):m.toFixed(2)};
export const sg=(x,n=3)=>{if(!x)return '0';const e=Math.floor(Math.log10(Math.abs(x))),r=+x.toPrecision(n),d=Math.max(0,n-1-Math.floor(Math.log10(Math.abs(r))));return e>=n?String(Math.round(r)):r.toFixed(d)};
const eqn=s=>{const [l,r]=s.split('→').map(p=>p.trim().split(' + ').map(t=>{const m=t.trim().match(/^(\d+) (.+)$/);return m?[+m[1],m[2]]:[1,t.trim()]}));return {s,l,r,co:Object.fromEntries([...l,...r].map(([n,f])=>[f,n])),left:l.map(q=>q[1]),right:r.map(q=>q[1])}};
export const RX=[
 ['N2 + 3 H2 → 2 NH3','A fertilizer plant makes ammonia.',['N2','H2','NH3']],
 ['2 H2 + O2 → 2 H2O','A fuel cell runs a city bus.',['H2','O2']],
 ['CH4 + 2 O2 → CO2 + 2 H2O','A gas stove burns methane.',['CH4','O2','CO2']],
 ['C3H8 + 5 O2 → 3 CO2 + 4 H2O','A backyard grill burns propane.',['C3H8','O2','CO2']],
 ['2 Mg + O2 → 2 MgO','A flare burns magnesium.',['O2']],
 ['4 Fe + 3 O2 → 2 Fe2O3','An old truck rusts.',['O2']],
 ['CaCO3 + 2 HCl → CaCl2 + H2O + CO2','A lab tests an antacid against acid.',['CO2']],
 ['2 H2O2 → 2 H2O + O2','A lab makes oxygen from peroxide.',['O2']],
 ['6 CO2 + 6 H2O → C6H12O6 + 6 O2','A live oak makes sugar.',['CO2','O2']],
 ['2 NaHCO3 → Na2CO3 + H2O + CO2','Baking soda breaks down in a hot oven.',['CO2']],
 ['Fe2O3 + 3 CO → 2 Fe + 3 CO2','A mill turns ore into iron.',['CO','CO2']],
 ['2 H2S + SO2 → 3 S + 2 H2O','A refinery cleans its gas.',['H2S','SO2']],
 ['CaO + H2O → Ca(OH)2','A mason mixes lime.',[]]
].map(([s,ctx,gas])=>({...eqn(s),ctx,gas}));
export const parseEq=eqn;

/* ---------- ten skills, one Texas city each ---------- */
export const SK={
 bal:{n:'Balance the equation',t:'C.9.A',c:'Austin'},
 mass:{n:'Grams and moles',t:'C.8.A',c:'Dallas'},
 ratio:{n:'Mole ratio',t:'C.9.C',c:'Amarillo'},
 gg:{n:'Grams to grams',t:'C.9.C',c:'Boca Chica'},
 lim:{n:'What runs out first',t:'C.9.D',c:'Houston'},
 yld:{n:'Percent yield',t:'C.9.C',c:'Corpus Christi'},
 count:{n:'Count particles',t:'C.8.B',c:'San Antonio'},
 pct:{n:'Percent composition',t:'C.8.C',c:'McAllen'},
 gas:{n:'Gas volume',t:'C.9.C',c:'Lubbock'},
 emp:{n:'Empirical formula',t:'C.8.D',c:'Odessa'}};
export const TEKS={'C.8.A':'Define the mole and use molar mass to convert between moles and grams','C.8.B':'Calculate atoms or molecules in a sample with Avogadro\'s number','C.8.C':'Calculate percent composition of compounds','C.8.D':'Tell empirical and molecular formulas apart','C.9.A':'Write and balance chemical equations','C.9.C':'Stoichiometric calculations: mass, gas volume, percent yield','C.9.D':'Describe limiting reactants in a balanced equation'};

/* one conversion fraction: top quantity over bottom quantity */
const F=(a,u,s,b,v,t)=>({n:[a,u,s],d:[b,v,t]}),mol=['mol'],
 toMol=f=>F('1','mol',f,mt(f),'g',f),toG=f=>F(mt(f),'g',f,'1','mol',f),swap=(r,a,b)=>F(String(r.co[b]),'mol',b,String(r.co[a]),'mol',a);
export const why=(x,eq)=>{const [n,u,s]=x.n,[m,v,t]=x.d;
 if(u=='mol'&&v=='mol')return `The equation pairs ${m} mol ${t} with ${n} mol ${s}. This is the only step that swaps one substance for another.`;
 if(u=='mol'&&v=='g')return `Grams of ${t} on the bottom, so grams cancel. One mole of ${t} weighs ${m} g.`;
 if(u=='g'&&v=='mol')return `Moles of ${t} on the bottom, so moles cancel. One mole of ${s} weighs ${n} g.`;
 if(v=='L')return `At STP one mole of any gas fills ${m} L. Liters cancel.`;if(u=='L')return `At STP one mole of any gas fills ${n} L. Moles cancel.`;
 if(v=='molecules')return 'Molecules on the bottom, so molecules cancel. One mole is 6.022×10²³ of anything.';
 return x.w||''};

/* ---------- endless problems ---------- */
const pick=(R,a)=>a[Math.floor(R()*a.length)],MOL=[.25,.5,.75,1.25,1.5,2,2.5,3,4],same=(a,b,k=.011)=>Math.abs(a/b-1)<=k;
/* wrong answers that repeat the right one, or each other, are dropped */
const pack=(q,traps)=>{q.x=q.v;q.v=+sg(q.v);q.traps=[];for(const [v,w] of traps)if(v>0&&isFinite(v)&&!same(v,q.v,.02)&&!q.traps.some(t=>same(t.v,v,.02)))q.traps.push({v,w});return q};
const lead=(r,A,m,u)=>{const x=`${m} ${u} ${A}`;return r.left.includes(A)?`You have ${x}.`:`It makes ${x}.`};
const goal=(r,A,B,u)=>r.left.includes(A)?(r.right.includes(B)?`How many ${u} of ${B} can it make?`:`How many ${u} of ${B} does it use up?`):(r.left.includes(B)?`How many ${u} of ${B} did it use?`:`How many ${u} of ${B} came out with it?`);
const pair=(R,ok=()=>1)=>{for(;;){const r=pick(R,RX),A=pick(R,[...r.left,...r.right]),B=pick(R,[...r.left,...r.right]);if(A!=B&&r.co[A]!=r.co[B]&&ok(r,A,B)&&!(r.right.includes(A)&&r.right.includes(B)))return [r,A,B]}};
const di=f=>/^(H|N|O|Cl)2$/.test(f);
const CP=['H2O','CO2','CaCO3','NH3','C6H12O6','NaHCO3','CH4','Fe2O3','MgO','NaCl','C3H8','SO2'],NAME={H2O:'water',CO2:'carbon dioxide',CaCO3:'chalk',NH3:'ammonia',C6H12O6:'glucose',NaHCO3:'baking soda',CH4:'methane',Fe2O3:'rust',MgO:'magnesium oxide',NaCl:'table salt',C3H8:'propane',SO2:'sulfur dioxide',O2:'oxygen',N2:'nitrogen'};
const EMP=['FeS','Fe2O3','Fe3O4','SO3','Al2O3','CO2','CH4','MgO','P2O5','Cu2S','C3H8','NO2','Fe3C'];
export const comp=f=>{const M=mm(f);return Object.entries(atoms(f)).map(([e,n])=>[e,+(AM[e]*n/M*100).toFixed(1),n])};
const G={
 bal(R){const r=pick(R,RX.filter(r=>r.l.length+r.r.length<5&&[...r.l,...r.r].some(q=>q[0]>1)&&[...r.l,...r.r].every(q=>q[0]<7)));return {kind:'bal',eq:r.s,r,text:`${r.ctx} Balance its equation.`,ans:[...r.l,...r.r].map(q=>q[0])}},
 mass(R){const f=pick(R,[...CP,'O2','N2']),n=pick(R,MOL),m=n*mm(f),el=Object.keys(atoms(f)),one=+el.reduce((t,e)=>t+AM[e],0).toFixed(3),M=mm(f);
  if(R()<.5){const g=sg(m);return pack({text:`How many moles are in ${g} g of ${NAME[f]}, ${f}?`,u:'mol',v:g/M,start:[g,'g',f],path:[toMol(f)]},[[g*M,`You multiplied by the molar mass. Grams must cancel, so ${mt(f)} g goes on the bottom.`],[M/g,'You divided the wrong way. Grams on top, molar mass on the bottom.'],[g/one,di(f)?`${f} has two atoms. Its molar mass is ${mt(f)} g, not ${one} g.`:`You counted each element once. ${f} has subscripts, so its molar mass is ${mt(f)} g.`]])}
  const a=sg(n);return pack({text:`You need ${a} mol of ${NAME[f]}, ${f}. How many grams is that?`,u:'g',v:a*M,start:[a,'mol',f],path:[toG(f)]},[[a/M,`You divided by the molar mass. Moles must cancel, so 1 mol goes on the bottom.`],[M/a,'You divided the wrong way. Each mole adds one more molar mass.'],[a*one,di(f)?`${f} has two atoms. Its molar mass is ${mt(f)} g, not ${one} g.`:`You counted each element once. ${f} has subscripts, so its molar mass is ${mt(f)} g.`]])},
 count(R){const f=pick(R,['H2O','CO2','NH3','CH4','C6H12O6','SO2']),n=pick(R,[.25,.5,1.5,2,2.5,3]),M=mm(f),k=Math.floor(R()*3);
  if(k==0){const c=sg(n*6.022);return pack({text:`A sample holds ${c}×10²³ molecules of ${f}. How many moles is that?`,u:'mol',v:c/6.022,start:[c+'×10²³','molecules',''],path:[F('1','mol',f,'6.022×10²³','molecules','')]},[[c*6.022,'You multiplied. Molecules must cancel, so 6.022×10²³ goes on the bottom.'],[6.022/c,'You divided the wrong way. Your sample goes on top.'],[c*1,'Moles count in groups of 6.022×10²³. Divide by that number.']])}
  if(k==1){const g=sg(n*M);return pack({text:`How many molecules are in ${g} g of ${NAME[f]||f}, ${f}?`,u:'×10²³ molecules',v:g/M*6.022,start:[g,'g',f],path:[toMol(f),F('6.022×10²³','molecules','','1','mol',f)]},[[g*6.022,`Grams do not count molecules. Turn ${g} g into moles first.`],[g*M*6.022,'You multiplied by the molar mass. Grams must cancel, so it goes on the bottom.'],[g/M,'That is the moles. Each mole holds 6.022×10²³ molecules.'],[g/M/6.022,'You divided by 6.022×10²³. Each mole gives that many, so multiply.']])}
  const e=pick(R,Object.keys(atoms(f)).filter(q=>atoms(f)[q]>1)),q=atoms(f)[e],a=sg(n);return pack({text:`How many ${e} atoms are in ${a} mol of ${f}?`,u:`×10²³ ${e} atoms`,v:a*6.022*q,start:[a,'mol',f],path:[F('6.022×10²³','molecules','','1','mol',f),F(String(q),e+' atoms','','1','molecules','')]},[[a*6.022,`That counts molecules. Each ${f} holds ${q} ${e} atoms.`],[a*6.022/q,`You divided by ${q}. Each molecule adds ${q} ${e} atoms, so multiply.`],[a*q,'You still need 6.022×10²³ molecules for every mole.']])},
 pct(R){const f=pick(R,['H2O','CO2','CaCO3','NH3','CO(NH2)2','Fe2O3','CH4','SO2','C6H12O6']),A=atoms(f),M=mm(f),e=pick(R,Object.keys(A)),p=A[e]*AM[e]/M*100,all=Object.values(A).reduce((a,b)=>a+b,0),nm=f=='CO(NH2)2'?'urea':NAME[f];
  if(R()<.6)return pack({text:`What percent of ${nm}, ${f}, is ${e} by mass?`,sf:4,u:'%',v:p,start:['100','%',''],path:[F(sg(A[e]*AM[e],4),'g',e,mt(f),'g',f)]},[[A[e]/all*100,'You counted atoms. Percent by mass needs the mass of each atom.'],[AM[e]/M*100,`There are ${A[e]} ${e} in ${f}. Count them all.`],[M/(A[e]*AM[e])*100,'Upside down. The part goes on top, the whole on the bottom.'],[100-p,`That is everything except ${e}.`]]);
  const m=pick(R,[25,50,80,120,150,200]),g=sg(m);return pack({text:`How many grams of ${e} are in ${g} g of ${nm}, ${f}?`,u:'g',v:m*p/100,start:[g,'g',f],path:[F(sg(A[e]*AM[e],4),'g',e,mt(f),'g',f)]},[[m*A[e]/all,'You used the share of atoms. Use the share of mass.'],[m*AM[e]/M,`There are ${A[e]} ${e} in ${f}. Count them all.`],[m*M/(A[e]*AM[e]),'Upside down. The answer cannot be heavier than the sample.'],[m*(1-p/100),`That is everything except ${e}.`]])},
 emp(R){const f=pick(R,EMP),c=comp(f);return {kind:'emp',f,c,text:`A sample is ${c.map(q=>q[1].toFixed(1)+'% '+q[0]).join(' and ')} by mass. What is its empirical formula?`,ans:c.map(q=>q[2])}},
 ratio(R){const [r,A,B]=pair(R),n=pick(R,MOL)*r.co[A],a=sg(n),k=r.co[B]/r.co[A];return pack({eq:r.s,r,text:`${r.ctx} ${lead(r,A,a,'mol')} ${goal(r,A,B,'moles')}`,u:'mol '+B,v:a*k,start:[a,'mol',A],path:[swap(r,A,B)]},[[a/k,`The ratio is upside down. ${r.co[A]} ${A} goes with ${r.co[B]} ${B}.`],[+a,'You used 1 to 1. Read the numbers in front of the formulas.'],[a*r.co[B],`You used the ${r.co[B]} but not the ${r.co[A]}. Every ${r.co[A]} ${A} goes with ${r.co[B]} ${B}.`],[a*k*mm(B),`That is grams. The question asks for moles.`]])},
 gg(R){const [r,A,B]=pair(R,(r,a,b)=>mm(a)*r.co[a]>1.9),a=sg(pick(R,MOL.slice(0,7))*r.co[A]*mm(A)),n=a/mm(A),k=r.co[B]/r.co[A],MB=mm(B);const half=f=>di(f)?mm(f)/2:0;return pack({eq:r.s,r,text:`${r.ctx} ${lead(r,A,a,'g')} ${goal(r,A,B,'grams')}`,u:'g '+B,v:n*k*MB,start:[a,'g',A],path:[toMol(A),swap(r,A,B),toG(B)]},[[a*k,'You used the ratio on grams. The equation counts moles, so change to moles first.'],[n/k*MB,`The ratio is upside down. ${r.co[A]} ${A} goes with ${r.co[B]} ${B}.`],[n*MB,`You skipped the ratio. ${r.co[A]} ${A} goes with ${r.co[B]} ${B}.`],[n*k,`That is moles of ${B}. Turn it into grams.`],[n*k*half(B),`${B} has two atoms, so one mole is ${mt(B)} g.`],[half(A)?a/half(A)*k*MB:0,`${A} has two atoms, so one mole is ${mt(A)} g.`],[a*mm(A)*k*MB,`You multiplied by the molar mass of ${A}. Grams must cancel.`]])},
 gas(R){const rs=RX.filter(r=>r.gas.length),dir=R()<.6;for(;;){const r=pick(R,rs),B=pick(R,r.gas),A=pick(R,[...r.left,...r.right].filter(x=>x!=B));if(r.right.includes(A)&&r.right.includes(B))continue;const k=r.co[B]/r.co[A];
  if(dir){const a=sg(pick(R,MOL.slice(0,6))*r.co[A]*mm(A)),n=a/mm(A);return pack({eq:r.s,r,text:`${r.ctx} ${lead(r,A,a,'g')} ${goal(r,A,B,'liters')} (STP)`,u:'L '+B,v:n*k*VM,start:[a,'g',A],path:[toMol(A),swap(r,A,B),F('22.4','L',B,'1','mol',B)]},[[n*k,'That is moles of gas. Each mole fills 22.4 L at STP.'],[n/k*VM,`The ratio is upside down. ${r.co[A]} ${A} goes with ${r.co[B]} ${B}.`],[n*VM,`You skipped the ratio. ${r.co[A]} ${A} goes with ${r.co[B]} ${B}.`],[n*k*mm(B),`That is grams of ${B}. For liters, use 22.4 L per mole.`],[a*VM*k,'Change grams to moles first.'],[n*k/VM,'You divided by 22.4. Each mole adds 22.4 L.']])}
  const a=sg(pick(R,MOL.slice(0,6))*r.co[B]*VM),n=a/VM;return pack({eq:r.s,r,text:`${r.ctx} ${lead(r,B,a,'L')} ${goal(r,B,A,'grams')} (STP)`,u:'g '+A,v:n/k*mm(A),start:[a,'L',B],path:[F('1','mol',B,'22.4','L',B),swap(r,B,A),toG(A)]},[[n/k,`That is moles of ${A}. Turn it into grams.`],[n*k*mm(A),`The ratio is upside down. ${r.co[B]} ${B} goes with ${r.co[A]} ${A}.`],[n*mm(A),`You skipped the ratio. ${r.co[B]} ${B} goes with ${r.co[A]} ${A}.`],[a/k*mm(A),'Change liters to moles first. 22.4 L is one mole at STP.'],[a/mm(B)/k*mm(A),`Liters are not grams. Divide by 22.4 L, not by the molar mass of ${B}.`]])}},
 lim(R){for(;;){const r=pick(R,RX.filter(r=>r.left.length==2)),[A,B]=r.left,C=r.right[0],x=pick(R,[.5,1,1.5,2]),y=x*pick(R,[1.25,1.5,1.75,2]),fl=R()<.5,ea=fl?x:y,eb=fl?y:x,ga=sg(ea*r.co[A]*mm(A)),gb=sg(eb*r.co[B]*mm(B));const L=fl?A:B,X=fl?B:A,gl=fl?ga:gb,gx=fl?gb:ga,cc=r.co[C]*mm(C),v=gl/mm(L)/r.co[L]*cc,other=gx/mm(X)/r.co[X]*cc;return pack({eq:r.s,r,lim:L,text:`${r.ctx} You have ${ga} g ${A} and ${gb} g ${B}. How many grams of ${C} can you make?`,u:'g '+C,v,start:[gl,'g',L],path:[toMol(L),swap(r,L,C),toG(C)],note:`${L} runs out first: ${sg(gl/mm(L))} mol ÷ ${r.co[L]} is less than ${sg(gx/mm(X))} mol ÷ ${r.co[X]}.`},[[other,`You followed ${X}, but ${L} runs out first. Divide the moles of each by its number in the equation.`],[v+other,'The two do not add up. The one that runs out first sets the limit.'],[gl/mm(L)*mm(C),`Right start, but you skipped the ratio. ${r.co[L]} ${L} makes ${r.co[C]} ${C}.`],[gl/mm(L)/r.co[C]*r.co[L]*mm(C),`The ratio is upside down. ${r.co[L]} ${L} makes ${r.co[C]} ${C}.`],[+ga+ +gb,'That is everything you put in. Some of it never reacts.']])}},
 yld(R){const p=pick(R,[60,65,70,75,80,85,90]);if(R()<.55){const t=pick(R,[24,36,50,64,88,120,136,170]),a=sg(t*p/100),T=sg(t);return pack({text:`The plan says ${T} g of product. You collect ${a} g. What is the percent yield?`,u:'%',v:a/T*100,start:['100','%',''],path:[F(a,'g','collected',T,'g','planned')]},[[T/a*100,'Upside down. What you collected goes on top.'],[(T-a)/T*100,'That is the share you lost. Yield is the share you kept.'],[T-a,'That is the missing mass. Divide what you collected by the plan.'],[a/T,'Right fraction. Multiply by 100 to make it a percent.']])}
  for(;;){const [r,A,B]=pair(R,(r,a,b)=>r.left.includes(a)&&r.right.includes(b)&&mm(a)*r.co[a]>1.9),g=sg(pick(R,[.5,1,1.5,2])*r.co[A]*mm(A)),t=g/mm(A)*r.co[B]/r.co[A]*mm(B),a=sg(t*p/100);return pack({eq:r.s,r,text:`${r.ctx} ${g} g ${A} should make ${B}. You collect ${a} g. What is the percent yield?`,u:'%',v:a/t*100,start:[g,'g',A],path:[toMol(A),swap(r,A,B),toG(B)],note:`That gives ${sg(t)} g planned. ${a} g ÷ ${sg(t)} g × 100.`},[[a/g*100,`${g} g is what went in. First find how much ${B} it should make.`],[t/a*100,'Upside down. What you collected goes on top.'],[(1-a/t)*100,'That is the share you lost. Yield is the share you kept.'],[a/(g/mm(A)*mm(B))*100,`You skipped the ratio. ${r.co[A]} ${A} makes ${r.co[B]} ${B}.`],[a/t,'Right fraction. Multiply by 100 to make it a percent.'],[t,'That is the planned mass. Compare what you collected with it.']])}}};
export const problem=(skill,R=Math.random)=>{const q=G[skill](R);q.skill=skill;q.kind=q.kind||'num';return q};
/* mulberry32, so a set of calls can be repeated */
export const rng=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};

/* ---------- reading a student's answer ---------- */
const gcd=(a,b)=>b?gcd(b,a%b):a;
export const count=(r,co)=>{const side=(L,o)=>L.reduce((t,[,f],i)=>{const A=atoms(f);for(const e in A)t[e]=(t[e]||0)+A[e]*co[i+o];return t},{});const a=side(r.l,0),b=side(r.r,r.l.length);return Object.keys(a).map(e=>[e,a[e],b[e]||0])};
/* significant figures in a typed number; trailing zeros without a point can go either way */
export const figs=raw=>{const s=String(raw).replace(/E.*/,'');if(s.includes('.')){const n=s.replace('.','').replace(/^0+/,'').length;return [n,n]}const d=s.replace(/^0+/,'');return [d.replace(/0+$/,'').length||1,d.length]};
const three=q=>`Your data has 3 significant figures, so write ${sg(q.v)}.`;
export function judge(q,x,raw=x){
 if(q.kind=='bal'){const off=count(q.r,x).filter(c=>c[1]!=c[2]);if(off.length)return {ok:0,w:`${off[0][0]}: ${off[0][1]} on the left, ${off[0][2]} on the right.`,k:'atoms not equal'};return x.reduce(gcd)>1?{ok:0,w:'It balances. Now use the smallest whole numbers.',k:'not lowest numbers'}:{ok:1}}
 if(q.kind=='emp'){const g=x.reduce(gcd),f=q.c.map((c,i)=>c[0]+(x[i]>1?x[i]:'')).join('');if(q.ans.every((n,i)=>n*g==x[i]))return g>1?{ok:0,w:'The ratio is right. An empirical formula uses the smallest whole numbers.',k:'not lowest numbers'}:{ok:1};const p=comp(f)[0];return {ok:0,w:`${f} would be ${p[1].toFixed(1)}% ${p[0]}. The sample is ${q.c[0][1].toFixed(1)}%.`,k:'formula does not match'}}
 /* figures never cost anything: the answer counts, a note explains */
 const [lo,hi]=figs(raw),max=q.sf||3;if(same(x,q.v))return hi<3?{ok:1,note:three(q)}:lo>max?{ok:1,note:`Too many digits. ${three(q)}`}:{ok:1,fig:1};
 const t=q.traps.find(t=>same(t.v,x)),fits=[2,1].find(k=>k>=lo&&k<=hi&&[q.x,q.v].some(v=>+v.toPrecision(k)==x));
 if(fits==2&&!t)return {ok:1,note:three(q)};if(fits)return {ok:0,soft:1,w:'Give three digits, so I can see your answer.'};
 if(t)return {ok:0,w:t.w,k:t.w.split('.')[0].replace(/\d[\d.×⁰-⁹]* ?/g,'').slice(0,60)};
 if(x>0){const p=Math.log10(x/q.v);if(Math.abs(p)>.5&&Math.abs(p-Math.round(p))<.005)return {ok:0,w:'Right digits, wrong decimal place.',k:'decimal place'};if(same(x,q.v,.02))return {ok:1,note:`Rounded a little early. Keep every digit until the end, then round once: ${sg(q.v)}.`};if(same(x,q.v,.035))return {ok:0,soft:1,w:'Very close. Keep every digit until the end, then round once.'}}
 return {ok:0,w:'',k:'other'}}

/* ---------- is a fraction the student built true? ---------- */
export function truth(x,r,extra=[]){const [a,u,s]=x.n,[b,v,t]=x.d,A=num(a),B=num(b);if(!(A>0&&B>0))return {ok:0,w:'Both numbers must be above zero.'};
 for(const [[p,pu,ps],[q,qu,qs],w] of extra){const fwd=pu==u&&ps==s&&qu==v&&qs==t,rev=qu==u&&qs==s&&pu==v&&ps==t;if(fwd||rev){const k=fwd?p/q:q/p;return same(A/B,k,.006)?{ok:1}:{ok:0,w}}}
 if(s==t&&s&&[u,v].sort().join()=='g,mol'){const M=mm(s),k=u=='g'?A/B:B/A;if(same(k,M,.006))return {ok:1};if(same(1/k,M,.006))return {ok:0,w:`Turned around. One mole of ${s} weighs ${mt(s)} g.`};if(di(s)&&same(k,M/2,.006))return {ok:0,w:`${s} has two atoms, so one mole weighs ${mt(s)} g.`};return {ok:0,w:`Check the molar mass of ${s}. Add up every atom in the formula.`}}
 if(u=='mol'&&v=='mol'&&r&&r.co[s]&&r.co[t]){if(same(A/B,r.co[s]/r.co[t],.006))return {ok:1};return {ok:0,w:`Check the ratio. The equation pairs ${r.co[t]} ${t} with ${r.co[s]} ${s}.`}}
 if(u=='g'&&v=='g')return {ok:0,w:'The equation counts moles, not grams. Go through moles.'};
 return {ok:0,w:'Nothing links those two directly. Take it one step at a time.'}}
const UP='⁰¹²³⁴⁵⁶⁷⁸⁹';
export const num=v=>{const m=String(v).split('×10');return m[1]?m[0]*10**+[...m[1]].map(c=>UP.indexOf(c)).join(''):+v};
