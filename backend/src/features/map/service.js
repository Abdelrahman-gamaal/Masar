import { mutate,readMap,readTransaction } from './store.js';
import { mapDto,stateHash,fail } from '../progress/service.js';
import { restoreSchema } from './validation.js';
import { validURL } from './operations.js';
export const get=id=>readTransaction(async t=>mapDto(await readMap(t,id)));
export async function restore(id,body){
 const parsed=restoreSchema.safeParse(body);
 if(!parsed.success)fail('INVALID_MAP_SNAPSHOT','Invalid snapshot fields',400);
 const {expectedStateHash,snapshot}=parsed.data;
 const {graph}=await mutate('journey',id,(g,before)=>{
   if(stateHash(before)!==expectedStateHash)fail('RESTORE_STATE_CONFLICT','The map has changed. Reload before undo/redo.');
   if(snapshot.mainRoad.id!==g.mainRoad.id)fail('INVALID_MAP_SNAPSHOT','Main road identity cannot change',400);
   for(const m of snapshot.milestones)for(const r of m.resources)try{if(validURL(r.url).url!==r.url)throw Error()}catch{fail('INVALID_MAP_SNAPSHOT','Invalid resource URL',400)}
   Object.assign(g,structuredClone(snapshot));
 },{restore:true});
 return mapDto(graph);
}
