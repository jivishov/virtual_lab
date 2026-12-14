// Optional investigation. Both canvases use the gallery's geometry and
// camera projection. Measurement values stay attached to the structure.
import {MOLECULES} from '../molecular-studio/b06-v2/chemistry.js';
import {bondSpec} from '../molecular-studio/b06-v2/vsepr-kit.js';
import {catalog,shortName,makeShape,angleSummary} from './shape-models.js';
import {turn,identity} from './optics.js';
import {drawScene} from './render.js';
import {q,el,all,esc,button,btn,ib,isChecked,icon,option,showDialog,toast} from './ui.js';

export const contrastWith={
  h2o:'co2',co2:'h2o',ch4:'nh3',nh3:'h2o',bf3:'nh3',becl2:'bf3',
  ch2o:'bf3',hcn:'co2',so2:'co2',nh4:'nh3',h3o:'h2o',ethane:'ethene',
  ethene:'ethyne',ethyne:'ethane',pcl5:'sf4',sf4:'clf3',clf3:'xef2',xef2:'co2',
  sf6:'brf5',brf5:'xef4',xef4:'sif4',if5:'brf5',sef4:'sf4',ch3cl:'ch4',
  cs2:'ocs',sif4:'ch4',pcl3:'nh3',scl2:'h2o',h2s:'h2o',bbr3:'bf3',ocs:'co2'
};
const carbonLink=m=>m.ligands.find(a=>a.group);
const pull=m=>m.net==='none'?'Cancels':'Toward '+m.net;
const charge=m=>m.charge?'+'+m.charge:'Neutral';
const guide=new Map();
function pair(a,b,prompt,answer){
  guide.set([a,b].sort().join('/'),[prompt,answer]);
}
pair('h2o','co2','Why do two bonded neighbors give two different shapes?',
  'Water has two lone pairs on oxygen. They occupy two of four directions, leaving a bent arrangement. Carbon dioxide has just two directions. Each double bond counts once, so the oxygens lie opposite each other.');
pair('ch4','nh3','Where did the fourth corner go in ammonia?',
  'Both centers have four electron domains. In methane, a hydrogen occupies every corner. In ammonia, a lone pair takes one corner. The remaining three hydrogens form the base of a pyramid.');
pair('nh3','h2o','Which model has fewer bonded neighbors, and why?',
  'Both centers have four domains. Nitrogen in ammonia has one lone pair. Oxygen in water has two. The larger repulsion from lone pairs helps explain the smaller H–O–H angle.');
pair('bf3','nh3','Which three neighbors lie in the same plane as their center?',
  'All three fluorines lie in the plane of boron. Nitrogen has a fourth electron domain, a lone pair. That puts nitrogen above the plane of the three hydrogen atoms.');
pair('so2','co2','Where does the bend come from?',
  'A lone pair on sulfur occupies a third direction. Carbon in carbon dioxide has no lone pair. The two C=O bonds point in opposite directions, so their dipoles cancel.');
pair('nh4','nh3','How does accepting a proton change the shape?',
  'The lone pair on ammonia forms a fourth N–H bond when it accepts H⁺. The four bond directions form a tetrahedron. The ion still has an overall positive charge even though its bond arrows cancel.');
pair('h3o','h2o','What happens to a lone pair when water accepts H⁺?',
  'Oxygen uses one lone pair to bond to H⁺. It now has three bonded neighbors and one lone pair. The resulting hydronium ion is trigonal pyramidal.');
pair('xef4','sif4','How can four neighbors make a square or a tetrahedron?',
  'Xenon has two additional domains. Its lone pairs occupy opposite positions, leaving four bonds in one square plane. Silicon has four bonding domains and no lone pairs.');
pair('ch3cl','ch4','Why does only one of these tetrahedral molecules have a net dipole?',
  'The four identical C–H bonds in methane balance. Replacing one hydrogen with chlorine changes the size and direction of the bond pulls. Their sum points toward chlorine.');
pair('h2s','h2o','Why does the same shape have two different angles?',
  'Both centers have two bonds and two lone pairs. The simple model predicts a bend in both cases. Exact angles depend on how the central atom shares its electrons, so measured angles can differ.');
pair('xef2','co2','How can five domains and two domains both give a straight line?',
  'Three lone pairs around xenon lie in the equatorial plane, leaving two opposite axial bonds. Carbon has just two electron domains, which also point in opposite directions.');

export function investigation(left,right){
  const a=MOLECULES[left],b=MOLECULES[right],preset=guide.get([left,right].sort().join('/'));
  if(preset)return preset;
  if(carbonLink(a)&&carbonLink(b))return ['What changes as the C–C bond order increases?',
    'More shared pairs shorten the carbon–carbon bond. Around either carbon, the number of directions falls from four in ethane to three in ethene and two in ethyne. Each link between the carbons still counts as one domain.'];
  if(a.shape==='Linear'&&b.shape==='Linear'&&a.net!==b.net)return ['Does a straight line guarantee that bond pulls cancel?',
    'Check the atoms on the ends. Equal and opposite pulls cancel. If the two ends pull unequally, a linear molecule can still have a net dipole.'];
  if(a.domains===b.domains&&a.pairs!==b.pairs)return ['What stays the same when a lone pair takes a bond position?',
    'Both models have '+a.domains+' directions around the center. Count only the positions occupied by atoms to name the molecular shape. Show lone pairs to find the other positions.'];
  if(a.shape===b.shape)return ['What do the two centers have in common?',
    'Compare the pattern of bonded neighbors. Both centers are '+a.shape.toLowerCase()+'. Then check the bond arrows. Their sum also depends on which atoms are bonded to the center.'];
  if(a.domains===b.domains)return ['How are the same number of directions divided up?',
    'Both centers have '+a.domains+' electron domains. Each bond uses one direction, including a double or triple bond. Lone pairs use the remaining directions and affect the shape traced by the atoms.'];
  return ['What determines the number of directions at each center?',
    'Count the bonded neighbors around one central atom and add its lone pairs. Even a double or triple bond occupies one direction. For molecular shape, name the arrangement of atoms alone.'];
}

export function createComparison(app){
  let ids=[],models=[],cameras=[],pairs=false,arrows=false,observer=null;
  function stop(){
    observer?.disconnect();observer=null;
  }
  function reset(){
    cameras=models.map(sc=>({basis:turn(identity(),...sc.pose),compact:true}));paint();
  }
  function paint(){
    if(!q('comparison'))return;
    for(const [i,sc] of models.entries())drawScene(q('compare-canvas-'+i),sc,cameras[i]);
  }
  function rotate(dx,dy){
    for(const c of cameras)c.basis=turn(c.basis,-dy*.011,dx*.011);
    paint();
  }
  function facts(){
    const ms=ids.map(id=>MOLECULES[id]);
    const line=(label,get)=>'<tr><th scope="row">'+label+'</th>'+ms.map((m,i)=>'<td>'+esc(get(m,i))+'</td>').join('')+'</tr>';
    return '<table class="compare-facts"><thead><tr><th scope="col">At the center</th>'+ms.map(m=>'<th scope="col">'+m.formula+'</th>').join('')+'</tr></thead><tbody>'+
      line('Electron domains',m=>m.domains)+line('Central lone pairs',m=>m.pairs)+line('Molecular shape',m=>m.shape)+
      line('Bond angles¹',(m,i)=>angleSummary(ids[i]))+
      (ms.every(carbonLink)?line('Carbon bond',m=>['','Single','Double','Triple'][carbonLink(m).order]+' · '+bondSpec(m.center,carbonLink(m)).pm+' pm'):'')+
      line('Bond arrow sum',pull)+(ms.some(m=>m.charge)?line('Total charge',charge):'')+
      '</tbody></table>';
  }
  function drawContents(){
    stop();
    const [question,answer]=investigation(...ids);
    const body='<div id="comparison"><div class="compare-panes">'+ids.map((id,n)=>{
      const m=MOLECULES[id];
      return '<div><label><select id="compare-'+n+'" aria-label="'+(n?'Second':'First')+' molecule">'+
        catalog.map(k=>option(k,shortName(MOLECULES[k])+' · '+MOLECULES[k].formula,id===k)).join('')+
        '</select></label><canvas id="compare-canvas-'+n+'" tabindex="0" aria-label="'+esc(shortName(m))+' model. Use arrow keys or drag to turn both models."></canvas></div>';
    }).join('')+'</div><div class="compare-actions"><span>'+icon('Rotate3d',17)+' Drag either model to turn both</span>'+
      btn('compare-pairs','CircleDot','Lone pairs','chip',isChecked(pairs))+btn('compare-pulls','MoveUpRight','Dipoles','chip',isChecked(arrows))+
      ib('compare-reset','Scan','Reset both views','small')+'</div>'+
      '<details class="fold why"><summary>'+esc(question)+'</summary><p>'+esc(answer)+'</p></details>'+facts()+
      '<p class="small-copy">¹ The gallery uses measured or idealized angles. Each view fits its own model to the available space.</p></div>';
    showDialog('Compare molecules',body,'comparison-sheet');
    models=ids.map(id=>({...makeShape(id,{pairs,arrows,labels:true}),fillY:.67,fillX:.82,centerY:.472}));
    reset();
    observer=new ResizeObserver(paint);
    for(const canvas of all('#comparison canvas')){
      observer.observe(canvas);
      let last=null;
      canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);last=[e.clientX,e.clientY];};
      canvas.onpointermove=e=>{
        if(!last)return;
        rotate(e.clientX-last[0],e.clientY-last[1]);last=[e.clientX,e.clientY];
      };
      canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=()=>last=null;
      canvas.onkeydown=e=>{
        const v={ArrowLeft:[-24,0],ArrowRight:[24,0],ArrowUp:[0,-24],ArrowDown:[0,24]}[e.key];
        if(v){e.preventDefault();rotate(...v);}
        if(e.key==='Home')reset();
      };
      canvas.addEventListener('handturn',e=>rotate(...e.detail));
    }
  }
  q('sheet').addEventListener('close',stop);
  return {
    show(id){ids=[id,contrastWith[id]];pairs=arrows=false;drawContents();},
    change(input){
      if(!/^compare-[01]$/.test(input.id))return false;
      const n=+input.id.slice(-1);
      if(ids[1-n]===input.value)ids.reverse();else ids[n]=input.value;
      drawContents();q(input.id).focus({preventScroll:true});return true;
    },
    handle(key){
      if(!q('comparison'))return false;
      if(key==='compare-reset'){reset();return true;}
      if(key==='compare-pairs'||key==='compare-pulls'){
        if(key==='compare-pairs')pairs=!pairs;else arrows=!arrows;
        const expanded=el('#comparison details').open;
        const scroll=el('.comparison-sheet .dialog-body').scrollTop;
        drawContents();
        el('#comparison details').open=expanded;
        el('.comparison-sheet .dialog-body').scrollTop=scroll;
        el('[data-do="'+key+'"]').focus({preventScroll:true});
        return true;
      }
      return false;
    }
  };
}
