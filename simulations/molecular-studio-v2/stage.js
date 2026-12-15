// Coordinates in this module are CSS pixels. The plane is underneath the
// model in camera space, independent of the molecule's chemical axes.
import {clamp, colorFor, depthOn} from './optics.js';

// In a tall tablet viewport bring the horizon up behind the model.
const horizon=(w,h)=>h*(.415-.115*clamp(h/w-1,0,1));
export function floorGrid(ctx,w,h){
  // A camera or a photograph already supplies a horizon.
  if(!depthOn() || document.body.matches('.has-backdrop,.in-room'))return;
  const mid=w*.5, top=horizon(w,h), distance=h-top;
  const cell=clamp(Math.min(w*.105,h*.158),48,164);
  ctx.save();
  const ink=ctx.createLinearGradient(0,top,0,h);
  ink.addColorStop(0,'#777ec200');
  ink.addColorStop(.20,'#777ec200');
  ink.addColorStop(.44,'#7a83c327');
  ink.addColorStop(.85,'#7c7fc23b');
  ink.addColorStop(.955,'#7a79c327');ink.addColorStop(1,'#7a79c300');
  ctx.strokeStyle=ink;
  // Lines fan out from a shared vanishing point. Equally spaced lines on
  // the ground crowd together with distance through reciprocal projection.
  ctx.lineWidth=1;
  ctx.beginPath();
  for(let j=-Math.ceil(mid*4/cell);j<=Math.ceil(mid*4/cell);j++){
    ctx.moveTo(mid,top);ctx.lineTo(mid+j*cell,h);
  }
  const step=cell*.53/distance;
  for(let j=0;j<=4/step;j++){
    const t=1/(1+(j+.22)*step),y=top+distance*t;
    ctx.moveTo(0,y);ctx.lineTo(w,y);
  }
  ctx.stroke();
  // Leave a soft edge where the drawing area meets the side panel.
  const sides=ctx.createLinearGradient(0,0,w,0);
  sides.addColorStop(0,'#0000');sides.addColorStop(.085,'#000');
  sides.addColorStop(.915,'#000');sides.addColorStop(1,'#0000');
  ctx.globalCompositeOperation='destination-in';
  ctx.fillStyle=sides;ctx.fillRect(0,top,w,distance);
  ctx.restore();
}

function pool(ctx,x,y,rx,ry,amount,color='#242554'){
  if(amount<.006||rx<1||ry<.1)return;
  ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);
  ctx.globalAlpha=clamp(amount,0,.86);
  const g=ctx.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,color);g.addColorStop(.27,color+'c8');
  g.addColorStop(.61,color+'4e');g.addColorStop(1,color+'00');
  ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
}

// Find the level at which the lowest sphere clears the table. Moving
// toward the camera brings the footprint down and makes it wider. A
// higher particle casts a wider, softer shadow than one close to contact.
export function shadows(ctx,bodies,w,h,thumb=false){
  if(!bodies.length)return;
  const near=depthOn()&&!thumb;
  const y0=horizon(w,h);
  let left=Infinity,right=-Infinity,bottom=-Infinity,r=0;
  const factor=a=>near?1/(.39+.61/(a.factor||1)):1;
  for(const a of bodies){
    left=Math.min(left,a.x-a.r);right=Math.max(right,a.x+a.r);
    bottom=Math.max(bottom,(a.y+a.r-y0)/factor(a));r+=a.r;
  }
  const size=r/bodies.length;
  const lift=thumb?2:clamp(size*.34,6,h*.038);
  const level=Math.max(bottom+lift,near?h*.31:0);
  const base=y0+level;
  const span=right-left,mid=(left+right)*.5;
  if(!near){
    pool(ctx,mid,base,span*.62,Math.max(2,size*.45),thumb?.18:.12);
    return;
  }
  pool(ctx,mid,base+size*.05,span*.65,Math.max(size*.51,h*.05),.097,'#343676');
  const strength=Math.min(1,Math.sqrt(13/bodies.length));
  for(const a of bodies){
    if(a.guide)continue;
    const y=y0+level*factor(a),height=Math.max(0,y-a.y-a.r);
    const k=height/Math.max(a.r,1);
    const x=a.x+height*.145;
    const penumbra=a.r*1.4+height*.62;
    const density=strength/(1+k*.55);
    pool(ctx,x,y,penumbra,penumbra*.274,.27*density);
    pool(ctx,x,y,a.r*1.18+height*.18,a.r*.226+height*.075,.395*density/(1+k*1.7),'#1d2149');
    if(a.el&&a.el!=='H'&&k<2){
      pool(ctx,a.x,y+.165*a.r,a.r*1.27,a.r*.41,.19*density,colorFor(a.el));
    }
  }
}
