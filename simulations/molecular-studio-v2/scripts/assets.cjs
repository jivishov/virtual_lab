// Pages publishes this directory directly. Changing the entry script URL alone
// would leave its relative imports in the browser cache at their old URLs.
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const root=path.resolve(__dirname,'..');
const read=name=>fs.readFileSync(path.join(root,name),'utf8').replaceAll('\r\n','\n');
const versioned=name=>name+'?v='+createHash('sha256').update(read(name)).digest('hex').slice(0,12);

const imports={};
for(const dir of ['','atomic/','atomic/visor/','lewis/']){
  for(const file of fs.readdirSync(path.join(root,dir)).sort()){
    // Import maps are scoped to the document, not separate worker contexts.
    if(!file.endsWith('.js')||file==='app.js'||file.endsWith('-worker.js'))continue;
    const url='./'+dir+file;
    imports[url]=versioned(url);
  }
}
const assets=[
  '<!-- Studio assets -->',
  ...['studio.css','lewis/pad.css'].map(file=>'<link rel="stylesheet" href="'+versioned(file)+'">'),
  '<script type="importmap">',
  JSON.stringify({imports},null,2).replaceAll('\n','\n  '),
  '</script>',
  '<script type="module" src="'+versioned('./app.js')+'"></script>',
  '<!-- End studio assets -->'
].join('\n  ');
const html=read('index.html');
const block=/<!-- Studio assets -->[\s\S]*?<!-- End studio assets -->/;
if(!block.test(html))throw Error('Missing studio asset block in index.html');
const updated=html.replace(block,assets);
if(updated!==html){
  if(process.argv.includes('--check'))throw Error('Studio assets changed. Run npm run refresh-assets and commit index.html.');
  fs.writeFileSync(path.join(root,'index.html'),updated);
  console.log('Refreshed studio asset URLs in index.html');
}
