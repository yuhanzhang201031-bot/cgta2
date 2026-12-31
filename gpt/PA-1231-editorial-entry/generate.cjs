const fs=require('node:fs'),path=require('node:path'),L=require('./layout');
const cases=[
 ['coast',390,844,false],['coast',320,568,true],['city',390,844,true],['coast',768,1024,false],
 ['city',568,320,true],['city',844,390,false],['coast',1366,768,false],['city',1366,768,true]
];
fs.mkdirSync('work',{recursive:true});let report=[];
for(const [scene,w,h,info] of cases){
 let key=`${scene}-${w}x${h}${info?'-notes':''}`;
 for(let k of ['full','background','foreground']){
  let out=L.layout(w,h,{scene,info},k);fs.writeFileSync(path.join('work',key+'-'+k+'.svg'),out.art);
  if(k==='full')report.push({name:key,...out.meta});
 }
}fs.writeFileSync('render-layout.json',JSON.stringify(report,null,2));
