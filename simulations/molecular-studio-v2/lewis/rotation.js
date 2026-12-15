import {identity,turn,rad} from '../optics.js';
import {button,icon} from '../ui.js';
import {canTilt} from './projection.js';

const steps={
  left:['ArrowLeft','Left',0,-20,0],right:['ArrowRight','Right',0,20,0],
  up:['ArrowUp','Tilt up',15,0,0],down:['ArrowDown','Tilt down',-15,0,0],
  flip:['Rotate3d','Turn over',0,180,0],
  counter:['RotateCcw','Roll left',0,0,30],roll:['RotateCw','Roll 30°',0,0,-30],
  reset:['History','Reset']
};
export function rotationTools(){
  const action=key=>{
    const [glyph,label]=steps[key];
    return button('paper:'+key,icon(glyph,25)+'<span>'+label+'</span>','lp-turn-step');
  };
  return '<div class="lp-palette lp-turn-tools float" role="group" aria-label="Turn the Lewis drawing" hidden>'+
    ['left','right','up','down'].map(action).join('')+'<i class="divider"></i>'+
    ['flip','counter','roll','reset'].map(action).join('')+
    button('paper:cancel',icon('X',25)+'<span>Cancel</span>','lp-turn-step','title="Cancel rotation and restore your drawing (Esc)"')+'</div>';
}

// Temporary view state lives outside the drawing, its saved draft and undo
// history. Dragging either picture changes the same camera while linked.
export function createRotation(viewer,paint){
  let saved=null,spatial=false,roll=0,lastBasis,animation,transition;
  function stop(finish=false){
    if(!animation)return;
    cancelAnimationFrame(animation.frame);
    const {apply}=animation;
    animation=transition=null;
    if(finish)apply(1);
  }
  function open(g){
    if(saved||g.atoms.length<2)return;
    viewer.endReveal(true);
    viewer.spin(false);
    spatial=canTilt(g,viewer.scene);
    saved={...viewer.camera,trace:[]};
    viewer.camera.trace=[];
    roll=0;
    lastBasis=viewer.camera.basis;
  }
  function close(keep=false){
    if(!saved)return;
    stop();
    viewer.spin(false);
    // A kept diagram already encodes the turn. Start its preview at zero
    // additional rotation and retain the student's zoom and pan.
    viewer.camera=keep?{...viewer.camera,basis:identity(),home:false,preset:null,trace:[]}:saved;
    saved=null;
    if(!keep)viewer.draw();
  }
  function drag(dx,dy,inPlane){
    stop();
    if(!spatial){
      roll+=inPlane;
      paint();
    }else if(inPlane!=null){
      viewer.camera.home=false;
      viewer.camera.basis=turn(viewer.camera.basis,0,0,-inPlane);
      viewer.draw();
    }else{
      viewer.drag(dx,dy,'rotate');
    }
  }
  function animate(apply,duration){
    if(viewer.reducedMotion.matches){apply(1);return;}
    const start=performance.now();
    const next=now=>{
      const t=Math.min(1,Math.max(0,(now-start)/duration));
      apply(t*t*(3-2*t));
      if(!animation)return;
      if(t<1)animation.frame=requestAnimationFrame(next);
      else animation=null;
    };
    animation={apply,frame:requestAnimationFrame(next)};
  }
  function settle(original){
    // Guide the eye from the marks as drawn to the matching ideal model.
    if(!spatial||viewer.reducedMotion.matches||!original)return;
    transition={original,t:0};
    animate(t=>{transition=t<1?{original,t}:null;paint();},290);
  }
  function step(key){
    if(!saved||!Object.hasOwn(steps,key))return;
    stop(true);
    viewer.spin(false);
    if(!spatial&&['left','right','up','down'].includes(key))key=key==='left'||key==='up'?'counter':'roll';
    if(key==='reset'){
      roll=0;
      if(spatial)viewer.fit();
      else paint();
      return;
    }
    const [,,x,y,z]=steps[key],basis=viewer.camera.basis,base=roll;
    if(!spatial&&!z)return;
    const apply=f=>{
      if(spatial){
        viewer.camera.home=false;
        viewer.camera.basis=turn(basis,rad(x*f),rad(y*f),rad(z*f));
        if(animation)animation.basis=viewer.camera.basis;
        viewer.draw();
      }else{
        roll=base-rad(z*f);
        paint();
      }
    };
    animate(apply,key==='flip'?780:190);
  }
  return {
    open,close,drag,step,stop,settle,
    get active(){return !!saved;},
    get spatial(){return !!saved&&spatial;},
    get transition(){return transition;},
    get view(){return saved?{scene:viewer.scene,basis:viewer.camera.basis,roll}:null;},
    frame(camera){
      if(!saved||!spatial||lastBasis===camera.basis)return;
      // A direct turn or reset on the other view takes priority.
      if(animation&&animation.basis!==camera.basis)stop();
      lastBasis=camera.basis;
      paint();
    }
  };
}
