// Loopback-only development host for this studio and its shared modules.
const http=require('node:http');
const path=require('node:path');
const fs=require('node:fs');
const directory=path.resolve(__dirname,'../../..');
const studioPath='/simulations/molecular-studio-v2/';
const types={'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.css':'text/css',
  '.tflite':'application/octet-stream','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.wasm':'application/wasm','.task':'application/octet-stream','.txt':'text/plain'};
function createServer(){
  return http.createServer((request,response)=>{
    const raw=(request.url||'/').split('?')[0];
    if(raw==='/'||raw===studioPath.slice(0,-1)){response.writeHead(302,{Location:studioPath});response.end();return;}
    const chemistry=/^\/simulations\/lewis-structure-builder\/(lewis-chemistry|structure-examples|geometry-tasks)\.js$/.test(raw);
    const studio=/^\/simulations\/(molecular-studio-v2|molecular-studio\/b06-v2)\/[\w/.\-]*$/.test(raw);
    if(!(chemistry||studio)||raw.includes('..')||raw.includes('/node_modules/')){
      response.writeHead(404);response.end();return;
    }
    const file=path.join(directory,raw===studioPath?studioPath+'index.html':raw);
    const type=types[path.extname(file)];
    if(!type){response.writeHead(404);response.end();return;}
    fs.stat(file,(error,stat)=>{
      if(error||!stat.isFile()){response.writeHead(404);response.end();return;}
      response.writeHead(200,{'Content-Type':type,'Content-Length':stat.size,'X-Content-Type-Options':'nosniff'});
      const content=fs.createReadStream(file);
      content.on('error',()=>response.destroy());content.pipe(response);
    });
  });
}
module.exports={createServer,studioPath};
if(require.main===module){
  const server=createServer();
  server.listen(Number(process.env.PORT||4173),'127.0.0.1',()=>{
    console.log('Molecular Studio is running at http://127.0.0.1:'+server.address().port+studioPath);
    console.log('Press Ctrl+C to stop.');
  });
}
