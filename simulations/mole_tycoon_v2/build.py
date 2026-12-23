# Bundles src/ and art/ into the single index.html. Run: npm install, then python3 build.py
import base64,json,os,subprocess
R=os.path.dirname(os.path.abspath(__file__))+'/'
subprocess.run('npx esbuild src/game.js --bundle --minify --target=es2021 --outfile=game.out.js --format=iife --log-level=error',shell=True,check=True,cwd=R)
js=open(R+'game.out.js',encoding='utf-8').read(); os.remove(R+'game.out.js'); css=open(R+'src/style.css',encoding='utf-8').read(); h=open(R+'src/page.html',encoding='utf-8').read()
b=lambda p:base64.b64encode(open(p,'rb').read()).decode()
img={n:('data:image/png;base64,'+b(R+f'art/{n}-n.png')) if 'pixel' in n else ('data:image/webp;base64,'+b(R+f'art/{n}.webp')) for n in ['flat-female','flat-male','pixel-female','pixel','classic-female','classic-male']}
src=open(R+'src/game.js',encoding='utf-8').read(); assert '/*IMG*/{}' in src
js='window.__IMG='+json.dumps(img)+';window.__GS='+json.dumps(open(R+'src/collector.gs',encoding='utf-8').read())+';'+js
js=js.replace('</script','<\\/script')
open(R+'index.html','w',encoding='utf-8').write(h.replace('/*LOGO*/','data:image/webp;base64,'+b(R+'art/logo.webp')).replace('/*CSS*/',css).replace('/*JS*/',js)); print(os.path.getsize(R+'index.html'))
