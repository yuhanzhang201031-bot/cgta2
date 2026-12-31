const fs=require('fs'),path=require('path'),{layout}=require('./responsive.js'),here=__dirname;
const sizes=[[320,568],[360,640],[390,844],[430,932],[768,1024],[568,320],[844,390],[1024,768],[1366,768],[1920,1080]];
const oldRoot=process.env.PA81_DIR||path.join(path.dirname(here),'PA-81-title-art');
fs.mkdirSync(path.join(here,'work'),{recursive:true});
const rows=[];let worst=[];
for(const [w,h] of sizes){
 const key=w+'x'+h,subdir=path.join(here,'work');
 for(const kind of ['full','background','foreground']){const {art,meta}=layout(w,h,kind);fs.writeFileSync(path.join(subdir,key+'-'+kind+'.svg'),art);if(kind==='full'){rows.push(meta);}}
 // Recreate existing PA81 picture selection and contain sizing faithfully. Original SVG
 // is not modified: nested vector file and wrapper artboard actually rasterized with Inkscape.
 const stem=w<h?'mobile-portrait':w<=980?'mobile-landscape':'desktop',dim=stem==='mobile-portrait'?[390,844]:stem==='mobile-landscape'?[844,390]:[1600,900],scale=Math.min(w/dim[0],h/dim[1]),fw=dim[0]*scale,fh=dim[1]*scale;
 let b={w,h,source:stem,sourceDimensions:dim,scale,fit:[fw,fh],blankFraction:1-fw*fh/(w*h),horizontalBorderPx:(w-fw)/2,verticalBorderPx:(h-fh)/2};
 worst.push(b);
 if([[320,568],[768,1024],[568,320],[1024,768],[844,390]].some(a=>a[0]===w&&a[1]===h)){
  const original=path.join(oldRoot,'svg','coast-'+stem+'.svg');
  if(!fs.existsSync(original)){const wrapped=path.join(here,'svg','old-'+key+'.svg');if(fs.existsSync(wrapped)){fs.copyFileSync(wrapped,path.join(subdir,'old-'+key+'.svg'));continue;}continue;}
  const old=fs.readFileSync(original).toString('base64');
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="#07121f"/><image x="${(w-fw)/2}" y="${(h-fh)/2}" width="${fw}" height="${fh}" xlink:href="data:image/svg+xml;base64,${old}"/></svg>`;
  fs.writeFileSync(path.join(subdir,'old-'+key+'.svg'),svg);
 }
}
fs.writeFileSync(path.join(here,'layout.json'),JSON.stringify(rows,null,2));fs.writeFileSync(path.join(here,'old-contain-model.json'),JSON.stringify(worst,null,2));
