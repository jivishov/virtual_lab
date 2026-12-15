import {MOLECULES, LETTERS} from '../molecular-studio/b06-v2/chemistry.js';
import {PM_SCALE,bondSpec, normalizedTorsion, geometryMatches} from '../molecular-studio/b06-v2/vsepr-kit.js';
import {add,sub,mul,dot,cross,unit,rad,degrees} from './optics.js';

export const catalog=['h2o','ch4','nh3','co2','bf3','so2','ch3cl','hcn','sf6','ethane','ethene','ethyne',
  ...Object.keys(MOLECULES).filter(id=>!['h2o','ch4','nh3','co2','bf3','so2','ch3cl','hcn','sf6','ethane','ethene','ethyne'].includes(id))];

// Each short explanation connects something visible to the chemistry.
const explanations={
  h2o:'Oxygen has two lone pairs. They push the O–H bonds closer together, giving water its bent shape.',
  ch4:'The four C–H bonds spread as far apart as possible. Each hydrogen points to a different corner of a tetrahedron.',
  nh3:'Three bonds and one lone pair surround nitrogen. The hydrogens form a triangular base below it.',
  co2:'Both double bonds pull electrons toward oxygen. Their pulls cancel because they point in opposite directions.',
  bf3:'Three fluorines surround boron in one flat triangle. Boron has just six electrons in its outer shell here.',
  so2:'Two bonds and a lone pair share a plane. Each double bond counts as one direction. The two S–O bonds are equivalent.',
  ch3cl:'Chlorine pulls harder on shared electrons than hydrogen does. The four pulls no longer cancel.',
  becl2:'A single gas molecule has two bonds pointing in opposite directions. Solid beryllium chloride has an extended structure.',
  ch2o:'The C=O double bond counts as one direction, just like each C–H bond. All four atoms lie in one plane.',
  hcn:'A triple bond shares three electron pairs along one direction. The hydrogen and nitrogen lie on opposite sides of carbon.',
  nh4:'Four identical N–H bonds balance each other. Their arrows cancel even though the whole ion has a +1 charge.',
  h3o:'Oxygen has three bonds and one lone pair. Its bond arrows add toward oxygen, and the whole ion carries a +1 charge.',
  ethane:'Each carbon has four neighbors. Turn the C–C single bond in the bond workshop and watch the hydrogens change position.',
  ethene:'The second shared pair makes a π bond. It keeps the two ends aligned, so all six atoms lie in one plane.',
  ethyne:'The two carbon atoms share three electron pairs. Each carbon has only two bond directions, so all four atoms line up.',
  pcl5:'In a gas molecule, three chlorines circle the middle. Two sit above and below on slightly longer bonds.',
  sf4:'A lone pair sits around the middle where it has fewer close neighbors. The four fluorines form a seesaw.',
  clf3:'Two lone pairs take positions around the middle. The three remaining bonds trace the letter T.',
  xef2:'Three lone pairs fill the middle plane. The two fluorines point straight away from each other and their pulls cancel.',
  sf6:'Six equivalent bonds form three opposite pairs around sulfur. The fluorines mark the corners of an octahedron.',
  brf5:'Four fluorines make a square. The fifth sits above bromine, opposite its lone pair.',
  xef4:'Two lone pairs point in opposite directions. The four fluorines form a square and their pulls cancel.',
  if5:'One lone pair takes a corner of an octahedron. The five fluorine atoms mark the corners of a square pyramid.',
  sef4:'Three directions lie in the middle plane, including a lone pair. The two longer bonds extend above and below it.',
  cs2:'Two C=S double bonds point in opposite directions. The identical ends make this linear molecule nonpolar.',
  sif4:'Each Si–F bond is polar. With four identical bonds pointing to the corners of a tetrahedron, the pulls cancel.',
  pcl3:'One of the four directions around phosphorus holds a lone pair. The three chlorines form the base of a pyramid.',
  scl2:'Sulfur has two bonds and two lone pairs. Both bonds pull toward chlorine, giving the bent molecule a polar side.',
  h2s:'Water and hydrogen sulfide are both bent. Their bond angles differ because oxygen and sulfur have different electronic structures.',
  bbr3:'Three bromine atoms form an equilateral triangle around boron. Their pulls balance in the plane of the molecule.',
  ocs:'The two ends pull unequally. The stronger pull toward oxygen makes this linear molecule polar.'
};
export const shortName=m=>m.name.split(' · ')[0].replace(' (formaldehyde)','');
export const formulaName=m=>shortName(m)+' '+m.formula;
export const explanation=id=>explanations[id];
export const anglesMeasured={h2o:104.5,nh3:107,h2s:92.1,pcl3:100.2,scl2:102.7};
export const shapeList=[...new Set(Object.values(MOLECULES).map(m=>m.shape))].sort();
export const anglePairs=sites=>sites.flatMap((k,i)=>['bond','other'].includes(k)?sites.flatMap((l,j)=>['bond','other'].includes(l)&&i<j?[[i,j]]:[]):[]);
export function idealDirections(m) {
  // Tip two vertices toward the viewer so all four targets can be reached.
  if (m.domains===4) {
    const a=Math.sqrt(2/3), b=1/Math.sqrt(3);
    return [[-a,-b,0],[a,-b,0],[0,b,a],[0,b,-a]];
  }
  return m.hub.vectors.map(v=>[...v]);
}
function directions(id,reference) {
  const m=MOLECULES[id], d=idealDirections(m);
  if(!reference)return d;
  const theta=rad(anglesMeasured[id]||109.47122);
  if(m.domains===4 && m.pairs===2) {
    d[0]=[-Math.sin(theta/2),-Math.cos(theta/2),0];d[1]=[-d[0][0],d[0][1],0];
  }
  if(m.domains===4 && m.pairs===1) {
    const y=-Math.sqrt((Math.cos(theta)+.5)/1.5),r=Math.sqrt(1-y*y);
    for(let i=0;i<3;i++){
      const a=(i*2/3-.5)*Math.PI;
      d[i]=[r*Math.cos(a),y,r*Math.sin(a)];
    }
    d[3]=[0,1,0];
  }
  return d;
}
export function homePose(id,reference,pairs=false) {
  const m=MOLECULES[id];
  if(m.hub.key==='linear')return reference?[-.29,.52,.03]:[0,0,0];
  if(m.hub.key==='planar')return id==='so2'?[.38,-.26,-2*Math.PI/3]:[.24,-.44,.045];
  if(m.hub.key==='tetra'&&reference&&m.pairs===2) return pairs?[-.215,-.51,-.035]:[-.245,-.49,-.055];
  if(m.hub.key==='tetra'&&reference&&m.pairs===1)return [-.49,Math.PI-.022,-.009];
  if(id==='ethane'&&reference)return [.1,-.60,-.60];
  if(m.hub.key==='tetra')return [.095,-.686,-.087];
  if(id==='xef2'&&reference&&!pairs)return [.48,.18,-Math.PI/2];
  if(id==='clf3'&&reference&&!pairs)return [.39,1.2,0];
  if((id==='sf4'||id==='sef4')&&reference)return [.62,1.93,.37];
  if(m.hub.key==='tbp')return [.537,.081,.065];
  if(id==='xef4'&&reference&&!pairs)return [1.03,.76,.013];
  if((id==='brf5'||id==='if5')&&reference)return [.64,-.74,Math.PI];
  return [.57,-.72,-.08];
}
const radii={H:.315,C:.485,N:.478,O:.463,F:.421,P:.51,S:.53,Se:.54,Br:.53,I:.54,Cl:.495,Si:.53,Xe:.56,B:.451,Be:.42};
export const radius=el=>radii[el]||.49;
const used=k=>k==='bond'||k==='other';
export function makeShape(id,opts={}) {
  const m=MOLECULES[id];
  const {reference=true,sites=m.reference,torsion=60,labels=true,pairs=false,angle=true,arrows=false,
    space=false,selected=-1,work=false,numbered=false}=opts;
  const v=directions(id,reference);
  const root='core', bonded=[],center=[0,0,0], atoms=[{id:root,el:m.center,p:center,r:radius(m.center),
    label:m.ligands.some(p=>p.group)?'C₁':m.center, badge:m.charge?'+'+m.charge:null,title:'Central atom · '+m.center}];
  const bonds=[],dipoles=[],ghosts=[];
  const maxLength=Math.max(...Object.values(m.pieces).map(p=>bondSpec(m.center,p).length));
  const siteDistance=Math.max(1.22,maxLength);
  let sum=[0,0,0];
  for(let i=0;i<sites.length;i++){
    const kind=sites[i],dir=v[i],part=m.pieces[kind],letter=LETTERS[i];
    const base={id:i,selected:selected===i,title:'Site '+letter};
    if(!used(kind)) {
      const p=mul(dir,kind==='empty'?siteDistance:Math.min(1.28,siteDistance*.84));
      if(kind==='empty'){
        atoms.push({...base,p,r:.177,label:letter,kind:'socket',title:'Place at '+letter});
        bonds.push({a:root,b:i,ghost:true});
      }else if(pairs){
        atoms.push({...base,el:'LP',p,r:.241,kind:'pair',center:root,badge:numbered?letter:null,title:'Lone pair '+letter});
      }
      ghosts.push({p:mul(dir,siteDistance),r:.36});
      continue;
    }
    const spec=bondSpec(m.center,part),p=mul(dir,spec.length),el=part.element;
    const a={...base,p,el,r:radius(el),label:part.group?'C₂':el,badge:numbered?letter:null,pairs:part.lonePairs,
      title:el+' · '+letter+' · '+spec.pm+' pm'};
    atoms.push(a);bonded.push(i);ghosts.push(a);
    bonds.push({a:root,b:i,order:part.order});
    if(arrows&&part.arrow)dipoles.push({a:root,b:i,pull:part.arrow});
    sum=add(sum,mul(dir,part.arrow));
    if(part.group){
      // Use a neighboring C–H direction as torsion zero. This also keeps
      // the entire double-bonded ethene group in the molecular plane.
      const side=v.find((d,j)=>j!==i&&Math.abs(dot(d,dir))<.99)||[0,1,0];
      const U=unit(sub(side,mul(dir,dot(side,dir)))),W=cross(dir,U);
      const axis=part.order===1?1/3:part.order===2?.5:1;
      const r=Math.sqrt(1-axis*axis);
      for(let j=0;j<part.group.hydrogens;j++){
        const phase=rad(normalizedTorsion(part,torsion))+2*Math.PI*j/part.group.hydrogens;
        const d=add(mul(dir,axis),add(mul(U,r*Math.cos(phase)),mul(W,r*Math.sin(phase))));
        const h={id:'h'+j,el:'H',p:add(p,mul(d,1.284)),r:radius('H'),title:'Hydrogen on C₂',group:i};
        atoms.push(h);bonds.push({a:i,b:h.id});ghosts.push(h);
      }
    }
  }
  const requested=opts.pick||anglePairs(sites)[defaultPair(id)];
  const valid=angle&&requested&&requested.every(i=>bonded.includes(i));
  const net=arrows&&Math.hypot(...sum)>.01?{id:root,p:mul(unit(sum),siteDistance*.91)}:null;
  const fitItems=work?[atoms[0],...ghosts]:atoms;
  return {atoms,bonds,labels,pairs,space,pmScale:PM_SCALE,angle:valid?[requested[0],root,requested[1]]:null,
    arrows:dipoles,net,pose:homePose(id,reference,pairs),fitItems,fillX:work?.665:.694,fillY:work?.61:.625,
    centerY:work?.53:.525,directions:v};
}

// Highlight one readily visible angle first. Students can measure every
// distinct pair using the angle selector or during their observation.
export function defaultPair(id) {
  const m=MOLECULES[id], pairs=anglePairs(m.reference);
  if(m.hub.key==='octa'||m.hub.key==='tbp') {
    const dirs=idealDirections(m);
    const idx=pairs.findIndex(([i,j])=>Math.abs(dot(dirs[i],dirs[j]))<.01);
    if(idx>=0)return idx;
  }
  return 0;
}
export function angleSummary(id) {
  const m=MOLECULES[id];
  if(anglesMeasured[id])return anglesMeasured[id]+'°';
  const v=idealDirections(m);
  const angles=[...new Set(anglePairs(m.reference).map(([i,j])=>+degrees(v[i],v[j]).toFixed(1)))].sort((a,b)=>a-b);
  return angles.map(n=>n+'°').join(' · ');
}
export function pairName(m,sites,pair) {
  return pair.map(i=>LETTERS[i]+' ('+m.pieces[sites[i]].element+')').join(' & ');
}
export const geometryCorrect=(m,sites)=>geometryMatches(m,sites,idealDirections(m));
