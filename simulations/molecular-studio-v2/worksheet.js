// A classroom handout is generated from the active activity. Answers, the
// learner's drafts, camera content and notebook are always left out.
import {esc} from './ui.js';
import {sub,counts,batch} from '../molecular-studio/b06-v2/reaction-model.js';

const lines=n=>'<div class="write-lines">'+'<i></i>'.repeat(n)+'</div>';
const block=(title,copy,body)=>'<section><h2>'+esc(title)+'</h2><p>'+esc(copy)+'</p>'+body+'</section>';
const table=(columns,labels)=>'<table><thead><tr>'+columns.map(s=>'<th>'+esc(s)+'</th>').join('')+
  '</tr></thead><tbody>'+labels.map(l=>'<tr><td>'+esc(l)+'</td>'+'<td></td>'.repeat(columns.length-1)+'</tr>').join('')+'</tbody></table>';
const sketch='<div class="sketch-area"></div>';
function atomSheet(){
  return block('1. Count the particles','Load carbon-12. Change only the neutrons to make carbon-14. Now remove one electron. Record the counts at each stage.',
      table(['Model','Protons','Neutrons','Electrons','Mass number','Charge'],['Carbon-12','Carbon-14','Carbon ion']))+
    block('2. Explain your changes','Why are both nuclei carbon? Which change made the ion positive? Give a rule for finding mass number and charge.',lines(3))+
    block('3. From shells to orbitals','Return to carbon-12. Sketch its occupied energy levels, then draw the three 2p orbital boxes. Use arrows to show how the electrons occupy them.',sketch)+
    block('4. Read a probability cloud','Open the hydrogen 2s example. Describe the gap between dense regions. What can this picture tell you about where the electron may be found?',lines(3));
}
function shapeSheet(m){
  return block('1. Draw the electron pairs','Sketch a Lewis structure for '+m.formula+'. Include all lone pairs and any ionic charge. Circle the central '+m.center+' atom you will study.',sketch)+
    block('2. Predict the shape','Count one domain for each bonded neighbor and one for each lone pair at the circled atom. Predict whether the bond arrows cancel.',
      table(['Domains','Central lone pairs','Molecular shape','Bond arrow sum'],['']))+
    block('3. Measure the same angle twice','Build the ideal model. Choose two bonded sites and record both angles. Turn the view at least 12° and measure the same pair again.',
      table(['View','Site letters','3D angle','On-screen angle'],['First','After turning']))+
    block('4. Explain your evidence','Which angle should stay fixed? Explain what happens to the other angle when you rotate. Compare your prediction with the reference and describe one thing you learned.',lines(3));
}
function lewisSheet(task){
  return block('1. Count the electrons','Find the valence electrons in '+task.formula+'. Include the effect of any overall charge.',
      table(['Element','Number of atoms','Valence electrons per atom','Total'],task.elements))+
    block('2. Draw a Lewis structure','Draw every atom, bond and lone pair. Mark any formal charges. Include brackets and the net charge for an ion.',sketch)+
    block('3. Check a center','Choose an atom with two or more neighbors. Count a multiple bond as one region. Predict its shape before rotating the preview.',
      table(['Atom','Bonding regions','Lone pairs','Molecular shape','Formal charge'],['']))+
    block('4. Explain your drawing','How do a line, a solid wedge and a hashed wedge differ? Do they use different numbers of electrons? Name one change you made after comparing the drawing with its model.',lines(4));
}
function buildSheet(active){
  if(['ionic','transfer'].includes(active.id)){
    const transfer=active.id==='transfer';
    return block('1. Choose your particles',transfer?'Start with a neutral metal atom and a neutral nonmetal atom. Predict which will give up electrons and which will accept them.':'Choose a metal ion and a nonmetal ion. Write their symbols and charges. Predict the smallest ratio that will balance them.',lines(2))+
      block('2. Build a neutral formula unit',transfer?'Select one metal and one nonmetal at a time. Add partners until all transfers are complete. Record the final charges.':'Add ions until the total charge is zero. Record the charge on each type of ion and calculate its total contribution.',
        table(['Particle','Charge per ion','Number of ions','Total charge'],['Metal','Nonmetal']))+
      block('3. Account for charge',transfer?'Draw arrows from each donor to its acceptor. Label how many electrons moved. Check that total charge stayed the same.':'Draw the ions in a single formula unit. Label each charge and write the simplest chemical formula.',sketch)+
      block('4. Try a second ratio','What changes if you double the number of each ion? Explain why an ionic solid is described with a formula unit.',lines(3));
  }
  return block('1. Plan a structure',active.challenge?'Construct '+active.challenge.formula+'. Sketch all atoms, bond orders and lone pairs before building.':'Design a neutral molecule with at least three atoms. Draw its bonds and lone pairs, then build it in Free build.',sketch)+
    block('2. Inspect a center','Pick an atom with two or more neighbors. Record its ID and the geometry shown in Inspect.',
      table(['Atom ID','Neighbors','Lone pairs','Electron geometry','Molecular shape'],['']))+
    block('3. Check the electron count','Count the sigma and pi bonds at your chosen center. Calculate its formal charge from valence electrons, nonbonding electrons and shared pairs.',
      table(['Sigma bonds','Pi bonds','Formal charge','Bond angle'],['']))+
    block('4. Test your prediction','Compare the 3D angle with the ideal angle. Explain a difference or why they agree. Describe one change you made after checking your structure.',lines(4));
}
function reactionSheet(rx){
  const side=terms=>terms.map(([formula,,phase])=>'___ '+sub(formula)+' ('+phase+')').join(' + ');
  const elementCount=Object.keys(counts(batch(rx.reactants).atoms)).length;
  const equation=side(rx.reactants)+(rx.reversible?' ⇌ ':' → ')+side(rx.products);
  return block('1. Balance the equation','Write the smallest whole-number coefficients. Keep the subscripts in each formula unchanged.',
      '<div class="worksheet-eq">'+esc(equation)+'</div>')+
    block('2. Check the totals','List each element and count its atoms on both sides.',
      table(['Element','Before','After','Match?'],Array(elementCount).fill('')))+
    block('3. Follow one atom','Turn on atom IDs and choose one atom. Stop at each view. Record its starting and final particles.',
      table(['Atom ID','Starting particle','Final particle'],['']))+
    block('4. Explain the change','Which connections changed? How do the counts show that matter was conserved? Explain one thing these animated paths cannot tell you about the real reaction.',lines(4));
}
export function worksheet(app){
  const body=app.mode==='lewis'?lewisSheet(app.active.task):app.mode==='atoms'?atomSheet():app.mode==='shapes'?shapeSheet(app.active.molecule):app.mode==='builder'?buildSheet(app.active):reactionSheet(app.active.reaction);
  return '<article class="worksheet"><header><strong>Molecular Studio</strong><span>Student investigation</span></header>'+
    '<h1>'+esc(app.active.label())+'</h1><div class="student-line"><span>Name</span><i></i><span>Date</span><i></i></div>'+
    body+'<footer>Molecular Studio · Orbit &nbsp; / &nbsp; '+esc(app.mode)+'</footer></article>';
}
