import {button,icon,esc} from './ui.js';

// Pick the face you want to look at. Only the rear view shows the front
// edges dashed, so it stays distinct even on a monochrome projector.
function cube(face){
  const faces={
    front:'M2.5 8.5H15.5V21H2.5Z',
    side:'M15.5 8.5 21.5 3V15.5L15.5 21Z',
    top:'M2.5 8.5 8.5 3H21.5L15.5 8.5Z',
    back:'M8.5 3H21.5V15.5H8.5Z'
  };
  const body='<path class="facet" d="'+faces[face]+'"/>';
  if(face==='back')return body+
    '<path d="M2.5 8.5 8.5 3M15.5 8.5 21.5 3M15.5 21 21.5 15.5M2.5 21 8.5 15.5" opacity=".55"/>'+
    '<path d="'+faces.front+'" fill="white" fill-opacity=".46" stroke-dasharray="2 2"/>';
  return '<path d="M2.5 8.5 8.5 3H21.5V15.5L15.5 21H2.5ZM2.5 8.5H15.5L21.5 3M15.5 8.5V21" opacity=".72"/>'+body;
}
const glyphs={
  bohr:'<circle cx="12" cy="12" r="9.2"/><circle cx="12" cy="12" r="5.3"/>'+
    '<g fill="currentColor"><circle cx="12" cy="12" r="1.7"/><circle cx="8" cy="15.5" r="1.2"/><circle cx="18.4" cy="5.5" r="1.35"/></g>',
  cloud:'<circle cx="12" cy="12" r="9.5" stroke-dasharray=".6 3.13"/>'+
    '<g fill="currentColor" stroke="none"><circle cx="12" cy="12" r="7.2" opacity=".19"/>'+
    '<circle cx="12" cy="12" r="4.8" opacity=".32"/><circle cx="12" cy="12" r="2.45"/>'+
    '<circle cx="15.7" cy="6.8" r="1.1"/><circle cx="6" cy="12.6" r="1.1"/><circle cx="14.5" cy="18" r="1"/></g>',
  ball:'<path d="m6.3 14.3 3.6-5.4m4.2 0 3.6 5.4" stroke-width="2.5"/>'+
    '<g fill="currentColor" fill-opacity=".18"><circle cx="12" cy="5.9" r="3.7"/>'+
    '<circle cx="5.1" cy="17.5" r="3.3"/><circle cx="18.9" cy="17.5" r="3.3"/></g>',
  space:'<g fill="currentColor" fill-opacity=".43"><path d="M5.1 10.2a7.05 7.05 0 1 1 13.8 0A5.9 5.9 0 0 0 12 14a5.9 5.9 0 0 0-6.9-3.8Z"/>'+
    '<circle cx="7" cy="15.9" r="5.45"/><path d="M12 13.6a5.45 5.45 0 1 1 0 4.6"/></g>',
  oblique:'<path d="m12 2 9 5v10l-9 5-9-5V7Z"/>'+
    '<path d="m12 12 9-5v10l-9 5Z" class="facet"/>'+
    '<path d="M3 7 12 2l9 5-9 5Z" class="facet" fill-opacity=".42"/>',
  roll:'<path d="M21.4 9.3A9.45 9.45 0 1 0 21 16M21.4 4v5.5H16" stroke-width="1.9"/>'+
    '<path d="M6.8 10h3.5l-2.4 2.6h.6c2.8 0 2.2 4.9-1.8 3.2M12.5 11.6c0-2.5 3.4-2.5 3.4 0v3c0 2.5-3.4 2.5-3.4 0Z" stroke-width="1.35"/>'
};
function pictogram(name){
  const art=glyphs[name]||cube(name);
  return '<svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true" stroke="currentColor" '+
    'fill="none" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'+art+'</svg>';
}
function tool(action,label,art){
  return button(action,art,'ib display-icon','aria-label="'+esc(label)+'" tabindex="-1"');
}
const divider='<i class="rule" aria-hidden="true"></i>';
const angles=['front','back','top','side','oblique'];
const cameras=angles.map(id=>tool('view:'+id,id[0].toUpperCase()+id.slice(1)+' view',pictogram(id))).join('');
const models=tool('style:ball','Ball & stick',pictogram('ball'))+tool('style:space','Space-filling',pictogram('space'));
const atoms=tool('atom-model:bohr','Bohr model',pictogram('bohr'))+tool('atom-model:cloud','Electron cloud',pictogram('cloud'))+
  tool('atom-axes','Axes & labels',icon('Move3d',20));

// Keep the row stable during model edits. One tab stop enters it, arrow keys
// explore the tools, and a touch or a hand gesture gets the same short label.
export function displayBar(bar){
  let layout,buttons=[],lastView,timer;
  function label(b){
    clearTimeout(timer);
    for(const item of buttons)item.classList.toggle('show-name',item===b);
    if(b)timer=setTimeout(()=>b.classList.remove('show-name'),1450);
  }
  function current(b){
    for(const item of buttons)item.tabIndex=item===b?0:-1;
  }
  bar.addEventListener('focusin',e=>current(e.target));
  bar.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(!b)return;
    current(b);
    // Hover, keyboard focus and hand aim have their own CSS hints. Only
    // a physical tap needs its hint to linger after release.
    label(e.detail>0&&e.pointerType!=='mouse'?b:null);
  });
  document.addEventListener('pointerdown',e=>{
    if(!bar.contains(e.target))label(null);
  });
  bar.addEventListener('keydown',e=>{
    const i=buttons.indexOf(e.target);
    const to={ArrowLeft:i-1,ArrowRight:i+1,Home:0,End:buttons.length-1}[e.key];
    if(to==null||i<0)return;
    e.preventDefault();label(null);
    buttons[(to+buttons.length)%buttons.length].focus({preventScroll:true});
  });
  function press(key,on){
    bar.querySelector('[data-do="'+key+'"]')?.setAttribute('aria-pressed',String(on));
  }
  function frame(camera){
    const view=camera.preset?.basis===camera.basis?camera.preset.view:'';
    if(view===lastView)return;
    if(lastView)press('view:'+lastView,false);
    if(view)press('view:'+view,true);
    lastView=view;
  }
  function render(app){
    const atomic=app.mode==='atoms',immersed=app.immersed;
    // The immersive atomic lab has its own dock and adjustable panels.
    const next=atomic?(immersed?'visor':'atoms'):(immersed?'focus':'models');
    if(next!==layout){
      const focused=bar.contains(document.activeElement)?document.activeElement.dataset.do:null;
      const start=bar.querySelector('[tabindex="0"]')?.dataset.do;
      const extra=immersed?tool('view:home','Home view',icon('Scan',19))+tool('projection','3D perspective','3D'):'';
      bar.innerHTML=next==='visor'?'':(atomic?atoms:models)+divider+cameras+
        tool('roll','Roll 30°',pictogram('roll'))+extra+divider+
        tool('immerse',immersed?'Exit immersive view':'Immersive view',icon(immersed?'Minimize':'Maximize',19));
      buttons=[...bar.querySelectorAll('button')];
      const entry=buttons.find(b=>b.dataset.do===start)||buttons[0];
      current(entry);
      if(focused)entry?.focus({preventScroll:true});
      for(const id of angles)press('view:'+id,false);
      layout=next;lastView=null;
    }
    if(atomic){
      press('atom-model:bohr',app.active.model==='bohr');
      press('atom-model:cloud',app.active.model==='cloud');
      press('atom-axes',app.active.axes);
    }else{
      press('style:ball',app.display==='ball');
      press('style:space',app.display==='space');
    }
    if(immersed)press('projection',document.body.dataset.depth==='deep');
    frame(app.viewer.camera);
  }
  return {render,frame,clear:()=>label(null)};
}
