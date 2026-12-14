// Drive the actual visor gesture state machine with camera-space landmarks.
// Time contact and release from observed detector frames, independent of FPS.
const {start,assert}=require('./support.cjs');
(async()=>{
  const {playerFrame}=await import('../atomic/visor/view-gestures.js');
  const {cameraRect}=await import('../atomic/visor/camera-framing.js');
  const {browser,page,doIt:d,errors,snap}=await start(1280,800,{
    args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'],
    before:async p=>p.addInitScript(()=>{
      window.scriptedHands=[];window.observed=0;
      const points=([x,y,mode])=>{
        const fist=mode==='fist';
        const xx=1-x-.0405,yy=y+.135;
        const list=Array.from({length:21},()=>({x:xx,y:yy,z:0}));
        list[0].y+=.096;
        for(let i=0;i<4;i++){
          const base=i*4+5,X=xx+(1.5-i)*.027,Y=yy-.024;
          list[base]={x:X,y:Y,z:0};
          list[base+1]={x:X,y:Y-.037,z:fist?-.008:0};
          list[base+2]={x:X,y:Y-(fist?.025:.076),z:fist?-.03:0};
          list[base+3]={x:X,y:Y-(fist?-.002:.111),z:fist?-.01:0};
        }
        list[4]=mode==='pinch'?{...list[8]}:{x:xx+.113,y:yy-.03,z:0};
        return list;
      };
      window.orbitOfflineDetector=async()=>({
        detect:()=>{
          observed++;
          return {landmarks:scriptedHands.map(points),handedness:scriptedHands.map((_,i)=>[{categoryName:i?'Left':'Right'}])};
        },close:()=>{}
      });
    })
  });
  try{
    await d('immerse');await page.click('#v-hands');
    await page.waitForSelector('#v-hand-shelf:visible',{timeout:15000});
    await page.waitForFunction(()=>observed>3);
    const aspect=await page.evaluate(()=>parseFloat(document.querySelector('#v-preview').style.aspectRatio));
    const bench=1280/800,area=playerFrame({x:.5,y:.5},.7,aspect,bench);
    function inverse(value,axis){
      let lo=0,hi=1;
      for(let k=0;k<22;k++){
        const t=(lo+hi)/2,rect=cameraRect(aspect,bench,.8,area,{x:t,y:t});
        const p=axis==='x'?rect.left+t*rect.width:rect.top+t*rect.height;
        if(p<value)lo=t;else hi=t;
      }
      return (lo+hi)/2;
    }
    const frame=async(list,ms=300,min=4)=>{
      const mapped=list.map(([x,y,mode])=>[inverse(x/1280,'x'),inverse(y/800,'y'),mode]);
      await page.evaluate(list=>{window.scriptedHands=list;window.observed=0;window.began=performance.now();},mapped);
      await page.waitForFunction(([ms,min])=>observed>=min&&performance.now()-began>=ms,[ms,min],{timeout:14000});
    };
    const box=await page.locator('#v-hand-sources [data-particle=neutrons]').boundingBox();
    const x=box.x+box.width*.5,y=box.y+box.height*.5;
    await frame([[x,y,'open']],480);
    assert.ok(await page.locator('#v-hand-sources [data-particle=neutrons][data-hand-hover]').count());
    await frame([[x,y,'pinch']],330);
    assert.ok(await page.locator('#v-palm.holding').isVisible());
    for(let n=1;n<=6;n++)await frame([[x+(640-x)*n/6,y+(410-y)*n/6,'pinch']],130,2);
    await page.waitForSelector('#v-palm[data-drop=ready]');
    await snap('visor-hold');
    await frame([[640,410,'open']],430);
    assert.equal(await page.locator('#body-left [data-count=neutrons]').textContent(),'7');
    await frame([],290);
    const target=await page.locator('#v-view').boundingBox();
    const tx=target.x+target.width/2,ty=target.y+target.height/2;
    for(const gesture of ['open','pinch','open'])await frame([[tx,ty,gesture]],390);
    assert.equal(await page.locator('#v-view').getAttribute('aria-pressed'),'true');
    await frame([],330);
    const axis=()=>page.locator('#axis-x').getAttribute('transform');
    const initial=await axis();
    await frame([[515,320,'open']],420);await frame([[515,320,'fist']],410);
    await frame([[587,320,'fist']],330);await frame([[650,325,'fist']],350);
    assert.notEqual(await axis(),initial);
    await frame([],370);
    const bytes=()=>page.evaluate(()=>document.getElementById('model').toDataURL().length);
    await frame([[500,315,'open'],[735,315,'open']],450);await frame([[500,315,'fist'],[735,315,'fist']],500);
    const prior=await bytes();
    await frame([[428,315,'fist'],[804,315,'fist']],350);await frame([[385,315,'fist'],[872,315,'fist']],360);
    assert.notEqual(await bytes(),prior);
    await frame([],310);await page.click('#v-exit');
    assert.deepEqual(errors,[]);
    console.log('Immersive pinch, particle placement, mode switch, grab rotation, and two-hand zoom passed.');
  }catch(e){await snap('visor-gesture-fail');throw e;}
  finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
