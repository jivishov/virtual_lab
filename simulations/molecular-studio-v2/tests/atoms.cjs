const {start,assert}=require('./support.cjs');
(async()=>{
  const {page,browser,doIt:d,snap,errors}=await start(1440,900,{
    args:process.env.STUDIO_SOFTWARE?['--disable-webgl']:['--enable-unsafe-swiftshader'],
    before:async p=>{
      await p.addInitScript(()=>{
        const clear=CanvasRenderingContext2D.prototype.clearRect;
        const draw=CanvasRenderingContext2D.prototype.drawImage;
        window.spheres=[];
        CanvasRenderingContext2D.prototype.clearRect=function(...args){
          if(this.canvas.id==='model')window.spheres=[];
          return clear.apply(this,args);
        };
        CanvasRenderingContext2D.prototype.drawImage=function(source,x,y,w,h){
          if(this.canvas.id==='model'&&source instanceof HTMLCanvasElement){
            window.spheres.push({x:x+w/2,y:y+h/2,r:w/2,w,h});
          }
          return draw.apply(this,arguments);
        };
      });
    }
  });
  const data=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('orbit.1.atoms')));
  const counts=()=>page.locator('#shelf [data-count]').evaluateAll(nodes=>nodes.map(n=>+n.textContent));
  const waitCloud=async name=>{
    await page.waitForSelector('#model[data-atomic-view='+name+']',{timeout:20000});
    const colors=await page.locator('#model').evaluate(c=>{
      const ctx=c.getContext('2d'),data=ctx.getImageData(0,0,c.width,c.height).data;
      let teal=0,orange=0,violet=0;
      for(let i=0;i<data.length;i+=4){
        if(data[i+3]<32)continue;
        if(data[i+1]>data[i]+35&&data[i+2]>data[i]+25)teal++;
        if(data[i]>data[i+1]+45&&data[i+1]>data[i+2]+10)orange++;
        if(data[i+2]>data[i+1]+60&&data[i+2]>data[i]+60)violet++;
      }
      return {teal,orange,violet};
    });
    assert.ok(colors.teal+colors.orange+colors.violet>150,'Cloud was blank');
    return colors;
  };
  const go=async path=>page.evaluate(async path=>{
    if(location.hash==='#'+path)return;
    await new Promise(resolve=>{addEventListener('hashchange',resolve,{once:true});location.hash=path;});
  },path);
  const typed=async text=>{await d('voice');await page.fill('#voice-text',text);await d('test-voice');};
  const drag=async kind=>{
    const source=page.locator('[data-particle='+kind+']:visible').first();
    const b=await source.boundingBox(),model=await page.locator('#model').boundingBox();
    await page.mouse.move(b.x+b.width/2,b.y+b.height/2);await page.mouse.down();
    await page.mouse.move(model.x+model.width/2,model.y+model.height/2,{steps:6});
    await page.mouse.up();
  };
  try{
    assert.deepEqual(await page.locator('#modes button').allTextContents(),['Atoms','Shapes','Builder','Reactions']);
    assert.equal(await page.locator('#modes [aria-current]').innerText(),'Atoms');
    assert.deepEqual(await counts(),[6,6,6]);
    await snap('atom-01');
    const radii=()=>page.evaluate(()=>window.spheres.map(p=>p.r));
    const first=await radii();assert.equal(first.length,18);
    await d('display');await d('depth');
    const flat=await radii();assert.equal(new Set(flat).size,2);assert.ok(new Set(first).size>9);
    await d('display');await d('depth');
    await drag('neutrons');await d('particle:neutrons:1');
    assert.deepEqual(await counts(),[6,8,6]);
    assert.match(await page.title(),/Carbon-14/);
    await d('particle:electrons:-1');
    assert.equal((await page.locator('.atom-stats b').last().innerText()),'+1');
    await d('undo');await d('redo');assert.deepEqual(await counts(),[6,8,5]);
    await d('undo');await d('shell:3');await drag('electrons');
    assert.equal((await data()).atom.occupations['3s-0'],1);
    await d('auto-shell');await d('particle:electrons:-1');
    assert.deepEqual(await counts(),[6,8,6]);
    await d('config:2p');
    const p=await waitCloud('surface');assert.ok(p.orange>1000&&p.teal>1000);
    await snap('atom-02');
    await d('occupy:1');assert.ok(await page.locator('#panel [data-do="occupy:1"]').isDisabled());
    await d('occupy:-1');await d('orbital:2p-2');await d('cloud-style:dots');
    await waitCloud('points');await d('section-plane');
    await d('scope:whole');assert.ok((await waitCloud('points')).violet>80);
    await d('scope:selected');await page.selectOption('#panel select[data-orbital=level]','7');
    await page.selectOption('#panel select[data-orbital=family]','6');await waitCloud('points');
    assert.equal(await page.locator('#panel .orbital-chip').count(),13);
    await d('occupy:1');assert.equal((await data()).atom.occupations['7i-0'],1);
    await d('menu');await d('teacher');await d('answer-key');
    const link=await page.inputValue('#activity-url');
    assert.match(link,/#atoms\/lab\./);
    assert.match(await page.locator('#sheet .key').innerText(),/Carbon-14/);
    await d('close');await d('clear-atom');assert.deepEqual(await counts(),[0,0,0]);
    await go(link.split('#')[1]);assert.equal((await data()).focus,'7i-0');
    assert.deepEqual(await counts(),[6,8,7]);
    await d('notes');await page.fill('#note-text','Changing only neutrons keeps the element the same.');
    await d('add-note');await d('close');await d('clear-atom');await d('notes');await d('open-entry:0');
    assert.deepEqual(await counts(),[6,8,7]);
    await d('library');assert.equal(await page.locator('#library-items button').count(),13);
    await d('choose:2s');assert.equal((await data()).section,true);await waitCloud('points');await snap('atom-03');
    await d('ground');assert.equal((await data()).atom.occupations['1s-0'],1);
    await go('atoms/3d');await waitCloud('surface');await snap('atom-04');
    await go('atoms/4f');await waitCloud('surface');await snap('atom-05');
    await d('periodic');assert.equal(await page.locator('.periodic-table button').count(),118);
    await d('element:Og');await d('build-atom');
    assert.deepEqual(await counts(),[118,176,118]);
    assert.equal(await page.locator('#panel .shell-row').count(),7);
    await snap('atom-06');
    await typed('Show carbon fourteen');await typed('Remove an electron');assert.deepEqual(await counts(),[6,8,5]);
    await typed('Shell three');await typed('Add electron');assert.equal((await data()).atom.occupations['3s-0'],1);
    await typed('ground state');assert.equal((await data()).atom.occupations['3s-0'],undefined);
    await typed('Show 2p');await waitCloud('surface');
    await typed('Bohr model');await go('atomic');
    await page.waitForSelector('#visor:visible');await snap('atom-07');
    await page.locator('[data-grip=left]').focus();const x=(await page.locator('#wing-left').boundingBox()).x;
    await page.keyboard.press('ArrowRight');assert.ok((await page.locator('#wing-left').boundingBox()).x>x);
    await page.click('#fold-right');assert.ok(await page.locator('#body-right').isHidden());await page.click('#fold-right');
    await d('particle:protons:1');assert.deepEqual(await counts(),[7,8,6]);
    await d('atom-model:cloud');await waitCloud('surface');
    await page.click('#v-display');await d('cloud-style:dots');await waitCloud('points');await d('depth');
    await page.keyboard.press('Escape');assert.ok(await page.locator('#visor').isVisible());
    await page.click('#v-setup');await page.click('[data-backdrop=lab]');
    await page.click('#v-tab-hands');await page.selectOption('#v-hand-pref','Left');
    await page.keyboard.press('Escape');await snap('atom-08');
    await page.keyboard.press('Escape');assert.ok(await page.locator('#visor').isHidden());
    await d('mode:shapes');assert.equal(await page.locator('body').getAttribute('data-depth'),'flat');
    await d('display');await d('depth');
    for(const key of ['builder','reactions','atoms']){
      await d('mode:'+key);assert.equal(await page.locator('body').getAttribute('data-depth'),'deep');
    }
    assert.deepEqual(await counts(),[7,8,6]);assert.deepEqual(errors,[]);
    console.log('Atomic edits, shells, clouds, snapshots, teaching tools, voice, immersion and depth passed.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
