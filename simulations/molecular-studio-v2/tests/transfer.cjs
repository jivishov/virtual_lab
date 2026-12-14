const {start,assert}=require('./support.cjs');

// Observe the rendered labels and diameters, including any camera refitting.
// The same check works against both the modular and portable studios.
(async()=>{
  const {browser,page,errors}=await start(1366,768,{before:async p=>{
    await p.clock.install({time:new Date('2026-01-01T12:00:00Z')});
    await p.addInitScript(()=>{
      const ctx=CanvasRenderingContext2D.prototype;
      const {clearRect,fillText}=ctx;
      ctx.clearRect=function(...args){
        if(this.canvas.id==='model')window.drawn=[];
        return clearRect.apply(this,args);
      };
      ctx.fillText=function(text,x,y,...args){
        if(this.canvas.id==='model')window.drawn.push({text,x,y});
        return fillText.call(this,text,x,y,...args);
      };
    });
  }});
  try{
    await page.clock.pauseAt(new Date('2026-01-01T12:00:30Z'));
    await page.evaluate(async()=>{
      await document.fonts.ready;
      if(location.hash!=='#builder/transfer')await new Promise(resolve=>{
        addEventListener('hashchange',resolve,{once:true});location.hash='builder/transfer';
      });
    });
    const act=(...keys)=>page.evaluate(keys=>keys.forEach(key=>{
      const btn=document.querySelector('[data-do="'+key+'"]');
      if(!btn||btn.disabled)throw Error('Unavailable action '+key);
      btn.click();
    }),keys);
    const frame=async(ms=0)=>{
      if(ms)await page.clock.fastForward(ms);
      return page.evaluate(()=>{
        const cv=document.querySelector('#model'),box=cv.getBoundingClientRect();
        const labels=window.drawn.filter(d=>d.text!=='e⁻');
        const atoms=labels.map(({text,x,y})=>{
          const col=cv.getContext('2d').getImageData(Math.round(x),0,1,cv.height).data;
          let lo=Math.round(y),hi=lo;
          while(col[4*lo+3]>210)lo--;
          while(col[4*hi+3]>210)hi++;
          return {text,x:x+box.x,y:y+box.y,size:hi-lo-1};
        });
        return {atoms,electrons:window.drawn.length-atoms.length,caption:document.querySelector('#stage-tip').textContent};
      });
    };
    const labels=f=>f.atoms.map(a=>a.text);
    const sizes=f=>f.atoms.map(a=>a.size);
    const drag=async(source,target)=>{
      await page.mouse.move(source.x,source.y);await page.mouse.down();
      await page.mouse.move(target.x,target.y,{steps:8});await page.mouse.up();
    };
    await act('add:Na','add:Cl','add:Mg','add:O');
    const neutral=await frame();
    assert.deepEqual(labels(neutral),['Na','Cl','Mg','O']);
    await act('atom:1','atom:2');
    const halfway=await frame(500);
    assert.equal(halfway.electrons,1);
    assert.deepEqual(halfway.atoms,neutral.atoms);
    const arrival=await frame(500);
    assert.equal(arrival.electrons,0);
    assert.deepEqual(labels(arrival),['Na⁺','Cl⁻','Mg','O']);
    assert.deepEqual(sizes(arrival),sizes(neutral));
    const mid=await frame(340),salt=await frame(380);
    const [before,during,after]=[neutral,mid,salt].map(sizes);
    assert.ok(before[0]>during[0]&&during[0]>after[0]);
    assert.ok(before[1]<during[1]&&during[1]<after[1]);
    assert.deepEqual(salt.atoms.slice(2),neutral.atoms.slice(2));
    await drag(salt.atoms[3],salt.atoms[2]);
    const moving=await frame(520);
    assert.equal(moving.electrons,2);
    assert.deepEqual(sizes(moving),after);
    await frame(500);
    const ox=await frame(700);
    assert.deepEqual(labels(ox),['Na⁺','Cl⁻','Mg²⁺','O²⁻']);
    assert.deepEqual(ox.atoms.slice(0,2),salt.atoms.slice(0,2));
    assert.ok(sizes(ox)[2]<before[2]&&sizes(ox)[3]>before[3]);
    assert.match(ox.caption,/Mg loses 2.*shrinks.*O gains 2.*grows/);
    await act('undo');assert.deepEqual(sizes(await frame()),after);
    await act('redo');assert.deepEqual(sizes(await frame()),sizes(ox));

    // A rapid second transfer should wait for Mg⁺ to finish shrinking.
    await act('clear','add:Mg','add:Cl','add:Cl');
    const mg=await frame();
    await act('atom:2','atom:1','atom:1','atom:3');
    assert.deepEqual(labels(await frame(510)),['Mg','Cl','Cl']);
    await frame(510);
    const partial=await frame(710);
    assert.deepEqual(labels(partial),['Mg⁺','Cl⁻','Cl']);
    assert.equal(partial.electrons,1);
    await frame(1010);
    const final=await frame(700);
    assert.deepEqual(labels(final),['Mg²⁺','Cl⁻','Cl⁻']);
    assert.ok(sizes(mg)[0]>sizes(partial)[0]&&sizes(partial)[0]>sizes(final)[0]);
    assert.equal(sizes(partial)[1],sizes(final)[1]);

    // Dropping a tray atom on the model uses the same two-phase animation.
    await act('clear','add:Na');
    const target=(await frame()).atoms[0];
    const tile=await page.locator('[data-do="add:Cl"]').boundingBox();
    await drag({x:tile.x+tile.width/2,y:tile.y+tile.height/2},target);
    const tray=await frame(500);
    assert.equal(tray.electrons,1);assert.deepEqual(labels(tray),['Na','Cl']);
    await act('undo');assert.deepEqual(labels(await frame(2200)),['Na']);
    await act('add:Cl','display','style:space','atom:1','atom:2');
    const space=await frame(500);await frame(530);
    const filled=await frame(710);
    assert.ok(sizes(space)[0]>sizes(filled)[0]&&sizes(space)[1]<sizes(filled)[1]);
    await page.emulateMedia({reducedMotion:'reduce'});
    await act('undo','atom:2'); // Undo also restores the first selection.
    const instant=await frame();
    assert.equal(instant.electrons,0);assert.deepEqual(labels(instant),['Na⁺','Cl⁻']);
    assert.deepEqual(sizes(instant),sizes(filled));
    assert.deepEqual(errors,[]);
    console.log('Transfer timing, rendered diameters, spectators, drag, partial charges, undo and reduced motion passed.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
