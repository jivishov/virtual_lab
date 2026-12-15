const {start,assert}=require('./support.cjs');
const {studioPath}=require('../scripts/serve.cjs');

(async()=>{
  if(process.env.STUDIO_OFFLINE)return;
  const loaded=new Map();
  const {page,browser,errors}=await start(390,720,{
    context:{isMobile:true,hasTouch:true,reducedMotion:'reduce'},
    before:p=>p.on('request',req=>{
      const url=new URL(req.url());
      if(url.pathname.startsWith(studioPath))loaded.set(url.pathname.slice(studioPath.length),url.searchParams.get('v'));
    })
  });
  try{
    // The pre-Lewis app.js overwrote the navigation even with current HTML.
    // Check the URLs actually requested, including transitive module imports.
    for(const file of ['app.js','studio.css','lewis/pad.css','icons.js','render.js','sensors.js','lewis/pad.js','lewis/model.js']){
      assert.match(loaded.get(file)||'',/^[0-9a-f]{12}$/,file+' needs a versioned URL');
    }
    await page.evaluate(()=>document.fonts.ready);
    const nav=page.locator('#modes a');
    assert.deepEqual(await nav.allTextContents(),['Atoms','Lewis Pad','Shapes','Builder','Reactions']);
    for(const width of [320,360,390,412,555,556]){
      await page.setViewportSize({width,height:720});
      const bounds=await nav.evaluateAll(links=>links.map(link=>link.getBoundingClientRect().toJSON()));
      assert.ok(bounds.every((box,i)=>box.width>0&&box.x>=(bounds[i-1]?.right||0)-1&&box.right<=width&&box.top===bounds[0].top),
        'All five links should be visible on one line at '+width);
    }
    await page.setViewportSize({width:390,height:720});
    await nav.nth(1).tap();
    await page.locator('#lp-board').waitFor();
    assert.match(page.url(),/#lewis\/ch3cn$/);
    await page.reload();
    await page.locator('#lp-board').waitFor();
    const fresh=new URL(page.url());
    fresh.searchParams.set('v',loaded.get('app.js'));
    await page.goto(fresh.href);
    await page.locator('#lp-board').waitFor();
    assert.equal(await nav.nth(1).getAttribute('aria-current'),'page');
    assert.deepEqual(errors,[]);
    console.log('Versioned scripts, styles and five visible phone links passed. Lewis Pad opens by touch and survives reload.');
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
