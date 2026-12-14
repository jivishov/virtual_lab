import {test} from 'node:test';
import assert from 'node:assert/strict';
import {MOLECULES, evaluate, newBuild} from '../../molecular-studio/b06-v2/chemistry.js';
import {assemblyProblem,electronLedger} from '../../molecular-studio/b06-v2/vsepr-assembly.js';
import {CHALLENGES,assessChallenge} from '../../molecular-studio/b06-v2/challenges.js';
import * as M from '../../molecular-studio/b06-v2/molecule-model.js';
import * as I from '../../molecular-studio/b06-v2/ionic-model.js';
import * as R from '../../molecular-studio/b06-v2/reaction-model.js';
import {catalog,explanation,makeShape,anglePairs,idealDirections,anglesMeasured,geometryCorrect} from '../shape-models.js';
import {measure} from '../render.js';
import {turn,identity,sub,degrees} from '../optics.js';
import {parseCommand} from '../sensors.js';
const close=(a,b,epsilon=.001)=>assert.ok(Math.abs(a-b)<epsilon,a+' differs from '+b);

test('Every guided activity accepts its ideal structure, including ions and multi-center molecules',()=>{
  assert.equal(catalog.length,31);
  assert.deepEqual([...catalog].sort(),Object.keys(MOLECULES).sort());
  for(const id of catalog){
    const m=MOLECULES[id];
    const build={...newBuild(m),sites:[...m.reference],domainAnswer:m.domains,shape:m.shape,dipole:m.net};
    assert.ok(explanation(id),id);
    assert.equal(assemblyProblem(m,build.sites),'',id);
    const ledger=electronLedger(m,build.sites);
    assert.equal(ledger.assigned,ledger.available,id);
    const scene=makeShape(id,{...build,pairs:true,reference:false});
    assert.ok(scene.atoms.every(a=>a.p.length===3&&a.p.every(Number.isFinite)),id);
    assert.ok(evaluate(m,build,scene.directions).pass,id);
    assert.ok(!evaluate(m,{...build,domainAnswer:1},scene.directions).pass,id);
    const combinations=anglePairs(m.reference);
    assert.ok(combinations.length>0,id);
    for(const pick of combinations){
      const sc=makeShape(id,{reference:false,pick});
      const reading=measure(sc,turn(identity(),.73,-.25,.13));
      close(reading.trueAngle,measure(sc,identity()).trueAngle);
      assert.ok(reading.trueAngle>=89.99&&reading.trueAngle<=180,id);
    }
    if(anglesMeasured[id])close(measure(makeShape(id),identity()).trueAngle,anglesMeasured[id]);
    const arrows=makeShape(id,{arrows:true}).net;
    assert.equal(!!arrows,m.net!=='none',id+' dipole');
  }
});
test('Five- and six-domain checks reject misplaced lone pairs and unequal bonds',()=>{
  for(const id of ['sf4','clf3','xef2','xef4','pcl5','brf5']){
    const m=MOLECULES[id],s=m.reference.slice();
    const i=m.domains===5?0:1,j=m.domains===5?3:2;
    [s[i],s[j]]=[s[j],s[i]];
    assert.equal(geometryCorrect(m,s),false,id);
  }
});
test('Single-bond torsion preserves lengths, and double and triple bonds stay fixed',()=>{
  for(const id of ['ethane','ethene','ethyne']){
    const a=makeShape(id,{torsion:0}),b=makeShape(id,{torsion:67});
    const branch=s=>s.atoms.find(a=>a.label==='C₂');
    const tip=s=>s.atoms.find(a=>a.id==='h0');
    const d=s=>sub(tip(s).p,branch(s).p);
    close(Math.hypot(...d(a)),Math.hypot(...d(b)));
    assert.equal(degrees(d(a),d(b))>.1,id==='ethane');
  }
});
test('All seven challenges accept the target in different orders and reject missing pieces',()=>{
  assert.equal(Object.keys(CHALLENGES).length,7);
  for(const c of Object.values(CHALLENGES)){
    for(const order of [c.target.atoms,[...c.target.atoms].reverse()]){
      const graph=M.materialize(M.validate({version:1,atoms:order,bonds:c.target.bonds}));
      assert.ok(assessChallenge(c,graph).every(k=>k.pass),c.name);
      assert.ok(graph.atoms.every(a=>M.formalCharge(graph,a.id)===0));
      const noPair=M.clone(graph);
      const withPair=noPair.atoms.find(a=>a.pairs);
      if(withPair){withPair.pairs--;assert.equal(assessChallenge(c,noPair).at(-1).pass,false);}
      graph.bonds.pop();assert.equal(assessChallenge(c,graph).at(-1).pass,false);
    }
  }
  assert.equal(M.EXAMPLES.length,3);
  for(const [k] of M.EXAMPLES)assert.doesNotThrow(()=>M.validate(M.materialize(M.example(k))));
});
test('Ionic and atomic transfer accounting agree, including partial charges and reopened files',()=>{
  const g=M.fresh('transfer'),mg=M.addAtom(g,'Mg'),cl=M.addAtom(g,'Cl'),cl2=M.addAtom(g,'Cl');
  I.addTransfer(g,cl,mg);assert.equal(I.atomCharge(g,mg),1);assert.equal(I.transferSummary(g).complete,false);
  I.addTransfer(g,mg,cl2);
  const s=I.transferSummary(M.validate(g));
  assert.equal(s.formula,'MgCl₂');assert.equal(s.complete,true);assert.equal(s.netCharge,0);assert.equal(s.electronsTransferred,2);
  M.removeAtom(g,cl);assert.equal(I.atomCharge(g,mg),1);assert.equal(I.transferSummary(g).netCharge,0);
  const salt=M.fresh('ionic');
  for(const el of ['Ca','Ca','Ca','N','N'])M.addAtom(salt,el);
  assert.equal(I.ionicComposition(salt).formula,'Ca₃N₂');
});
test('Every reaction conserves element identities, atom IDs and net charge throughout playback',()=>{
  assert.equal(R.REACTIONS.length,25);
  assert.equal(new Set(R.REACTIONS.map(r=>r.type)).size,5);
  for(const rx of R.REACTIONS){
    const start=R.batch(rx.reactants),plan=R.planReaction(start,rx);
    assert.deepEqual(R.counts(start.atoms),R.counts(plan.end.atoms),rx.id);
    assert.equal(R.totalCharge(start),R.totalCharge(plan.end),rx.id);
    const atomKeys=s=>s.atoms.map(a=>a.id+a.el).sort();
    for(const t of [0,.14,.29,.5,.67,.87,1]){
      const step=R.frame(plan,t);
      assert.deepEqual(atomKeys(start),atomKeys(step),rx.id);
      assert.ok(step.atoms.every(a=>a.p.every(Number.isFinite)));
      assert.ok(step.bonds.every(b=>b.opacity>=0&&b.opacity<=1));
    }
    start.atoms.pop();assert.equal(R.validate(start,rx).ok,false,rx.id);
  }
});
test('Voice controls support independent navigation, layers, table and simple building',()=>{
  assert.equal(parseCommand(' Zoom in. ').action,'zoom-in');
  assert.equal(parseCommand('Move').action,'move');
  assert.equal(parseCommand('Open the periodic table').action,'periodic');
  assert.equal(parseCommand('Close periodic table').action,'close');
  assert.deepEqual(parseCommand('Show lone pairs'),{layer:'pairs',on:true});
  assert.deepEqual(parseCommand('Place a bond at B'),{site:1,kind:'bond'});
  assert.equal(parseCommand('Add chlorine').element,'Cl');
  assert.equal(parseCommand('Unrecognized speech'),null);
});

import {contrastWith,investigation} from '../compare.js';
import {toSurface,hitDepth} from '../surface.js';

test('Every shape has a companion and every pair has a discussion question and explanation',()=>{
  for(const a of catalog){
    assert.ok(catalog.includes(contrastWith[a])&&contrastWith[a]!==a);
    for(const b of catalog)if(a!==b){
      const [prompt,answer]=investigation(a,b);
      assert.ok(prompt.endsWith('?')&&answer.length>60);
      assert.deepEqual(investigation(b,a),[prompt,answer]);
    }
  }
});

test('Space-filling radii overlap connected atoms without altering bond length or angle',()=>{
  for(const key of catalog){
    const shape=makeShape(key),surface=toSurface(shape);
    assert.deepEqual(measure(shape,identity()),measure(surface,identity()));
    for(const edge of surface.bonds){
      const first=surface.atoms.find(a=>a.id===edge.a),second=surface.atoms.find(a=>a.id===edge.b);
      assert.ok(Math.hypot(...sub(first.p,second.p))<first.r+second.r,key);
    }
  }
  close(hitDepth({z:12,r:5,dist:3}),16);
});

test('Prediction, measurement and construction commands use the same fields as typed answers',()=>{
  assert.deepEqual(parseCommand('four domains'),{action:'domain:4'});
  assert.deepEqual(parseCommand('Shape trigonal pyramidal'),{field:'guess-shape',value:'Trigonal pyramidal'});
  assert.deepEqual(parseCommand('toward chlorine'),{field:'guess-net',value:'Cl'});
  assert.deepEqual(parseCommand('Record 109.5 degrees'),{reading:109.5});
  assert.deepEqual(parseCommand('place second bond at C'),{site:2,kind:'other'});
  assert.deepEqual(parseCommand('select atom seven'),{atom:7});
});

import {worksheet} from '../worksheet.js';

test('Each activity can produce an unfilled printable worksheet without revealing student drafts',()=>{
  const check=(mode,props)=>{
    const html=worksheet({mode,active:{...props,label:()=>'<title>',build:{reason:'PRIVATE NOTE'}}});
    assert.match(html,/&lt;title&gt;/);
    assert.match(html,/Student investigation/);
    assert.ok(!/undefined|PRIVATE NOTE|\[object Object\]/.test(html));
    if(mode==='reactions'){
      const expected=Object.keys(R.counts(R.batch(props.reaction.reactants).atoms)).length;
      assert.equal((html.split('</tbody>')[0].match(/<tr><td>/g)||[]).length,expected);
    }
  };
  for(const molecule of Object.values(MOLECULES))check('shapes',{molecule});
  for(const [id,challenge] of Object.entries(CHALLENGES))check('builder',{id,challenge});
  for(const id of ['free','ionic','transfer'])check('builder',{id});
  for(const reaction of R.REACTIONS)check('reactions',{reaction});
});

import {periodicTable} from '../../molecular-studio/b06-v2/periodic-elements.js';
const gcd=(a,b)=>b?gcd(b,a%b):a;

test('All 122 permitted ion pairings agree on formula, charge and electron transfer count',()=>{
  const elements=periodicTable.map(p=>p.symbol).filter(k=>I.ionFor(k));
  const metals=elements.filter(k=>I.ionFor(k).charge>0);
  const nonmetals=elements.filter(k=>I.ionFor(k).charge<0);
  let allowed=0,restricted=0;
  for(const metal of metals)for(const nonmetal of nonmetals){
    const a=I.ionFor(metal).charge,b=-I.ionFor(nonmetal).charge,common=gcd(a,b);
    const salt=M.fresh('ionic'),transfer=M.fresh('transfer');
    if(nonmetal==='C'&&!['Be','Mg'].includes(metal)){
      M.addAtom(salt,metal);
      assert.throws(()=>M.addAtom(salt,'C'),/single-carbon carbide/);
      restricted++;continue;
    }
    const donors=Array(b/common).fill(metal),partners=Array(a/common).fill(nonmetal);
    for(const atom of [...donors,...partners]){M.addAtom(salt,atom);M.addAtom(transfer,atom);}
    for(const donor of transfer.atoms.slice(0,donors.length)){
      for(const acceptor of transfer.atoms.slice(donors.length)){
        if(I.transferCapacity(transfer,donor.id,metal,acceptor.id))I.addTransfer(transfer,donor.id,acceptor.id);
      }
    }
    const tally=I.ionicComposition(salt),ledger=I.transferSummary(transfer);
    assert.equal(tally.netCharge,0);assert.equal(tally.units,1);
    assert.equal(ledger.netCharge,0);assert.equal(ledger.complete,true);
    assert.equal(tally.formula,ledger.formula);
    assert.equal(ledger.electronsTransferred,a*b/common);
    allowed++;
  }
  assert.equal(allowed,122);assert.equal(restricted,10);
});

test('All balanced equations have positive, relatively prime integer coefficients',()=>{
  for(const rx of R.REACTIONS){
    const coefficients=rx.reactants.concat(rx.products).map(([,n])=>n);
    assert.ok(coefficients.every(n=>Number.isInteger(n)&&n>0));
    assert.equal(coefficients.reduce(gcd),1,rx.id);
  }
});

import * as A from '../atomic/atom-model.js';
import {radial,angular,computeGeometry} from '../atomic/hydrogenic.js';
import {atomLink,fromAtomLink,restore} from '../atomic/snapshot.js';
import {perspective} from '../optics.js';

test('All 118 elements retain integer mass and bounded occupancy, with observed neutral states through uranium',()=>{
  assert.equal(A.orbitals.length,140);
  assert.deepEqual(A.levels.map(n=>A.orbitals.filter(o=>o.n===n).length),[1,4,9,16,25,36,49]);
  for(const e of periodicTable){
    const a=A.blankAtom();a.protons=e.number;
    a.neutrons=Math.round(parseFloat(e.weight.replace('[','')))-e.number;
    for(let j=0;j<e.number;j++)assert.ok(A.changeParticle(a,'electrons',1));
    A.finishAutomaticNeutral(a);
    assert.ok(A.validAtom(a),e.symbol);
    assert.equal(A.identity(a).symbol,e.symbol);
    assert.equal(A.identity(a).charge,0);
    assert.ok(!A.needsGroundArrangement(a));
    const count=A.shellCounts(a);
    assert.ok(count.every((k,j)=>k<=2*(j+1)**2));
    if(e.number<=92)assert.deepEqual(a.occupations,A.referenceOccupations(e.number));
    if(e.number===118)assert.deepEqual(count,[2,8,18,32,32,18,8]);
  }
  assert.equal(A.referenceOccupations(93),null);
  for(const [z,group,amount] of [[24,'3d',5],[29,'3d',10],[46,'4d',10],[64,'5d',1],[79,'5d',10],[90,'6d',2]]){
    const a={occupations:A.referenceOccupations(z)};
    assert.equal(A.configuration(a).find(v=>v.group.name===group).count,amount);
  }
});

test('Atomic examples, isotopes, ions, spin pairing, manual shells and assignment links agree',()=>{
  assert.equal(A.examples.length,13);
  for(const preset of A.examples){
    const {atom,focus}=A.makeExample(preset.id),i=A.identity(atom);
    assert.ok(A.validAtom(atom));
    assert.equal(i.electrons,preset.e??1);
    assert.equal(i.charge,preset.p-i.electrons);
    assert.equal(i.mass,preset.p+preset.n);
    assert.equal(A.needsGroundArrangement(atom),!!preset.excited);
    const s=restore({atom,focus,target:4,shownLevel:7,style:'dots',section:true,model:'cloud',axes:false});
    assert.deepEqual(fromAtomLink(atomLink(s)),s);
  }
  const a=A.makeExample('c').atom;
  assert.deepEqual(A.shellCounts(a).slice(0,2),[2,4]);
  assert.equal(a.occupations['2p-0'],1);assert.equal(a.occupations['2p-1'],1);
  assert.equal(A.changeParticle(a,'electrons',1,1),null);
  assert.equal(A.changeParticle(a,'electrons',1,7),'7s-0');
  assert.equal(A.changeParticle(a,'electrons',-1),'7s-0');
  assert.ok(!A.setElectron(a,A.byId.get('1s-0'),1));
  assert.ok(!A.validAtom({...a,occupations:{'2p-4':1}}));
  assert.ok(!A.validAtom({...a,occupations:{'2p-0':3}}));
  for(const bad of ['lab.119.1.12.1s-0.01000.0.0.1','lab.0.0.222.1i-0.11111.0.0.1','lab.1.-1.12.1s-0.01000.0.0.1','__proto__','',null]){
    assert.equal(fromAtomLink(bad),null);
  }
});

test('Hydrogenic nodes, orientations, phase, probability sampling and meshes use finite 3D coordinates',()=>{
  close(radial(2,0,2),0);
  close(angular(A.byId.get('2p-0'),0,Math.PI/2),0);
  assert.ok(angular(A.byId.get('2p-0'),0,0)*angular(A.byId.get('2p-0'),0,Math.PI)<0);
  for(const o of A.orbitals){
    assert.ok(Number.isFinite(angular(o,.39,1.36)));
    assert.ok(Number.isFinite(radial(o.n,o.l,.6)));
  }
  for(const id of ['1s-0','2p-0','3d-2','4f-0','7i-12']){
    const data=computeGeometry({kind:'surface',id});
    assert.ok(data.radius>0&&data.xyz.length>600);
    assert.equal(data.indices.length%3,0);
    assert.ok(data.indices.every(i=>i<data.xyz.length/3));
    assert.ok(data.xyz.every(Number.isFinite)&&data.normals.every(Number.isFinite));
    if(id!=='1s-0')assert.ok(data.signs.includes(-1)&&data.signs.includes(1));
  }
  const whole=computeGeometry({kind:'whole',occupations:A.makeExample('c').atom.occupations});
  assert.equal(whole.xyz.length,45000);
  assert.ok(whole.signs.every(s=>!s));
  assert.equal(computeGeometry({kind:'dots',id:'2s-0'}).xyz.length,39000);
});

test('Perspective changes apparent sizes and projected angles without changing a spatial measurement',()=>{
  assert.ok(perspective(1,.2)>perspective(0,.2)&&perspective(0,.2)>perspective(-1,.2));
  assert.equal(perspective(2,0),1);
  const model={atoms:[{id:1,p:[1,0,0]},{id:2,p:[0,0,0]},{id:3,p:[0,1,0]}],angle:[1,2,3]};
  const screen=[{id:1,x:10,y:0},{id:2,x:0,y:0},{id:3,x:10,y:10}];
  const reading=measure(model,identity(),screen);
  close(reading.trueAngle,90);close(reading.projection,45);
  for(const [speech,action] of [['atoms','mode:atoms'],['Add a neutron','particle:neutrons:1'],
    ['remove an electron','particle:electrons:-1'],['show 2p','config:2p'],['shell seven','shell:7'],
    ['Show electron cloud','atom-model:cloud'],['flat view','depth:off']])assert.equal(parseCommand(speech).action,action);
});
