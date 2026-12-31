/** Keep the active model available while a replacement is prepared.
 * Superseded async work never replaces the selected model. */
export class PracticeSwap<T> {
 private generation=0;
 cancel(){this.generation++;}
 async select(defer:()=>Promise<unknown>,make:()=>T,warm:(value:T)=>Promise<unknown>,apply:(value:T)=>void,discard:(value:T)=>void,fail:(err:unknown)=>void){
   const id=++this.generation;
   let next:T|undefined;
   try{
     await defer();
     if(id!==this.generation)return;
     next=make();
     await warm(next);
     if(id===this.generation){apply(next);next=undefined;}
   }catch(e){if(id===this.generation)fail(e);}
   finally{if(next!==undefined)discard(next);}
 }
}
