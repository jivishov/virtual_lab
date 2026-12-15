const {start,base,assert}=require('./support.cjs');
(async()=>{
const {browser,page,doIt:d}=await start(1245,755);
await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
const screens=['start','atom-model:cloud','scope:whole','atom-model:bohr,immerse','immerse,mode:shapes','compare-shapes','library','practice','sketch','mode:builder','periodic','add:C','geometry','choose:ionic','mode:reactions','balance','manual','voice','hands','notes','menu,teacher','menu,help',
  'mode:lewis','paper:toggle','paper:flip','paper:toggle,hint','check','check,geometry','library,choose:ph4,ion','clear','start-atoms','immerse'];
for(const name of screens){
 if(name!=='start')for(const cmd of name.split(','))await d(cmd);
 await page.waitForTimeout(280);
 const result=await page.evaluate(async()=>{
   const res=await axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});
   return res.violations.map(v=>[v.id,v.nodes.length,v.nodes.slice(0,2).map(n=>[n.target,n.failureSummary.slice(0,200)])]);
 });
 assert.deepEqual(result,[],name);
 if(await page.locator('#sheet').isVisible())await d('close');
}
await browser.close();console.log('Accessibility checks passed on '+screens.length+' screens and dialogs.');
})().catch(e=>{console.error(e);process.exit(1)});
