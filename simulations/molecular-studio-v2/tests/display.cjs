const {start,assert}=require('./support.cjs');

// Use actual pointer, touch and key events. Programmatic clicks alone don't
// reproduce the browser's focus ring on this canvas.
(async()=>{
  const {page,browser,doIt,errors}=await start(1440,900,{context:{hasTouch:true,reducedMotion:'reduce'}});
  try{
    const bar=page.getByRole('toolbar',{name:'Display'});
    const tool=key=>bar.locator('[data-do="'+key+'"]');
    const pressed=async key=>await tool(key).getAttribute('aria-pressed')==='true';
    const canvas=page.locator('#model'),keys=page.locator('#model-keys');
    const compass=()=>page.locator('#orbit-compass g').evaluateAll(nodes=>nodes.map(a=>a.getAttribute('transform')));
    const go=path=>page.evaluate(path=>new Promise(done=>{
      addEventListener('hashchange',done,{once:true});location.hash=path;
    }),path);
    const checkCanvas=async keyboard=>{
      assert.ok(await canvas.evaluate(c=>document.activeElement===c));
      assert.equal(await canvas.evaluate(c=>getComputedStyle(c).outlineStyle),'none');
      assert.equal(await keys.isVisible(),keyboard);
    };
    const focus=()=>page.evaluate(()=>document.activeElement.dataset.do);
    assert.equal(await page.locator('[data-do="display"]').count(),0);
    assert.equal(await bar.locator('[tabindex="0"]').count(),1);
    assert.ok(await pressed('atom-model:bohr'));
    await tool('atom-model:bohr').focus();
    await page.keyboard.press('ArrowRight');assert.equal(await focus(),'atom-model:cloud');
    await page.keyboard.press('Enter');assert.ok(await pressed('atom-model:cloud'));
    await page.keyboard.press('ArrowRight');await page.keyboard.press('Space');
    assert.equal(await pressed('atom-axes'),false);
    assert.ok(await page.locator('#orient').isHidden());
    await page.keyboard.press('Space');
    await page.keyboard.press('End');assert.equal(await focus(),'immerse');
    await page.keyboard.press('ArrowRight');assert.equal(await focus(),'atom-model:bohr');
    await page.keyboard.press('Enter');assert.ok(await pressed('atom-model:bohr'));
    await page.locator('#panel [data-do="atom-model:cloud"]').click();
    assert.ok(await pressed('atom-model:cloud'));
    assert.ok(await page.locator('#panel').evaluate(p=>p.contains(document.activeElement)));

    await go('builder/acetonitrile');
    await doIt('add:C');await doIt('deselect');
    const r=await canvas.boundingBox();
    const x=r.x+r.width*.5,y=r.y+r.height*.53;
    await page.mouse.click(x,y);await checkCanvas(false);
    assert.match(await page.locator('.selection-head').innerText(),/Carbon/);
    await page.mouse.move(x,y);await page.mouse.down();
    await page.mouse.move(x+67,y-23,{steps:6});await page.mouse.up();
    await checkCanvas(false);
    const before=await compass();
    await page.keyboard.press('ArrowDown');await checkCanvas(true);
    assert.notDeepEqual(await compass(),before);
    await page.keyboard.press('Tab');assert.ok(await keys.isHidden());
    await page.keyboard.press('Shift+Tab');await checkCanvas(true);
    await page.touchscreen.tap(x,y);await checkCanvas(false);

    await go('shapes/h2o');
    await tool('style:space').tap();assert.ok(await pressed('style:space'));
    assert.ok(await tool('style:space').evaluate(b=>getComputedStyle(b,'::after').display!=='none'));
    await tool('style:ball').click();assert.ok(await pressed('style:ball'));
    const home=await compass(),seen=new Set();
    await doIt('spin');
    for(const view of ['front','back','top','side','oblique']){
      const key='view:'+view;
      await tool(key).click();
      assert.ok(await pressed(key));
      assert.equal(await bar.locator('[data-do^="view:"][aria-pressed=true]').count(),1);
      seen.add(JSON.stringify(await compass()));
      assert.ok(await page.locator('#popover').isHidden());
    }
    assert.equal(seen.size,5);
    assert.equal(await page.locator('#view-tools [data-do="spin"]').getAttribute('aria-pressed'),'false');
    const oblique=await compass();
    await tool('roll').click();
    assert.notDeepEqual(await compass(),oblique);
    assert.equal(await pressed('view:oblique'),false);
    await doIt('fit');assert.deepEqual(await compass(),home);

    await tool('immerse').click();await tool('view:top').click();
    await tool('view:home').click();assert.deepEqual(await compass(),home);
    await tool('projection').click();assert.equal(await pressed('projection'),false);
    await tool('immerse').click();await doIt('projection');
    await go('reactions/water');
    await tool('style:space').click();assert.ok(await pressed('style:space'));
    await tool('view:front').click();assert.ok(await pressed('view:front'));
    assert.deepEqual(errors,[]);
    console.log('Frameless selection, touch, keyboard focus, model styles, five camera views, roll and immersive controls passed.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
