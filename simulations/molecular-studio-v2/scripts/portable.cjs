// Optional distribution helper. Run with esbuild installed. The normal app
// imports the repository's shared teaching models directly and needs no build.
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const esbuild = require('esbuild');
const root=path.resolve(__dirname,'..');
const read=(p,binary=false)=>fs.readFileSync(path.resolve(root,p), binary?null:'utf8');
const asset=(p,mime)=>'data:'+mime+';base64,'+read(p,true).toString('base64');
const media='../molecular-studio/b06-v2/mediapipe/';
const title='Molecular Studio.html';
const out=path.resolve(process.argv[2]||title);

// Bundle both WASM variants. Decode only when a student elects to start a
// camera. Blob URLs keep the file independent of local-server CORS rules.
async function offlineDetector(signal,canvas){
  const urls=[];
  const blob=(bytes,mime)=>{
    const url=URL.createObjectURL(new Blob([bytes],{type:mime}));
    urls.push(url);return url;
  };
  const inflate=async id=>{
    signal.throwIfAborted();
    const text=document.getElementById('offline-'+id).textContent.trim();
    const compressed=Uint8Array.from(atob(text),s=>s.charCodeAt(0));
    const stream=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'));
    const bytes=new Uint8Array(await new Response(stream).arrayBuffer());
    signal.throwIfAborted();return bytes;
  };
  let model=null;
  try{
    const bundle=blob(await inflate('bundle'),'text/javascript');
    const {HandLandmarker,ImageSegmenter,FilesetResolver}=await import(bundle);
    const simd=await FilesetResolver.isSimdSupported()?'simd':'base';
    const [loader,wasm,modelAssetBuffer]=await Promise.all([inflate(simd+'-js'),inflate(simd+'-wasm'),inflate(canvas?'person':'hand')]);
    const files={wasmLoaderPath:blob(loader,'text/javascript'),wasmBinaryPath:blob(wasm,'application/wasm')};
    if(canvas)return await ImageSegmenter.createFromOptions(files,{
      baseOptions:{modelAssetBuffer,delegate:'CPU'},canvas,runningMode:'VIDEO',
      outputCategoryMask:false,outputConfidenceMasks:true
    });
    model=await HandLandmarker.createFromOptions(files,{
      baseOptions:{modelAssetBuffer,delegate:'CPU'},runningMode:'VIDEO',numHands:2,
      minHandDetectionConfidence:.55,minHandPresenceConfidence:.55,minTrackingConfidence:.6
    });
    if(signal.aborted){model.close();signal.throwIfAborted();}
    return {detect:(frame,time)=>model.detectForVideo(frame,time),close:()=>model.close()};
  }finally{
    for(const url of urls)URL.revokeObjectURL(url);
  }
}
const packed={
  'bundle':'vision_bundle.mjs',hand:'hand_landmarker.task',person:'atomic/visor/selfie_segmenter_landscape.tflite',
  'simd-js':'wasm/vision_wasm_internal.js','simd-wasm':'wasm/vision_wasm_internal.wasm',
  'base-js':'wasm/vision_wasm_nosimd_internal.js','base-wasm':'wasm/vision_wasm_nosimd_internal.wasm'
};
const data=Object.entries(packed).map(([name,file])=>{
  const compressed=zlib.gzipSync(read(name==='person'?file:media+file,true),{level:8});
  return '<script type="application/octet-stream" id="offline-'+name+'">'+compressed.toString('base64')+'</script>';
}).join('\n');
const bundled=esbuild.buildSync({entryPoints:[path.join(root,'app.js')],bundle:true,format:'iife',
  write:false,minify:true,target:['es2022'],define:{'import.meta.url':'document.baseURI'},legalComments:'inline'}).outputFiles[0].text;
const notices=['../../LICENSE','atomic/visor/MODEL-LICENSE.txt','assets/lucide-LICENSE.txt','assets/dm-sans-LICENSE.txt',media+'NOTICE.txt',media+'LICENSE.txt']
  .map(file=>file+'\n'+read(file)).join('\n\n');
const styles=read('studio.css')
  .replaceAll('atomic/visor/detector-hall.webp',asset('atomic/visor/detector-hall.webp','image/webp'))
  .replaceAll('assets/dm-sans.woff2',asset('assets/dm-sans.woff2','font/woff2'));
const page=read('index.html').replaceAll('assets/orbit.svg',asset('assets/orbit.svg','image/svg+xml'))
  .replace('<link rel="stylesheet" href="studio.css">',()=>'<style>'+styles+'</style>')
  .replace('<link rel="stylesheet" href="lewis/pad.css">',()=>'<style>'+read('lewis/pad.css')+'</style>')
  .replace('<script type="module" src="./app.js"></script>',()=>'<script type="text/plain" id="licenses">'+notices+'</script>\n'+
    '<script>globalThis.orbitOfflineDetector='+offlineDetector.toString()+';\n'+bundled.replace(/<\/script/gi,'<\\/script')+'</script>\n'+data);
fs.writeFileSync(out,page);
console.log('Wrote',out,fs.statSync(out).size,'bytes');
