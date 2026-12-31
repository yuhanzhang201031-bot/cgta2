// Minimal raw-DEFLATE (RFC 1951) decoder. Input: Uint8Array, output: Uint8Array of known size n.
function sh_inflate(src,n){let out=new Uint8Array(n),op=0,bp=0,bb=0,bc=0;
const bits=k=>{while(bc<k){bb|=src[bp++]<<bc;bc+=8}const v=bb&((1<<k)-1);bb>>>=k;bc-=k;return v};
const build=(lens,cnt)=>{const c=new Uint16Array(16),o=new Uint16Array(16),s=new Uint16Array(cnt);for(let i=0;i<cnt;i++)c[lens[i]]++;c[0]=0;for(let i=1;i<16;i++)o[i]=o[i-1]+c[i-1];for(let i=0;i<cnt;i++)if(lens[i])s[o[lens[i]]++]=i;return[c,s]};
const sym=([c,s])=>{let code=0,first=0,idx=0;for(let l=1;l<16;l++){code|=bits(1);const k=c[l];if(code-first<k)return s[idx+code-first];idx+=k;first+=k;first<<=1;code<<=1}throw Error('bad code')};
const LB=[3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258],LE=[0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0],
DB=[1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577],DE=[0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13],
ORD=[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15];let fl,fd;
for(let last=0;!last;){last=bits(1);const t=bits(2);
 if(t===0){bp-=bc>>3;bb=0;bc=0;const len=src[bp]|src[bp+1]<<8;bp+=4;out.set(src.subarray(bp,bp+len),op);bp+=len;op+=len;continue}
 let L,D;if(t===1){if(!fl){const l=new Uint8Array(288);l.fill(8,0,144);l.fill(9,144,256);l.fill(7,256,280);l.fill(8,280,288);fl=build(l,288);fd=build(new Uint8Array(30).fill(5),30)}L=fl;D=fd}
 else if(t===2){const hl=bits(5)+257,hd=bits(5)+1,hc=bits(4)+4,cl=new Uint8Array(19);for(let i=0;i<hc;i++)cl[ORD[i]]=bits(3);const ct=build(cl,19),ln=new Uint8Array(hl+hd);
  for(let i=0;i<hl+hd;){const s=sym(ct);if(s<16)ln[i++]=s;else{let r,v=0;if(s===16){v=ln[i-1];r=3+bits(2)}else r=s===17?3+bits(3):11+bits(7);while(r--)ln[i++]=v}}
  L=build(ln.subarray(0,hl),hl);D=build(ln.subarray(hl),hd)}else throw Error('bad block');
 for(;;){let s=sym(L);if(s<256)out[op++]=s;else if(s===256)break;else{s-=257;let len=LB[s]+bits(LE[s]),ds=sym(D),dist=DB[ds]+bits(DE[ds]);for(;len--;op++)out[op]=out[op-dist]}}}
return out}
if(typeof module!=='undefined')module.exports=sh_inflate;
