// One vector notation for the editable paper, the key, the tool samples
// and the student's downloadable Lewis diagram. Widths are in screen units.
import {esc} from '../ui.js';
import {clamp} from '../optics.js';
import {atomAudits,neighbors,otherEnd,bondName,superscript,sign} from './model.js';

const ink='#1b223e',forward='#663def',back='#485578';
const colors={C:ink,H:'#46526c',N:'#305de4',O:'#d5203b',S:'#976300',F:'#0d795e',Cl:'#087657',P:'#b04813',Si:'#885026'};
const tau=Math.PI*2;
const gapAngle=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
function circle(x,y,r,fill){
  return '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'"/>';
}
function pair(x,y,r,theta,color) {
  const dx=r*1.72*Math.cos(theta),dy=r*1.72*Math.sin(theta);
  return circle(x-dx,y-dy,r,color)+circle(x+dx,y+dy,r,color);
}
// The short end of either wedge sits next to the stereocenter.
function stroke(length,size,order,depth,color){
  const width=size*.086;
  if(depth===1){
    const w=Math.min(size*.235,length*.21);
    return '<path fill="'+(color||forward)+'" d="M0 0L'+length+' '+(-w)+'v'+2*w+'Z"/>';
  }
  if(depth===-1){
    const count=clamp(Math.round(length/(size*.22)),5,12);
    const t=Math.min(width,length/(count*1.85));
    const lines=Array.from({length:count},(_,i)=>{
      const frac=i/(count-1),r=(.024+frac*.212)*size;
      return 'M'+(frac*(length-t))+' '+(-r)+'v'+(2*r);
    });
    return '<path d="'+lines.join('')+'" fill="none" stroke="'+(color||back)+'" stroke-width="'+t+'"/>';
  }
  const lines=Array.from({length:order},(_,i)=>'M0 '+((i-(order-1)*.5)*size*.184)+'h'+length);
  return '<path d="'+lines.join('')+'" stroke="'+(color||ink)+'" stroke-width="'+width+'" stroke-linecap="round"/>';
}
export function sample(mark){
  const glyph=mark==='pair'?pair(25,12,4.7,0,forward):
    stroke(42,mark==='hash'?35:mark==='wedge'?39:mark==='3'?31:39,
      Number(mark)||1,mark==='wedge'?1:mark==='hash'?-1:0);
  return '<svg width="48" height="24" viewBox="0 0 50 24" aria-hidden="true"><g transform="translate('+
    (mark==='pair'?'0 0':'4 12')+')">'+glyph+'</g></svg>';
}
export function paperMetrics(w,h,g){
  w=Math.max(1,w);h=Math.max(1,h);
  const pad=g.brackets?clamp(w*.05,25,65):0;
  let size=clamp(Math.min(w*.077,h*.135),26,92);
  const point=a=>({x:clamp(a.x*w,pad+.95*size,w-pad-.95*size),y:clamp(a.y*h,size*1.02,h-size*1.02)});
  for(const b of g.bonds){
    const a=point(g.atoms.find(a=>a.id===b.a)),c=point(g.atoms.find(a=>a.id===b.b));
    size=Math.min(size,Math.max(24,Math.hypot(a.x-c.x,a.y-c.y)*.49));
  }
  const atoms=new Map(atomAudits(g).map(a=>[a.id,{...a,...point(a)}]));
  return {w,h,size,atoms};
}
function angles(g,a,atoms){
  const busy=neighbors(g,a.id).map(b=>{
    const end=atoms.get(otherEnd(b,a.id));
    return Math.atan2(end.y-a.y,end.x-a.x);
  });
  if(a.charge)busy.push(-Math.PI/4);
  const chosen=[];
  // Place each pair in the largest free sector. Prefer horizontal and
  // vertical dots in a tie so that a terminal triple bond ends with N: .
  for(let i=0;i<a.lonePairs;i++){
    const ranks=Array.from({length:24},(_,j)=>{
      const angle=j*tau/24-Math.PI/2;
      return {angle,rank:Math.min(Math.PI,...busy.map(theta=>gapAngle(theta,angle)))+(j%6===0?.045:0)};
    });
    const angle=ranks.sort((a,b)=>b.rank-a.rank)[0].angle;
    busy.push(angle);chosen.push(angle);
  }
  return chosen;
}
function interactive(mark,key,name){
  if(!mark)return '';
  return ' role="button" tabindex="0" data-mark="'+key+'" aria-label="'+esc(name)+'"';
}
function brackets(g,m){
  if(!g.brackets)return '';
  const {w,h,size,atoms}=m,placed=[...atoms.values()];
  const inset=clamp(size*.2,5,19),span=size*1.22;
  const top=Math.max(inset*1.65,Math.min(h*.25,...placed.map(a=>a.y-span)));
  const bottom=Math.min(h-inset,Math.max(.75*h,...placed.map(a=>a.y+span)));
  const left=Math.max(inset,Math.min(.22*w,...placed.map(a=>a.x-span)));
  const right=Math.min(w-inset*3.5,Math.max(.78*w,...placed.map(a=>a.x+span)));
  const lines='M'+(left+inset)+' '+top+'H'+left+'V'+bottom+'h'+inset+' M'+(right-inset)+' '+top+'H'+right+'V'+bottom+'h-'+inset;
  return '<path d="'+lines+'" stroke="'+ink+'" stroke-width="'+Math.max(2,size*.052)+'" fill="none"/>'+
    '<text x="'+(right+inset*.9)+'" y="'+(top+inset)+'" font-size="'+size*.53+'" text-anchor="start">'+(g.ionCharge?superscript(g.ionCharge):'')+'</text>';
}
export function diagram(g,m,{edit=true,selected=null,bond=null,from=null}={}){
  const {size,atoms}=m;
  let result=brackets(g,m);
  for(const [i,b] of g.bonds.entries()){
    const a=atoms.get(b.a),c=atoms.get(b.b),dx=c.x-a.x,dy=c.y-a.y;
    const length=Math.hypot(dx,dy);
    if(!length)continue;
    const offset=p=>Math.min(length*.33,size*(p.element.length>1?.75:.575));
    const start=offset(a),len=length-start-offset(c);
    const label=a.label+' to '+c.label+', '+bondName(b)+' bond';
    result+='<g'+interactive(edit,'bond:'+i,label)+' transform="translate('+a.x+' '+a.y+')rotate('+(Math.atan2(dy,dx)*360/tau)+')translate('+start+' 0)">';
    if(edit)result+='<rect class="lp-hit" x="0" y="-21" rx="10" width="'+len+'" height="42" fill="transparent"/>';
    result+=stroke(len,size,b.order,b.depth,edit&&b===bond?forward:null)+'</g>';
  }
  for(const a of atoms.values()){
    const {element,x,y,id}=a,color=colors[element]||ink;
    const current=id===selected||id===from;
    const label=a.label+', '+a.lonePairs+' lone '+(a.lonePairs===1?'pair':'pairs')+', formal charge '+sign(a.charge);
    const radius=Math.max(18,size*(element.length>1?.72:.54));
    result+='<g transform="translate('+x+' '+y+')"><g'+interactive(edit,'atom:'+id,label)+(edit?' aria-pressed="'+current+'"':'')+'>';
    if(edit)result+='<circle class="lp-hit" r="'+radius+'" fill="transparent"/>';
    result+='<text y="'+size*.35+'" fill="'+color+'">'+element+'</text>';
    if(a.charge)result+='<text x="'+size*(element.length>1?.67:.47)+'" y="'+(-size*.28)+'" fill="'+color+'" font-size="'+(.64*size)+'">'+superscript(a.charge)+'</text>';
    result+='</g>';
    for(const [n,theta] of angles(g,a,atoms).entries()){
      const rad=(element.length>1?.92:.73)*size,px=rad*Math.cos(theta),py=rad*Math.sin(theta);
      result+='<g'+interactive(edit,'pair:'+id+':'+n,'Lone pair '+(n+1)+' on '+a.label)+'>';
      if(edit)result+='<circle class="lp-hit lp-pair-hit" cx="'+px+'" cy="'+py+'" r="'+clamp(size*.28,13,25)+'" fill="transparent"/>';
      result+=pair(px,py,clamp(size*.084,2.7,8),theta+Math.PI/2,color)+'</g>';
    }
    result+='</g>';
  }
  return '<g font-family="DM Sans, Arial, sans-serif" font-weight="725" font-size="'+size+'" text-anchor="middle" fill="'+ink+'">'+result+'</g>';
}
export function diagramFile(g,task){
  const m=paperMetrics(1000,600,g);
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 600" width="1000" height="600"><title>'+
    esc(task.name)+' · '+esc(task.formula)+'</title><rect width="100%" height="100%" fill="white"/>'+diagram(g,m,{edit:false})+'</svg>';
}
