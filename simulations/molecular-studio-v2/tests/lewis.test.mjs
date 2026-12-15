import test from 'node:test';
import assert from 'node:assert/strict';
import {tasks,blankDrawing,example,starter,restore,atomAudits,check,feedback,
  electronCount,changeBond,addAtom,removeAtom,placeNear} from '../lewis/model.js';
import {LEWIS_SPECIES} from '../../lewis-structure-builder/structure-examples.js';
import {preview} from '../lewis/preview.js';
import {questions} from '../lewis/review.js';
import {diagramFile,paperMetrics} from '../lewis/notation.js';
import {canTilt,projectDrawing,describeBond,keepView,fitDrawing} from '../lewis/projection.js';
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
    ['rotate drawing','paper:rotate'],['turn over','paper:flip'],['back to drawing','paper:draw'],['roll drawing','paper:roll'],
    ['Edit this view','paper:draw'],['Continue drawing','paper:draw'],['Cancel rotation','paper:cancel'],
    ['Hashed wedge','draw:hash'],['Single bond','order:1'],['Lone pair','draw:pair']])assert.deepEqual(parseCommand(words),{action});
  assert.deepEqual(parseCommand('Follow bond three'),{follow:3});
});

test('Turning over reverses depth, rolling preserves it and neither changes the Lewis drawing',()=>{
  for(const task of Object.values(tasks)){
    const g=example(task),original=structuredClone(g),scene=preview(g);
    assert.ok(canTilt(g,scene));
    const view=basis=>({scene,basis,roll:0});
    const paper=basis=>projectDrawing(g,view(basis),860,495);
    const home=turn(identity(),...scene.pose),m=paper(home);
    assert.equal(m.crowded,false,task.id);
    const opposite=paper(turn(home,0,Math.PI)),rolled=paper(turn(home,0,0,Math.PI/6));
    for(const [i,b] of m.bonds.entries()){
      const z=b.depth||0;
      assert.equal(z+(opposite.bonds[i].depth||0),0);
      assert.equal(rolled.bonds[i].depth||0,z);
      if(b.order!==1)assert.equal(z,0);
      if(g.bonds[i].depth)assert.equal(z,g.bonds[i].depth,task.id+' wedge at first view');
      assert.ok(describeBond(m,i).includes(b.order+' shared pair'));
    }
    for(const a of m.atoms.values()){
      const reverse=opposite.atoms.get(a.id);
      assert.ok(Math.abs(a.x+reverse.x-m.w)<1e-6&&Math.abs(a.y-reverse.y)<1e-6);
      assert.ok(Math.abs(a.z+reverse.z)<1e-6);
    }
    for(let i=0;i<72;i++){
      const basis=turn(home,i*Math.PI/18,i*Math.PI/36,i*Math.PI/24);
      const width=[340,475,815,1350][i%4],height=[210,392,462,760][i%4];
      const frame=projectDrawing(g,view(basis),width,height);
      assert.equal(electronCount({...g,bonds:frame.bonds}),task.expected);
      for(const a of frame.atoms.values()){
        assert.ok(a.x>=frame.size&&a.x<=width-frame.size&&a.y>=frame.size&&a.y<=height-frame.size);
        assert.ok(Number.isFinite(a.scale)&&Number.isFinite(a.z));
        assert.equal(a.lonePairs,g.atoms.find(b=>b.id===a.id).lonePairs);
      }
      assert.deepEqual(frame.bonds.map(b=>b.order),g.bonds.map(b=>b.order));
      const file=diagramFile(g,task,view(basis));
      assert.doesNotMatch(file,/NaN|Infinity|undefined|data-mark|tabindex/);
      assert.equal((file.match(/<circle /g)||[]).length>=2*g.atoms.reduce((s,a)=>s+a.lonePairs,0),true);
    }
    assert.deepEqual(g,original);
    assert.ok(check(g,task).correct);
  }
});

test('Keeping a rotated view preserves the paper, 3D orientation and all seven checks after reload',()=>{
  for(const task of Object.values(tasks)){
    const g=example(task),original=structuredClone(g),scene=preview(g);
    const home=turn(identity(),...scene.pose);
    for(let i=0;i<72;i++){
      const w=[443,814,891][i%3],h=[322,404,475][i%3];
      const basis=turn(home,i*.283*Math.PI,i*.205*Math.PI,i*.125*Math.PI);
      const projection=projectDrawing(g,{scene,basis},w,h);
      const kept=keepView(g,projection);
      const saved=restore(JSON.parse(JSON.stringify(kept)),task);
      assert.deepEqual(saved,kept);
      assert.equal(check(saved,task).passed,7);
      assert.equal(electronCount(saved),task.expected);
      assert.deepEqual(saved.bonds.map(b=>b.depth),projection.bonds.map(b=>b.depth));
      const drawing=paperMetrics(w,h,saved),model=preview(saved);
      const again=projectDrawing(saved,{scene:model,basis:turn(identity(),...model.pose)},w,h);
      assert.equal(keepView(saved,again),saved,'Reopening the same view should be a no-op');
      const frame=frameBox(scene,home),keptFrame=frameBox(model,identity());
      assert.ok(Math.abs(frame.lens-keptFrame.lens)<1e-8);
      assert.ok(Math.hypot(...sub(transform(basis,frame.center),keptFrame.center))<1e-8);
      assert.ok(Math.abs(drawing.size-projection.size)<1e-8);
      for(const a of scene.atoms.filter(a=>!a.kind)){
        const expected=projection.atoms.get(a.id);
        const actual=model.atoms.find(b=>b.id===a.id);
        assert.ok(Math.hypot(...sub(transform(basis,a.p),actual.p))<1e-8,task.id+' preview');
        for(const frame of [drawing,again]){
          const {x,y,scale}=frame.atoms.get(a.id);
          assert.ok(Math.hypot(x-expected.x,y-expected.y,scale-expected.scale)<1e-8,task.id+' paper');
        }
      }
      assert.doesNotMatch(diagramFile(saved,task),/NaN|Infinity|undefined|data-mark/);
    }
    assert.deepEqual(g,original);
  }
});

test('A rolled starter stays editable on a resized page, including a change in bond direction',()=>{
  const t=tasks.ch4,g=starter(t);
  changeBond(g,'center','end0',1,-1);
  const m=projectDrawing(g,{scene:preview(g),roll:Math.PI/6},900,480);
  const kept=keepView(g,m);
  const resized=fitDrawing(kept,640,630);
  const angle=paper=>{
    const a=paper.atoms.get('center'),b=paper.atoms.get('end0');
    return Math.atan2(b.y-a.y,b.x-a.x);
  };
  assert.ok(Math.abs(angle(m)-angle(paperMetrics(640,630,resized)))<1e-8);
  const flipped=fitDrawing(fitDrawing(resized,900,480),640,630);
  assert.ok(Math.abs(flipped.layout.size-resized.layout.size)<1e-8);
  assert.deepEqual(restore(resized,t),resized);
  for(let i=1;i<=3;i++)changeBond(resized,'center','end'+i,1);
  assert.equal(check(resized,t).correct,true);
  const tilted=keepView(resized,projectDrawing(resized,{scene:preview(resized),basis:turn(identity(),.31,.53)},640,630));
  const b=tilted.bonds[0];
  assert.ok(Number.isFinite(b.tilt));
  changeBond(tilted,b.a,b.b,1,b.depth===1?-1:1);
  assert.equal(b.tilt,undefined);
  assert.equal(check(tilted,t).correct,true);
  const corrupted=structuredClone(tilted);
  corrupted.atoms[0].scale=Infinity;
  corrupted.atoms[0].pairAngles=['bad'];
  corrupted.bonds[0].tilt=99;
  const clean=restore(corrupted,t);
  assert.equal(clean.atoms[0].scale,undefined);
  assert.equal(clean.atoms[0].pairAngles,undefined);
  assert.equal(clean.bonds[0].tilt,undefined);
});

test('End-on, reversed endpoints and unfinished drawings have explicit projection behavior',()=>{
  const g=example(tasks.co2),scene=preview(g);
  const end=projectDrawing(g,{scene,basis:turn(identity(),0,Math.PI/2)},800,455);
  assert.ok(end.crowded);
  assert.ok(end.bonds.every(b=>b.order===2&&!b.depth));
  const draft=starter(tasks.ch4);
  changeBond(draft,'end0','center',1);
  const separate=preview(draft);
  assert.ok(!canTilt(draft,separate));
  const flat=angle=>projectDrawing(draft,{scene:separate,roll:angle},825,490);
  assert.equal(flat(0).spatial,false);
  assert.notEqual(flat(Math.PI/3).atoms.get('end0').x,flat(0).atoms.get('end0').x);
  assert.deepEqual(flat(Math.PI/2).bonds,draft.bonds);
  for(let i=1;i<4;i++)changeBond(draft,'end'+i,'center',1);
  const complete=preview(draft);
  assert.ok(canTilt(draft,complete));
  const m=projectDrawing(draft,{scene:complete,basis:turn(identity(),.4,.2)},840,480);
  assert.ok(m.bonds.every(b=>b.a==='center'));
  assert.ok(draft.bonds.every(b=>b.b==='center'));
  changeBond(draft,'end1','end2',1);
  assert.ok(!canTilt(draft,preview(draft)));
});
