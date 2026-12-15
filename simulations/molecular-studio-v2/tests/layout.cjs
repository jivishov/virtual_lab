const {start,assert}=require('./support.cjs');

(async()=>{
  const {browser,page,errors}=await start();
  try{
    const sizes=[[600,960],[768,1024],[800,600],[801,1100],[834,1194],[891,768],[1024,768],[1161,800],[1180,820],
      [1201,832],[1280,720],[1366,768],[1440,900],[1536,864],[1586,992],[1920,1080],[2560,1440]];
    await page.evaluate(async()=>{
      await document.fonts.ready;
      window.selectActions=(...keys)=>keys.forEach(key=>{
        const node=document.querySelector('[data-do="'+key+'"]');
        if(!node||node.disabled)throw Error('Missing '+key);
        node.click();
      });
      window.goTo=async path=>{
        if(location.hash==='#'+path)return;
        await new Promise(done=>{addEventListener('hashchange',done,{once:true});location.hash=path;});
      };
      window.checkRows=(phase,count)=>{
        const rect=el=>el.getBoundingClientRect();
        const root=document.querySelector('#sheet[open]')||document;
        const rows=root.querySelectorAll('#display-tools,.lp-palette,.lp-history,.model-actions,.actions,.segment,.ion-switch,.kit,.sites,.builder-kit,'+
          '.bond-orders,.element-tray,.dialog-foot,.compare-actions,.time-stops,.quick-edits,#modes,#filters,.top-tools,.atom-segment,.particle-stepper,#shelf .particle-tray,.v-wing-body .particle-group,.v-dock,.v-options,.v-session,.v-camera-actions,.v-mode-group');
        if(count&&root.querySelectorAll('.model-actions button').length!==count)throw Error('Unexpected model actions');
        for(const projector of [false,true]){
          document.body.classList.toggle('projector',projector);
          if(!document.body.classList.contains('immersed')&&innerWidth>800){
            const nav=rect(document.getElementById('modes'));
            const brand=rect(document.querySelector('.brand')),tools=rect(document.getElementById('tools'));
            if(nav.left<brand.right-1||nav.right>tools.left+1)throw Error('Overlapping header at '+innerWidth);
          }
          if(root===document&&document.body.dataset.mode==='lewis'){
            const board=rect(document.getElementById('lp-board'));
            const model=rect(document.getElementById('stage'));
            const hit=(a,b)=>Math.min(a.right,b.right)>Math.max(a.x,b.x)+1&&Math.min(a.bottom,b.bottom)>Math.max(a.y,b.y)+1;
            if(hit(board,model)||hit(rect(document.querySelector('.lp-title')),rect(document.querySelector('.lp-actions'))))
              throw Error('Lewis panels overlap at '+innerWidth+' '+phase);
            if(document.documentElement.scrollWidth>innerWidth+1||document.documentElement.scrollHeight>innerHeight+1)
              throw Error('Lewis workspace exceeds viewport at '+innerWidth+' '+phase);
          }
          const toolbar=rect(document.getElementById('display-tools'));
          if(root===document&&toolbar.width){
            const stage=rect(document.getElementById('stage'));
            if(toolbar.x<stage.x||toolbar.right>stage.right+1||toolbar.height>44)
              throw Error('Display controls out of bounds at '+innerWidth+' '+phase);
            for(const node of root.querySelectorAll('#model-title .nameplate,.legend,.rx-equation,.quick-edits,#view-tools')){
              const box=rect(node);
              if(box.width&&Math.min(box.right,toolbar.right)>Math.max(box.left,toolbar.left)+1&&
                Math.min(box.bottom,toolbar.bottom)>Math.max(box.top,toolbar.top)+1)
                throw Error('Display row covers '+(node.id||node.className)+' at '+innerWidth+' '+phase);
            }
          }
          for(const row of rows){
            if(!rect(row).width)continue;
            const context=[innerWidth,phase,projector?'projector':'normal',row.className||row.id].join(' ');
            if(row.scrollWidth>row.clientWidth+1)throw Error(context+' overflows by '+(row.scrollWidth-row.clientWidth));
            let last=-Infinity;
            for(const item of row.children){
              const box=rect(item);
              if(!box.width)continue;
              if(box.left<last-1)throw Error(context+' wrapped or overlapped at '+item.dataset.do);
              last=box.right;
              if(!item.matches('button,a'))continue;
              if(row.id==='display-tools'){
                // A hover hint can be wider than its button. Measure the icon itself.
                const r=rect(item.querySelector('svg'));
                if(!r.width||r.left<box.left-1||r.right>box.right+1||r.top<box.top-1||r.bottom>box.bottom+1)
                  throw Error(context+' clipped icon '+item.dataset.do);
              }else if(item.scrollWidth>item.clientWidth+1)throw Error(context+' clipped '+item.dataset.do);
              const walker=document.createTreeWalker(item,NodeFilter.SHOW_TEXT);
              for(let t=walker.nextNode();t;t=walker.nextNode()){
                const range=document.createRange();range.selectNodeContents(t);
                const lines=[...range.getClientRects()];
                if(lines.length>1&&lines.at(-1).top-lines[0].top>5)throw Error(context+' multiline '+t.data);
                if(lines.some(b=>b.left<box.left-1||b.right>box.right+1))throw Error(context+' cropped '+t.data);
              }
            }
          }
        }
        document.body.classList.remove('projector');
      };
    });
    for(const [width,height] of sizes){
      await page.setViewportSize({width,height});
      await page.evaluate(async()=>{
        const d=selectActions;
        const modelTools=()=>document.querySelector('.model-actions').closest('details').open=true;
        await goTo('atoms/c');
        checkRows('Atomic lab');
        d('library');checkRows('Atomic examples');d('close','atom-model:cloud');
        checkRows('Electron cloud');
        d('immerse');checkRows('Atomic immersion');
        document.getElementById('v-setup').click();checkRows('Camera setup');
        document.getElementById('v-camera-dialog').close();
        document.getElementById('v-exit').click();
        await goTo('lewis/ch3cn');checkRows('Lewis Pad');
        d('paper:toggle');checkRows('Rotating Lewis Pad');d('paper:toggle');
        d('library');checkRows('Lewis choices');d('close');
        d('check');checkRows('Lewis review');d('close');
        d('hint');checkRows('Lewis hints');d('close');
        await goTo('lewis/pcl3');checkRows('Lewis long title');
        await goTo('lewis/ph4');d('paper:toggle');checkRows('Unconnected drawing');d('paper:toggle','ion');checkRows('Lewis ion');
        await goTo('builder/free');
        if(!document.querySelector('[data-do="clear"]').disabled)d('clear');
        d('periodic','element:S','add-palette');
        modelTools();checkRows('Free build',3);
        d('add:C','add:C','join');modelTools();checkRows('Selected atom',4);
        await goTo('builder/transfer');modelTools();checkRows('Electron transfer',3);
        await goTo('shapes/h2o/practice');checkRows('Linked Lewis Pad');
        await goTo('shapes/brf5');d('practice');checkRows('Guided activity');
        await goTo('reactions/barium-sulfate');checkRows('Reaction player');
        d('library');checkRows('Reaction filters');
        d('close','manual');checkRows('Manual setup');
      });
    }
    await page.setViewportSize({width:1366,height:768});
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.reload();
    const list=page.locator('#panel choice-strip');
    await page.getByText('Track an atom by ID',{exact:true}).click();
    const next=list.getByRole('button',{name:'More choices'});
    const prev=list.getByRole('button',{name:'Previous choices'});
    await next.waitFor({state:'visible'});
    const atEnd=()=>list.locator('.chips').evaluate(row=>row.scrollLeft+row.clientWidth>=row.scrollWidth-1);
    for(let i=0;i<5&&!await atEnd();i++)await next.click();
    await list.locator('[data-do="scroll-choices:1"]:disabled').waitFor();
    const last=list.locator('[data-do="rx-atom:10"]');
    await last.click();
    await prev.waitFor({state:'visible'});
    assert.equal(await last.getAttribute('aria-pressed'),'true');
    assert.ok(await last.evaluate(b=>{
      const r=b.getBoundingClientRect(),p=b.parentElement.getBoundingClientRect();
      return r.left>=p.left&&r.right<=p.right;
    }));
    await prev.focus();
    await page.keyboard.press('Enter');
    await list.locator('[data-do="scroll-choices:1"]:enabled').waitFor();
    assert.deepEqual(errors,[]);
    console.log('Single-row controls passed at '+sizes.length+' tablet, laptop and desktop sizes in standard and projector modes.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
