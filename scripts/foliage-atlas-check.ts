/** Low-detail touch screens get the compact leaf atlas, everything else keeps the full one; both tree builders ask for it. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {lowTouchLeaves} from '../src/client/render/grove';

const screen=(touch:boolean,mouse=false)=>{(globalThis as any).matchMedia=(q:string)=>({matches:q.includes('any-pointer: fine')?mouse:touch});};
const atlas=(effects:string)=>{const t=new T.Texture();t.anisotropy=8;lowTouchLeaves(t,effects);return [t.type,t.anisotropy];};
screen(true);assert.deepEqual(atlas('low'),[T.UnsignedShort4444Type,2]);
assert.deepEqual(atlas('medium'),[T.UnsignedByteType,8]);
screen(true,true);assert.deepEqual(atlas('low'),[T.UnsignedByteType,8]);
screen(false);assert.deepEqual(atlas('low'),[T.UnsignedByteType,8]);
for(const f of ['env.ts','big/scenery.ts'])assert.match(readFileSync(new URL('../src/client/render/'+f,import.meta.url),'utf8'),/lowTouchLeaves\(\S+\.map, /,f);
console.log('foliage atlas: low touch setting on both the ordinary and the large map');
