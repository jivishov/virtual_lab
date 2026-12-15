import {worksheet} from './worksheet.js';
import {periodicTable,bySymbol,families} from '../molecular-studio/b06-v2/periodic-elements.js';
import {ELECTRONEGATIVITY,caseFacts,netOptions,LETTERS,partLabel} from '../molecular-studio/b06-v2/chemistry.js';
import {formulaName,angleSummary} from './shape-models.js';
import {ELEMENTS,neighbors} from '../molecular-studio/b06-v2/molecule-model.js';
import {ionFor,ionLabel} from '../molecular-studio/b06-v2/ionic-model.js';
import {equation} from '../molecular-studio/b06-v2/reaction-model.js';
import {q,el,all,esc,icon,button,btn,ib,isChecked,disabled,toggle,row,tip,section,panelTitle,panel,actionRow,
  primary,nameplate,option,read,save,toast,showDialog,closeDialog,download,plural} from './ui.js';
import {colorFor,clamp} from './optics.js';
import {drawScene} from './render.js';

const familyNames={...families,nonmetal:'Reactive nonmetal'};
const utcDate=ms=>new Date(ms).toLocaleString('en-US',{year:'numeric',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
const taskKey=app=>app.mode+'/'+(app.active.shareId||app.active.id);
const studioFacts={
  atoms:['Use particle counts to identify elements, isotopes and ions. Connect shell counts to orbital occupancy and probability.',
    'Compare carbon-12 with carbon-14. Then remove one electron from the neutral atom and ask students to predict the charge. Open 2p to connect its electrons with the second shell.',
    'Which particle changes the element? Which changes the isotope without changing charge? What does a denser region of a cloud tell you?'],
  lewis:['Use a Lewis diagram to account for valence electrons and relate a two-dimensional formula to molecular shape.',
    'Have students choose Rotate drawing, then tap a bond to follow it. Ask them to predict what Roll 30° and Turn over will do to a wedge. Compare the electron counts and save the two views.',
    'Which turn reverses a wedge? Why can the angle on paper change while the angle in the molecule stays the same?'],
  shapes:['Compare molecular shape and electron geometry. Distinguish the angle between bonds from its flat projection.',
    'Ask students to start the activity, place every piece and predict the shape. Have them record one angle from two different views.',
    'Why might two views of the same molecule show different angles on a flat screen?'],
  builder:['Relate bond order, unshared electron pairs and the shape at each atom.',
    'Have students finish a challenge without using hints. Compare two centers using Inspect, or trace how charges change on the transfer bench.',
    'What happens to an atom’s formal charge when you add one lone pair?'],
  reactions:['Account for every atom and the total charge on both sides of an equation.',
    'Ask students to balance the equation first. Turn on atom IDs, track one atom, then pause at each view.',
    'Which connections changed? Are there any particles whose chemical identity stayed the same?']
};

function keyFor(app){
  if(app.mode==='lewis')return app.active.answerKey();
  if(app.mode==='atoms'){
    const i=app.active.info,a=app.active.atom;
    return '<h3>'+esc(i.title)+'</h3><div class="facts compact">'+row('Protons',a.protons)+row('Neutrons',a.neutrons)+
      row('Electrons',i.electrons)+row('Mass number',i.mass)+row('Net charge',i.charge>0?'+'+i.charge:i.charge)+'</div>'+
      tip('Carbon-14 has two more neutrons than carbon-12. Removing one electron from a neutral atom makes an ion with charge +1. Denser clouds indicate higher probability.','BookOpen');
  }
  if(app.mode==='shapes'){
    const m=app.active.molecule,f=caseFacts(m);
    return '<h3>'+esc(formulaName(m))+'</h3><div class="facts compact">'+
      row('Domains',m.domains)+row('Central lone pairs',m.pairs)+row('Electron geometry',f.electron)+
      row('Molecular shape',m.shape)+row('Ideal angles',f.ideal)+row('Gallery angles',angleSummary(app.active.id))+
      row('Bond arrows',netOptions(m).find(([v])=>v===m.net)?.[1])+
      row('Central bonds',f.sigma+' σ · '+f.pi+' π')+'</div>'+
      '<p>One valid arrangement</p><p>'+m.reference.map((p,i)=>LETTERS[i]+' · '+partLabel(m,p)).join(', ')+'</p>'+
      tip(esc(m.real),'BookOpen');
  }
  if(app.mode==='reactions'){
    const r=app.active.reaction;
    return '<h3>'+esc(r.name)+'</h3><p><b>'+esc(equation(r))+'</b></p>'+
      (r.netIonic?'<p>Net ionic change</p><p>'+esc(r.netIonic)+'</p>':'')+tip(esc(r.lesson),'BookOpen')+'<p>'+esc(r.condition)+'</p>';
  }
  const c=app.active.challenge;
  if(c){
    const a=c.target.atoms;
    const get=id=>a.find(x=>x.id===id);
    const label=id=>get(id).element+(a.indexOf(get(id))+1);
    return '<h3>'+esc(c.name)+' · '+esc(c.formula)+'</h3><p>'+esc(c.real)+'</p>'+
      '<div class="facts compact">'+a.map(atom=>row(label(atom.id),plural(atom.pairs,'lone pair'))).join('')+'</div>'+
      '<p>'+c.target.bonds.map(b=>label(b.a)+['','–','=','≡'][b.order]+label(b.b)).join(' · ')+'</p>';
  }
  if(app.active.id==='ionic'||app.active.id==='transfer')return tip('Use two Cl⁻ ions for each Mg²⁺. In the transfer model, one Mg atom gives one electron to each of two Cl atoms. The formula is MgCl₂ and the total charge stays zero.');
  return tip('The open bench has many solutions. Check formal charges, connected groups and the number of electron domains at each center.');
}
export function createTools(app){
  let notes=read('notebook',[]),pending='',chosen='O',selected=new Set(),answer=false,teacherLink='';
  let drawing=[],marker='ink',line=null,sketchId='',utterance=null;
  function addEntry(title,body,type='activity'){
    const entry={title,body:body.slice(0,12000),type,time:Date.now(),task:taskKey(app)};
    if(notes[0]?.body===body&&notes[0]?.task===entry.task)return;
    notes.unshift(entry);save('notebook',notes);
  }
  function noteList(print=false) {
    return notes.map((note,i)=>'<article><header><div><h2>'+esc(note.title)+'</h2><small>'+utcDate(note.time)+'</small></div>'+
      (print?'':ib('open-entry:'+i,'ArrowUpRight','Go to this activity'))+'</header><p>'+esc(note.body)+'</p></article>').join('');
  }
  function notebook(){
    pending=read('draft.'+taskKey(app),'');
    showDialog('Field notes',
      '<label class="field note-field">'+esc(app.active.label())+'<textarea id="note-text" maxlength="6000" placeholder="Record an observation or a question…" rows="3">'+esc(pending)+'</textarea></label>'+
      '<div class="actions">'+btn('add-note','Plus','Save note','secondary',disabled(!pending.trim()))+'<small>Saved in this browser</small></div>'+
      '<div class="note-pages">'+(notes.length?noteList():tip('Your activity results will appear here. Add a note any time you notice something interesting.','NotebookPen'))+'</div>',
      'notebook',btn('export-notes','Download','Download text','secondary',disabled(!notes.length))+
      btn('print','Printer','Print / save PDF','primary',disabled(!notes.length)));
  }
  function teacher(){
    const [goal,activity,prompt]=studioFacts[app.mode];
    const url=new URL(location.href);
    url.hash=taskKey(app)+(['shapes','lewis'].includes(app.mode)?'/practice':'');
    teacherLink=url.href;
    showDialog('Teacher view','<h3>'+esc(app.active.label())+'</h3><p>'+esc(goal)+'</p>'+
      tip(esc(activity),'GraduationCap')+
      '<h3>Discussion prompt</h3><p>'+esc(prompt)+'</p><hr>'+
      toggle('projector','Monitor','Projector mode',document.body.classList.contains('projector'),'Larger text and controls')+
      toggle('answer-key','BookOpenCheck','Show answer key',answer)+
      (answer?'<div class="key">'+keyFor(app)+'</div>':'')+
      '<hr><h3>Assign this activity</h3><p>Share the activity link with students who can access this studio. They can print their field notes or save them as a PDF.</p>'+
      (location.protocol==='file:'?tip('This is an offline file. Share the file along with the activity name. A link to a local file works only on this device.','Info'):'')+
      '<div class="actions share-action"><input type="text" autocomplete="off" id="activity-url" readonly aria-label="Activity link" value="'+esc(teacherLink)+'">'+ib('copy-link','Copy','Copy activity link','secondary')+'</div>'+
      '<p class="small-copy" id="copy-state" role="status"></p>','teacher-sheet',
      btn('worksheet','Printer','Print student worksheet','primary grow'));
  }
  function help(){
    showDialog('Help & shortcuts',
      '<h3>Explore a model</h3><p>Drag to turn it. Scroll or pinch to zoom. Shift-drag to pan. Choose a molecule by its name or open the library. Select an atom to see its details.</p>'+
      '<div class="facts compact">'+row('Rotate a focused model','Arrow keys')+row('Zoom','+ / −')+row('Reset camera','R')+row('Immerse','F')+row('Undo a build','Ctrl / ⌘ + Z')+row('Close or cancel','Esc')+'</div>'+
      '<p>The icons at the top right change the model and camera view. Hover or tap to see a name. The shaded cube face shows the viewing direction. Use the circular arrow to roll 30°. Press R to return home.</p>'+
      '<p>The 3D button on the left switches perspective on or off. Nearer atoms look larger in perspective. Turn it off to compare sizes at the same scale. The angle label always gives the angle in space.</p>'+
      '<details class="fold"><summary>Atoms &amp; electron clouds</summary><p>Use the particle controls to change the nucleus or electrons. Drag neutrons and protons to the center. Select an energy level to edit that shell, or use automatic filling. Choose an entry under Electron configuration to explore an orbital.</p><p>Use the periodic table to load a neutral atom. Open Examples for isotopes, ions and excited hydrogen orbitals. Use the question mark by Electron configuration for model limits and sources.</p><p>In immersive view you can move the two panels using their handles or the arrow keys. Choose Camera for backgrounds and reach calibration. To move a particle, choose Tools, point and pinch. Open your hand over the atom to drop it. In View, close a hand to rotate or spread two closed hands to zoom.</p></details>'+
      '<details class="fold"><summary>Lewis Pad</summary><p>Choose a drawing by name. Use the blank page to start over, or open the lightbulb for hints, unconnected atoms and a worked example. Each exercise saves separately in this browser.</p><p>Choose an element, then tap the pad. Use a bond tool on two atoms or an existing bond. With no tool active, tap a single bond to cycle between a line, a solid wedge and a hashed wedge. A wedge changes the indicated direction while the shared pair stays the same. Tap the active tool or empty paper to put it away.</p><p>Drag symbols to move them. Select an atom to edit lone pairs and formal charge. Ion charge controls the brackets. Tab through a drawing, press Enter to choose a part, use arrows to move a symbol and Delete to erase it.</p><p>Choose <b>Rotate drawing</b> or drag empty paper with your tools put away. Tap a bond, then use <b>Turn over</b> to see it from behind. Drag either picture, use the arrows to turn or hold Shift while dragging to roll the drawing. Choose <b>Edit this view</b> to keep the angle and continue drawing. Undo reverses a turn in one step. Choose <b>Cancel</b> or press Escape to discard the turn.</p><p>The pad follows the preview’s ideal directions. Single bonds nearly parallel to the paper appear as lines. Double and triple bonds keep their lines at every angle. Separate pieces can rotate on the page. A turn preserves the electron count and the checks. Save an SVG or a combined image from More to record the current view.</p></details>'+
      '<details class="fold"><summary>Shapes & practice</summary><p>Start with the guide. The purple angle is measured in 3D. Some gallery models use measured angles. The guided kit always uses ideal VSEPR directions.</p><p>VSEPR stands for valence shell electron pair repulsion. It predicts how electron regions around an atom spread apart. Each bond takes one direction, even a multiple bond. Each central lone pair takes another.</p><p>Use the tray and letter buttons to build without dragging. Select an occupied site to swap or remove it. End atoms include their terminal pairs. Purple lobes represent pairs on the center.</p><p>The bond workshop lets you compare distances, rotate the attached group in ethane and inspect the locked double bond in ethene. Choose Compare to study any two gallery models side by side.</p></details>'+
      '<details class="fold"><summary>Molecule builder</summary><p>Click an element to place it. Select its parent first to make a bond, or drag an element onto an atom or open ring. Set a double or triple bond before attaching. Select an atom to change its lone pairs, inspect its geometry or edit its connections.</p><p>Select the first atom, then drag a bond from the tray onto another atom. You can also use Join and select the second atom. Open Model tools to move atoms, reapply ideal positions, save an editable file or open an earlier one. Each bench saves a separate draft.</p><p>Ionic compounds use set charges. Electron transfer starts with neutral atoms. Touch a metal to a nonmetal or select each in turn. Both models count formula units. They do not predict whether an isolated ion or bulk material is stable.</p></details>'+
      '<details class="fold"><summary>Reactions</summary><p>Play, step through the five views, or scrub the timeline. Select an atom and follow its ID. Rewind to build the reactants from single atoms. Use the reaction details button for physical states, conditions and net ionic equations.</p><p>Broken and forming connections show atom accounting. These are schematic paths, not reaction mechanisms. Dotted links indicate ionic associations.</p></details>'+
      '<details class="fold"><summary>Hands & voice</summary><p>Use Voice for English commands or to type one. Hands uses the camera to move a pointer. Curl three fingers to press, then open your palm to release. Close both hands and spread to zoom. Use the classroom setting for smaller movements.</p><p>Camera frames stay on the device. Your browser provides recognition and may process audio online. Stop either feature with its × button.</p></details>'+
      '<details class="fold"><summary>Model limits & sources</summary><p>Colors are conventional. The space-filling gallery uses approximate van der Waals radii to illustrate how much room atoms occupy. The other benches use illustrative sizes. Bond arrows show relative pulls. Shapes use ideal directions except where measured values are indicated. The builder arranges electron domains geometrically and does not calculate energies.</p><p>Orbit uses the Virtual Lab chemistry catalogs and checking rules. Hand tracking uses MediaPipe. Icons are from Lucide and the typeface is DM Sans.</p><ul>'+
      [['OpenStax · Molecular structure and polarity','https://openstax.org/books/chemistry-2e/pages/7-6-molecular-structure-and-polarity'],
       ['OpenStax · Formal charges and resonance','https://openstax.org/books/chemistry-2e/pages/7-4-formal-charges-and-resonance'],
       ['OpenStax · Ionic and molecular compounds','https://openstax.org/books/chemistry-2e/pages/2-6-ionic-and-molecular-compounds'],
       ['NIST · Computational Chemistry Comparison and Benchmark Database','https://cccbdb.nist.gov/'],['CIAAW · Standard atomic weights','https://ciaaw.org/abridged-atomic-weights.htm']].map(([label,url])=>'<li><a target="_blank" rel="noreferrer" href="'+url+'">'+label+'</a></li>').join('')+'</ul></details>'+
      '<p class="small-copy">Molecular Studio · Orbit edition</p>','help-sheet');
  }
  function speak(){
    if(utterance){cancelSpeech();return;}
    const words=app.active.narration();
    if(!('speechSynthesis' in window)||!('SpeechSynthesisUtterance' in window)){toast('This browser has no read-aloud voice. The guide is available in text.');return;}
    const spoken=words.replaceAll('°',' degrees').replaceAll('–',' to ').replaceAll('VSEPR','vesper')
      .replaceAll('σ','sigma ').replaceAll('π','pi ').replaceAll('CH₃','C H three').replaceAll('C≡C','carbon triple bond carbon');
    const speech=new SpeechSynthesisUtterance(spoken);
    utterance=speech;speech.rate=.96;speech.lang='en-US';
    speech.onend=()=>{if(utterance===speech){utterance=null;speakerUI();}};
    speech.onerror=e=>{if(utterance!==speech)return;utterance=null;speakerUI();if(!['interrupted','canceled'].includes(e.error))toast('No voice is available on this device. You can read the guide on screen.');};
    speechSynthesis.speak(speech);speakerUI();
  }
  function speakerUI(){
    const b=el('[data-do=read]');
    if(b){b.innerHTML=icon(utterance?'VolumeX':'Volume2');b.title=utterance?'Stop reading':'Read aloud';b.setAttribute('aria-label',b.title);}
  }
  function cancelSpeech(){
    if(utterance){utterance=null;window.speechSynthesis?.cancel();speakerUI();}
  }
  function canAdd(){return app.mode==='builder'||(app.mode==='reactions'&&app.active.manual);}
  const supported=sym=>canAdd()&&app.active.supports(sym);
  function elementInfo(){
    const a=bySymbol.get(chosen),ion=ionFor(chosen);
    return '<div class="element-detail"><div class="pt-tile '+a.family+'"><small>'+a.number+'</small><strong>'+a.symbol+'</strong></div>'+
      '<div><h3>'+a.name+'</h3><p>'+familyNames[a.family]+' · '+a.weight+' u · Period '+a.period+(a.group?' · Group '+a.group:'')+'</p>'+
      '<small>'+(ELEMENTS[a.symbol]?plural(ELEMENTS[a.symbol].electrons,'valence electron')+'  ':'')+
      (ELECTRONEGATIVITY[a.symbol]?' · Electronegativity '+ELECTRONEGATIVITY[a.symbol]:'')+
      (ion?' · Kit ion '+ionLabel(a.symbol):'')+'</small></div></div>';
  }
  function periodic(open=true){
    if(open){selected.clear();chosen=app.mode==='atoms'&&app.active.atom.protons?app.active.info.symbol:canAdd()?app.active.currentAtom?.element||'O':'O';}
    const build=canAdd();
    showDialog('Periodic table',
      '<div id="element-info">'+elementInfo()+'</div>'+
      '<div class="periodic-scroll"><div class="periodic-table">'+
      periodicTable.map(a=>button('element:'+a.symbol,'<small>'+a.number+'</small> <b>'+a.symbol+'</b><span class="sr-only"> · '+a.name+(build&&!supported(a.symbol)?', reference only':'')+'</span>','pt-tile '+a.family+
        (build&&!supported(a.symbol)?' reference-only':''),isChecked(!build&&chosen===a.symbol)+' title="'+a.name+' · '+a.weight+' u" style="grid-row:'+a.row+';grid-column:'+a.column+'"')).join('')+
      '</div></div><p class="small-copy">'+(app.mode==='atoms'?'Build a neutral atom using the rounded table value as an example mass number. Change the neutron count to explore other isotopes.':build?'Choose up to five colored elements for the tray. Gray cells are for reference.':'Select any element to inspect its atomic number, mass and family.')+' Brackets indicate a representative isotope mass number.</p>',
      'table-sheet',build?'<span id="pt-selected">No elements selected</span>'+btn('add-palette','Plus','Add to tray','primary','disabled'):app.mode==='atoms'?btn('build-atom','Atom','Build atom','primary grow'):btn('close',null,'Done','primary grow'));
  }
  function selectElement(value){
    chosen=value;
    if(supported(value)){
      if(selected.has(value))selected.delete(value);
      else{
        if(selected.size>=5){q('pt-selected').textContent='Deselect an element to add another.';q('element-info').innerHTML=elementInfo();return;}
        selected.add(value);
      }
    }
    for(const b of all('#sheet [data-do^="element:"]')){
      const sym=b.dataset.do.split(':')[1];
      b.setAttribute('aria-pressed',canAdd()?selected.has(sym):sym===value);
      b.classList.toggle('chosen',sym===value);
    }
    q('element-info').innerHTML=elementInfo();
    if(canAdd()){
      q('pt-selected').textContent=selected.size?[...selected].join(' · '):'No elements selected';
      el('[data-do=add-palette]').disabled=!selected.size;
    }
  }
  function atomCard(atom){
    const a=bySymbol.get(atom.el);
    if(!a)return;
    const box=q('atom-card');
    box.hidden=false;
    box.innerHTML='<div class="actions"><h3><i class="swatch" style="--atom:'+colorFor(a.symbol)+'"></i>'+a.name+' · '+a.symbol+'</h3>'+ib('dismiss-atom','X','Close atom details','', '',16)+'</div>'+
      row('Atomic number',a.number)+row('Atomic mass',a.weight+' u')+
      (ELEMENTS[a.symbol]?row('Valence electrons',ELEMENTS[a.symbol].electrons):'')+
      (ELECTRONEGATIVITY[a.symbol]?row('Electronegativity',ELECTRONEGATIVITY[a.symbol]):'');
    const w=q('stage').clientWidth,h=q('stage').clientHeight;
    box.style.left=clamp(atom.x>w/2?atom.x-atom.r-box.offsetWidth-14:atom.x+atom.r+14,3,w-box.offsetWidth-3)+'px';
    box.style.top=clamp(atom.y-box.offsetHeight/2,6,h-box.offsetHeight-4)+'px';
  }
  function capture(){
    if(app.mode==='lewis'){app.active.capture();return;}
    const source=app.viewer.canvas,canvas=document.createElement('canvas');
    canvas.width=source.width;canvas.height=source.height;
    const ctx=canvas.getContext('2d'),g=ctx.createLinearGradient(0,0,canvas.width,canvas.height);
    g.addColorStop(0,'#f1f7ff');g.addColorStop(1,'#eeeaff');ctx.fillStyle=g;ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(source,0,0);
    const size=clamp(canvas.width*.025,15,46);
    ctx.fillStyle='#25304c';ctx.font='700 '+size+'px "DM Sans",sans-serif';ctx.fillText(app.active.description||app.active.label(),size,1.95*size,canvas.width-size*2);
    ctx.font='540 '+size*.63+'px "DM Sans",sans-serif';ctx.fillStyle='#76699e';ctx.textAlign='right';ctx.fillText('Molecular Studio',canvas.width-size,canvas.height-size);
    const a=document.createElement('a');a.href=canvas.toDataURL('image/png');a.download='orbit-'+app.active.id+'.png';a.click();
  }
  function pad(){
    sketchId=app.active.id;drawing=read('sketch.'+sketchId,[]);marker='ink';
    showDialog('Lewis sketch · '+esc(app.active.molecule.formula),
      '<p>Draw bonds as lines and lone pairs as pairs of dots. Count each shared electron pair once.</p>'+
      '<div class="sketch-tools">'+btn('pen:ink','PenLine','Draw','small',isChecked(true))+btn('pen:eraser','Eraser','Erase','small',isChecked(false))+ib('sketch-undo','Undo2','Undo stroke')+ib('sketch-clear','Trash2','Clear sketch')+'</div>'+
      '<canvas id="sketch" width="1120" height="680" aria-label="Lewis structure drawing pad"></canvas><p class="small-copy">The sketch stays with this molecule in this browser.</p>',
      'lewis-sheet',btn('sketch-save','Download','Save image','secondary')+btn('close','Check','Done','primary'));
    const canvas=q('sketch');
    const point=e=>{const r=canvas.getBoundingClientRect();return [(e.clientX-r.left)*canvas.width/r.width,(e.clientY-r.top)*canvas.height/r.height];};
    canvas.onpointerdown=e=>{
      canvas.setPointerCapture(e.pointerId);line={marker,points:[point(e)]};drawing.push(line);paintPad();
    };
    canvas.onpointermove=e=>{if(line){line.points.push(point(e));paintPad();}};
    canvas.onpointerup=canvas.onpointercancel=()=>{line=null;save('sketch.'+sketchId,drawing);};
    paintPad();
  }
  function paintPad(){
    const canvas=q('sketch'),ctx=canvas.getContext('2d');
    ctx.fillStyle='#fafbff';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.lineJoin=ctx.lineCap='round';
    for(const line of drawing){
      const ink=line.marker==='ink';ctx.strokeStyle=ink?'#343361':'#fafbff';ctx.lineWidth=ink?6:42;
      ctx.beginPath();ctx.moveTo(...line.points[0]);
      if(line.points.length===1){ctx.lineTo(line.points[0][0]+.1,line.points[0][1]);ctx.lineWidth=ink?14:42;}
      for(const p of line.points)ctx.lineTo(...p);
      ctx.stroke();
    }
  }
  return {
    addEntry,cancelSpeech,atomCard,speakerUI,
    onClose(){answer=false;line=null;},
    input(i){
      if(i.id!=='note-text')return false;
      pending=i.value;save('draft.'+taskKey(app),pending);
      el('[data-do=add-note]').disabled=!pending.trim();return true;
    },
    change(){return false;},
    handle(key,value){
      switch(key){
        case 'notes':notebook();break;
        case 'add-note':
          if(pending.trim()){addEntry(app.active.label(),pending.trim(),'note');save('draft.'+taskKey(app),'');notebook();}break;
        case 'open-entry':{
          const [mode,id]=notes[+value].task.split('/');closeDialog();app.go(mode,id);break;
        }
        case 'export-notes':
          download('molecular-studio-notes.txt',notes.map(n=>n.title+'\n'+utcDate(n.time)+'\n'+n.body).join('\n\n'),'text/plain');break;
        case 'print':
          q('paper').innerHTML='<h1>Molecular Studio · Field notes</h1>'+noteList(true);window.print();break;
        case 'worksheet':q('paper').innerHTML=worksheet(app);window.print();break;
        case 'teacher':answer=false;teacher();break;
        case 'answer-key':answer=!answer;teacher();break;
        case 'projector':document.body.classList.toggle('projector');teacher();app.render(false,true);break;
        case 'copy-link':{
          const input=q('activity-url'),msg=q('copy-state');input.select();
          if(navigator.clipboard?.writeText)navigator.clipboard.writeText(teacherLink).then(()=>msg.textContent='Link copied.').catch(()=>msg.textContent='The link is selected for copying.');
          else msg.textContent=document.execCommand('copy')?'Link copied.':'The link is selected for copying.';
          break;
        }
        case 'help':help();break;
        case 'read':speak();break;
        case 'periodic':periodic();break;
        case 'build-atom':closeDialog();app.active.periodicAtom?.(chosen);break;
        case 'element':selectElement(value);break;
        case 'add-palette':{
          const list=[...selected];closeDialog();
          for(const s of list.reverse())app.active.addToPalette(s);
          toast('Added '+list.reverse().join(', ')+' to the tray.');break;
        }
        case 'capture':capture();break;
        case 'sketch':pad();break;
        case 'pen':marker=value;all('[data-do^="pen:"]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.do==='pen:'+value));break;
        case 'sketch-undo':case 'sketch-clear':
          if(key==='sketch-undo')drawing.pop();else drawing=[];
          save('sketch.'+sketchId,drawing);paintPad();break;
        case 'sketch-save':{
          const a=document.createElement('a');a.href=q('sketch').toDataURL();a.download='lewis-'+sketchId+'.png';a.click();break;
        }
        default:return false;
      }
      return true;
    }
  };
}
