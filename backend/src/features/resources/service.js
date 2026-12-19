import { mutate } from '../map/store.js';
import * as op from '../map/operations.js';
import { getMilestone } from '../progress/service.js';
const output=({graph,result,ids})=>op.findResource(graph,ids.resource.get(result)).r;
export const create=async(id,b)=>output(await mutate('milestone',id,g=>op.addResource(g,id,b)));
export const patch=async(id,b)=>output(await mutate('resource',id,g=>op.editResource(g,id,b)));
export const remove=id=>mutate('resource',id,g=>op.removeResource(g,id));
export const order=async(id,b)=>{const {graph}=await mutate('milestone',id,g=>op.reorderResources(g,id,b));return getMilestone(graph,id).resources.sort((a,b)=>a.position-b.position)};
