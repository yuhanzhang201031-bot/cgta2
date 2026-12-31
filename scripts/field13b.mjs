// Render the actual field fragment using controlled inputs for each end.
// Usage: node --import tsx scripts/field13b.mjs [output directory]
import {MAPS} from '../src/shared/maps.ts';
import {buildWorld} from '../src/shared/world.ts';
import {attachCarriers,carrierFor} from '../src/client/carrierPractice.ts';
import {fieldVerge} from '../src/client/render/fieldVerge.ts';
import {chromium} from 'playwright-core';
import {mkdirSync, writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const out=process.argv[2];
if(out)mkdirSync(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME || undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try{
const page=await browser.newPage();
console.log('Chromium',browser.version(),'WebGL2 | controlled texture, unlit, 0.125 m/pixel');
for(const def of MAPS){
  const world=attachCarriers(buildWorld(def,false));
  const land=world.airfields.filter(f=>!carrierFor(f));
  const state=JSON.stringify([world.airfields,world.spawns]);
  const {header,paint,uniforms}=fieldVerge(world);
  assert.equal(JSON.stringify([world.airfields,world.spawns]),state);
  assert.equal(land.length,uniforms.uFieldAxis.value.length);
  const values=Object.entries(uniforms).map(([key,{value}])=>[key,Array.isArray(value)?value.flatMap(x=>x.toArray()):value.toArray()]);
  for(const [idx,field] of land.entries())for(const direction of [-1,1]){
    const id=[def.id,idx,direction>0?'plus':'minus'].join('-');
    const {png,marks,spill}=await page.evaluate(({header,paint,values,field,direction})=>{
      const canvas=document.createElement('canvas'),w=640,h=704;
      canvas.width=w;canvas.height=h;
      const gl=canvas.getContext('webgl2',{antialias:false});
      if(!gl)throw Error('WebGL2 unavailable');
      const program=gl.createProgram();
      const compile=(kind,text)=>{
        const s=gl.createShader(kind);
        gl.shaderSource(s,'#version 300 es\nprecision highp float;\n'+text);
        gl.compileShader(s);
        if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
        gl.attachShader(program,s);
      };
      compile(gl.VERTEX_SHADER,'void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}');
      compile(gl.FRAGMENT_SHADER,header+`
#define USE_MAP
uniform vec4 origin;
uniform float endPos;
uniform bool showStrip;
out vec4 result;
void main(){
  vec2 q=gl_FragCoord.xy*.125-vec2(40.,12.);
  vec2 vMapUv=(origin.xy+origin.zw*q.x+vec2(-origin.w,origin.z)*(q.y*sign(endPos)+endPos))/22.;
  float dBroad=.56+.07*sin(.27*q.x+.83*q.y);
  float dMid=.56+.06*cos(2.4*q.x-1.4*q.y);
  float dTex=dMid;
  vec3 diffuse=vec3(1.55);
  vec4 diffuseColor=vec4(.086,.107,.061,1.);
  ${paint}
  if(showStrip&&q.y<0.&&abs(q.x)<22.5)diffuseColor.rgb=vec3(.063,.069,.072);
  result=vec4(pow(diffuseColor.rgb,vec3(.45454545)),1.);
}`);
      gl.linkProgram(program);
      if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
      gl.useProgram(program);
      const location=name=>gl.getUniformLocation(program,name);
      for(const [name,data] of values){
        const size=name==='uFieldSize'?2:name==='uFieldAxis'?4:3;
        gl['uniform'+size+'fv'](location(name),data);
      }
      gl.uniform4f(location('origin'),field.x,field.z,Math.cos(field.heading),-Math.sin(field.heading));
      gl.uniform1f(location('endPos'),direction*field.length/2);
      gl.drawArrays(gl.TRIANGLES,0,3);
      const pixels=new Uint8Array(w*h*4);
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      if(gl.getError()!==0)throw Error('GL readback failed');
      let spill=0;
      const marks=[];
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const i=4*(y*w+x);
        if(pixels[i]<2.2*pixels[i+2] || pixels[i]<140)continue;
        const cross=Math.abs((x+.5)/8-40),along=(y+.5)/8-12;
        if(along<0||along>40||cross>21)spill++;
        if(x===320)marks.push(along);
      }
      gl.uniform1i(location('showStrip'),1);
      gl.drawArrays(gl.TRIANGLES,0,3);
      const png=canvas.toDataURL().split(',')[1];
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return {png,marks,spill};
    },{header,paint,values,field,direction});
    assert.equal(spill,0);
    for(const tip of [3,19])assert(marks.filter(m=>Math.abs(m-tip)<1).length>=8,id);
    assert(marks.every(m=>Math.min(Math.abs(m-3),Math.abs(m-19))<1.2));
    console.log(id,'amber centre samples:',marks.length,'outside pad:',spill);
    if(out&&idx===0&&direction===1)writeFileSync(out+'/'+id+'.png',Buffer.from(png,'base64'));
  }
}
}finally{await browser.close()}
