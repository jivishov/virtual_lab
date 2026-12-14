const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const controlSelector = 'button,input,select,textarea,summary,a[href],label,[role="button"],[role="switch"],[role="tab"]';
const panelSelector = '.v-dock,.v-top,.v-wing,.v-hand-shelf,.v-readout,#v-model-slot,dialog';
const blocked = el => el?.matches(':disabled,[aria-disabled="true"]') || el?.closest('[inert]');
const fire = (el, type) => el.dispatchEvent(new Event(type, {bubbles: true}));
const CLOSE_PINCH=.34, OPEN_PINCH=.55, CONFIRM_MS=40;

function scrollParent(el) {
  for (let p = el; p && p !== document.body; p = p.parentElement) {
    const css = getComputedStyle(p);
    if ((p.scrollHeight > p.clientHeight + 2 && /auto|scroll/.test(css.overflowY)) ||
        (p.scrollWidth > p.clientWidth + 2 && /auto|scroll/.test(css.overflowX))) return p;
  }
  return null;
}

function controlAt(hit) {
  const el=hit?.closest(controlSelector);
  return el?.tagName==='LABEL'?el.control:el;
}
function near(el,x,y,pad) {
  const r=el.getBoundingClientRect();
  return r.width>0&&r.height>0&&x>=r.left-pad&&x<=r.right+pad&&y>=r.top-pad&&y<=r.bottom+pad;
}
function topDialog(root) {
  return root.querySelector('dialog.hand-choice[open]')||root.querySelector('dialog[open]');
}

function adjustRange(input, clientX) {
  const rect = input.getBoundingClientRect();
  const inset = (parseFloat(getComputedStyle(input).getPropertyValue('--thumb-width')) || 16) / 2;
  let fraction = clamp((clientX - rect.left - inset) / Math.max(1, rect.width - 2 * inset), 0, 1);
  if (getComputedStyle(input).direction === 'rtl') fraction = 1 - fraction;
  const lo = Number(input.min || 0), hi = Number(input.max || 100);
  const previous = input.value;
  input.valueAsNumber = lo + fraction * (hi - lo); // The native range clamps and snaps to its step.
  if (input.value !== previous) fire(input, 'input');
}

function handFieldDialog(field, content) {
  const dialog = document.createElement('dialog');
  dialog.className = 'hand-choice visor-panel';
  dialog.setAttribute('aria-labelledby', 'handChoiceTitle');
  dialog.innerHTML = '<header><h2 id="handChoiceTitle"></h2><button type="button" aria-label="Close without applying">×</button></header>' + content;
  dialog.querySelector('h2').textContent = field.getAttribute('aria-label') || field.labels?.[0]?.firstChild?.textContent.trim() || 'Edit value';
  dialog.querySelector('header button').onclick = () => dialog.close();
  dialog.addEventListener('click', e => {
    if (e.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => {
    dialog.remove();
    if (document.activeElement === document.body && field.getClientRects().length && !blocked(field)) field.focus({preventScroll:true});
  }, {once:true});
  document.body.append(dialog);
  return dialog;
}

// The native option popup and OS keyboard are outside camera hit testing.
function chooseOption(select) {
  const dialog = handFieldDialog(select,
    '<div class="choices"></div><footer><button type="button">Previous</button><span></span><button type="button">Next</button></footer>');
  const options = Array.from(select.options).filter(o => !o.hidden);
  const size = innerHeight < 450 ? 3 : 5;
  let page = Math.floor(Math.max(0, options.indexOf(select.selectedOptions[0])) / size);
  const [prev, next] = dialog.querySelectorAll('footer button'), footer = dialog.querySelector('footer');
  function draw() {
    const items = options.slice(page * size, (page + 1) * size).map(option => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = option.text;
      b.disabled = option.disabled || !!option.closest('optgroup:disabled');
      b.setAttribute('aria-pressed', String(option.selected));
      b.onclick = () => {
        const changed = select.selectedIndex !== option.index;
        select.selectedIndex = option.index;
        dialog.close();
        if (changed) { fire(select, 'input'); fire(select, 'change'); }
      };
      return b;
    });
    dialog.querySelector('.choices').replaceChildren(...items);
    const pages = Math.ceil(options.length / size);
    footer.hidden = pages <= 1;
    footer.querySelector('span').textContent = (page + 1) + ' / ' + pages;
    prev.disabled = page === 0;
    next.disabled = page >= pages - 1;
  }
  prev.onclick = () => { page--; draw(); };
  next.onclick = () => { page++; draw(); };
  draw();
  dialog.showModal();
}

export class PanelPointer {
  constructor(root, movePanel) {
    this.root = root;
    this.movePanel = movePanel;
    this.cursor = root.getElementById('panelPointer');
    this.cancel();
  }

  highlight(el, down) {
    if(this.hover!==el)this.hover?.removeAttribute('data-hand-hover');
    this.hover=el;
    if(el)el.dataset.handHover=down?'pressed':'aim';
  }

  cancel() {
    this.clearAim();
    this.cursor.hidden=true;
  }

  clearAim() {
    const press=this.press;
    this.aim=null;this.press=null;this.ready=false;
    this.highlight(null,false);
    if(press?.range&&press.el.isConnected&&press.initial!==press.el.value)fire(press.el,'change');
  }

  get adjustingRange(){return !!this.press?.range;}

  retainAim(aim) {
    const modal=topDialog(this.root);
    if(!this.ready||aim.modal!==modal||!aim.el?.isConnected||blocked(aim.el))return false;
    const hit=this.root.elementFromPoint(aim.x,aim.y);
    if(this.targetAt(hit,aim.x,aim.y,modal)!==aim.el)return false;
    this.aim=aim;
    return true;
  }

  releaseLayer() {
    this.cancel();
    this.root.querySelector('dialog.hand-choice[open]')?.close();
    this.root.getElementById('visor').append(this.cursor);
  }

  activate(el, x, y) {
    if (!el.isConnected || blocked(el)) return;
    el.focus?.({preventScroll: true});
    const init = {bubbles: true, cancelable: true, clientX: x, clientY: y, pointerType: 'mouse', isPrimary: true, button: 0};
    // Scene picking is handled by the palm. Panel activation uses a single native click.
    if (el instanceof HTMLSelectElement) chooseOption(el);
    else el.dispatchEvent(new MouseEvent('click', init));
  }

  targetAt(hit, x, y, modal) {
    const direct=controlAt(hit);
    if(direct&&blocked(direct))return null;
    const panel=hit?.closest(panelSelector),last=this.aim?.el;
    if(modal&&!modal.contains(hit))return null;
    // A few pixels at a shared edge belong to the existing aim. Never reach
    // through a modal, an overlapping window, or a disabled control.
    if(last&&last!==direct&&last.isConnected&&!blocked(last)&&this.aim.modal===modal&&
       panel&&last.closest(panelSelector)===panel&&near(last,x,y,4)){
      const r=last.getBoundingClientRect();
      const atEdge=this.root.elementFromPoint(clamp(x,r.left+.5,r.right-.5),clamp(y,r.top+.5,r.bottom-.5));
      if(controlAt(atEdge)===last)return last;
    }
    if(direct||!panel)return direct;
    for(const [dx,dy] of [[-5,0],[5,0],[0,-5],[0,5]]){
      const candidate=controlAt(this.root.elementFromPoint(x+dx,y+dy));
      if(candidate&&!blocked(candidate)&&candidate.closest(panelSelector)===panel)return candidate;
    }
    return null;
  }

  draw(modal,x,y,target) {
    const layer=modal||this.root.getElementById('visor');
    if(this.cursor.parentNode!==layer)layer.append(this.cursor);
    this.cursor.hidden=false;
    this.cursor.style.transform='translate3d('+x+'px,'+y+'px,0) translate(-50%,-50%)';
    this.cursor.dataset.down=String(!!this.press);
    this.cursor.dataset.aim=target?'target':'free';
    this.highlight(target,!!this.press);
  }

  update(hand,{x,y,stamp,pickParticle}) {
    const modal=topDialog(this.root),hit=this.root.elementFromPoint(x,y);
    const el=this.targetAt(hit,x,y,modal),overUI=!!(modal||el||hit?.closest(panelSelector));
    const open=hand.pinch>OPEN_PINCH,closed=hand.pinch<CLOSE_PINCH;
    const press=this.press;
    if(press){
      if(press.modal!==modal||(press.el&&(!press.el.isConnected||blocked(press.el)))){
        this.cancel();return true;
      }
      if(open){
        if(press.opened==null){
          press.opened=stamp;
          press.releaseNear=!press.el||near(press.el,x,y,15);
        }
        if(stamp-press.opened>=CONFIRM_MS){
          this.press=null;this.ready=false;this.aim=null;this.highlight(null,false);
          if(press.confirmed){
            if(press.range){
              if(press.initial!==press.el.value)fire(press.el,'change');
            }else if(press.el&&!press.handle&&!press.scrolling&&press.releaseNear&&near(press.el,press.lastX,press.lastY,9)){
              this.activate(press.el,press.lastX,press.lastY);
            }else if(press.backdrop&&hit===modal){
              modal.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:x,clientY:y}));
            }
          }
          return true;
        }
      }else{
        press.opened=null;
        if(closed&&stamp-press.since>=CONFIRM_MS)press.confirmed=true;
        if(press.confirmed){
          if(press.el?.dataset.particle&&pickParticle){
            this.cancel();pickParticle(press.el,{x:press.x,y:press.y});return true;
          }
          if(press.handle)this.movePanel(press.handle,x-press.lastX,y-press.lastY);
          else if(press.range)adjustRange(press.el,x);
          else if(press.scroll){
            const dx=press.x-x,dy=press.y-y;
            if(Math.hypot(dx,dy)>14)press.scrolling=true;
            if(press.scrolling)press.scroll.scrollTo(press.left+dx,press.top+dy);
          }
        }
        press.lastX=x;press.lastY=y;
      }
      this.draw(modal,open?press.lastX:x,open?press.lastY:y,press.el);
      return true;
    }

    const aim=this.aim;
    if(closed&&this.ready){
      this.ready=false;
      if(aim&&aim.modal===modal&&(aim.el?aim.el.isConnected&&!blocked(aim.el)&&near(aim.el,x,y,12):overUI)){
        const scroll=scrollParent(aim.el||hit),box=modal?.getBoundingClientRect();
        this.press={el:aim.el,modal,x:aim.x,y:aim.y,lastX:x,lastY:y,since:stamp,
          handle:aim.el?.dataset.grip,range:aim.el?.type==='range',initial:aim.el?.value,
          scroll,left:scroll?.scrollLeft,top:scroll?.scrollTop,
          backdrop:!aim.el&&hit===modal&&box&&(x<box.left||x>box.right||y<box.top||y>box.bottom)};
      }
    }else if(open){
      this.ready=true;this.aim={el,x,y,modal};
    }
    this.draw(modal,x,y,this.press?.el||el);
    return !!(this.press||overUI);
  }
}
