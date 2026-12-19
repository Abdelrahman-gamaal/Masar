import { fail,actual,owned,outgoing,getMilestone,getSide,descendants,graphValid } from '../progress/service.js';
import AppError from '../../utils/AppError.js';

const nextId=arr=>Math.min(0,...arr.map(x=>x.id))-1;
const intMin=-2147483648,intMax=2147483647;
const targetNode=(g,id)=>g.milestones.find(m=>m.id===id)||fail('CROSS_JOURNEY_REFERENCE','Target milestone is not in this journey');
function targetRoad(g,type,id){if(type==='MAIN'&&id===g.mainRoad.id)return;if(type==='SIDE'&&g.sideRoads.some(r=>r.id===id))return;fail('CROSS_JOURNEY_REFERENCE','Target road is not in this journey')}
function ensureRegular(m){if(m.isRoot)fail('ROOT_MILESTONE_RESTRICTED','The root moves or deletes only with its side road')}
function newNode(g,data){
  const m={id:nextId(g.milestones),status:'NOT_STARTED',isRoot:false,description:null,notes:null,resources:[],position:1000,...data};
  g.milestones.push(m);return m;
}
function arrange(g,m,after){
  const arr=owned(g,m.roadType,m.roadId).filter(n=>n.id!==m.id);
  let index;
  if(after===undefined)index=arr.length;
  else if(after===null)index=0;
  else{index=arr.findIndex(n=>n.id===after)+1;if(!index)fail('INVALID_MILESTONE_ORDER','Invalid preceding milestone')}
  if(m.roadType==='SIDE'&&index===0&&arr[0]?.isRoot)fail('ROOT_MILESTONE_RESTRICTED','Cannot insert before the root');
  const lo=arr[index-1]?.position,hi=arr[index]?.position;
  const p=lo===undefined?(hi===undefined?1000:hi-1000):hi===undefined?lo+1000:Math.floor((lo+hi)/2);
  if(p>=intMin&&p<=intMax&&(lo===undefined||p>lo)&&(hi===undefined||p<hi)){m.position=p;return}
  arr.splice(index,0,m);arr.forEach((n,i)=>{n.position=(i+1)*1000});
}
function mainY(g,m,y){return m.roadType==='MAIN'?(owned(g,'MAIN',g.mainRoad.id).find(n=>n.id!==m.id)?.y??y):y}
function translateSubtree(g,roadId,dx,dy){for(const id of descendants(g,roadId).nodes){let n=getMilestone(g,id);n.x+=dx;n.y+=dy}}
function clearDest(g,ids){for(const r of g.sideRoads)if(ids.has(r.destinationMilestoneId))r.destinationMilestoneId=null}
function deleteRoads(g,ids){
 const roads=new Set(),nodes=new Set();
 for(const id of ids){const d=descendants(g,id);d.roads.forEach(x=>roads.add(x));d.nodes.forEach(x=>nodes.add(x))}
 g.sideRoads=g.sideRoads.filter(r=>!roads.has(r.id));g.milestones=g.milestones.filter(m=>!nodes.has(m.id));clearDest(g,nodes);
}
export function renameMain(g,id,b){if(id!==g.mainRoad.id)fail('ROAD_NOT_FOUND','Main road not found',404);g.mainRoad.name=b.name}
export function addSide(g,id,b){
 getMilestone(g,id);
 const r={id:nextId(g.sideRoads),originMilestoneId:id,destinationMilestoneId:null,requirementType:b.requirementType};
 g.sideRoads.push(r);
 newNode(g,{roadType:'SIDE',roadId:r.id,isRoot:true,name:b.name,x:b.x,y:b.y});
 return r.id;
}
export function patchSide(g,id,b){
 const r=getSide(g,id);
 if(b.destinationMilestoneId!==undefined&&b.destinationMilestoneId!==null){
   targetNode(g,b.destinationMilestoneId);
   if(descendants(g,id).nodes.has(b.destinationMilestoneId))fail('INVALID_ROAD_DESTINATION','Destination cannot be inside the owned subtree');
 }
 Object.assign(r,b);return id;
}
export function reparent(g,id,b){
 const r=getSide(g,id);targetNode(g,b.originMilestoneId);
 if(descendants(g,id).nodes.has(b.originMilestoneId))fail('CIRCULAR_ROAD_OWNERSHIP','Cannot attach a road to its own subtree');
 r.originMilestoneId=b.originMilestoneId;translateSubtree(g,id,b.offsetX,b.offsetY);return id;
}
export function removeSide(g,id){getSide(g,id);deleteRoads(g,[id])}
export function addMilestone(g,b){
 targetRoad(g,b.roadType,b.roadId);
 const {afterMilestoneId,...data}=b,m=newNode(g,data);
 m.y=mainY(g,m,m.y);arrange(g,m,afterMilestoneId);return m.id;
}
export function patchMilestone(g,id,b){
 const m=getMilestone(g,id);
 if(b.status!==undefined&&!actual(g,id))fail('AUTOMATIC_COMPLETION_REQUIRED','Complete the required roads instead');
 Object.assign(m,b);if(b.y!==undefined)m.y=mainY(g,m,b.y);return id;
}
export function reorder(g,id,b){
 const m=getMilestone(g,id);ensureRegular(m);if(b.afterMilestoneId===id)fail('INVALID_MILESTONE_ORDER','Cannot insert after itself');
 arrange(g,m,b.afterMilestoneId);
 if(b.x!==undefined)m.x=b.x;
 if(b.y!==undefined)m.y=mainY(g,m,b.y);
 return id;
}
export function move(g,id,b){
 const m=getMilestone(g,id);ensureRegular(m);targetRoad(g,b.roadType,b.roadId);
 if(b.afterMilestoneId===id)fail('INVALID_MILESTONE_ORDER','Cannot insert after itself');
 for(const r of outgoing(g,id))if(b.roadType==='SIDE'&&descendants(g,r.id).roads.has(b.roadId))fail('CIRCULAR_ROAD_OWNERSHIP','Cannot move to an owned road');
 const old={x:m.x,y:m.y};m.roadType=b.roadType;m.roadId=b.roadId;m.x=b.x;m.y=mainY(g,m,b.y);
 arrange(g,m,b.afterMilestoneId);
 for(const r of outgoing(g,id))translateSubtree(g,r.id,m.x-old.x,m.y-old.y);
 return id;
}
export function simpleDelete(g,id){
 const m=getMilestone(g,id);ensureRegular(m);
 if(outgoing(g,id).length)fail('SMART_DELETE_REQUIRED','Use smart delete for a milestone with branches');
 g.milestones=g.milestones.filter(n=>n.id!==id);clearDest(g,new Set([id]));
}
export function smartDelete(g,id,b){
 const m=getMilestone(g,id);ensureRegular(m);
 const rs=outgoing(g,id),actions=b.branches,ids=new Set(actions.map(a=>a.sideRoadId));
 if(ids.size!==actions.length||ids.size!==rs.length||rs.some(r=>!ids.has(r.id)))fail('INVALID_BRANCH_ACTIONS','Choose exactly one action per outgoing branch');
 const toDelete=actions.filter(a=>a.action==='DELETE').map(a=>a.sideRoadId);
 const dead=new Set([id]);for(const r of toDelete)descendants(g,r).nodes.forEach(n=>dead.add(n));
 for(const a of actions.filter(a=>a.action==='REATTACH')){
   targetNode(g,a.newOriginMilestoneId);
   if(dead.has(a.newOriginMilestoneId))fail('INVALID_BRANCH_ACTIONS','Cannot reattach to a deleted milestone');
   if(descendants(g,a.sideRoadId).nodes.has(a.newOriginMilestoneId))fail('CIRCULAR_ROAD_OWNERSHIP','Cannot reattach to its own subtree');
   getSide(g,a.sideRoadId).originMilestoneId=a.newOriginMilestoneId;
 }
 deleteRoads(g,toDelete);g.milestones=g.milestones.filter(n=>n.id!==id);clearDest(g,new Set([id]));
 graphValid(g,'INVALID_BRANCH_ACTIONS');
}
export function validURL(input){
 const url=input.trim();
 try{const u=new URL(url);if(!['http:','https:'].includes(u.protocol)||!u.hostname||url.length>2048)throw Error();return {url,hostname:u.hostname}}
 catch{throw new AppError('Only valid HTTP/HTTPS resource URLs are allowed',400,'INVALID_RESOURCE_URL')}
}
export function findResource(g,id){for(const m of g.milestones){const r=m.resources.find(r=>r.id===id);if(r)return {m,r}}fail('RESOURCE_NOT_FOUND','Resource not found',404)}
export function addResource(g,id,b){
 const m=getMilestone(g,id),{url,hostname}=validURL(b.url);
 if(m.resources.some(r=>r.url===url))fail('DUPLICATE_RESOURCE_URL','This URL already exists in the milestone');
 const r={id:nextId(g.milestones.flatMap(m=>m.resources)),milestoneId:id,url,title:b.title?.trim()||hostname,position:Math.max(0,...m.resources.map(r=>r.position))+1};
 if(r.position>intMax)fail('INVALID_RESOURCE_ORDER','Resource order must be rebalanced');
 m.resources.push(r);return r.id;
}
export function editResource(g,id,b){
 const {m,r}=findResource(g,id);
 if(b.url!==undefined){
   const {url}=validURL(b.url);if(m.resources.some(x=>x.id!==id&&x.url===url))fail('DUPLICATE_RESOURCE_URL','This URL already exists in the milestone');r.url=url;
 }
 if(b.title!==undefined)r.title=b.title.trim()||validURL(r.url).hostname;
 return id;
}
export function removeResource(g,id){const {m}=findResource(g,id);m.resources=m.resources.filter(r=>r.id!==id)}
export function reorderResources(g,id,b){
 const m=getMilestone(g,id),ids=b.resourceIds;
 if(ids.length!==m.resources.length||new Set(ids).size!==ids.length||ids.some(id=>!m.resources.some(r=>r.id===id)))fail('INVALID_RESOURCE_ORDER','Provide every resource ID exactly once');
 ids.forEach((id,i)=>m.resources.find(r=>r.id===id).position=i+1);return m.id;
}
