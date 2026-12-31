/* Original visual component; no dependencies. Used by the browser and its geometry tests. */
(function(root){
  const clamp=(v,lo,hi)=>Math.min(Math.max(v,lo),Math.max(lo,hi));
  function size(w,h,opened){
    const budget=Math.floor(w*h*0.149), phone=Math.min(w,h)<510;
    const ch=opened?(phone?76:100):44;
    return {h:ch,w:Math.max(1,Math.floor(Math.min(w*.45,budget/ch,opened?(phone?206:244):132)))};
  }
  function frame(w,h,opened,anchor){
    let b=size(w,h,opened), pad=Math.min(12,Math.max(4,Math.floor(Math.min(w,h)*.02)));
    let maxX=Math.max(pad,w-b.w-pad),maxY=Math.max(pad,h-b.h-pad);
    let side=anchor&&'lrtb'.includes(anchor.side)&&anchor.side.length===1?anchor.side:'l';
    let t=clamp(Number.isFinite(anchor?.t)?anchor.t:1,0,1);
    let x=side==='l'?pad:side==='r'?maxX:pad+(maxX-pad)*t;
    let y=side==='t'?pad:side==='b'?maxY:pad+(maxY-pad)*t;
    return {x:Math.round(x),y:Math.round(y),...b};
  }
  function dock(w,h,opened,x,y){
    const b=size(w,h,opened),pad=Math.min(12,Math.max(4,Math.floor(Math.min(w,h)*.02)));
    let X=clamp(x,pad,w-b.w-pad), Y=clamp(y,pad,h-b.h-pad);
    const d=[['l',X-pad],['r',w-pad-(X+b.w)],['t',Y-pad],['b',h-pad-(Y+b.h)]].sort((a,b)=>a[1]-b[1])[0][0];
    return {side:d,t:clamp('lr'.includes(d)?(Y-pad)/Math.max(1,h-b.h-2*pad):(X-pad)/Math.max(1,w-b.w-2*pad),0,1)};
  }
  const api={size,frame,dock,clamp}; if(typeof module==='object'&&module.exports)module.exports=api; else root.Dock=api;
})(globalThis);
