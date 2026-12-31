import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import {layout} from '../src/client/deck/catalog';
import {display,comet} from '../src/client/deck/ornament';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
const out=createCanvas(1600,930),ctx=out.getContext('2d');ctx.fillStyle='#102a3c';ctx.fillRect(0,0,1600,930);
for(let i=0;i<8;i++){
 const model=layout({id:'sh_tico',nation:i%3===0?'usa':i%3===1?'china':'korea'}).cards[i];
 const view=display(model);const c=createCanvas(758,214);
 const f=view.draw(c,{az:Math.PI-.52,elev:.239});
 console.log(model.id,f.steps,comet(model).children.length);
 ctx.drawImage(c,20+i%2*800,9+Math.floor(i/2)*230);
}
writeFileSync(process.argv[2]??'comets.png',out.toBuffer('image/png'));
