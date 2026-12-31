/** Each ship's active fit and its one pinned backup live apart from legacy settings. */
import {type Layout,sanitize,valid,preset} from './catalog';

export type PageData={current:string[];pin?:string[]};
type Sink=Pick<Storage,'getItem'|'setItem'>;
const key=(l:Layout)=>'steelhorizon.crosswake.v1.'+l.id;
export class Book {
 private cache=new Map<string,PageData>();
 private failed=new Set<string>();
 constructor(private store:()=>Sink=()=>localStorage){}
 offline(l:Layout){return this.failed.has(l.id);}
 read(l:Layout):PageData {
  let data:Partial<PageData>|null=this.cache.get(l.id)??null;
  if(!this.failed.has(l.id))try{data=JSON.parse(this.store().getItem(key(l))??'null');}catch{/* bad save or storage disabled */}
  return {current:data===null?preset(l,'job'):sanitize(l,data?.current),pin:valid(l,data?.pin)?data!.pin!.slice():undefined};
 }
 save(l:Layout,data:PageData){
  if(!valid(l,data.current)||data.pin!==undefined&&!valid(l,data.pin))return false;
  const copy:PageData={current:data.current.slice(),pin:data.pin?.slice()};
  this.cache.set(l.id,copy);
  try{this.store().setItem(key(l),JSON.stringify(copy));this.failed.delete(l.id);}
  catch{this.failed.add(l.id);}
  return true;
 }
}
export const book=new Book();
