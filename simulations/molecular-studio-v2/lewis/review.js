import {q,el,esc,button,btn,tip,row,showDialog,disabled,isChecked} from '../ui.js';
import {feedback,example,sign} from './model.js';
import {diagramFile} from './notation.js';

export function answerKey(task){
  return '<h3>'+esc(task.name)+' · '+task.formula+'</h3><div class="lp-key-drawing">'+diagramFile(example(task),task)+'</div>'+
    '<div class="facts compact">'+row('Valence electrons',task.expected)+row('Shape',task.shape)+row('Overall charge',sign(task.charge))+'</div>'+
    tip(task.why,'BookOpen');
}
const keepDrawing=rotating=>rotating?btn('paper:draw','Pencil','Edit this view','primary'):btn('close','Pencil','Keep drawing','primary');
export function help(task,used,rotating=false){
  const available=task.expected-used;
  showDialog('Drawing '+esc(task.formula),
    '<p>'+esc(task.prompt)+'</p>'+tip(available===0?'All '+used+' valence electrons are on the pad. Check the shell around each atom.':
      available>0?available+' valence electrons left. Each bond line or lone pair uses two.':'Remove '+(-available)+' extra electrons. Count each shared pair once.')+
    '<h3>On the pad</h3><ol class="lp-steps">'+
    '<li>Choose an element and tap the paper. Drag an atom to move it, or drag a new one onto an atom to attach it.</li>'+
    '<li>Choose a bond, then tap two atoms. Tap an existing bond with that tool to change its order.</li>'+
    '<li>Choose <b>Lone pair</b> and tap an atom. Tap the tool again to put it away. Select an atom to edit its formal charge.</li>'+
    '<li>A solid wedge points toward you. A hashed wedge points away. Both are single bonds.</li></ol>'+
    '<h3>Try a different view</h3><p>Choose <b>Rotate drawing</b> or drag empty paper with your tools put away. Tap a single bond to follow it. Before you choose <b>Turn over</b>, predict which way it will point. Did the electron count change?</p>'+
    '<p>Drag either picture to turn them together. <b>Roll 30°</b> turns the drawing in its own plane. If two atoms line up, turn a little to see both.</p>'+
    '<p>Choose <b>Edit this view</b> to keep the angle and continue drawing. You can undo the turn in one step. Choose <b>Cancel</b> or press Escape to leave the drawing as it was.</p>'+
    (task.charge?tip('Choose Ion charge to add brackets and set the overall charge. Set formal charge on the atom separately.','Info'):'')+
    '<details class="fold"><summary>Keyboard and export</summary><p>Tab to a symbol or bond, then press Enter to select it. Use arrow keys to move a focused atom and Delete to erase the focused item. Press Escape to put down a tool. Use Ctrl or ⌘ + Z to undo. The studio menu can save your drawing as an SVG.</p></details>',
    'lp-help',btn('start-atoms','CircleDot','Place atoms','secondary')+
    btn('example','BookOpen','See example','secondary')+keepDrawing(rotating));
}

function auditTable(report){
  if(!report.atoms.length)return '';
  return '<details class="fold"><summary>Check each atom</summary><table class="lp-review"><thead><tr><th>Atom</th><th>Shell e⁻</th><th>Lone pairs</th><th>Charge</th></tr></thead><tbody>'+
    report.atoms.map(a=>'<tr><th scope="row">'+a.label+'</th><td>'+a.electrons+' / '+(a.element==='H'?2:8)+'</td><td>'+a.lonePairs+'</td><td>'+
      sign(a.charge)+(a.calculatedCharge!==a.charge?' → '+sign(a.calculatedCharge):'')+'</td></tr>').join('')+'</tbody></table>'+
    '<p>Formal charge = valence electrons − nonbonding electrons − bond order sum. An arrow shows a charge to revise.</p></details>';
}
export function review(g,task,report,rotating=false){
  const shared=2*g.bonds.reduce((s,b)=>s+b.order,0);
  const extra=report.correct?'<h3>'+esc(task.name)+' · '+task.formula+'</h3><p>Each atom has a complete outer shell. The bonds, lone pairs and charges all match the formula.</p>':
    tip(esc(feedback(g,task,report)),'Lightbulb');
  const successTitle=g.provided?'Worked example':'Your Lewis structure is correct';
  showDialog(report.correct?successTitle:report.criteria.find(c=>!c.ok).label,
    extra+'<div class="facts compact">'+row('In bonds',shared+' e⁻')+row('In lone pairs',report.used-shared+' e⁻')+row('Valence electrons',report.used+' of '+task.expected)+'</div>'+
    (report.correct?'<p class="small-copy">'+(g.bonds.some(b=>b.depth)?'A wedge shows direction. It shares the same two electrons as a straight single bond.':'To predict the shape, count each bonded neighbor once. Remember the central lone pairs.')+'</p>':'')+
    auditTable(report)+(report.correct?'':'<details class="fold"><summary>All seven checks</summary>'+
      report.criteria.map(c=>row(c.label,c.ok?'Pass':'Review')).join('')+'</details>'),
    'lp-results',report.correct?
      (g.provided?btn('try-drawing','Pencil','Try it yourself','primary'):btn('close','Pencil','Back to pad','secondary'))+
      btn('geometry','Rotate3d','Explore shape',g.provided?'secondary':'primary')+btn('next-item','ArrowRight','Next','secondary'):
      btn('hint','Lightbulb','Hint','secondary')+keepDrawing(rotating));
}

const basics={
  h2o:[4,'Bent','smaller','polar'],nh3:[4,'Trigonal pyramidal','smaller','polar'],ch4:[4,'Tetrahedral','109.5','nonpolar'],
  co2:[2,'Linear','180','nonpolar'],ph4:[4,'Tetrahedral','109.5',null],ch3cn:[4,'Tetrahedral','109.5','polar']
};
const forms={linear:'Linear',tetrahedral:'Tetrahedral','trigonal-planar':'Trigonal planar','trigonal-pyramidal':'Trigonal pyramidal',bent:'Bent'};
// A short, optional prediction at a time. Keep geometry and electron-count
// grading independent. A different orientation is a valid Lewis drawing.
export function questions(task){
  const geo=task.geo;
  const [domains,shape,angle,polarity]=geo?[geo.domains,forms[geo.molecularGeometry],geo.angle==='tetra'?'109.5':geo.angle,geo.polarity]:basics[task.id];
  const center=task.id==='ch3cn'?'the CH₃ carbon':task.graph.atoms[0].element;
  const values=task.id==='ch3cn'?['Tetrahedral','Trigonal planar','Linear']:['Linear','Trigonal planar','Tetrahedral'];
  const questions=[
    ['How many electron regions surround '+center+'?',['2','3','4'],String(domains),'Count each bonded neighbor once, even if there are two or three shared pairs. Add one region for each lone pair on the center.'],
    ['How are those regions arranged?',values,forms[geo?.arrangement]||{2:'Linear',3:'Trigonal planar',4:'Tetrahedral'}[domains],'Find the arrangement that spreads all of the electron regions as far apart as possible.'],
    ['What is the molecular shape around '+center+'?',Object.values(forms),shape,'Name the shape using only the positions of the atoms. Lone pairs occupy space but are not atoms.']
  ];
  questions.push(angle==='smaller'?
    ['How does the bond angle compare with 109.5°?',['Smaller','About equal','Larger'],'Smaller','The central lone pairs repel the bonding regions and squeeze the bond angle.']:
    ['What is the ideal angle around '+center+'?',['109.5°','120°','180°'],angle+'°','Use the ideal spatial angle. A flat projection can make this look different.']);
  if(task.id==='ch3cn')questions.push(['What is the C–C–N angle?',['109.5°','120°','180°'],'180°','The second carbon has only two electron regions.']);
  if(geo?.hybridization)questions.push(['Which hybrid orbitals describe the center?',['sp','sp²','sp³'],{sp:'sp',sp2:'sp²',sp3:'sp³'}[geo.hybridization],'Use one orbital per direction in the simple hybridization model.']);
  if(polarity)questions.push(['Is the whole molecule polar?',['Polar','Nonpolar'],polarity==='polar'?'Polar':'Nonpolar','Consider the direction and strength of every bond dipole. Do they cancel?']);
  return questions;
}
export function shapeStep(task,index,guess){
  const list=questions(task),step=list[index];
  if(!step)return false;
  const [prompt,options,correct,hint]=step,answered=guess!=null,ok=options[guess]===correct;
  showDialog('Explore shape · '+task.formula,
    '<p class="small-copy">Question '+(index+1)+' of '+list.length+'</p><h3>'+prompt+'</h3>'+
    '<div class="lp-answers">'+options.map((s,i)=>button('predict:'+i,esc(s),'secondary',isChecked(i===guess))).join('')+'</div>'+
    (answered?tip(ok?'Correct. '+(index===list.length-1?task.why:'You can move on to the next question.'):hint,ok?'CircleCheck':'Lightbulb'):''),
    'lp-question',btn('close','Rotate3d','Back to model','secondary')+
    btn('advance-shape','ArrowRight',index===list.length-1?'Finish':'Next','primary',disabled(!ok)));
  if(answered)el('[data-do="predict:'+guess+'"]',q('sheet')).focus();
  return ok;
}
