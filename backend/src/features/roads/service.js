import { mutate } from '../map/store.js';
import * as op from '../map/operations.js';
import { roadDto,roadMetrics,rootOf,milestoneDto } from '../progress/service.js';
const sideResult=({graph,result,ids})=>{
 const r=graph.sideRoads.find(x=>x.id===ids.side.get(result));return {...roadDto(graph,r),journeyId:graph.journey.id};
};
export const mainPatch=async(id,b)=>{const {graph}=await mutate('main',id,g=>op.renameMain(g,id,b));return {...graph.mainRoad,...roadMetrics(graph,'MAIN',id)}};
export const create=async(id,b)=>{
 const out=await mutate('milestone',id,g=>op.addSide(g,id,b));
 const r=sideResult(out);return {...r,rootMilestone:milestoneDto(out.graph,rootOf(out.graph,r.id))};
};
export const patch=async(id,b)=>sideResult(await mutate('side',id,g=>op.patchSide(g,id,b)));
export const reparent=async(id,b)=>sideResult(await mutate('side',id,g=>op.reparent(g,id,b)));
export const remove=(id)=>mutate('side',id,g=>op.removeSide(g,id));
