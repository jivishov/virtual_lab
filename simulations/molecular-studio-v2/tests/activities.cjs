const {start,base,assert}=require('./support.cjs');
const root=require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'../../molecular-studio/b06-v2')).href+'/';
(async()=>{
 const {MOLECULES}=await import(root+'chemistry.js');
 const {CHALLENGES}=await import(root+'challenges.js');
 const {REACTIONS}=await import(root+'reaction-model.js');
 const {browser,page,snap,errors}=await start(1440,900,{},process.argv[2]||base);
 page.on('requestfailed',r=>console.log('Request failed',r.url().slice(0,120),r.failure()?.errorText));
 try{
   await page.evaluate(()=>{
     window.test={
       d(action){const item=document.querySelector('[data-do="'+action+'"]');if(!item||item.disabled)throw new Error(action+' missing or disabled');item.click();},
       change(id,s){const input=document.getElementById(id);if(!input)throw Error(id+' missing');input.value=s;input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));},
       check(s){const node=document.querySelector('#panel');if(!node.textContent.includes(s))throw Error('Not found: '+s+' in '+node.textContent.slice(0,500));},
       async go(url){
         if(location.hash==='#'+url)return;
         await new Promise(done=>{window.addEventListener('hashchange',done,{once:true});location.hash=url;});
       }
     };
   });
   const t0=Date.now();
   for(const [id,m] of Object.entries(MOLECULES)){
     const rec=await page.evaluate(async ({id,m})=>{
        const {d,change,check,go}=window.test;
        await go('shapes/'+id);
        check(m.shape);
        d('compare-shapes');d('compare-pairs');d('compare-pulls');d('compare-reset');d('close');
        d('display');d('style:space');d('display');d('style:ball');
        d('layer:pairs');d('layer:arrows');d('layer:angle');d('bond-workshop');d('bond-look');d('close');
        d('practice');
        for(const [i,k] of m.reference.entries()){d('piece:'+k);d('site:'+i);}
        d('continue');d('domain:'+m.domains);change('guess-shape',m.shape);change('guess-net',m.net);d('continue');
        for(let j=0;j<2;j++){const angle=document.querySelector('#true-angle').textContent.replace('°','');change('reading',angle);d('record');if(!j)d('turn-view');}
        change('reflection','My 3D reading is unchanged.');d('continue');check('All five checks passed');d('compare');d('compare');
        return document.title;
     },{id,m});
     assert.match(rec,/Molecular Studio/);
   }
   console.log('31 complete shape studies in',Date.now()-t0,'ms');
   for(const [id,c] of Object.entries(CHALLENGES)){
     const rec=await page.evaluate(async ({id,c})=>{
       const {d,change,check,go}=window.test;
       await go('builder/'+id);
       const g=c.target, a=g.atoms;
       const idFor=new Map();
       const next=[{node:a[0]}];const used=new Set();
       function select(n){
         const item=document.querySelector('[data-do="atom:'+n+'"]');
         if(item.getAttribute('aria-pressed')!=='true')item.click();
       }
       while(next.length){
         const {node,parent,order}=next.shift();
         if(used.has(node.id))continue;
         if(parent){select(idFor.get(parent));d('order:'+order);}
         d('add:'+node.element);
         used.add(node.id);idFor.set(node.id,used.size);
         for(const e of g.bonds){
           if(e.a!==node.id&&e.b!==node.id)continue;
           const to=e.a===node.id?e.b:e.a;
           if(!used.has(to))next.push({node:a.find(x=>x.id===to),parent:node.id,order:e.order});
         }
       }
       for(const entry of a){
         if(entry.pairs){select(idFor.get(entry.id));for(let i=0;i<entry.pairs;i++)d('add-pair');}
       }
       d('check');check('Next challenge');
       return document.title;
     },{id,c});
     assert.match(rec,/Molecular Studio/);
   }
   console.log('7 challenge solutions built through UI');
   for(const rx of REACTIONS){
     const rec=await page.evaluate(async rx=>{
       const {d,change,check,go}=window.test;
       await go('reactions/'+rx.id);
       check('Reactants ready');d('balance');
       for(const [i,[formula,count]] of rx.reactants.concat(rx.products).entries()){
         for(let n=1;n<count;n++)d('coeff:'+i+':1');
       }
       d('balanced');d('reveal');d('ids');d('rx-atom:1');
       if(!document.querySelector('.rx-equation').innerText.includes('?'))throw Error(rx.id+' previewed hidden products');
       d('stop:1');d('stop:2');d('stop:3');d('stop:4');check('Products formed');
       if(document.querySelector('.rx-equation').innerText.includes('?'))throw Error(rx.id+' did not reveal the products');
       d('rx-info');d('close');d('rewind');d('manual');
       for(const [sym,n] of rx.reactants){for(let i=0;i<n;i++)d('species:'+sym);}
       d('play');d('play');d('stop:4');check('Products formed');
       return document.title;
     },rx);
     assert.match(rec,/Molecular Studio/);
   }
   console.log('25 reaction scenarios OK',Date.now()-t0,'ms total');
   assert.deepEqual(errors,[]);console.log('ALL PASS');
 }catch(e){await snap('fail-all');console.log('failure:',e,'url',page.url(),await page.locator('#toast').textContent());process.exitCode=1;}finally{await browser.close();}
})();
