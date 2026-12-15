// The same graph, diagram and physical renderer used on the pad. Fit the
// student's viewing direction to the export without including camera video,
// controls, the selection highlight, or a crop from an accidental zoom.
import {drawScene} from '../render.js';
import {download} from '../ui.js';
import {diagramFile,sample} from './notation.js';
import {electronCount} from './model.js';

async function vector(xml){
  const image=new Image();
  image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(xml);
  await image.decode();
  return image;
}
export async function snapshot(g,task,viewer,projection){
  const paper=document.createElement('canvas'),view=document.createElement('canvas');
  paper.width=1800;paper.height=1020;
  const scene={...viewer.scene,atoms:viewer.scene.atoms.map(a=>({...a,selected:false}))};
  drawScene(view,scene,{basis:viewer.camera.basis},false,{width:610,height:525,dpr:1.5});
  const used=electronCount(g);
  const legend=[['1','In plane'],['wedge','Toward you'],['hash','Away from you']];
  const [sketch,...symbols]=await Promise.all([vector(diagramFile(g,task,projection)),...legend.map(([id])=>
    vector(sample(id).replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" ')))]);
  const c=paper.getContext('2d');
  const ink='#1b223e',purple='#5934d4',text='#46526c';
  function label(s,x,y,size,weight,color=ink,align='left'){
    c.font=weight+' '+size+'px "DM Sans", Arial, sans-serif';
    c.fillStyle=color;c.textAlign=align;c.fillText(s,x,y);
  }
  c.fillStyle='white';c.fillRect(0,0,paper.width,paper.height);
  label('Molecular Studio     /     Lewis Pad',70,74,27,650,purple);
  label(task.name,68,152,56,740);
  label(task.formula,96+c.measureText(task.name).width,149,40,690,purple);
  label(used+' of '+task.expected+' valence electrons',1730,145,32,560,text,'right');
  c.fillStyle='#e4e5f5';c.fillRect(70,196,1660,2);c.fillRect(70,884,1660,2);
  c.drawImage(sketch,60,240,1000,600);
  c.beginPath();c.roundRect(1110,232,620,616,30);c.fillStyle='#efefff';c.fill();
  label(scene.simplified?'Draft preview':'3D preview',1150,296,31,710);
  c.drawImage(view,1115,313,610,525);
  for(const [i,[,title]] of legend.entries()){
    const left=[72,341,655][i];
    c.drawImage(symbols[i],left,932,70,35);
    label(title,left+88,959,27,550,text);
  }
  label('Each bond line or wedge represents two electrons.',1730,959,26,520,text,'right');
  const image=await new Promise(resolve=>paper.toBlob(resolve,'image/png'));
  if(!image)throw Error('PNG export unavailable');
  download('lewis-'+task.id+'.png',image,'image/png');
}
