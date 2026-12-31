// Run with Game as cwd and @napi-rs/canvas on NODE_PATH.
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const req=createRequire(resolve('package.json'));
const T=await import(pathToFileURL(resolve('node_modules/three/build/three.module.js')).href),{createCanvas}=req('@napi-rs/canvas');
globalThis.document={createElement:()=>createCanvas(1,1)};
const source=async path=>import(pathToFileURL(resolve('src',path)).href);
const {Water}=await source('client/render/water.ts');
const {buildWorld}=await source('shared/world.ts');
const {MAPS}=await source('shared/maps.ts');
const water=new Water(buildWorld(MAPS[0],false),{sunDir:new T.Vector3(.8,.6,0),sun:new T.DirectionalLight(),horizon:new T.Color(0xadc1c6),zenith:new T.Color(0x8aacd7),lightLevel:1},false,0,'high');
const u=water.material.uniforms, canvas=u.normalMap.value.image;
const b64=a=>Buffer.from(a.buffer).toString('base64');
const colors=Object.fromEntries(['horizon','zenith','sunColor','shallow','deep','sunDir'].map(n=>[n,u[n].value.toArray()]));
console.log(JSON.stringify({shader:water.material.fragmentShader,colors,normal:b64(canvas.getContext('2d').getImageData(0,0,256,256).data),height:b64(water.heightTex.image.data)}));
