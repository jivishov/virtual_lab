// Optional inputs are independent. No permission requests run at page load.
import {HandGestures,handSettings,steadyHandMotion} from '../molecular-studio/b06-v2/hand-gestures.js';
import {openHandDetector} from '../molecular-studio/b06-v2/hand-detector.js';
import {periodicTable} from '../molecular-studio/b06-v2/periodic-elements.js';
import {q,el,all,esc,icon,button,btn,ib,isChecked,disabled,tip,toggle,showDialog,closeDialog,toast,read,save,nameText,choiceStrip} from './ui.js';
import {clamp} from './optics.js';
import {shapeList} from './shape-models.js';

const plain=text=>nameText(String(text)).toLowerCase().replace(/[.!?,’']/g,'').replace(/[-–]/g,' ').trim().replace(/\s+/g,' ');
const directCommands={
  'fit':'fit','fit view':'fit','fit model':'fit','reset view':'fit','home view':'fit','zoom in':'zoom-in','zoom out':'zoom-out',
  'rotate':'rotate','move':'move','move atoms':'move','rotate model':'rotate','pan':'pan','auto rotate':'spin','start rotating':'spin','spin':'spin','stop rotating':'stop-spin',
  'turn left':'left','turn right':'right','turn up':'up','turn down':'down','rotate left':'left','rotate right':'right',
  'front view':'view:front','side view':'view:side','top view':'view:top','back view':'view:back','oblique view':'view:oblique',
  'ball and stick':'style:ball','space filling':'style:space','immersive view':'immerse','immerse':'immerse','exit immersive view':'exit-immerse',
  'atoms':'mode:atoms','atomic lab':'mode:atoms','open atoms':'mode:atoms','atom builder':'mode:atoms',
  'bohr':'atom-model:bohr','bohr model':'atom-model:bohr','show shells':'atom-model:bohr','show bohr model':'atom-model:bohr',
  'electron cloud':'atom-model:cloud','show electron cloud':'atom-model:cloud','whole atom':'scope:whole',
  'one orbital':'scope:selected','density dots':'cloud-style:dots','surface':'cloud-style:surface',
  'cross section':'section-plane','show cross section':'section-plane:on','hide cross section':'section-plane:off',
  'ground state':'ground','restore ground state':'ground','automatic filling':'shell:0','clear atom':'clear-atom',
  'next atom':'next-item','previous atom':'previous','atom examples':'library','show examples':'library',
  'flat view':'depth:off','perspective view':'depth:on','turn on depth':'depth:on','turn off depth':'depth:off',
  'lewis':'mode:lewis','lewis pad':'mode:lewis','open lewis pad':'mode:lewis','lewis drawing':'mode:lewis',
  'rotate drawing':'paper:rotate','rotate the drawing':'paper:rotate','rotate lewis structure':'paper:rotate',
  'turn over':'paper:flip','turn it over':'paper:flip','roll drawing':'paper:roll','roll left':'paper:counter','roll right':'paper:roll',
  'reset drawing view':'paper:reset','back to drawing':'paper:draw','edit drawing':'paper:draw',
  'edit this view':'paper:draw','continue drawing':'paper:draw','keep this angle':'paper:draw',
  'cancel rotation':'paper:cancel','cancel turn':'paper:cancel',
  'tilt up':'up','tilt down':'down',
  'explore shape':'geometry','check drawing':'check','check my drawing':'check','solid wedge':'draw:wedge','hashed wedge':'draw:hash','dash':'draw:hash',
  'wedge':'draw:wedge','eraser':'draw:erase','lone pair':'draw:pair','put down tool':'deselect','deselect':'deselect',
  'remove lone pair':'sub-pair','show example':'example','place atoms':'start-atoms','blank drawing':'clear',
  'try it yourself':'try-drawing','ion charge':'ion','increase ion charge':'net:1','decrease ion charge':'net:-1',
  'increase charge':'charge:1','decrease charge':'charge:-1',
  'shapes':'mode:shapes','builder':'mode:builder','reactions':'mode:reactions','next molecule':'next-item','previous molecule':'previous',
  'next reaction':'next-item','previous reaction':'previous','open library':'library','open molecule library':'library',
  'periodic table':'periodic','open periodic table':'periodic','open the periodic table':'periodic',
  'close periodic table':'close','close the periodic table':'close','close':'close','close library':'close',
  'play':'play','play reaction':'play','pause':'pause','pause reaction':'pause','replay':'rewind','next step':'step-next','previous step':'step-back',
  'undo':'undo','redo':'redo','go back':'back','record angle':'record','turn view':'turn-view','turn the model':'turn-view',
  'arrange':'arrange','arrange model':'arrange','inspect':'geometry','show hint':'hint','check my work':'continue',
  'free build':'choose:free','electron transfer':'choose:transfer','ionic compounds':'choose:ionic',
  'build by hand':'manual','connect':'connect','disconnect':'disconnect','balance equation':'balance','rewind':'rewind',
'compare':'compare-shapes','compare shapes':'compare-shapes','bond workshop':'bond-workshop','start activity':'practice','start guided activity':'practice','check structure':'check','add lone pair':'add-pair',
  'double bond':'order:2','triple bond':'order:3','single bond':'order:1','read aloud':'read','stop reading':'stop-reading',
  'open notes':'notes','field notes':'notes','voice off':'stop-voice','stop listening':'stop-voice','stop hands':'stop-hands'
};
const layerNames={'labels':'labels','atom labels':'labels','lone pairs':'pairs','dipoles':'arrows','dipole arrows':'arrows','angle':'angle','bond angle':'angle','atom ids':'ids','products':'reveal'};
const letterNames={a:'A',b:'B',be:'B',bee:'B',c:'C',see:'C',sea:'C',d:'D',dee:'D',e:'E',f:'F',eff:'F'};
const spokenNumbers={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10};
const digit=value=>spokenNumbers[value]||Number(value);
export function parseCommand(text){
  const quantity=String(text).toLowerCase().trim().match(/^record (?:angle )?([0-9]{1,3}(?:[.]\d+)?)(?:°| degrees?)?[.!?]?$/);
  if(quantity)return {reading:Number(quantity[1])};
  const words=plain(text).replace(/^(?:please |studio )/,'');
  if(Object.hasOwn(directCommands,words))return {action:directCommands[words]};
  const follow=words.match(/^(?:follow|track|select) bond (one|two|three|four|five|[1-9])$/);
  if(follow)return {follow:digit(follow[1])};
  const particle=words.match(/^(add|remove|take away|place) (?:one |a |an |1 )?(proton|neutron|electron)$/);
  if(particle)return {action:'particle:'+particle[2]+'s:'+(['add','place'].includes(particle[1])?1:-1)};
  const level=words.match(/^(?:choose |show |target |select )?(?:shell|level|energy level) (one|two|three|four|five|six|seven|[1-7])$/);
  if(level)return {action:'shell:'+digit(level[1])};
  const group=words.match(/^(?:show |select )?(one|two|three|four|five|six|seven|[1-7]) ?([spdfghi])(?: orbital)?$/);
  if(group&&'spdfghi'.indexOf(group[2])<digit(group[1]))return {action:'config:'+digit(group[1])+group[2]};
  const domain=words.match(/^(?:choose )?(two|three|four|five|six|[2-6]) (?:electron )?domains?$/);
  if(domain)return {action:'domain:'+digit(domain[1])};
  const shape=shapeList.find(s=>plain(s)===words.replace(/^(?:shape |predict |choose )/,''));
  if(shape)return {field:'guess-shape',value:shape};
  if(['cancels','cancel','nonpolar','non polar','no dipole'].includes(words))return {field:'guess-net',value:'none'};
  const direction=words.match(/^(?:dipole )?towards? (?:the )?([a-z]+)(?: side)?$/);
  if(direction){
    const atom=periodicTable.find(a=>plain(a.name)===direction[1]||plain(a.symbol)===direction[1]);
    if(atom)return {field:'guess-net',value:atom.symbol};
  }
  const named=words.match(/^(select|tap|add (?:a )?lone pair (?:to|on)) (carbon|oxygen|nitrogen|sulfur|phosphorus|silicon|chlorine|fluorine|hydrogen)(?: (?:atom )?(one|two|three|four|[1-9]))?$/);
  if(named)return {symbol:periodicTable.find(a=>plain(a.name)===named[2]).symbol,index:digit(named[3]||'one'),pair:named[1].startsWith('add')};
  const choose=words.match(/^(?:select|track) (?:atom |number )?([a-z]+|[0-9]{1,2})$/);
  if(choose&&Number.isInteger(digit(choose[1])))return {atom:digit(choose[1])};
  const sentence=words.match(/^(?:sentence|reflection) (one|two|three|[123])$/);
  if(sentence)return {action:'starter:'+(digit(sentence[1])-1)};
  const layer=words.match(/^(show|hide|turn on|turn off) (?:the )?(.+)$/);
  if(layer&&Object.hasOwn(layerNames,layer[2]))return {layer:layerNames[layer[2]],on:['show','turn on'].includes(layer[1])};
  const addition=words.match(/^(?:add|place) (?:one |a |an )?([a-z]+)(?: atom| ion)?$/);
  if(addition){
    const atom=periodicTable.find(a=>plain(a.name)===addition[1]||plain(a.symbol)===addition[1]);
    if(atom)return {element:atom.symbol};
  }
  const site=words.match(/^(?:(?:place |add )?(a lone pair|lone pair|a bond|bond|other bond|second bond) (?:at |on |in )?)?(?:site |socket )?([a-f]|be|bee|see|sea|dee|eff)$/);
  if(site)return {site:letterNames[site[2]].charCodeAt(0)-65,kind:site[1]?.includes('pair')?'pair':['other bond','second bond'].includes(site[1])?'other':site[1]?'bond':''};
  const pick=words.match(/^(?:show|open|choose|load) (.+)$/);
  if(pick)return {pick:pick[1]};
  return null;
}
const voiceHelp=[
  ['Atoms','Show carbon 14, Add a neutron, Remove an electron, Shell three, Automatic filling, Electron cloud, Show 2p, Whole atom, Bohr model'],
  ['Lewis Pad','Open Lewis Pad, Show water, Single bond, Select oxygen, Select hydrogen one, Add a lone pair to oxygen, Solid wedge, Undo, Rotate drawing, Follow bond one, Turn left, Tilt up, Turn over, Roll drawing, Edit this view, Cancel rotation, Check drawing, Explore shape, Option three, Next question'],
  ['Control the view','Rotate, Pan, Move, Fit, Zoom in, Zoom out, Turn left, Front view, Spin, Stop rotating'],
  ['Explore','Show water, Show lone pairs, Hide labels, Start activity, Place a bond at A, Next molecule'],
  ['Predict & observe','Four domains, Bent, Toward oxygen, Cancels, Next step, Record 109.5 degrees, Turn view, Reflection one'],
  ['Build','Open periodic table, Close periodic table, Add carbon, Select atom two, Double bond, Add lone pair, Inspect, Undo'],
  ['Reactions','Play reaction, Pause, Next step, Show atom IDs, Previous reaction'],
  ['Studio','Atoms, Lewis Pad, Shapes, Builder, Reactions, Read aloud, Stop listening, Stop hands']
];
const errors={
  'not-allowed':'Microphone access was denied. Allow microphone access in the browser to try again.',
  'service-not-allowed':'This browser has disabled its speech service.',
  'audio-capture':'No microphone was found. Check the device and its permissions.',
  'network':'The browser could not reach its speech service. Check your connection or type a command.',
  'language-not-supported':'English speech recognition is unavailable in this browser.'
};
export function createSensors(app) {
  const Recognition=globalThis.SpeechRecognition||globalThis.webkitSpeechRecognition;
  const video=q('room');
  let recognition=null,enabled=false,retry=0,failures=0,voiceState='',lastCommand='';
  let hands=false,room=false,stream=null,detector=null,controller=null,ticker=0,startToken=0;
  let preview=null,loading=false,loadingMessage='',handMessage='Show an open palm',errorMessage='';
  const cfg=read('hands',{frame:'desk',pinch:false,sensitivity:100,facing:'user',preview:true});
  const gestures=new HandGestures({...handSettings({}),pinch:cfg.pinch,grabMs:145,releaseMs:165,zoomSensitivity:cfg.sensitivity});
  const cursors=[q('hand-dot'),q('hand-dot-two')];
  let owner,grab,zoom,hover,smoothed=null;
  function update(){
    const voice=el('#tools [data-do=voice]'),camera=el('#tools [data-do=hands]');
    voice?.setAttribute('aria-pressed',enabled);el('#visor [data-do=voice]')?.setAttribute('aria-pressed',enabled);camera?.setAttribute('aria-pressed',hands);
    q('sensors').hidden=!(enabled||hands||room||loading);
    const controls=(!enabled?'':btn('voice','AudioLines',esc(voiceState||'Listening'),'on-air','title="Voice controls"')+ib('stop-voice','X','Stop listening','', '',16))+
      (!hands&&!loading?'':btn('hands','Hand',esc(loading?loadingMessage:handMessage),'on-air')+ib('stop-hands','X','Stop hand gestures','', '',16))+
      (!room?'':btn('room','VideoOff','Hide room','on-air'));
    q('sensors').innerHTML=controls;
    if(hands&&cfg.preview){
      q('tracking').hidden=false;
      if(!preview){
        preview=document.createElement('video');preview.muted=true;preview.playsInline=true;preview.autoplay=true;
        q('tracking').replaceChildren(preview);
      }
      if(preview.srcObject!==stream)preview.srcObject=stream;
      preview.style.transform=cfg.facing==='environment'?'none':'scaleX(-1)';
    }else q('tracking').hidden=true;
  }
  function execute(text){
    // Listen for the visible answer or an option number only during this quiz.
    if(app.mode==='lewis'&&el('#sheet.lp-question[open]')){
      const answer=s=>plain(s).replace(/°| degrees?$/,'').replace(/^(choose |answer )/,'');
      const words=answer(text),option=words.match(/^option (one|two|three|four|five|[1-5])$/);
      const choices=all('#sheet .lp-answers button');
      const button=option?choices[digit(option[1])-1]:choices.find(b=>answer(b.textContent)===(spokenNumbers[words]?.toString()||words));
      if(button){button.click();return true;}
      if(['next','next step','next question','finish'].includes(words)){
        const advance=el('#sheet [data-do="advance-shape"]');
        if(!advance||advance.disabled)return false;
        advance.click();return true;
      }
    }
    const cmd=parseCommand(text);
    if(!cmd)return false;
    if(cmd.follow)return app.mode==='lewis'&&!app.immersed&&app.active.followBond(cmd.follow);
    let action=cmd.action;
    if(cmd.field){
      const input=q(cmd.field);
      if(!input||![...input.options].some(o=>o.value===cmd.value))return false;
      input.value=cmd.value;input.dispatchEvent(new Event('change',{bubbles:true}));return true;
    }
    if(cmd.symbol)return app.mode==='lewis'&&app.active.voiceMark(cmd.symbol,cmd.index,cmd.pair);
    if(cmd.atom!=null){
      if(app.mode==='lewis')return app.active.voiceAtom(cmd.atom);
      if(app.mode==='shapes'||app.mode==='atoms')return false;
      action=(app.mode==='builder'?'atom:':'rx-atom:')+cmd.atom;
    }
    if(cmd.reading!==undefined||action==='record'){
      if(!q('reading')||!q('true-angle'))return false;
      q('reading').value=cmd.reading??q('true-angle').textContent.replace('°','');
      action='record';
    }
    if(['choose:free','choose:transfer','choose:ionic'].includes(action)){
      app.go('builder',action.split(':')[1]);return true;
    }
    if(cmd.pick){
      const test=item=>[item.name,item.id,item.formula].some(x=>plain(x)===cmd.pick);
      const item=app.active.items().find(test);
      if(!item){
        const aliases={'sodium ion':'na','chloride ion':'cl',deuterium:'d','hydrogen 2':'d','carbon twelve':'c',
          'carbon fourteen':'c14','oxygen sixteen':'o','hydrogen one':'h'};
        if(Object.hasOwn(aliases,cmd.pick)){app.go('atoms',aliases[cmd.pick]);return true;}
        for(const mode of ['shapes','atoms','builder','reactions','lewis']){
          if(mode===app.mode)continue;
          const found=app.activities(mode).find(test);
          if(found){app.go(mode,found.id);return true;}
        }
        if(app.mode==='atoms'){
          const match=periodicTable.find(a=>plain(a.name)===cmd.pick||plain(a.symbol)===cmd.pick);
          if(match){app.active.periodicAtom(match.symbol);return true;}
        }
        return false;
      }
      action='choose:'+item.id;
    }
    if(cmd.element){
      if(app.mode==='lewis'&&app.active.supports(cmd.element)&&!app.active.rotating){
        if(q('sheet').open)closeDialog();
        app.active.voiceAdd(cmd.element);return true;
      }
      if(!['builder','reactions'].includes(app.mode)||!app.active.supports(cmd.element))return false;
      action=(app.mode==='builder'?'add:':'rx-add:')+cmd.element;
      if(q('sheet').classList.contains('table-sheet')&&q('sheet').open)closeDialog();
    }
    if(cmd.layer){
      if(q('comparison')&&q('sheet').open&&['pairs','arrows'].includes(cmd.layer)){
        const name=cmd.layer==='pairs'?'compare-pairs':'compare-pulls';
        if(el('[data-do="'+name+'"]').getAttribute('aria-pressed')!==String(cmd.on))app.act(name);
        return true;
      }
      action=app.mode==='shapes'?'layer:'+cmd.layer:app.mode==='builder'&&cmd.layer==='ids'?'show-ids':cmd.layer;
      const toggle=el('[data-do="'+action+'"][role=switch]');
      if(!toggle)return false;
      if(toggle.getAttribute('aria-checked')===String(cmd.on))return true;
    }
    if(cmd.site!=null){
      if(app.mode!=='shapes'||!app.active.practice||app.active.build.step!==0||cmd.site>=app.active.molecule.domains)return false;
      if(cmd.kind){
        if(!el('[data-do="piece:'+cmd.kind+'"]:not(:disabled)'))return false;
        app.act('piece:'+cmd.kind);
      }
      action='site:'+cmd.site;
    }
    if(!action)return false;
    if(action==='stop-voice'){stopVoice();return true;}
    if(action==='stop-hands'){
      if(app.mode==='atoms'&&app.immersed&&q('v-hands')?.getAttribute('aria-pressed')==='true')q('v-hands').click();
      else stopHands();
      return true;
    }
    if(action.startsWith('depth:')){app.act(action);return true;}
    if(/^(particle:|shell:|config:|atom-model:|scope:|section-plane|cloud-style:|clear-atom$|ground$)/.test(action)){
      if(app.mode!=='atoms')return false;
      if(action.startsWith('particle:')&&!el('[data-do="'+action+'"]:not(:disabled)'))return false;
      if(action.startsWith('section-plane'))app.act('atom-model:cloud');
      app.act(action);return true;
    }
    if(action==='close'){if(q('sheet').open)closeDialog();return true;}
    if(q('sheet').open&&q('comparison')){
      if(action==='fit'){app.act('compare-reset');return true;}
      if(['left','right','up','down'].includes(action)){
        const key='Arrow'+action[0].toUpperCase()+action.slice(1);
        q('compare-canvas-0').dispatchEvent(new KeyboardEvent('keydown',{key}));return true;
      }
    }
    if(action==='stop-reading'){app.tools.cancelSpeech();return true;}
    if(action==='stop-spin'){if(app.viewer.animation)app.act('spin');return true;}
    if(action==='exit-immerse'){if(app.immersed)app.act('immerse');return true;}
    if(action.startsWith('paper:')){
      if(app.mode!=='lewis'||app.immersed||el('.lp-rotate')?.disabled)return false;
      app.act(action);return true;
    }
    if(app.mode==='lewis'&&app.active.rotating&&!app.immersed){
      if(['left','right','up','down','fit'].includes(action)){
        app.act('paper:'+(action==='fit'?'reset':action));return true;
      }
    }
    if(['left','right','up','down'].includes(action)){
      app.viewer.drag(...({left:[-56,0],right:[56,0],up:[0,-56],down:[0,56]})[action],'rotate');return true;
    }
    if(action==='pause'){
      if(app.mode==='reactions'&&app.active.playing)app.act('play');
      else if(app.viewer.animation)app.act('spin');
      return true;
    }
    if(action==='play'&&app.active.playing)return true;
    if(action==='spin'&&app.viewer.animation)return true;
    if(action==='step-next'&&app.mode==='shapes')action='continue';
    if(action==='step-back'&&app.mode==='shapes')action='back';
    if(app.mode==='lewis'&&/^(order:[123]|check|continue|add-pair|sub-pair|example|start-atoms|deselect|geometry|spin|zoom-in|zoom-out|fit)$/.test(action)){
      app.act(action);return true;
    }
    const universal=/^(mode:|view:|style:|choose:|add:|rx-add:|site:|periodic$|move$|next-item$|previous$|read$|notes$|library$|pan$|rotate$)/;
    if(!universal.test(action)&&!el('[data-do="'+action+'"]:not(:disabled)'))return false;
    if(action.startsWith('rx-add:')&&!app.active.manual)return false;
    app.act(action);return true;
  }
  function stopVoice(){
    enabled=false;
    clearTimeout(retry);
    const old=recognition;recognition=null;
    if(old)try{old.abort();}catch{}
    voiceState='';update();
  }
  function voiceFail(message){
    stopVoice();errorMessage=message;
    if(!q('sheet').open||q('sheet').classList.contains('voice-sheet'))voiceDialog();
    else toast(message,6000);
  }
  function listen(){
    if(!enabled||recognition||!Recognition)return;
    let r;
    try{r=new Recognition();}catch{voiceFail('Speech recognition could not start.');return;}
    recognition=r;r.lang='en-US';r.continuous=true;r.interimResults=false;r.maxAlternatives=1;
    r.onstart=()=>{if(recognition!==r)return;voiceState='Listening';update();};
    r.onresult=e=>{
      if(!enabled||recognition!==r||globalThis.speechSynthesis?.speaking)return;
      for(let i=e.resultIndex;i<e.results.length;i++){
        if(!e.results[i].isFinal)continue;
        failures=0;
        lastCommand=e.results[i][0].transcript;
        const ok=execute(lastCommand);
        if(!ok)toast('I heard “'+lastCommand+'”. Try “Fit” or “Show water”.');
        else if(enabled)toast('Voice · '+lastCommand,1800);
      }
    };
    r.onerror=e=>{
      if(recognition!==r||!enabled||['no-speech','aborted'].includes(e.error))return;
      if(e.error==='network'&&++failures<2)return;
      voiceFail(errors[e.error]||'Voice input stopped. Select Voice to retry or type a command.');
    };
    r.onend=()=>{
      if(r!==recognition)return;
      recognition=null;
      if(enabled)retry=setTimeout(listen,450+failures*400);
    };
    try{r.start();}catch{voiceFail('The microphone could not start. Check browser permissions.');}
  }
  function voiceDialog() {
    const txt=errorMessage||(!Recognition?'This browser has no speech recognizer. Type a command below, or use a supported browser such as Chrome.':'');
    showDialog('Voice mode',
      '<p>Use short English commands with or without hand gestures.</p>'+
      (txt?tip(esc(txt),'Info'):'')+
      '<div class="voice-examples">'+(app.mode==='atoms'?['Add proton','Show 2p','Zoom in','Fit']:app.mode==='lewis'?
        (app.active.rotating?['Turn left','Turn over','Edit this view','Cancel rotation']:['Single bond','Lone pair','Check drawing','Rotate drawing']):
        ['Zoom in','Fit','Turn left','Read aloud']).map(x=>button('sample:'+x,'“'+x+'”','chip')).join('')+'</div>'+
      '<div class="actions"><input id="voice-text" type="text" placeholder="Type a command" aria-label="Type a voice command" maxlength="100">'+ib('test-voice','ArrowRight','Run command','secondary')+'</div>'+
      '<p class="small-copy" id="voice-response" role="status">'+(lastCommand?'Last heard · '+esc(lastCommand):'')+'</p>'+
      '<details class="fold"><summary>Command list</summary>'+voiceHelp.map(([heading,text])=>'<p><b>'+heading+'</b><br>'+text+'</p>').join('')+'</details>'+
      '<p class="small-copy">Your browser handles microphone access and may send audio to its speech service. This studio does not store recordings.</p>',
      'voice-sheet',enabled?btn('stop-voice','MicOff','Stop listening','primary grow'):btn('start-voice','Mic','Start listening','primary grow',disabled(!Recognition)));
    q('voice-text').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();runTyped(q('voice-text').value);}});
  }
  function runTyped(text){
    if(!text.trim())return;
    if(!parseCommand(text)){q('voice-response').textContent='Unknown command. Try “Turn right” or check the list.';return;}
    closeDialog();
    if(!execute(text))toast('This command is unavailable in the current activity.');
  }
  function hideCursors(){
    for(const c of cursors)c.hidden=true;
    hover?.classList.remove('hand-focus');hover=null;
  }
  function cancelGesture(){
    hideCursors();grab=owner=zoom=smoothed=null;gestures.reset();app.clearCarry();app.active.cancelDrag?.();
  }
  function handStatus(s){
    if(handMessage!==s){handMessage=s;const b=el('#sensors [data-do=hands] span');if(b)b.textContent=s;}
  }
  function clipPoint(h){
    const width=cfg.frame==='classroom'?.37:.75,height=cfg.frame==='classroom'?.43:.74;
    return {x:clamp((h.x-.5)/width+.5,.006,.994)*innerWidth,
      y:clamp((h.y-.50)/height+.5,.006,.994)*innerHeight};
  }
  function drawCursor(c,p,h){
    const host=q('sheet').open?q('sheet'):document.body;
    if(c.parentElement!==host)host.appendChild(c);
    c.hidden=false;c.style.transform='translate('+p.x+'px,'+p.y+'px) translate(-50%,-50%)';
    c.className=h.grip?'held':h.intent?'gripping':'';
  }
  function targetAt(x,y){
    const hit=document.elementFromPoint(x,y);
    return hit?.closest('button:not(:disabled),summary,input,select,textarea,a,[data-mark],#lp-board')||hit;
  }
  function hoverTarget(target){
    if(hover===target)return;
    hover?.classList.remove('hand-focus');hover=target;
    if(hover?.matches('button,summary,input,select,a,[data-mark]'))hover.classList.add('hand-focus');
  }
  function gestureFrame(events){
    const handsNow=events.filter(h=>!['lost','missing'].includes(h.phase));
    if(!handsNow.length){
      if(events.some(h=>h.phase==='missing'))return;
      if(grab||owner)cancelGesture();
      handStatus('Show an open palm');return;
    }
    const first=handsNow.find(h=>h.id===owner)||handsNow[0];
    if(owner!==first.id){
      if(grab){cancelGesture();return;}
      owner=first.id;smoothed=null;
    }
    const second=handsNow.find(h=>h!==first);
    const point=clipPoint(first);
    smoothed=steadyHandMotion(smoothed,point,4);
    let {x,y}=smoothed;
    drawCursor(cursors[0],{x,y},first);
    if(second)drawCursor(cursors[1],clipPoint(second),second);
    else cursors[1].hidden=true;
    if(first.grip&&second?.grip){
      if(grab)app.active.cancelDrag?.();
      const p=clipPoint(second),gap=Math.max(60,Math.hypot(x-p.x,y-p.y));
      if(zoom)app.viewer.zoom(clamp((gap/zoom)**(cfg.sensitivity/100),.84,1.18));
      zoom=gap;grab=null;app.clearCarry();handStatus('Spread hands to zoom');return;
    }
    if(zoom){if(!first.grip&&!second?.grip)zoom=null;return;}
    const target=targetAt(x,y);
    hoverTarget(target);
    if(first.phase==='press'){
      const over=target===q('model');
      const drawing=app.mode==='lewis'&&!!target?.closest('#lp-board');
      grab={target,origin:{x,y},x,y,hit:over?app.viewer.hit(x,y,16):null,over,drawing,dragged:false};
      if(drawing)app.active.handStart(target.dataset.mark,x,y);
    }
    if(!grab){
      handStatus(first.armed?'Close to grab · Open to release':'Show an open palm');
      // A steady palm near a scrollable edge lets students reach long menus.
      const scroll=target?.closest('.panel-body,.dialog-body,.library-items,.periodic-scroll,#filters');
      if(scroll&&first.armed&&!first.grip&&scroll.scrollHeight>scroll.clientHeight){
        const rect=scroll.getBoundingClientRect();
        const edge=y-rect.top<24?-1:rect.bottom-y<24?1:0;
        if(edge)scroll.scrollTop+=edge*6;
      }
      if(scroll&&first.armed&&!first.grip&&scroll.scrollWidth>scroll.clientWidth+1){
        const rect=scroll.getBoundingClientRect();
        const edge=x-rect.left<25?-1:rect.right-x<25?1:0;
        if(edge)scroll.scrollLeft+=edge*7;
      }
      if(!q('sheet').open&&!first.grip&&first.armed&&document.documentElement.scrollHeight>innerHeight+4){
        if(y<22)window.scrollBy(0,-8);
        else if(y>innerHeight-22)window.scrollBy(0,8);
      }
      return;
    }
    const g=grab,dx=x-g.x,dy=y-g.y;
    if(Math.hypot(x-g.origin.x,y-g.origin.y)>22)g.dragged=true;
    if(g.dragged&&first.grip){
      if(g.target?.dataset?.carry){
        app.active.dragTool?.(g.target.dataset.do,x,y);app.carry(g.target.dataset.carry,x,y);
      }else if(g.drawing){app.active.handMove?.(x,y);
      }else if(g.target?.matches('#comparison canvas')){
        g.target.dispatchEvent(new CustomEvent('handturn',{detail:[dx,dy]}));
      }else if(g.over){
        if(app.viewer.tool!=='pan'&&app.active.move?.(g.hit,x,y,dx,dy))g.moving=true;
        else app.viewer.drag(dx,dy);
      }else if(g.target?.matches('input[type=range]')){
        const r=g.target.getBoundingClientRect(),start=+g.target.min;
        g.target.value=start+clamp((x-r.left)/r.width,0,1)*(+g.target.max-start);
        g.target.dispatchEvent(new Event('input',{bubbles:true}));
      }
    }
    g.x=x;g.y=y;
    handStatus(g.dragged?'Open to release':'Open to select');
    if(first.phase!=='release')return;
    grab=null;app.clearCarry();
    if(g.drawing)app.active.handEnd?.(x,y);
    else if(g.moving)app.active.drop?.(g.hit,x,y);
    else if(g.dragged&&g.target?.dataset?.carry){
      if(target===q('model')||target?.closest('#lp-board'))app.active.dropTool?.(g.target.dataset.do,app.viewer.hit(x,y,20),x,y);
      else app.active.cancelDrag?.();
    }else if(g.over&&!g.dragged)app.active.pick?.(g.hit);
    else if(g.target?.matches('input[type=range]'))g.target.dispatchEvent(new Event('change',{bubbles:true}));
    else if(g.target?.matches('select')&&g.target.isConnected)showSelect(g.target);
    else if(g.target?.matches('button,summary,input,a')&&(!g.dragged||target===g.target)&&g.target.isConnected)g.target.click();
  }
  let handSelect=null;
  function showSelect(select){
    if(q('sheet').open){select.focus();return;}
    handSelect=select;
    showDialog('Choose an answer',choiceStrip([...select.options].filter(o=>o.value).map(o=>button('hand-option:'+o.index,esc(o.textContent),'chip',isChecked(o.selected))).join('')),'hands-select');
  }
  function cameraError(err) {
    if(!navigator.mediaDevices?.getUserMedia)return 'Camera controls need a secure browser context. Open this page over HTTPS or localhost.';
    return ({NotAllowedError:'Camera permission was denied. Allow camera access in your browser, then retry.',
      NotFoundError:'No camera was found. Connect a camera and try again.',
      NotReadableError:'The camera is busy. Close other camera apps and retry.',
      OverconstrainedError:'This camera does not support the requested view.'})[err.name]||'Hand tracking could not start. '+err.message;
  }
  async function ensureVideo(token){
    if(stream?.active)return true;
    if(!navigator.mediaDevices?.getUserMedia)throw Error('Camera unavailable.');
    const acquired=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:cfg.facing},width:{ideal:640},height:{ideal:480}},audio:false});
    if(token!==startToken){acquired.getTracks().forEach(t=>t.stop());return false;}
    stream=acquired;video.srcObject=stream;
    video.style.transform=cfg.facing==='environment'?'none':'scaleX(-1)';
    stream.getVideoTracks()[0].onended=()=>{stopCamera();toast('Camera disconnected. You can continue with a mouse or touch.');};
    await video.play();return true;
  }
  function releaseVideo(){
    if(hands||room||loading)return;
    stream?.getTracks().forEach(t=>{t.onended=null;t.stop();});
    stream=null;video.srcObject=null;if(preview)preview.srcObject=null;
  }
  function stopHands(){
    ++startToken;
    hands=loading=false;cancelAnimationFrame(ticker);controller?.abort();controller=null;
    detector?.close?.();detector=null;
    cancelGesture();document.body.classList.remove('hands-on');
    releaseVideo();update();
  }
  function stopCamera(){
    room=false;video.hidden=true;document.body.classList.remove('in-room');stopHands();
  }
  async function startCamera(wantHands){
    if(loading)return;
    const token=++startToken;
    loading=true;loadingMessage='Opening camera…';errorMessage='';update();
    try{
      if(!await ensureVideo(token)||token!==startToken)return;
      if(!wantHands){room=true;video.hidden=false;document.body.classList.add('in-room');loading=false;update();return;}
      loadingMessage='Loading hand model…';update();
      controller=new AbortController();
      const load=globalThis.orbitOfflineDetector||openHandDetector;
      const candidate=await load(controller.signal);
      if(token!==startToken){candidate.close();return;}
      detector=candidate;
      hands=true;loading=false;gestures.reset();document.body.classList.add('hands-on');update();
      let last=-1;
      const run=async now=>{
        if(!hands||candidate!==detector)return;
        if(now-last<35||video.readyState<2||document.hidden){ticker=requestAnimationFrame(run);return;}
        last=now;
        try{
          const result=await candidate.detect(video,now);
          if(!hands||candidate!==detector)return;
          gestureFrame(gestures.update(result,now,video.videoWidth/video.videoHeight,cfg.facing!=='environment'));
        }catch(error){
          if(!hands||candidate!==detector)return;
          stopHands();errorMessage=cameraError(error);handDialog();return;
        }
        ticker=requestAnimationFrame(run);
      };
      ticker=requestAnimationFrame(run);
    }catch(e){
      if(token!==startToken)return;
      loading=false;errorMessage=cameraError(e);releaseVideo();update();
      if(wantHands)handDialog();else toast(errorMessage,5500);
    }
  }
  function handDialog(){
    showDialog('Hand gestures','<p>Control the model and the studio buttons from your camera. Keep your hands in view.</p>'+
      (errorMessage?tip(esc(errorMessage),'Info'):'')+
      '<div class="gesture-grid">'+[['Hand','Aim','Move an open palm.'],['Grab','Grab','Curl three fingers.'],['Move3d','Move','Drag, then open to release.'],['UnfoldHorizontal','Zoom','Spread two closed hands.']].map(([glyph,title,desc])=>'<div>'+icon(glyph,27)+'<b>'+title+'</b><small>'+desc+'</small></div>').join('')+'</div>'+
      '<div class="segment">'+button('frame:desk','At a desk','',isChecked(cfg.frame==='desk'))+button('frame:classroom','Classroom','',isChecked(cfg.frame==='classroom'))+'</div>'+
      '<details class="fold"><summary>Camera & sensitivity</summary>'+
      toggle('precision','Focus','Also use a pinch',!!cfg.pinch)+toggle('hand-preview','Video','Show camera preview',cfg.preview)+
      toggle('rear','SwitchCamera','Use rear camera',cfg.facing==='environment')+
      '<label class="field">Zoom sensitivity<input id="sensitivity" type="range" min="25" max="200" step="5" value="'+cfg.sensitivity+'"></label></details>'+
      '<p class="small-copy">Hand tracking runs on this device. Camera frames stay here. Turn on Voice separately to speak commands.</p>',
      'hands-sheet',btn('close',null,'Close','secondary')+(hands||loading?btn('stop-hands','VideoOff','Stop gestures','primary grow'):btn('start-hands','Video',errorMessage?'Retry camera':'Enable camera','primary grow')));
  }
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&(hands||enabled||room||loading)){
      stopCamera();stopVoice();
      toast('The camera and microphone stopped when you left this tab.');
    }
  });
  return {
    get listening(){return enabled;},get tracking(){return hands;},get room(){return room;},
    suspendCamera:stopCamera,
    stop(){stopCamera();stopVoice();},
    onClose(){handSelect=null;},
    input(i){if(i.id!=='sensitivity')return false;cfg.sensitivity=+i.value;save('hands',cfg);return true;},
    change(){return false;},
    handle(key,value){
      switch(key){
        case 'voice':errorMessage='';voiceDialog();break;
        case 'start-voice':
          closeDialog();if(Recognition){stopVoice();enabled=true;failures=0;voiceState='Starting mic…';update();listen();}break;
        case 'stop-voice':if(q('sheet').open)closeDialog();stopVoice();break;
        case 'test-voice':runTyped(q('voice-text').value);break;
        case 'sample':runTyped(value);break;
        case 'hands':errorMessage='';handDialog();break;
        case 'start-hands':closeDialog();startCamera(true);break;
        case 'stop-hands':if(q('sheet').open)closeDialog();stopHands();break;
        case 'frame':cfg.frame=value;save('hands',cfg);handDialog();break;
        case 'precision':cfg.pinch=!cfg.pinch;gestures.settings.pinch=cfg.pinch;save('hands',cfg);handDialog();el('#sheet details').open=true;break;
        case 'hand-preview':cfg.preview=!cfg.preview;save('hands',cfg);handDialog();el('#sheet details').open=true;update();break;
        case 'rear':cfg.facing=cfg.facing==='environment'?'user':'environment';save('hands',cfg);
          if(hands||room){stopCamera();toast('Camera switched. Enable the camera to start again.');}handDialog();el('#sheet details').open=true;break;
        case 'hand-option':
          if(handSelect){handSelect.selectedIndex=+value;handSelect.dispatchEvent(new Event('change',{bubbles:true}));}closeDialog();break;
        case 'room':
          if(room){room=false;video.hidden=true;document.body.classList.remove('in-room');releaseVideo();update();}
          else startCamera(false);break;
        default:return false;
      }
      return true;
    }
  };
}
