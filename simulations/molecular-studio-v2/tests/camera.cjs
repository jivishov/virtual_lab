const {start,base,assert}=require('./support.cjs');
(async()=>{
 const {browser,page,doIt:d,snap,errors}=await start(1240,760,{args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--enable-unsafe-swiftshader']},process.argv[2]||base);
 page.on('console',m=>{if(m.type()==='info')console.log(m.text().slice(0,220));});
 try{
 await d('hands');await d('start-hands');
 await page.waitForFunction(()=>document.body.classList.contains('hands-on')||document.querySelector('#sheet[open] .tip'),null,{timeout:45000});
 await page.waitForTimeout(2500);
 console.log(await page.locator('#sensors').innerText());
 await snap(process.argv[3]||'mockcamera');
 assert(await page.locator('body').evaluate(b=>b.classList.contains('hands-on')));
 await d('menu');await d('room');await page.waitForTimeout(400);await snap((process.argv[3]||'mockcamera')+'room');
 await d('stop-hands');assert(await page.locator('#room').evaluate(el=>el.srcObject.active));
 await d('room');assert(await page.locator('#room').evaluate(el=>!el.srcObject));
 console.log('DETECTOR, BACKDROP, STOP OK');assert.deepEqual(errors,[]);
 }catch(e){console.log('failure:',e,await page.locator('#sheet').innerText());process.exitCode=1;}finally{await browser.close();}
})();
