const fs=require('node:fs');
const {start,assert}=require('./support.cjs');

(async()=>{
  const {page,browser,errors,doIt:d,snap}=await start(1366,768,{context:{isMobile:true,hasTouch:true,reducedMotion:'reduce'}});
  const pad=page.locator('#lp-board'),toggle=page.locator('.lp-rotate');
  const mark=k=>pad.locator('[data-mark="'+k+'"]');
  const view=()=>pad.innerHTML();
  const marks=()=>pad.evaluate(node=>Object.fromEntries([...node.querySelectorAll('[data-mark]')].map(part=>{
    const box=part.querySelector('.lp-hit').getBoundingClientRect();
    return [part.dataset.mark,[box.x+box.width/2,box.y+box.height/2,box.width,box.height].map(n=>+n.toFixed(3))];
  })));
  const preview=()=>page.locator('#model').evaluate(n=>n.toDataURL());
  const draft=()=>page.evaluate(()=>localStorage.getItem('orbit.1.lewis.ch3cn'));
  const hint=()=>page.locator('#lp-prompt').innerText();
  const count=()=>page.locator('#lp-count').innerText();
  const drag=async(el,x,y,dx,dy)=>{
    const box=await el.boundingBox(),px=box.x+x*box.width,py=box.y+y*box.height;
    await page.mouse.move(px,py);await page.mouse.down();
    await page.mouse.move(px+dx,py+dy,{steps:7});await page.mouse.up();
  };
  const download=async action=>{
    await d('menu');
    const result=page.waitForEvent('download');
    await d(action);
    return fs.readFileSync(await (await result).path());
  };
  try{
    await d('mode:lewis');
    await page.evaluate(()=>document.fonts.ready);
    await drag(mark('atom:north'),.5,.5,23,16);
    await d('deselect');
    const original=await view(),initial=await draft();
    assert.ok(initial);
    await toggle.tap();
    await mark('bond:4').tap();
    assert.match(await hint(),/Toward you · 1 shared pair/);
    const before=await preview();
    await snap('lewis-turn-near');
    await d('paper:flip');
    assert.match(await hint(),/Away from you · 1 shared pair/);
    assert.match(await mark('bond:4').getAttribute('aria-label'),/Hashed/);
    assert.equal(await count(),'16 of 16 valence electrons');
    assert.ok((await preview())!==before);
    assert.equal(await pad.locator('[aria-pressed=true]').count(),3);
    await snap('lewis-turn-far');
    await mark('bond:1').press('Enter');
    assert.match(await hint(),/Triple bond · 3 shared pairs/);
    await page.keyboard.press('ArrowDown');
    assert.ok(await mark('bond:1').evaluate(n=>n===document.activeElement));
    assert.match(await hint(),/Triple bond/);
    await page.keyboard.press('Delete');
    await page.keyboard.press('Control+z');
    assert.equal(await draft(),initial);
    await d('paper:reset');
    const afterReset=await view();
    await d('paper:roll');
    assert.notEqual(await view(),afterReset);
    const svg=(await download('save-diagram')).toString();
    assert.doesNotMatch(svg,/data-mark|NaN|undefined|Infinity/);
    assert.equal((await download('capture')).subarray(1,4).toString(),'PNG');
    await d('paper:reset');
    assert.notEqual((await download('save-diagram')).toString(),svg);
    await d('check');
    assert.match(await page.locator('#sheet-title').innerText(),/Worked example/);
    await d('close');
    await page.keyboard.press('Escape');
    assert.equal(await view(),original);
    assert.equal(await draft(),initial);
    await d('undo');
    assert.notEqual(await draft(),initial);
    await d('redo');
    assert.equal(await draft(),initial);

    // An empty-background drag enters rotation. A drag on the linked
    // model updates the drawing, and a drag over a letter does not edit it.
    await drag(pad,.05,.1,96,25);
    assert.equal(await toggle.innerText(),'Edit this view');
    const afterDrag=await view();
    await drag(page.locator('#model'),.5,.5,64,13);
    assert.notEqual(await view(),afterDrag);
    const linked=await view();
    await drag(mark('atom:nitrogen'),.5,.5,25,16);
    assert.notEqual(await view(),linked);
    await d('paper:cancel');
    assert.equal(await draft(),initial);
    assert.equal(await view(),original);
    await pad.press('ArrowRight');
    assert.ok(await pad.evaluate(b=>b.classList.contains('lp-rotating')));
    await page.keyboard.press('Escape');

    // A fast swipe on the paper must not consume the next tap as if the
    // student were stopping a page scroll.
    await page.setViewportSize({width:1024,height:768});
    const input=await page.context().newCDPSession(page);
    const touch=(type,x,y)=>input.send('Input.dispatchTouchEvent',{type:'touch'+type,
      touchPoints:type==='End'?[]:[{id:1,x:Math.round(x),y:Math.round(y)}]});
    const r=await pad.boundingBox();
    const x=r.x+16,y=r.y+r.height*.28;
    await touch('Start',x,y);
    for(let i=1;i<=10;i++)await touch('Move',x+12*i,y+3*i);
    await touch('End');await input.detach();
    assert.equal(await toggle.innerText(),'Edit this view');
    const turned=await mark('atom:nitrogen').boundingBox();
    await toggle.tap();
    await page.locator('#lp-board:not(.lp-rotating)').waitFor();
    assert.deepEqual(await mark('atom:nitrogen').boundingBox(),turned);
    assert.notEqual(await draft(),initial);
    await d('undo');
    assert.equal(await draft(),initial);

    // Accept the visible marks as an editable layout. A second visit to
    // the same angle must not add a second undo step.
    await toggle.tap();await d('paper:flip');
    const flipped=await marks();
    await toggle.tap();
    assert.deepEqual(await marks(),flipped);
    const saved=await draft();
    assert.notEqual(saved,initial);
    assert.equal(JSON.parse(saved).provided,true);
    await toggle.click();await toggle.click();
    assert.equal(await draft(),saved);
    await page.keyboard.press('Control+z');
    assert.equal(await draft(),initial);
    await page.keyboard.press('Control+Shift+z');
    assert.deepEqual(await marks(),flipped);
    await d('draw:2');await mark('bond:1').tap();
    assert.equal(await count(),'14 of 16 valence electrons');
    await d('draw:3');await mark('bond:1').tap();
    await d('draw:erase');await mark('pair:nitrogen:0').tap();
    assert.equal(await count(),'14 of 16 valence electrons');
    await d('draw:pair');await mark('atom:nitrogen').tap();
    await page.keyboard.press('Escape');
    assert.deepEqual(await marks(),flipped);
    await mark('atom:methyl').tap();await d('charge:1');
    assert.equal(JSON.parse(await draft()).atoms[0].charge,1);
    assert.deepEqual(await marks(),flipped);
    await d('undo');
    await d('check');assert.match(await page.locator('#sheet-title').innerText(),/correct/);
    await d('close');
    const completed=await draft();
    await page.reload();await pad.waitFor();await page.evaluate(()=>document.fonts.ready);
    assert.deepEqual(await marks(),flipped);
    assert.equal(await draft(),completed);
    assert.match(await mark('bond:4').getAttribute('aria-label'),/Hashed/);
    await snap('lewis-edit-view');

    // Delete an atom, draw a new one and reconnect the nitrile group.
    // Every other atom stays exactly where it was before editing.
    const [nx,ny]=flipped['atom:nitrogen'];
    await d('draw:erase');await mark('atom:nitrogen').click();
    await d('draw:N');await page.mouse.click(nx,ny);
    await d('draw:3');await mark('atom:carbon').click();await mark('atom:a1').click();
    await d('draw:pair');await mark('atom:a1').click();
    await page.keyboard.press('Escape');
    const rebuilt=await marks();
    for(const key of Object.keys(flipped).filter(k=>k.startsWith('atom:')&&k!=='atom:nitrogen')){
      assert.deepEqual(rebuilt[key],flipped[key],key);
    }
    assert.equal(await count(),'16 of 16 valence electrons');
    await d('check');assert.match(await page.locator('#sheet-title').innerText(),/correct/);await d('close');
    const rebuiltDraft=await draft();
    await d('draw:erase');await mark('pair:a1:0').click();
    await toggle.click();await d('paper:roll');
    const beforeCheck=await marks();
    await d('check');await d('paper:draw');
    assert.ok(!await page.locator('#sheet').isVisible());
    assert.deepEqual(await marks(),beforeCheck);
    assert.equal(await mark('atom:a1').getAttribute('aria-pressed'),'true');
    await d('draw:pair');
    assert.equal(await count(),'16 of 16 valence electrons');
    const correctedDraft=await draft();
    assert.notEqual(correctedDraft,rebuiltDraft);
    await d('library');await d('choose:ph4');
    await toggle.click();
    assert.ok(!await page.locator('[data-do="paper:flip"]').isVisible());
    const unconnected=await view();
    await d('paper:roll');assert.notEqual(await view(),unconnected);
    await d('paper:reset');assert.equal(await view(),unconnected);
    await d('paper:roll');const rolled=await marks();
    await pad.press('Enter');
    assert.deepEqual(await marks(),rolled);
    await d('draw:1');await mark('atom:center').tap();await mark('atom:north').tap();
    assert.equal(await count(),'2 of 8 valence electrons');
    assert.deepEqual((await marks())['atom:north'],rolled['atom:north']);
    await d('hint');await d('example');
    await page.setViewportSize({width:768,height:1024});
    await toggle.tap();await d('paper:flip');
    assert.equal((await pad.textContent()).split('⁺').length-1,2);
    await snap('lewis-turn-ion');
    const ion=await marks();
    await toggle.tap();await d('ion');await d('net:-1');await d('net:1');await d('deselect');
    assert.deepEqual(await marks(),ion);
    assert.equal((await pad.textContent()).split('⁺').length-1,2);
    await d('mode:shapes');await d('mode:lewis');
    assert.equal(await toggle.innerText(),'Rotate drawing');
    assert.deepEqual(await marks(),ion);
    await d('clear');assert.ok(await toggle.isDisabled());
    await d('undo');

    // Interrupt an animated turn by leaving the activity. No late frame
    // should move the next molecule or change a saved response.
    await page.emulateMedia({reducedMotion:'no-preference'});
    await d('paper:toggle');await d('paper:flip');await d('mode:builder');
    const nextTitle=await page.title();
    await page.waitForTimeout(920);
    assert.equal(await page.title(),nextTitle);
    assert.equal(await draft(),correctedDraft);
    assert.deepEqual(errors,[]);
    console.log('Lewis rotation, editing at a saved angle, bond tracking, preview, exports, charge, reload, undo and interruption passed.');
  }catch(e){
    console.error('At',page.url(),await hint().catch(()=>''));await snap('rotation-failure');throw e;
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
