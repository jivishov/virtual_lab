const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {createServer,studioPath}=require('../scripts/serve.cjs');
const base=process.env.STUDIO_URL;
async function start(w=1440,h=900,opts={},path=base){
  const server=!path&&createServer();
  if(server){
    await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve));
    path='http://127.0.0.1:'+server.address().port+studioPath;
  }
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,
    args:['--disable-dev-shm-usage',...(opts.args||[])]});
  if(server)browser.on('disconnected',()=>server.close());
  const page=await browser.newPage({viewport:{width:w,height:h},deviceScaleFactor:opts.dpr||1,...opts.context});
  const errors=[];
  page.on('pageerror',e=>{console.error(e);errors.push(e.message)});
  page.setDefaultTimeout(6000);
  if(opts.before)await opts.before(page);
  await page.goto(path);
  if(process.env.STUDIO_OFFLINE)await page.context().setOffline(true);
  const snap=async name=>{
    if(!process.env.STUDIO_SCREENSHOTS)return;
    await page.evaluate(()=>document.fonts.ready);
    await page.waitForTimeout(230);
    await page.screenshot({path:require('node:path').join(process.env.STUDIO_SCREENSHOTS,name+'.png')});
  };
  const doIt=async cmd=>page.locator('[data-do="'+cmd+'"]:visible').first().click();
  return {browser,page,snap,doIt,errors};
}
module.exports={start,base,assert};
