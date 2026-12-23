import {f} from './jobs.js';
/* the calculator. A sum is kept as plain text: digits . + - * / ( ) and E for "times ten to the".
   It is worked out in the usual order, and a result keeps all its digits behind the ten that show. */
export const K={e:'',h:'',w:'',ctx:'',ans:'',mem:{},fin:0,man:0,u:'',l:'',open:0};
const NUM=/^\d+\.?\d*(E-?\d+)?$/,tail=()=>K.e.match(/(\d+\.?\d*(E-?\d*)?)?$/)[0],last=()=>K.e.slice(-1);
export const work=(s,mem={})=>{let i=0;const bad=t=>{throw t},peek=()=>s[i];
 const atom=()=>{if(peek()=='-'){i++;return -atom()}if(peek()=='('){i++;const v=sum();if(peek()==')')i++;else if(i<s.length)bad('Check the brackets.');return v}const m=/^\d+\.?\d*(E-?\d+)?/.exec(s.slice(i));if(!m)bad(s[i-1]=='('&&peek()==')'?'The brackets are empty.':'A number is missing.');i+=m[0].length;if(peek()=='E')bad('Finish the power of ten.');return mem[m[0]]??+m[0]};
 const prod=()=>{let v=atom();while('*/'.includes(peek()||' ')){const o=s[i++],w=atom();if(o=='/'&&!w)bad('You cannot divide by zero.');v=o=='*'?v*w:v/w}return v},sum=()=>{let v=prod();while('+-'.includes(peek()||' ')){const o=s[i++],w=prod();v=o=='+'?v+w:v-w}return v};
 try{const v=sum();if(i<s.length)bad('Check the brackets.');return Number.isFinite(v)?v:'That number is too big.'}catch(e){if(typeof e!='string')throw e;return e}};
export const show=v=>{const a=Math.abs(v);if(!a)return '0';if(a>=1e10||a<1e-4){const [m,e]=v.toExponential(8).split('e');return +m+'E'+ +e}return String(+v.toPrecision(10))};
/* 6.022E23 on the calculator is 6.022×10²³ in a recipe */
const UP='⁰¹²³⁴⁵⁶⁷⁸⁹';
export const up=s=>s.replace(/E(-?\d+)$/,(_,n)=>'×10'+[...n].map(c=>c=='-'?'⁻':UP[c]).join('')),down=s=>String(s??'').replace(/×10([⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+)$/,(_,n)=>'E'+[...n].map(c=>c=='⁻'?'-':UP.indexOf(c)).join(''));
/* after a miss the number stays in view, and the next digit starts a new one */
export const again=()=>{K.fin=1};
export const plain=()=>NUM.test(K.e),wait=()=>K.e!=''&&!plain();
export const load=(ctx,v='')=>{if(K.ctx==ctx)return;Object.assign(K,{ctx,e:v,h:'',w:'',fin:0,man:0})};
const run=()=>{if(!K.e)return;if(plain()){K.fin=1;return}const v=work(K.e,K.mem);if(typeof v=='string'){K.w=v;return}const s=show(v);K.h=pretty(K.e)+' =';K.mem[s.replace('-','')]=Math.abs(v);K.ans=s;K.e=s;K.fin=1};
export const press=k=>{const man=K.man;K.w='';K.man=0;if(k=='='){run();return}if(k=='C'){Object.assign(K,{e:'',h:'',fin:0});return}
 if(k=='del'){const m=K.e.match(/^(\d+\.?\d*)(E-?\d+)$/);if(m&&(K.fin||man)&&m[1].length>1){/* rounding 3.6134×10²² takes digits off the front number */K.e=m[1].slice(0,-1).replace(/\.$/,'')+m[2];K.man=1}else K.e=K.e.slice(0,-1);K.fin=0;return}
 const t=tail(),was=K.e;if(/^[\d.]$/.test(k)){if(K.fin){K.e=k=='.'?'0.':k;K.fin=0;K.h='';return}if(k=='.'){if(/[.E]/.test(t))return;K.e+=(last()==')'?'*':'')+(t?'.':'0.')}else if(t.replace(/[.E-]/g,'').length>11)return;else if(t=='0')K.e=K.e.slice(0,-1)+k;else K.e+=(last()==')'?'*':'')+k}
 else if(k=='E'){if(t.includes('E'))return;K.e=t?K.e.replace(/\.$/,'')+'E':K.e+(last()==')'?'*1E':'1E')}
 else if('+-*/'.includes(k)){if(k=='-'&&last()=='E'){K.e+='-';return}if(/E-?$/.test(K.e))return;if(!K.e){if(K.ans)K.e=K.ans+k;else if(k=='-')K.e='-'}else if(last()=='(')K.e+=k=='-'?k:'';else K.e=K.e.replace(/[+\-*/]+$/,'').replace(/\.$/,'')+k;if(K.e==k&&k!='-')K.e=''}
 else if(k=='(')K.e+=(/[\d.)]$/.test(K.e)?'*(':/E-?$/.test(K.e)?'':'(');
 else if(k==')'){if((K.e.match(/\(/g)||[]).length>(K.e.match(/\)/g)||[]).length&&/[\d.)]$/.test(K.e))K.e+=')'}
 else if(k=='ans'){if(!K.ans||K.fin||/E-?$/.test(K.e))return;const a=K.ans[0]=='-'?`(${K.ans})`:K.ans;K.e+=(/[\d.)]$/.test(K.e)?'*':'')+a}
 if(K.e.length>70)K.e=was;K.fin=0};
export const pretty=s=>s.replace(/E-/g,'E~').replace(/(^|[(*/+-])-/g,'$1~').replace(/\*/g,' × ').replace(/\//g,' ÷ ').replace(/\+/g,' + ').replace(/-/g,' − ').replace(/E(~?)(\d*)/g,(_,m,n)=>`×10<sup>${m}${n||'□'}</sup>`).replace(/~/g,'−');
/* ---------- what it looks like ---------- */
const KEYS=[['7'],['8'],['9'],['(','(','Open bracket'],[')',')','Close bracket'],['del','','Delete'],['4'],['5'],['6'],['*','×','Times'],['/','÷','Divided by'],['C','C','Clear'],['1'],['2'],['3'],['+','+','Plus'],['-','−','Minus'],['E','<span>×10<sup>n</sup></span>','Times ten to the power'],['0'],['.','.','Point'],['ans','Ans','Last answer'],['=','=','Equals']],AREA={'(':'l',')':'r',del:'d','*':'m','/':'v',C:'c','+':'a','-':'s',E:'e','.':'p',ans:'n','=':'q'};
export const keys=back=>`<div class="pad cpad">${KEYS.map(([k,t=k,n=k])=>`<button data-a="ck" data-k="${k}" aria-label="${n}" class="${/^[\d.]$/.test(k)?'':k=='='?'eqk':'op'}" style="grid-area:k${AREA[k]||k}">${k=='del'?back:t}</button>`).join('')}</div>`;
const face=()=>{const n=K.e.length;return `<small class="${K.w?'bad':''}">${K.w||K.h||'&nbsp;'}</small><div class="ce l${n>30?3:n>19?2:n>11?1:0}">${K.e?pretty(K.e):'<em>0</em>'}${K.u&&(!K.e||plain())?`<i>${f(K.e.includes('E')?K.u.replace('×10²³ ',''):K.u)}</i>`:''}</div>`};
/* where a number is asked: the display, the button that hands the number over, and the keys */
export const box=(back,{ctx,v='',u='',act,label})=>{load(ctx,v);K.u=u;K.l=label;return `<div class="ent calc"><div class="crow"><div class="cdsp" aria-live="polite">${face()}</div><button class="btn" data-a="${act}" ${ready()?'':'disabled'}>${wait()?'Work it out':label}</button></div>${keys(back)}</div>`};
const ready=()=>wait()||+K.e>0;
export const paint=()=>{document.querySelectorAll('.cdsp').forEach(e=>e.innerHTML=face());const b=document.querySelector('#con .calc .crow .btn');if(b){b.textContent=wait()?'Work it out':K.l;b.disabled=!ready()}};
/* the number to hand over; an unfinished sum is worked out first, so the student sees the result before sending it */
export const take=()=>{if(wait()){run();paint();return null}return +K.e>0?K.e.replace(/\.$/,''):null};
export const panel=back=>{load('pop');K.u='';return `<div class="crow"><div class="cdsp" aria-live="polite">${face()}</div><button class="mini" data-a="calc">Close</button></div>${keys(back)}`};
