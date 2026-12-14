import {icon} from './icons.js';
export {icon};
export const q=id=>document.getElementById(id);
export const el=(selector,parent=document)=>parent.querySelector(selector);
export const all=(selector,parent=document)=>[...parent.querySelectorAll(selector)];
export const escapeHTML=str=>String(str??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const esc=escapeHTML;
export const nameText=s=>String(s).replace(/[₀-₉]/g,n=>'₀₁₂₃₄₅₆₇₈₉'.indexOf(n));
export const isChecked=flag=>flag?' aria-pressed="true"':' aria-pressed="false"';
export const disabled=flag=>flag?' disabled':'';
export const button=(action,body,style='',attrs='')=>`<button type="button" class="${style}" data-do="${action}" ${attrs}>${body}</button>`;
export const ib=(action,glyph,name,style='',attrs='',size=20)=>button(action,icon(glyph,size),'ib '+style,`aria-label="${esc(name)}" title="${esc(name)}" ${attrs}`);
export const btn=(action,glyph,text,style='',attrs='')=>button(action,(glyph?icon(glyph,18):'')+'<span>'+text+'</span>',style,attrs);
export const option=(value,label,active)=>`<option value="${esc(value)}"${active?' selected':''}>${esc(label)}</option>`;
export function toggle(action,glyph,label,checked,note='') {
  return button(action,`<span class="toggle-name">${icon(glyph,19)}<span>${label}${note?'<small>'+note+'</small>':''}</span></span><i class="switch"></i>`,'switch-row',`role="switch" aria-checked="${checked}"`);
}
export const row=(left,right,glyph='')=>`<div class="fact"><span>${glyph?icon(glyph,18):''}${left}</span><strong>${right}</strong></div>`;
export const tip=(content,glyph='Lightbulb',type='')=>`<div class="tip ${type}">${icon(glyph,18)}<div>${content}</div></div>`;
export const section=(title,body,extra='')=>`<section class="section"><div class="section-title"><h3>${title}</h3>${extra}</div>${body}</section>`;
export const withSpeech=extra=>'<div class="heading-tools">'+ib('read','Volume2','Read aloud','read')+extra+'</div>';
export const panelTitle=(glyph,label,extra='')=>`<div class="panel-title"><h2>${icon(glyph,22)}${label}</h2>${extra}</div>`;
export const primary=(action,label,blocked=false,glyph='ArrowRight')=>button(action,'<span>'+label+'</span>'+icon(glyph,19),'primary grow',disabled(blocked));
export const actionRow=items=>'<div class="actions">'+items+'</div>';
export const choiceStrip=items=>'<choice-strip>'+ib('scroll-choices:-1','ChevronLeft','Previous choices','','',17)+
  '<div class="chips">'+items+'</div>'+ib('scroll-choices:1','ChevronRight','More choices','','',17)+'</choice-strip>';
export const panel=(top,content,actions='')=>`<div class="panel-head">${top}</div><div class="panel-body">${content}</div>${actions?'<div class="panel-actions">'+actions+'</div>':''}`;
export const nameplate=(label,formula='',extra='')=>`<button type="button" class="nameplate" data-do="library" aria-haspopup="dialog"><h1>${esc(label)}</h1>${formula?'<span class="formula">'+esc(formula)+'</span>':''}${icon('ChevronDown',20)}</button>${extra}`;
export const menuItem=(action,glyph,label,more='')=>button(action,icon(glyph,18)+'<span>'+label+'</span>'+more,'menu-item');
export const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem('orbit.1.'+key))??fallback;}catch{return fallback;}};
let storageWarning=false;
export function save(key,value) {
  try {localStorage.setItem('orbit.1.'+key,JSON.stringify(value));return true;}
  catch{if(!storageWarning)toast('Browser storage is full or off. Keep this tab open to keep your work.');storageWarning=true;return false;}
}
let timer;
export function toast(text,time=3600) {
  const box=q('toast');clearTimeout(timer);
  if(!text){box.hidden=true;return;}
  box.textContent=text;box.hidden=false;
  timer=setTimeout(()=>{box.hidden=true;},time);
}
export function showDialog(title,body,kind='',footer='') {
  hidePopover();toast('');
  const sheet=q('sheet');
  sheet.className=kind;
  sheet.innerHTML=`<div class="dialog-head"><h2 id="sheet-title">${title}</h2>${ib('close','X','Close')}</div>
    <div class="dialog-body">${body}</div>${footer?'<div class="dialog-foot">'+footer+'</div>':''}`;
  if(!sheet.open)sheet.showModal();
  el('.dialog-body',sheet).scrollTop=0;
}
export function closeDialog() {q('sheet').close();}
let opener=null;
export function hidePopover() {
  q('popover').hidden=true;
  opener?.setAttribute('aria-expanded','false');opener=null;
}
export function popover(target,content) {
  if(opener===target){hidePopover();return;}
  hidePopover();opener=target;target.setAttribute('aria-expanded','true');
  const pop=q('popover');
  pop.innerHTML=content;pop.hidden=false;
  const box=target.getBoundingClientRect();
  const w=pop.offsetWidth,h=pop.offsetHeight;
  const left=Math.max(10,Math.min(box.right-w,innerWidth-w-10));
  pop.style.left=left+'px';
  pop.style.top=Math.max(10,box.bottom+h+15>innerHeight?box.top-h-8:box.bottom+8)+'px';
  pop.querySelector('button')?.focus({preventScroll:true});
}
export function closePopoverAndFocus() {
  const op=opener;hidePopover();op?.focus({preventScroll:true});
}
export function download(filename,text,type='application/json') {
  const url=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a');
  a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
}
export const plural=(n,term)=>n+' '+term+(n===1?'':'s');
export const bondLabel=n=>['Ionic','Single','Double','Triple'][n];
export function steps(names,current) {
  return '<ol class="steps">'+names.map((name,i)=>`<li class="${i===current?'active':i<current?'done':''}" ${i===current?'aria-current="step"':''}><i></i>${name}</li>`).join('')+'</ol>';
}
