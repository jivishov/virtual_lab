const {start,assert}=require('./support.cjs');
(async()=>{
  const {browser,page,doIt:d,errors,snap}=await start(1280,800,{
    args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--enable-unsafe-swiftshader'],
    before:async p=>p.addInitScript(()=>{
      window.tracks=[];
      const open=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia=async options=>{
        const stream=await open(options);window.tracks.push(...stream.getVideoTracks());return stream;
      };
    })
  });
  try{
    const live=()=>page.evaluate(()=>window.tracks.filter(t=>t.readyState==='live').length);
    const status=()=>page.locator('#v-camera-status').textContent();
    const click=selector=>page.locator(selector).click();
    const source=name=>click('[data-backdrop='+name+']');
    assert.equal(await live(),0);
    await d('immerse');await click('#v-setup');await source('lab');
    assert.equal(await live(),0);
    await source('room');await page.waitForSelector('#v-live-image:visible',{timeout:25000});
    assert.equal(await live(),1);
    await click('#v-mirror');
    assert.equal(await page.locator('#v-mirror').getAttribute('aria-pressed'),'false');
    await click('#v-tab-hands');await page.focus('#v-size');await page.keyboard.press('ArrowLeft');
    assert.equal(await page.locator('#v-size-out').textContent(),'79%');
    await page.focus('#v-preview');await page.keyboard.press('ArrowRight');
    await page.selectOption('#v-hand-pref','Right');
    await click('#v-tab-camera');await source('person');
    await page.waitForFunction(()=>document.getElementById('v-person').readyState===2||/unavailable/.test(document.getElementById('v-camera-status').textContent),null,{timeout:60000});
    assert.doesNotMatch(await status(),/unavailable/);
    console.log('Local person cutout ran on a camera frame.');
    await click('#v-hand-power');
    await page.waitForFunction(()=>document.getElementById('visor').dataset.tracking!=='off'||document.getElementById('v-hand-power').getAttribute('aria-pressed')==='false',null,{timeout:60000});
    assert.equal(await page.locator('#v-hand-power').getAttribute('aria-pressed'),'true',await status());
    assert.equal(await live(),1);
    await page.keyboard.press('Escape');
    await page.waitForSelector('#v-hand-shelf:visible');
    await snap('atom-camera');
    await click('#v-view');assert.ok(await page.locator('#v-hand-shelf').isHidden());
    await click('#v-tools');await click('#v-lab-controls');
    assert.ok(await page.locator('#wing-left').isVisible());
    await click('#v-hands');assert.equal(await live(),1);
    await click('#v-setup');await source('studio');assert.equal(await live(),0);
    await source('room');await page.waitForSelector('#v-live-image:visible',{timeout:25000});
    await page.keyboard.press('Escape');await click('#v-exit');
    assert.equal(await live(),0);
    await page.evaluate(()=>navigator.mediaDevices.getUserMedia=()=>Promise.reject(new DOMException('Denied','NotAllowedError')));
    await d('immerse');await click('#v-setup');await source('room');
    assert.match(await status(),/declined/);assert.equal(await live(),0);
    assert.deepEqual(errors,[]);
    console.log('Immersive camera framing, hand detector, camera sharing, release and denial passed.');
  }catch(e){console.error(await page.locator('#v-camera-status').textContent().catch(()=>''));throw e;}
  finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
