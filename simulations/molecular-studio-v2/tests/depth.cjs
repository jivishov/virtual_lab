const {start,assert}=require('./support.cjs');
const root=require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'../../molecular-studio/b06-v2')).href+'/';

// Exercise the public controls and measure the visible pixels in the
// classroom canvas. This also works with the stand-alone offline build.
(async()=>{
  const {REACTIONS,batch}=await import(root+'reaction-model.js');
  const {browser,page,errors}=await start(1440,900,{before:async p=>{
    await p.clock.install({time:new Date('2026-01-01T12:00:00Z')});
    await p.addInitScript(()=>{
      const ctx=CanvasRenderingContext2D.prototype;
      const {clearRect,fillText}=ctx;
      ctx.clearRect=function(...args){
        if(this.canvas.id==='model')window.labels=[];
        return clearRect.apply(this,args);
      };
      ctx.fillText=function(text,x,y,...args){
        if(this.canvas.id==='model')window.labels.push({text,x,y});
        return fillText.call(this,text,x,y,...args);
      };
    });
  }});
  try{
    await page.clock.pauseAt(new Date('2026-01-01T12:00:30Z'));
    await page.evaluate(()=>document.fonts.ready);
    const go=hash=>page.evaluate(hash=>new Promise(done=>{
      if(location.hash==='#'+hash)return done();
      addEventListener('hashchange',done,{once:true});location.hash=hash;
    }),hash);
    const act=(...keys)=>page.evaluate(keys=>keys.forEach(key=>{
      const btn=document.querySelector('[data-do="'+key+'"]');
      if(!btn||btn.disabled)throw Error('Unavailable action '+key);
      btn.click();
    }),keys);
    const frame=async(ms=0)=>{
      if(ms)await page.clock.fastForward(ms);
      return page.evaluate(()=>window.labels);
    };
    // Median distance to the edge ignores single rays hitting a bond.
    const carbonRadii=()=>page.evaluate(()=>{
      const cv=document.querySelector('#model');
      const pixels=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;
      return window.labels.filter(a=>a.text==='C').sort((a,b)=>a.x-b.x).map(({x,y})=>{
        const rays=[];
        for(let i=0;i<32;i++){
          const angle=i*Math.PI/16,dx=Math.cos(angle),dy=Math.sin(angle);
          let r=0;
          while(pixels[4*(Math.floor(y+r*dy)*cv.width+Math.floor(x+r*dx))+3]>190)r++;
          rays.push(r);
        }
        return rays.sort((a,b)=>a-b)[15];
      });
    });
    // Four-atom work in progress, with two carbon atoms at different depths.
    await go('builder/acetonitrile');
    await act('add:C','add:N','add:C','atom:1','add:H');
    const draft=()=>page.evaluate(()=>localStorage.getItem('orbit.1.bench.acetonitrile'));
    const before=await draft();
    assert.ok(before);
    assert.deepEqual((await frame(1800)).map(a=>a.text).sort(),['C','C','H','N']);
    const [far,near]=await carbonRadii();
    assert.ok(near>far*1.3,'Two carbon atoms should clearly differ in apparent size');
    await act('projection');
    assert.match(await page.locator('#stage-tip').textContent(),/Flat view/);
    const flat=await carbonRadii();
    assert.equal(flat.length,2);
    assert.ok(Math.abs(flat[0]-flat[1])<2,'Equal radii should match in orthographic mode');
    await act('projection');
    await frame(1800);
    assert.deepEqual(await carbonRadii(),[far,near]);
    assert.match(await page.locator('#stage-tip').textContent(),/Closer atoms/);
    await frame(1200);
    assert.match(await page.locator('#stage-tip').textContent(),/New bonds/);
    assert.equal(await draft(),before);
    console.log('Carbon radii in CSS pixels', {far,near,flat});

    await go('shapes/h2o');
    const startView=await frame(),middle=await frame(790),end=await frame(960);
    for(const view of [startView,middle,end])assert.ok(view.some(a=>a.text==='104.5°'));
    const oxygen=view=>view.find(a=>a.text==='O');
    assert.ok(Math.abs(oxygen(middle).x-oxygen(end).x)>8,'The camera should turn briefly');
    assert.deepEqual(startView,end);
    await page.emulateMedia({reducedMotion:'reduce'});
    await go('shapes/ch4');
    assert.deepEqual(await frame(),await frame(800));

    // Reopen a saved workbench, then turn the far carbon to the front.
    await go('builder/acetonitrile');
    assert.equal(await draft(),before);
    assert.deepEqual(await carbonRadii(),[far,near]);
    const canvas=await page.locator('#model').boundingBox();
    const x=canvas.x+canvas.width/2,y=canvas.y+canvas.height/2;
    await page.mouse.move(x,y);await page.mouse.down();
    await page.mouse.move(x+151,y+6,{steps:15});await page.mouse.up();
    const [left,right]=await carbonRadii();
    assert.ok(left>right*1.3,'Turning the model should reverse the apparent sizes');
    assert.equal(await draft(),before);

    for(const [width,height] of [[1440,900],[834,1194]]){
      await page.setViewportSize({width,height});
      await frame(150);
      for(const rx of REACTIONS){
        const count=batch(rx.reactants).atoms.length;
        await go('reactions/'+rx.id);
        await act('ids');
        const start=await frame();
        await act('stop:4');
        const finish=await frame();
        for(const view of [start,finish]){
          const ids=view.filter(a=>/^[A-Z][a-z]?\d+$/.test(a.text));
          assert.equal(new Set(ids.map(a=>a.text)).size,count,rx.id+' at '+width+'px');
        }
      }
    }
    assert.deepEqual(errors,[]);
    console.log('Perspective, draft preservation, motion, 3D angles and reaction visibility passed.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
