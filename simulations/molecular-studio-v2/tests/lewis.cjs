const {start,assert}=require('./support.cjs');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const fs=require('node:fs');
const root=pathToFileURL(path.resolve(__dirname,'../lewis')).href+'/';

(async()=>{
  const {tasks,example}=await import(root+'model.js');
  const {questions}=await import(root+'review.js');
  const {browser,page,errors,doIt:d,snap}=await start(1440,900,{context:{hasTouch:true,reducedMotion:'reduce'}});
  const go=hash=>page.evaluate(hash=>new Promise(done=>{
    if(location.hash==='#'+hash)return done();
    addEventListener('hashchange',done,{once:true});location.hash=hash;
  }),hash);
  const mark=k=>page.locator('[data-mark="'+k+'"]');
  const button=k=>page.locator('[data-do="'+k+'"]:visible').first();
  const count=()=>page.locator('#lp-count').innerText();
  const graph=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('orbit.1.lewis.'+location.hash.split('/')[1])));
  const position=async locator=>{
    const b=await locator.boundingBox();assert.ok(b,'visible mark '+locator);
    return [b.x+b.width/2,b.y+b.height/2];
  };
  const tap=async key=>page.mouse.click(...await position(mark(key)));
  const paper=async(x,y)=>{
    const b=await page.locator('#lp-board').boundingBox();
    return [b.x+b.width*x,b.y+b.height*y];
  };
  const drag=async(start,end)=>{
    await page.mouse.move(...start);await page.mouse.down();
    await page.mouse.move(...end,{steps:8});await page.mouse.up();
  };
  const heading=()=>page.locator('#sheet-title').innerText();
  const states=() => page.evaluate(()=>document.querySelector('#model').toDataURL().length);
  try{
    assert.deepEqual(await page.locator('#modes a').allTextContents(),['Atoms','Lewis Pad','Shapes','Builder','Reactions']);
    const link=page.locator('#modes').getByRole('link',{name:'Lewis Pad',exact:true});
    assert.equal(await link.getAttribute('href'),'#lewis/ch3cn');
    if(!process.env.STUDIO_OFFLINE){
      const opened=page.context().waitForEvent('page');
      await link.click({modifiers:['ControlOrMeta']});
      const other=await opened;
      await other.locator('#lp-board').waitFor();
      assert.match(other.url(),/#lewis\/ch3cn$/);
      await other.close();
      assert.equal(await page.locator('#modes [aria-current]').innerText(),'Atoms');
    }
    await link.click();
    assert.equal(await link.getAttribute('aria-current'),'page');
    assert.match(page.url(),/#lewis\/ch3cn$/);
    await page.locator('[data-mark="atom:methyl"]').waitFor();
    await snap('lewis-acetonitrile');
    assert.equal(await count(),'16 of 16 valence electrons');
    assert.equal(await page.locator('#lp-board [data-mark^="atom:"]').count(),6);
    assert.equal(await page.locator('#lp-board [data-mark^="bond:"]').count(),5);
    assert.equal(await page.locator('#lp-board [data-mark^="pair:"]').count(),1);
    const dir=()=>mark('bond:4').getAttribute('aria-label');
    assert.match(await dir(),/Solid wedge/);
    const initial=await states();
    await page.mouse.move(...await position(mark('bond:4')));
    assert.notEqual(await states(),initial,'pointing at a drawn bond should mark its model atoms');
    await page.mouse.move(2,2);assert.equal(await states(),initial);
    await tap('bond:4');assert.match(await dir(),/Hashed wedge/);
    assert.equal(await count(),'16 of 16 valence electrons');
    assert.notEqual(await states(),initial);
    await tap('bond:4');assert.match(await dir(),/Single/);
    await page.keyboard.press('Control+z');assert.match(await dir(),/Hashed/);
    await d('redo');assert.match(await dir(),/Single/);
    await d('draw:wedge');await tap('bond:4');await page.keyboard.press('Escape');assert.match(await dir(),/Solid/);
    await tap('bond:1');assert.match(await mark('bond:1').getAttribute('aria-label'),/Triple/);
    await d('draw:2');await tap('bond:1');assert.equal(await count(),'14 of 16 valence electrons');
    await d('check');assert.match(await heading(),/Shared electron pairs/);await d('close');
    await d('undo');await d('draw:erase');await tap('pair:nitrogen:0');assert.equal(await count(),'14 of 16 valence electrons');
    await d('check');assert.match(await heading(),/Valence electron budget/);await d('close');
    assert.equal(await mark('atom:nitrogen').getAttribute('aria-pressed'),'true');
    await d('deselect');await d('draw:pair');await tap('atom:nitrogen');assert.equal(await count(),'16 of 16 valence electrons');
    await page.keyboard.press('Escape');
    const beforeDrag=await position(mark('atom:north'));
    await drag(beforeDrag,[beforeDrag[0]+42,beforeDrag[1]+14]);
    assert.ok(Math.abs((await position(mark('atom:north')))[0]-beforeDrag[0]-42)<2);
    await d('undo');
    await mark('atom:north').focus();await page.keyboard.press('ArrowRight');
    assert.ok(Math.abs((await position(mark('atom:north')))[0]-beforeDrag[0]-7)<2);
    await page.keyboard.press('Delete');assert.equal((await graph()).atoms.length,5);
    await d('undo');await d('undo');
    const beforeTurn=await states();
    const pos=await position(page.locator('#model'));
    await drag(pos,[pos[0]+70,pos[1]+10]);assert.notEqual(await states(),beforeTurn);await d('fit');
    await d('immerse');await d('view:top');await page.keyboard.press('Escape');
    await d('fit');assert.ok(await page.locator('#lp-board').isVisible());
    await d('menu');const save=page.waitForEvent('download');await d('save-diagram');
    const file=await save;
    assert.equal(file.suggestedFilename(),'lewis-ch3cn.svg');
    const image=fs.readFileSync(await file.path(),'utf8');
    assert.match(image,/Acetonitrile/);assert.ok(!image.includes('NaN'));assert.ok(!image.includes('data-mark'));
    await d('menu');const raster=page.waitForEvent('download');await d('capture');
    const png=await raster;
    assert.equal(png.suggestedFilename(),'lewis-ch3cn.png');
    const saved=fs.readFileSync(await png.path());
    assert.deepEqual([saved.readUInt32BE(16),saved.readUInt32BE(20)],[1800,1020]);
    assert.ok(saved.length>60000,'expected the 3D model and Lewis diagram in the PNG');
    await d('clear');assert.ok(await page.locator('#lp-empty').isVisible());
    await d('check');assert.match(await heading(),/Atom inventory/);await d('close');
    await d('draw:C');await page.touchscreen.tap(...await paper(.38,.47));
    await page.touchscreen.tap(...await paper(.47,.47));
    assert.equal((await graph()).atoms.length,1,'adjacent symbols need room');
    await page.touchscreen.tap(...await paper(.67,.47));
    assert.equal((await graph()).atoms.length,2);
    await d('draw:1');await drag(await position(mark('atom:a1')),await position(mark('atom:a2')));
    assert.equal((await graph()).bonds.length,1);
    await drag(await position(button('draw:H')),await position(mark('atom:a1')));
    assert.equal((await graph()).bonds.length,2);
    await drag(await position(button('draw:N')),await paper(.83,.23));
    assert.equal((await graph()).atoms.length,4);
    const draft=await graph();await d('mode:atoms');await d('mode:lewis');
    assert.deepEqual(await graph(),draft);
    // A hosted copy of the standalone HTML needs a connection only to reopen the file.
    const reload=async()=>{
      if(process.env.STUDIO_OFFLINE)await page.context().setOffline(false);
      await page.reload();
      if(process.env.STUDIO_OFFLINE)await page.context().setOffline(true);
    };
    await reload();await mark('atom:a4').waitFor();assert.deepEqual(await graph(),draft);
    await d('hint');await d('example');await d('check');assert.equal(await heading(),'Worked example');await d('close');
    await d('menu');await d('teacher');await d('answer-key');
    assert.match(await page.locator('#activity-url').inputValue(),/#lewis\/ch3cn\/practice/);
    assert.equal(await page.locator('.lp-key-drawing svg').count(),1);
    await d('projector');await d('projector');await d('close');
    await d('check');await d('try-drawing');
    assert.match(page.url(),/lewis\/ch3cn\/practice$/);
    assert.equal(await count(),'0 of 16 valence electrons');
    assert.equal(await page.locator('#lp-board [data-mark^="atom:"]').count(),6);
    await d('draw:1');await tap('atom:north');await tap('atom:methyl');
    await d('mode:shapes');assert.equal(await link.getAttribute('href'),'#lewis/ch3cn/practice');
    await d('mode:lewis');assert.match(page.url(),/ch3cn\/practice$/);
    await reload();await mark('bond:0').waitFor();
    assert.equal(await count(),'2 of 16 valence electrons');
    await go('lewis/ch3cn');assert.equal(await count(),'16 of 16 valence electrons');
    await go('lewis/ch3cn/practice');assert.equal(await count(),'2 of 16 valence electrons');
    await go('lewis/ch3cn');
    await d('library');await page.locator('#search').fill('PH4');
    assert.equal(await page.locator('.library-tile').count(),1);await d('choose:ph4');
    await d('hint');await d('example');await d('ion');await d('net:-1');await d('check');
    assert.match(await heading(),/Formal charge/);await d('close');await d('undo');
    await tap('atom:center');await d('charge:-1');await d('check');assert.match(await heading(),/Formal charge/);
    await d('close');await d('undo');await d('check');assert.equal(await heading(),'Worked example');await d('close');
    await snap('lewis-ion');
    console.log('Lewis editing, drag, touch, history, stereo, preview, library, charges, saving and teacher tools passed.');

    // Solve the activities using rendered labels and controls. Never inject the
    // solution into the application or call its private graph editor.
    for(const [id,t] of Object.entries(tasks)){
      await go('lewis/'+id);
      await d('clear');await d('start-atoms');
      const plan=example(t);
      await page.evaluate(plan=>{
        const click=k=>{const b=document.querySelector('[data-do="'+k+'"]');if(!b||b.disabled)throw Error('Unavailable '+k);b.click()};
        const atom=id=>document.querySelector('[data-mark="atom:'+id+'"]').dispatchEvent(new MouseEvent('click',{bubbles:true}));
        for(const b of plan.bonds){
          const tool='draw:'+(b.depth===1?'wedge':b.depth===-1?'hash':b.order);
          click(tool);atom(b.a);atom(b.b);click(tool);
        }
        for(const a of plan.atoms){
          if(!a.charge&&!a.lonePairs)continue;
          atom(a.id);
          for(let i=0;i<a.lonePairs;i++)click('change-pairs:1');
          for(let i=0;i<a.charge;i++)click('charge:1');
          click('deselect');
        }
        if(plan.ionCharge){click('ion');click('brackets');click('net:1');click('deselect');}
        click('check');
      },plan);
      assert.match(await heading(),/correct/,id);
      await d('geometry');
      for(const [,options,correct] of questions(t)){
        const i=options.indexOf(correct);
        await page.evaluate(i=>{
          const click=k=>document.querySelector('#sheet [data-do="'+k+'"]').click();
          click('predict:'+(i===0?1:0));
          if(!document.querySelector('[data-do="advance-shape"]').disabled)throw Error('Wrong answer accepted');
          click('predict:'+i);
          if(document.querySelector('[data-do="advance-shape"]').disabled)throw Error('Right answer rejected');
          click('advance-shape');
        },i);
      }
      assert.ok(!await page.locator('#sheet').isVisible());
    }
    await go('shapes/h2o/practice');
    const water=page.locator('#panel').getByRole('link',{name:'Lewis Pad'});
    assert.equal(await water.getAttribute('href'),'#lewis/h2o');
    await d('sketch');await page.locator('#sketch').waitFor();await d('close');
    const waterURL=new URL('#lewis/h2o',page.url());
    await water.press('Enter');await page.waitForURL(waterURL.href);
    await page.locator('#lp-board').waitFor();
    await page.goBack();await water.waitFor();
    await go('shapes/brf5/practice');
    assert.equal(await water.count(),0);
    assert.ok(await button('sketch').isVisible());
    await d('mode:shapes');await d('mode:builder');await d('mode:reactions');await d('mode:lewis');
    assert.deepEqual(errors,[]);
    console.log('All '+Object.keys(tasks).length+' Lewis drawings built and checked, including follow-up geometry questions.');
  }catch(e){
    console.error('At',page.url(),await count().catch(()=>''));await snap('lewis-failure');throw e;
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
