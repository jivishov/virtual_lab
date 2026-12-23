/* personal codes and signed reports: SHA-256, HMAC, and the key behind a code.
   A report carries a signature made with the student's key. The code itself never leaves the device. */
const P=[],K=new Uint32Array(64),H0=new Uint32Array(8);for(let n=2;P.length<64;n++)if(!P.some(p=>n%p==0)){const i=P.length;P.push(n);K[i]=(Math.cbrt(n)%1)*2**32;if(i<8)H0[i]=(Math.sqrt(n)%1)*2**32}
const W=new Uint32Array(64),rr=(x,n)=>x>>>n|x<<32-n,enc=new TextEncoder(),hex=b=>[...b].map(x=>x.toString(16).padStart(2,'0')).join('');
const sha=msg=>{const n=msg.length,L=((n+8>>6)+1)*64,m=new Uint8Array(L),v=new DataView(m.buffer);m.set(msg);m[n]=128;v.setUint32(L-4,n*8);v.setUint32(L-8,n/2**29);const h=new Uint32Array(H0);
 for(let o=0;o<L;o+=64){for(let i=0;i<64;i++)W[i]=i<16?v.getUint32(o+i*4):W[i-16]+(rr(W[i-15],7)^rr(W[i-15],18)^W[i-15]>>>3)+W[i-7]+(rr(W[i-2],17)^rr(W[i-2],19)^W[i-2]>>>10);
  let [a,b,c,d,e,f,g,k]=h;for(let i=0;i<64;i++){const t=k+(rr(e,6)^rr(e,11)^rr(e,25))+(e&f^~e&g)+K[i]+W[i]|0,u=(rr(a,2)^rr(a,13)^rr(a,22))+(a&b^a&c^b&c)|0;k=g;g=f;f=e;e=d+t|0;d=c;c=b;b=a;a=t+u|0}
  [a,b,c,d,e,f,g,k].forEach((x,i)=>h[i]+=x)}
 const out=new Uint8Array(32);h.forEach((x,i)=>new DataView(out.buffer).setUint32(i*4,x));return out};
export const sha256=s=>hex(sha(enc.encode(s)));
export const hmac=(key,s)=>{let k=enc.encode(key);if(k.length>64)k=sha(k);const pad=x=>{const p=new Uint8Array(64).fill(x);k.forEach((b,i)=>p[i]^=b);return p},cat=(a,b)=>{const r=new Uint8Array(a.length+b.length);r.set(a);r.set(b,a.length);return r};return hex(sha(cat(pad(92),sha(cat(pad(54),enc.encode(s))))))};
/* the signature on a report: 80 bits are plenty here and keep the code short */
export const sign=(key,s)=>hmac(key,s).slice(0,20);
/* from a personal code to its key and its public id; the many rounds make guessing slow */
export const derive=(code,cls,AB)=>{let h=sha256(`${code}|${cls}|moletycoon`);for(let i=0;i<1000;i++)h=sha256(h);const h2=sha256(h+'id');return {h:h.slice(0,32),p:Array.from({length:8},(_,i)=>AB[parseInt(h2.slice(i*4,i*4+4),16)%31]).join('')}};
