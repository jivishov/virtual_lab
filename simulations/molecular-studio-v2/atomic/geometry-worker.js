import {computeGeometry} from './hydrogenic.js';
self.onmessage=({data:{key,request}})=>{
  try{
    const result=computeGeometry(request);
    const buffers=Object.values(result).filter(ArrayBuffer.isView).map(a=>a.buffer);
    self.postMessage({key,result},buffers);
  }catch(error){self.postMessage({key,error:String(error)});}
};
