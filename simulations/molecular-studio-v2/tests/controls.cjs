const {start,base,assert}=require('./support.cjs');
(async()=>{
  const {page,browser,snap,errors,doIt:d}=await start(1360,870,{
    args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'],
    before:async page=>{
      await page.addInitScript(()=>{
        window.SpeechRecognition=class MockRecognition{
          start(){window.voice=this;this.onstart?.();}
          abort(){this.stopped=true;}
          say(text){this.onresult({resultIndex:0,results:[Object.assign([{transcript:text}],{isFinal:true})]});}
        };
        window.frameHands=[];
        const points=(x,y,fist)=>{
          const xx=.5-(x/innerWidth-.5)*.75, yy=.50+(y/innerHeight-.50)*.74;
          const landmarks=Array.from({length:21},()=>({x:xx,y:yy,z:0}));
          landmarks[0].y+=.096;
          landmarks[4].x+=.1;
          for(let i=0;i<4;i++){
            const base=i*4+5,X=xx+(1.5-i)*.027,Y=yy-.024;
            landmarks[base]={x:X,y:Y,z:0};
            landmarks[base+1]={x:X,y:Y-.037,z:fist?-.008:0};
            landmarks[base+2]={x:X,y:Y-(fist?.025:.076),z:fist?-.03:0};
            landmarks[base+3]={x:X,y:Y-(fist?-.002:.111),z:fist?-.01:0};
          }
          return landmarks;
        };
        window.orbitOfflineDetector=()=>({
          detect:()=>({landmarks:frameHands.map(args=>points(...args)),handedness:frameHands.map((_,i)=>[{categoryName:i?'Left':'Right'}])}),
          close:()=>{window.stopped=true;}
        });
      });
    }
  });
  const say=text=>page.evaluate(text=>window.voice.say(text),text);
  const hand=async(list,ms=450)=>{
    await page.evaluate(list=>window.frameHands=list,list);
    await page.waitForTimeout(ms);
  };
  const tap=async x=>{
    const b=await page.locator((x.startsWith('choose:')?'#sheet ':'')+'[data-do="'+x+'"]:visible').first().boundingBox();
    const cx=b.x+b.width/2,cy=b.y+b.height/2;
    await hand([[cx,cy,false]]);
    await hand([[cx,cy,true]]);
    await hand([[cx,cy,false]],520);
  };
  try{
    await d('voice'); await d('start-voice');
    await say('show ammonia');
    assert.match(await page.title(),/Ammonia/i);
    await say('show lone pairs');
    assert.equal(await page.getByRole('switch',{name:'Lone pairs'}).getAttribute('aria-checked'),'true');
    await say('Show Water'); await say('start activity');await say('Place a bond at A');await say('place a bond at bee');await say('place a lone pair at C');await say('place a lone pair at D');
    assert(await page.locator('[data-do="continue"]').isEnabled());
    await say('next step');await page.waitForSelector('#guess-shape');
    await say('Four domains');await say('Bent');await say('Toward oxygen');await say('Next step');
    await page.waitForSelector('#true-angle');await say('Record 109.5 degrees');await say('Turn view');await say('Record angle');
    await say('Reflection one');await say('Check my work');
    assert.match(await page.locator('#panel').innerText(),/All five checks passed/);
    console.log('FULL VOICE STUDY OK');
    await say('builder');await say('add carbon');await say('add oxygen');await say('undo');
    await say('open periodic table');assert(await page.locator('.table-sheet').isVisible());
    await say('close periodic table');
    await say('reactions');await say('play');await page.waitForTimeout(500);await say('pause');
    assert(+(await page.locator('#scrub').inputValue())>0);
    await say('shapes');await say('Show Methane');
    console.log('VOICE navigation, layers, placing, toolbar, table, playback OK');
    await d('hands'); await d('start-hands');
    await page.waitForSelector('body.hands-on',{timeout:15000});
    await tap('layer:labels');
    assert.equal(await page.getByRole('switch',{name:'Atom labels'}).getAttribute('aria-checked'),'false');
    const axis=()=>page.locator('#axis-x').getAttribute('transform');
    const before=await axis();
    await hand([[330,360,false]]);await hand([[330,360,true]]);await hand([[412,370,true]]);
    await hand([[486,385,true]]);await hand([[486,385,false]]);
    assert.notEqual(before,await axis());
    const photo=()=>page.evaluate(()=>document.querySelector('#model').toDataURL().length);
    const initial=await photo();
    await hand([[486,385,false],[730,385,false]]);await hand([[486,385,true],[730,385,true]]);
    await hand([[435,385,true],[786,385,true]]);await hand([[385,385,true],[841,385,true]]);
    await hand([[385,385,false],[841,385,false]]);await hand([],350);
    assert.notEqual(initial,await photo());
    await say('fit');
    await tap('library');await page.waitForTimeout(250);
    assert(await page.locator('#sheet.library-dialog').isVisible());
    await hand([],360);await tap('choose:h2o'); assert.match(await page.title(),/water/i);
    await hand([],340);
    await tap('mode:lewis');assert.ok(await page.locator('#lp-board').isVisible());
    await hand([],340);await say('Shapes');
    await say('Open Lewis Pad');await say('Show water');await say('Single bond');
    await say('Select oxygen');await say('Select hydrogen one');
    await say('Select oxygen');await say('Select hydrogen two');
    await say('Add a lone pair to oxygen');await say('Add a lone pair to oxygen');
    assert.equal(await page.locator('#lp-count').innerText(),'8 of 8 valence electrons');
    await say('Check drawing');await page.locator('.lp-results').waitFor();
    assert.match(await page.locator('#sheet-title').innerText(),/correct/);
    await say('Explore shape');await say('Four');await say('Next question');
    await say('Option three');await say('Next question');
    await say('Bent');await say('Next question');
    await say('Smaller');await say('Next question');
    await say('Polar');await say('Finish');
    assert.ok(!await page.locator('#sheet').isVisible());
    await page.waitForTimeout(350);
    const cross=await page.locator('[data-mark="bond:0"]').boundingBox();
    const handX=cross.x+cross.width*.5,handY=cross.y+cross.height*.5;
    await hand([[handX,handY,false]]);await hand([[handX,handY,true]]);
    await hand([[handX,handY,false]],540);
    assert.match(await page.locator('[data-mark="bond:0"]').getAttribute('aria-label'),/Solid wedge/);
    assert.equal(await page.locator('#lp-count').innerText(),'8 of 8 valence electrons');
    const savedWater=await page.evaluate(()=>localStorage.getItem('orbit.1.lewis.h2o'));
    const paper=page.locator('#lp-board');
    await say('Rotate drawing');await say('Follow bond one');
    await page.waitForTimeout(375);
    assert.equal(await page.locator('.lp-rotate').innerText(),'Edit this view');
    assert.match(await page.locator('#lp-prompt').innerText(),/1 shared pair/);
    const beforeTurn=await paper.innerHTML();
    await hand([],340);
    const rect=await paper.boundingBox(),x=rect.x+55,y=rect.y+85;
    await hand([[x,y,false]]);await hand([[x,y,true]]);await hand([[x+98,y+48,true]]);
    await hand([[x+183,y+55,true]]);await hand([[x+183,y+55,false]]);await hand([],340);
    const turned=await paper.innerHTML();
    assert.notEqual(turned,beforeTurn);
    await say('Turn over');await page.waitForTimeout(900);
    assert.notEqual(await paper.innerHTML(),turned);
    await say('Cancel rotation');
    assert.equal(await page.locator('.lp-rotate').innerText(),'Rotate drawing');
    assert.equal(await page.evaluate(()=>localStorage.getItem('orbit.1.lewis.h2o')),savedWater);
    await say('Rotate drawing');await say('Turn over');await page.waitForTimeout(900);
    const oxygen=paper.locator('[data-mark="atom:center"]'),position=await oxygen.boundingBox();
    await say('Edit this view');
    assert.equal(await page.locator('.lp-rotate').innerText(),'Rotate drawing');
    assert.deepEqual(await oxygen.boundingBox(),position);
    await say('Select oxygen');await say('Remove lone pair');
    assert.equal(await page.locator('#lp-count').innerText(),'6 of 8 valence electrons');
    await say('Undo');await say('Undo');
    assert.equal(await page.evaluate(()=>localStorage.getItem('orbit.1.lewis.h2o')),savedWater);
    console.log('Voice and hand rotation, cancel, edit from this angle and undo passed.');
    await say('Show phosphonium ion');await say('Select phosphorus');await say('Increase charge');
    await say('Ion charge');await say('Increase ion charge');
    assert.match(await page.locator('.lp-ion').innerText(),/\[PH₄\]⁺/);
    const ph=await page.evaluate(()=>JSON.parse(localStorage.getItem('orbit.1.lewis.ph4')));
    assert.equal(ph.atoms[0].charge,1);assert.equal(ph.ionCharge,1);assert.ok(ph.brackets);
    console.log('Lewis Pad voice construction, shape prediction, ionic charge and hand selection OK');
    await say('stop hands');assert(await page.locator('#room').evaluate(x=>!x.srcObject));
    await say('stop listening');assert(await page.evaluate(()=>voice.stopped));
    console.log('SYNTHETIC LANDMARKS gestures open/close, click, rotate, zoom, open/choose in library, simultaneous voice/gesture and cleanup OK');
    await d('voice');await d('start-voice');
    await page.evaluate(()=>voice.onerror({error:'not-allowed'}));
    assert.match(await page.locator('#sheet').innerText(),/denied/i);
    await d('close');
    await page.evaluate(()=>navigator.mediaDevices.getUserMedia=()=>Promise.reject(new DOMException('Denied','NotAllowedError')));
    await d('hands');await d('start-hands');
    await page.waitForSelector('.hands-sheet[open]');
    assert.match(await page.locator('#sheet').innerText(),/denied/i);
    assert.deepEqual(errors,[]);console.log('DENIED mic and camera fallback OK');
  }catch(e){console.log('FAIL',e,await page.locator('#sensors').innerText());await snap('gesture-failure');process.exitCode=1;}finally{await browser.close();}
})();
