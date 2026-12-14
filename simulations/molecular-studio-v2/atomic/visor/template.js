import {icon as studioIcon} from '../../icons.js';
const icon=(key,size=19)=>studioIcon(({atom:'Atom',close:'X',hand:'Hand',ring:'Orbit',fit:'Scan',chevron:'ChevronDown',voice:'Mic'})[key],size);

const symbols = {
  camera:'M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  exit:'M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5', move:'M8 6H4v4m0-4 5 5m7 7h4v-4m0 4-5-5',
  view:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  tray:'M3 15h4l2 2h6l2-2h4l-3-8H6zM3 15v5h18v-5', controls:'M3 7h8m5 0h5M3 17h3m5 0h10M11 4v6h5V4zM6 14v6h5v-6z'
};
function glyph(kind) {
  return symbols[kind] ? '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="'+symbols[kind]+'"/></svg>' : icon(kind,18);
}
function control(id,symbol,label,extra='') {return '<button type="button" id="'+id+'" '+extra+'>'+glyph(symbol)+'<span>'+label+'</span></button>';}
function wing(side,title,symbol) {
  const name=side==='left'?'Construction':'Analysis';
  return '<section class="v-wing v-'+side+'" id="wing-'+side+'" aria-label="'+name+' panel"><header><button type="button" class="v-fold" id="fold-'+side+'" aria-expanded="true" aria-controls="body-'+side+'">'+glyph(symbol)+'<strong>'+title+'</strong><span class="v-chevron">'+icon('chevron',14)+'</span></button><button type="button" class="v-grip" data-grip="'+side+'" aria-label="Move '+name.toLowerCase()+' panel" title="Drag panel or use arrow keys">'+glyph('move')+'</button></header><div id="body-'+side+'" class="v-wing-body"></div></section>';
}
export const visorTemplate = `
<section id="visor" class="visor" aria-label="Immersive Atomic Lab" hidden>
  <div class="v-surround" aria-hidden="true"></div>
  <div class="v-top"><div class="v-brand"><span class="v-brandmark">${icon('atom',28)}</span><div><small>Molecular Studio</small><b>Atomic Lab</b></div></div>
    <button type="button" id="v-lab-controls" aria-expanded="false" aria-controls="v-control-row v-readout v-legend v-display v-fit" hidden>${glyph('controls')}<span>Lab controls</span>${icon('chevron',14)}</button>
    <div id="v-identity" class="v-identity"></div>
    <div class="v-session"><button type="button" data-do="voice" aria-label="Voice mode" title="Voice mode">${icon('voice')}<span>Voice</span></button>${control('v-hands','hand','Hands','aria-label="Hands" aria-pressed="false" title="Start or stop hand tracking"')}${control('v-setup','camera','Camera','aria-label="Camera and hand setup" aria-haspopup="dialog" title="Camera and hand setup"')}${control('v-exit','exit','Exit','aria-label="Exit immersive view" title="Exit immersive view (Esc)"')}</div>
    <div class="v-control-row" id="v-control-row">
      <div id="v-model-slot"></div>
      ${wing('left','Particle tray','tray')}${wing('right','Energy levels','ring')}
    </div>
  </div>
  <section id="v-hand-shelf" class="v-hand-shelf" aria-label="Particle tray" hidden>
    <header><h3>${glyph('tray')}Particle tray</h3><span>Pinch &amp; drag</span></header><div id="v-hand-sources"></div>
  </section>
  <div class="v-readout" id="v-readout"> <div id="v-readout-slot"></div></div>
  <div class="v-dock" role="group" aria-label="Hand mode and scene controls"><div class="v-hand-state"><i></i><span id="v-mode-state">Mouse / touch</span></div><div class="v-mode-group" role="group" aria-label="Hand interaction mode">${control('v-tools','hand','Tools','aria-pressed="true"')}${control('v-view','view','View','aria-pressed="false"')}</div>${control('v-display','controls','Display','aria-haspopup="dialog"')}${control('v-fit','fit','Fit','title="Fit atom in view"')}</div>
  <div id="v-legend"></div>
  <div id="v-feedback" role="status" aria-live="polite" hidden></div>
  <div id="v-palm" aria-hidden="true" hidden><span class="v-held-ball"></span><span class="v-held-label"></span></div><div id="panelPointer" aria-hidden="true" hidden></div>
</section>
<dialog class="visor-panel" id="v-camera-dialog" aria-labelledby="v-camera-title">
  <header><h3 id="v-camera-title">${glyph('camera')}Camera &amp; hands</h3><button type="button" class="v-close" aria-label="Close camera setup">${icon('close')}</button></header>
  <div class="v-setup-grid">
    <div class="v-framing">
      <div id="v-preview" tabindex="0" role="button" aria-label="Center hand reach. Tap your resting palm or use the arrow keys."><canvas id="v-preview-image"></canvas><div id="v-reach-frame"></div><span id="v-preview-prompt">${glyph('hand')}<span>Camera off</span></span></div>
      <p>Tap your resting palm to center your reach.</p>
    </div>
    <div class="v-setup-controls">
      <div class="v-setup-tabs" role="tablist" aria-label="Setup controls">
        <button type="button" role="tab" id="v-tab-camera" aria-selected="true" aria-controls="v-page-camera">Camera</button>
        <button type="button" role="tab" id="v-tab-hands" aria-selected="false" aria-controls="v-page-hands" tabindex="-1">Hand setup</button>
      </div>
      <section id="v-page-camera" role="tabpanel" aria-labelledby="v-tab-camera">
        <h4>Backdrop</h4><div class="v-options" role="group" aria-label="Camera backdrop"><button type="button" data-backdrop="studio" aria-pressed="true">Studio</button><button type="button" data-backdrop="lab" aria-pressed="false">Detector hall</button><button type="button" data-backdrop="person" aria-pressed="false">Person in hall</button><button type="button" data-backdrop="room" aria-pressed="false">Camera feed</button></div>
        <div class="v-camera-actions"><button id="v-mirror" type="button">Mirror</button><button id="v-switch-camera" type="button" disabled>Switch camera</button></div>
      </section>
      <section id="v-page-hands" role="tabpanel" aria-labelledby="v-tab-hands" hidden>
        <div class="v-field"><label for="v-size">Webcam scale</label><input id="v-size" type="range" min="50" max="100" step="1"><output id="v-size-out" for="v-size"></output></div>
        <div class="v-field"><label for="v-reach">Reach width</label><input id="v-reach" type="range" min="38" max="95" step="1"><output id="v-reach-out" for="v-reach"></output></div>
        <label class="v-hand-pref">Working hand<select id="v-hand-pref"><option>Auto</option><option>Left</option><option>Right</option></select></label>
        <p class="v-gesture-help">Point, pinch and release to select controls. Hold to drag particles, sliders or panel handles. In View, close one hand to rotate and spread two closed hands to zoom.</p>
      </section>
    </div>
  </div>
  <footer>${control('v-hand-power','hand','Start hands','aria-pressed="false"')}<p id="v-camera-status" role="status">Camera off. Video stays on this device.</p></footer>
</dialog>
<dialog class="visor-panel" id="v-display-dialog" aria-labelledby="v-display-title"><header><div><small>Immersive controls</small><h3 id="v-display-title">Display</h3></div><button class="v-close" aria-label="Close display settings">${icon('close')}</button></header><div class="v-dialog-body">
  <section id="v-render-options"><h4>Cloud view</h4><div id="v-render-slot"></div></section>
  <section><h4>View controls</h4><div id="v-camera-slot"></div></section>
  <div class="v-camera-actions"><button id="v-reset-layout" type="button">Reset panels</button><button id="v-model-notes" type="button">Model notes</button></div></div></dialog>`;
