import {create} from 'zustand';
import {api,request} from '../../lib/api.js';
let queue=Promise.resolve();
const clone=structuredClone;
export const snapshot=g=>({mainRoad:{id:g.mainRoad.id,name:g.mainRoad.name},sideRoads:g.sideRoads.map(({id,originMilestoneId,destinationMilestoneId,requirementType})=>({id,originMilestoneId,destinationMilestoneId,requirementType})),milestones:g.milestones.map(({id,roadType,roadId,name,status,isRoot,position,x,y,description,notes,resources})=>({id,roadType,roadId,name,status,isRoot,position,x,y,description:description??null,notes:notes??null,resources:resources.map(({id,milestoneId,title,url,position})=>({id,milestoneId,title,url,position}))}))});
export const useMap=create((set,get)=>{
 const enqueue=fn=>{
   set(s=>({busy:s.busy+1}));const jid=get().jid;
   const job=queue.catch(()=>{}).then(()=>{if(get().jid!==jid)throw Error('Journey changed');return fn()});
   queue=job.catch(()=>{});return job.finally(()=>set(s=>({busy:Math.max(0,s.busy-1)})));
 };
 const record=(before,after)=>{
   if(before.stateHash===after.stateHash)return;
   set(s=>({past:[...s.past,{before:snapshot(before),after:snapshot(after),beforeHash:before.stateHash,afterHash:after.stateHash}].slice(-50),future:[]}));
 };
 async function reloadConfirmed(jid){const data=await api('/journeys/'+jid+'/map');if(get().jid===jid)set({confirmed:data});return data}
 async function send(path,method,body){
   const {jid,confirmed:before,stale}=get();if(stale)throw Error('Reload the map before making changes.');
   try{await request(path,method,body)}
   catch(e){
     if(!e.status||e.status===404||e.status===409){
       try{const fresh=await reloadConfirmed(jid);if(fresh.stateHash!==before?.stateHash)set({past:[],future:[]})}catch{set({stale:true})}
     }
     if(!e.status||e.status>=500||e.code==='INVALID_RESPONSE')throw Error('The request outcome is uncertain. Check the map before attempting this action again.');
     throw e;
   }
   try{const after=await reloadConfirmed(jid);record(before,after);set({error:null});return after}
   catch(e){set({stale:true,past:[],future:[]});throw Error('Change may have saved. Reload to confirm; do not repeat it blindly.')}
 }
 async function flushNow(){
   for(const [id,patch] of Object.entries(get().drafts)){
     if(!get().confirmed?.milestones.some(m=>m.id===Number(id))){set(s=>{let d={...s.drafts};delete d[id];return {drafts:d}});continue}
     const sent={...patch};if(!Object.keys(sent).length)continue;
     await send('/milestones/'+id,'PATCH',sent);
     set(s=>{const d={...s.drafts},rest={...d[id]};for(const k of Object.keys(sent))if(rest[k]===sent[k])delete rest[k];if(Object.keys(rest).length)d[id]=rest;else delete d[id];return {drafts:d}});
   }
   const order=get().resourceOrder;
   if(order){await send('/milestones/'+order.id+'/resources/order','PATCH',{resourceIds:order.ids});if(get().resourceOrder===order)set({resourceOrder:null})}
 }
 const caught=e=>{set({error:e});throw e};
 return {
   jid:null,confirmed:null,drafts:{},resourceOrder:null,past:[],future:[],busy:0,error:null,loading:false,stale:false,selected:null,collapsed:{},filter:'ALL',focus:false,
   open:async id=>{set({jid:id,confirmed:null,drafts:{},resourceOrder:null,past:[],future:[],error:null,loading:true,stale:false,selected:null,collapsed:{},filter:'ALL',focus:false});try{await reloadConfirmed(id)}catch(e){if(get().jid===id)set({error:e})}finally{if(get().jid===id)set({loading:false})}},
   reload:()=>enqueue(async()=>{await reloadConfirmed(get().jid);set({stale:false,error:null,past:[],future:[]})}).catch(caught),
   select:selected=>set({selected}),toggle:id=>set(s=>({collapsed:{...s.collapsed,[id]:!s.collapsed[id]}})),
   collapseAll:()=>set(s=>({collapsed:Object.values(s.collapsed).some(Boolean)?{}:Object.fromEntries(s.confirmed.sideRoads.map(r=>[r.id,true]))})),
   setFilter:filter=>set({filter}),toggleFocus:()=>set(s=>({focus:!s.focus})),
   draft:(id,patch)=>set(s=>({drafts:{...s.drafts,[id]:{...s.drafts[id],...patch}}})),
   orderResources:(id,ids)=>{set({resourceOrder:{id,ids}});return enqueue(flushNow).catch(caught)},
   flush:()=>enqueue(flushNow).catch(caught),
   mutate:(path,method,body)=>enqueue(async()=>{await flushNow();return send(path,method,body)}).catch(caught),
   history:redo=>enqueue(async()=>{
     await flushNow();const s=get();if(s.stale)return;const from=redo?s.future:s.past,entry=from.at(-1);if(!entry)return;
     const expected=redo?entry.beforeHash:entry.afterHash;
     if(s.confirmed.stateHash!==expected){set({past:[],future:[]});throw Error('History is stale. Reload the map.')}
     try{
       const data=await request('/journeys/'+s.jid+'/map/restore','POST',{expectedStateHash:s.confirmed.stateHash,snapshot:redo?entry.after:entry.before});
       if(data.stateHash!==(redo?entry.afterHash:entry.beforeHash)){set({confirmed:data,past:[],future:[]});return}
       set({confirmed:data,past:redo?[...s.past,entry]:s.past.slice(0,-1),future:redo?s.future.slice(0,-1):[...s.future,entry],error:null});
     }catch(e){if(e.code==='RESTORE_STATE_CONFLICT'||!e.status){set({past:[],future:[]});try{await reloadConfirmed(s.jid)}catch{set({stale:true})}}throw e}
   }).catch(caught),
   clearError:()=>set({error:null}),
   discard:()=>set({drafts:{},resourceOrder:null,error:null})
 };
});
export const displayed=(confirmed,drafts,resourceOrder)=>confirmed?{...confirmed,milestones:confirmed.milestones.map(m=>{let n={...m,...drafts[m.id]};if(resourceOrder?.id===m.id){const byId=new Map(m.resources.map(r=>[r.id,r]));n.resources=resourceOrder.ids.map(id=>byId.get(id)).filter(Boolean)}return n})}:null;
