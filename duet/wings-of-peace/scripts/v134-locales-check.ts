import assert from 'node:assert/strict';
import {t,setLang} from '../src/client/i18n';
import {EN} from '../src/client/lang/en';import {ZH} from '../src/client/lang/zh';import {JA} from '../src/client/lang/ja';
import {towerTitle,towerBrief} from '../src/client/metroTowerWords';
import {readFileSync} from 'node:fs';
Object.assign(globalThis,{document:{documentElement:{dataset:{}}}});
const keys=Object.keys(EN).filter(k=>k.startsWith('mp.'));
const combined = new Set<string>();
for(const [lang,table] of [['en', EN],['zh-CN', ZH],['ja', JA]] as const){
 setLang(lang,false);for(const key of keys){assert(Object.hasOwn(table,key),lang+key);assert(t(key).length>0);}
 assert(!combined.has(towerTitle()));combined.add(towerTitle());assert(towerBrief().length>10);
 console.log(lang,t('mp.title'),towerTitle(),keys.length+' translated port strings');
}
const m=readFileSync('src/client/ui.ts','utf8');
for(const id of ['b-district-mission','b-metro-port','b-tower-mission'])assert.equal(m.split('id="'+id+'"').length,2);
