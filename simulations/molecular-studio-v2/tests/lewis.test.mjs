import test from 'node:test';
import assert from 'node:assert/strict';
import {tasks,blankDrawing,example,starter,restore,atomAudits,check,feedback,
  electronCount,changeBond,addAtom,removeAtom,placeNear} from '../lewis/model.js';
import {LEWIS_SPECIES} from '../../lewis-structure-builder/structure-examples.js';
import {preview} from '../lewis/preview.js';
import {questions} from '../lewis/review.js';
import {diagramFile} from '../lewis/notation.js';
import {coords,identity,turn,degrees,sub,transform,perspective} from '../optics.js';
import {frameBox} from '../framing.js';
import {worksheet} from '../worksheet.js';
import {parseCommand} from '../sensors.js';

test('Every original Lewis case and each starter have consistent charges, pairs and budgets',()=>{
  for(const id of Object.keys(LEWIS_SPECIES))assert.ok(tasks[id]);
  const budgets={ch3cn:16,h2o:8,nh3:8,co2:16,ch4:8,sif4:32,pcl3:26,scl2:20,cs2:16,ocs:16,h2cs:12,ph4:8};
  assert.equal(Object.keys(tasks).length,Object.keys(budgets).length);
  for(const [id,t] of Object.entries(tasks)){
    const g=example(t),report=check(g,t);
    assert.equal(electronCount(g),budgets[id],id);
    assert.ok(report.correct,id);
    assert.equal(report.expected,budgets[id]);
    assert.equal(report.passed,7);
    assert.ok(atomAudits(g).every(a=>a.charge===a.calculatedCharge));
    assert.deepEqual(restore(JSON.parse(JSON.stringify(g)),t),g);
    assert.ok(!check(starter(t),t).correct);
    for(const [question,options,answer] of questions(t)){
      assert.ok(options.includes(answer),id+' '+question+' '+answer);
    }
    assert.equal(worksheet({mode:'lewis',active:{task:t,label:()=>t.name}}).includes(t.why),false);
    const file=diagramFile(g,t);
    assert.ok(file.includes(t.formula)&&!file.includes('NaN')&&!file.includes('tabindex'));
    for(const a of g.atoms){
      if(a.lonePairs){
        a.lonePairs--;
        assert.equal(check(g,t).correct,false);
        assert.ok(feedback(g,t).includes(a.element));
        a.lonePairs++;
      }
    }
    const missing=structuredClone(g);
    removeAtom(missing,missing.atoms[0].id);
    assert.ok(!check(missing,t).correct);
    assert.ok(feedback(missing,t).includes(t.formula));
  }
});
test('Wedges keep their bond order, point outward and survive a saved drawing',()=>{
  const t=tasks.ch3cn,g=example(t),b=g.bonds.find(b=>b.b==='south');
  const before=structuredClone(b);
  for(const depth of [-1,0,1]){
    changeBond(g,'south','methyl',1,depth);
    assert.equal(b.a,'methyl');
    assert.equal(b.depth||0,depth);
    assert.equal(electronCount(g),16);
    assert.equal(check(g,t).correct,true);
    assert.deepEqual(restore(g,t),g);
  }
  assert.deepEqual(b,before);
  changeBond(g,'south','methyl',2,1);
  assert.equal(b.depth,undefined);
  assert.equal(electronCount(g),18);
  assert.equal(check(g,t).correct,false);
  assert.equal(restore({...g,atoms:[...g.atoms,g.atoms[0]]},t),null);
  assert.equal(restore(g,tasks.nh3),null);
  assert.equal(restore({...g,atoms:[{id:'x',element:'<script>'}]},t),null);
});
test('Live preview uses the drawn graph, ideal angles and physically separated atom centers',()=>{
  const theta=Math.acos(-1/3)*180/Math.PI;
  for(const t of Object.values(tasks)){
    const g=example(t),m=preview(g),basis=turn(identity(),...m.pose);
    const {center,lens}=frameBox(m,basis);
    const projected=coords(m.atoms,basis).filter(a=>!a.kind).map(a=>{
      const [x,y,z]=sub(a.p,transform(basis,center)),f=perspective(z,lens);
      return {...a,x:x*f,y:y*f,z,r:a.r*f};
    });
    assert.equal(projected.length,g.atoms.length);
    assert.equal(m.bonds.length,g.bonds.length);
    const map=new Map(projected.map(a=>[a.id,a]));
    for(const b of g.bonds)if(b.depth){
      assert.ok((map.get(b.b).z-map.get(b.a).z)*b.depth>0,t.id+' wrong direction');
    }
    for(const [i,a] of projected.entries())for(const b of projected.slice(0,i)){
      assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>(a.r+b.r)*1.12,t.id+' '+a.id+' '+b.id);
    }
    for(const a of g.atoms){
      const arms=g.bonds.filter(b=>b.a===a.id||b.b===a.id).map(b=>sub(map.get(b.a===a.id?b.b:b.a).p,map.get(a.id).p));
      const target=[null,null,180,120,theta][arms.length+a.lonePairs];
      for(const [i,u] of arms.entries())for(const v of arms.slice(0,i)){
        assert.ok(Math.abs(degrees(u,v)-target)<.001,t.id+' '+a.element);
      }
    }
    const initial=starter(t);
    assert.equal(preview(initial).bonds.length,0);
    assert.ok(!preview(initial).atoms.some(a=>a.kind==='pair'));
  }
  for(const count of [0,1,2]){
    const g=example(tasks.h2o);g.atoms[0].lonePairs=count;
    const m=preview(g);
    assert.equal(m.atoms.filter(a=>a.kind==='pair').length,count);
    const [a,b,c]=m.atoms.filter(a=>!a.kind);
    assert.ok(Math.abs(degrees(sub(b.p,a.p),sub(c.p,a.p))-[180,120,theta][count])<.001);
  }
});
test('Incomplete, disconnected, cyclic and oversubscribed drawings remain renderable',()=>{
  const g=blankDrawing();
  assert.equal(preview(g).atoms.length,0);
  let center=addAtom(g,'C',{x:.5,y:.5});
  for(let i=0;i<7;i++){
    const a=addAtom(g,'H',placeNear(g,center,1.65));changeBond(g,center.id,a.id,1);
    if(i===1)changeBond(g,g.atoms[1].id,g.atoms[2].id,1);
    const m=preview(g);
    assert.ok(m.atoms.every(b=>b.p.every(Number.isFinite)));
    assert.equal(m.bonds.length,g.bonds.length);
  }
  assert.ok(preview(g).simplified);
});
test('Ion bracket, overall charge and formal charge are checked separately',()=>{
  const g=example(tasks.ph4);
  for(const key of ['brackets','ionCharge','charge']){
    const copy=structuredClone(g);
    if(key==='charge')copy.atoms[0].charge=0;
    else copy[key]=key==='brackets'?false:0;
    assert.equal(check(copy,tasks.ph4).criteria.find(c=>c.id==='charges').ok,false);
  }
});
test('Lewis Pad voice commands keep direction separate from order',()=>{
  for(const [words,action] of [['Open Lewis Pad','mode:lewis'],['check drawing','check'],['Solid wedge','draw:wedge'],
    ['Hashed wedge','draw:hash'],['Single bond','order:1'],['Lone pair','draw:pair']])assert.deepEqual(parseCommand(words),{action});
});
