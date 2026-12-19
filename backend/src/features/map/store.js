import pkg from 'sequelize';
import sequelize from '../../database/connection.js';
import { Journey,MainRoad,SideRoad,Milestone,Resource } from '../../database/associations.js';
import { fail,graphValid,recompute,mapDto,canonical } from '../progress/service.js';
const {Op,Transaction,UniqueConstraintError}=pkg;
const plain=m=>m.get({plain:true});
const clone=structuredClone;
const owner=1;
const fields=(m)=>({mainRoadId:m.roadType==='MAIN'?m.roadId:null,sideRoadId:m.roadType==='SIDE'?m.roadId:null,name:m.name,description:m.description??null,notes:m.notes??null,status:m.status,isRoot:m.isRoot,position:m.position,x:m.x,y:m.y});
const rf=r=>({originMilestoneId:r.originMilestoneId,destinationMilestoneId:r.destinationMilestoneId??null,requirementType:r.requirementType});
const xf=r=>({milestoneId:r.milestoneId,title:r.title,url:r.url,position:r.position});
const different=(a,b)=>JSON.stringify(a)!==JSON.stringify(b);
export async function readGraphs(t,ids=null){
  const journeys=(await Journey.findAll({where:{userId:owner,...(ids?{id:{[Op.in]:ids}}:{})},order:[['id','ASC']],transaction:t})).map(plain);
  if(!journeys.length)return [];
  const jids=journeys.map(j=>j.id);
  const main=(await MainRoad.findAll({where:{journeyId:{[Op.in]:jids}},transaction:t})).map(plain);
  const sides=(await SideRoad.findAll({where:{journeyId:{[Op.in]:jids}},transaction:t})).map(plain);
  const ms=(await Milestone.findAll({where:{[Op.or]:[{mainRoadId:{[Op.in]:main.map(r=>r.id)}},{sideRoadId:{[Op.in]:sides.map(r=>r.id)}}]},transaction:t})).map(plain);
  const res=(await Resource.findAll({where:{milestoneId:{[Op.in]:ms.map(m=>m.id)}},transaction:t})).map(plain);
  return journeys.map(j=>{
    const mainRoad=main.find(r=>r.journeyId===j.id);
    if(!mainRoad)fail('INTERNAL_SERVER_ERROR','Internal server error',500);
    const sideRoads=sides.filter(r=>r.journeyId===j.id).map(r=>({id:r.id,originMilestoneId:r.originMilestoneId,destinationMilestoneId:r.destinationMilestoneId??null,requirementType:r.requirementType}));
    const sideIds=new Set(sideRoads.map(r=>r.id));
    const milestones=ms.filter(m=>m.mainRoadId===mainRoad.id||sideIds.has(m.sideRoadId)).map(m=>({id:m.id,roadType:m.mainRoadId!==null?'MAIN':'SIDE',roadId:m.mainRoadId??m.sideRoadId,name:m.name,description:m.description??null,notes:m.notes??null,status:m.status,isRoot:Boolean(m.isRoot),position:m.position,x:m.x,y:m.y,resources:res.filter(r=>r.milestoneId===m.id).map(xfWithId)}));
    return {journey:{id:j.id,name:j.name,description:j.description??null,icon:j.icon,color:j.color},dates:{createdAt:j.createdAt,updatedAt:j.updatedAt},mainRoad:{id:mainRoad.id,name:mainRoad.name},sideRoads,milestones};
  });
}
const xfWithId=r=>({id:r.id,...xf(r)});
export async function readMap(t,id){const g=(await readGraphs(t,[id]))[0];if(!g)fail('JOURNEY_NOT_FOUND','Journey not found',404);return g}
export const readTransaction=fn=>sequelize.transaction({isolationLevel:Transaction.ISOLATION_LEVELS.REPEATABLE_READ},fn);
export async function locate(type,id){
  if(type==='journey')return id;
  if(type==='main'||type==='side'){
    const r=await (type==='main'?MainRoad:SideRoad).findByPk(id);
    if(!r)fail('ROAD_NOT_FOUND','Road not found',404);return r.journeyId;
  }
  if(type==='resource'){
    const r=await Resource.findByPk(id);
    if(!r)fail('RESOURCE_NOT_FOUND','Resource not found',404);return locate('milestone',r.milestoneId);
  }
  const m=await Milestone.findByPk(id);
  if(!m)fail('MILESTONE_NOT_FOUND','Milestone not found',404);
  return locate(m.mainRoadId!==null?'main':'side',m.mainRoadId??m.sideRoadId);
}
export async function lockJourney(t,id){
  const row=await Journey.findOne({where:{id,userId:owner},transaction:t,lock:t.LOCK.UPDATE});
  if(!row)fail('JOURNEY_NOT_FOUND','Journey not found',404);return row;
}
function tempAllocator(forbidden){let p=-2147483648;return()=>{while(forbidden.has(p))p++;if(p>2147483647)fail('INVALID_MAP_SNAPSHOT','No free temporary position',400);forbidden.add(p);return p++}}
// Apply only the changes to a validated target graph. Staging is needed for unique ordering and root constraints.
export async function persist(t,before,target,{restore=false}={}){
  const oldM=new Map(before.milestones.map(m=>[m.id,m])),oldS=new Map(before.sideRoads.map(r=>[r.id,r]));
  const oldX=new Map(before.milestones.flatMap(m=>m.resources.map(r=>[r.id,r])));
  const tm=new Map(target.milestones.map(m=>[m.id,m])),ts=new Map(target.sideRoads.map(r=>[r.id,r]));
  const tx=new Map(target.milestones.flatMap(m=>m.resources.map(r=>[r.id,r])));
  const mIds=new Map([...oldM.keys()].map(id=>[id,id])),sIds=new Map([...oldS.keys()].map(id=>[id,id])),xIds=new Map([...oldX.keys()].map(id=>[id,id]));
  for(const [model,old,dest] of [[Milestone,oldM,tm],[SideRoad,oldS,ts],[Resource,oldX,tx]])for(const id of dest.keys())if(id>0&&!old.has(id)&&await model.findByPk(id,{transaction:t}))fail('RESTORE_ID_CONFLICT','A snapshot ID already belongs to another record');
  const stageM=[...oldM.values()].some(m=>{let n=tm.get(m.id);return !n||n.roadId!==m.roadId||n.roadType!==m.roadType||n.position!==m.position||n.isRoot!==m.isRoot});
  const stageX=[...oldX.values()].some(r=>{let n=tx.get(r.id);return !n||n.position!==r.position||n.milestoneId!==r.milestoneId});
  if(stageM){
    const next=tempAllocator(new Set([...oldM.values(),...tm.values()].map(m=>m.position)));
    for(const m of oldM.values())await Milestone.update({position:next(),isRoot:false},{where:{id:m.id},transaction:t});
  }
  if(stageX){
    const next=tempAllocator(new Set([...oldX.values(),...tx.values()].map(r=>r.position)));
    for(const r of oldX.values())await Resource.update({position:next()},{where:{id:r.id},transaction:t});
  }
  if(before.mainRoad.name!==target.mainRoad.name)await MainRoad.update({name:target.mainRoad.name},{where:{id:before.mainRoad.id},transaction:t});
  const createId=id=>id>0?{id}:{};
  // Topological creation: a side road requires an existing origin; a milestone requires an existing road.
  let pendingM=target.milestones.filter(m=>!oldM.has(m.id)),pendingS=target.sideRoads.filter(r=>!oldS.has(r.id));
  while(pendingM.length||pendingS.length){
    let progressed=false;
    for(const m of [...pendingM]){
      if(m.roadType==='SIDE'&&!sIds.has(m.roadId))continue;
      const data={...m,roadId:m.roadType==='SIDE'?sIds.get(m.roadId):m.roadId};
      const row=await Milestone.create({...createId(m.id),...fields(data)},{transaction:t});
      mIds.set(m.id,row.id);pendingM=pendingM.filter(n=>n!==m);progressed=true;
    }
    for(const r of [...pendingS]){
      if(!mIds.has(r.originMilestoneId))continue;
      const row=await SideRoad.create({...createId(r.id),journeyId:before.journey.id,originMilestoneId:mIds.get(r.originMilestoneId),destinationMilestoneId:null,requirementType:r.requirementType},{transaction:t});
      sIds.set(r.id,row.id);pendingS=pendingS.filter(n=>n!==r);progressed=true;
    }
    if(!progressed)fail('CIRCULAR_ROAD_OWNERSHIP','Cannot insert circular ownership');
  }
  for(const m of target.milestones){
    if(!oldM.has(m.id))continue;
    const data=fields({...m,roadId:m.roadType==='SIDE'?sIds.get(m.roadId):m.roadId});
    if(stageM||different(data,fields(oldM.get(m.id))))await Milestone.update(data,{where:{id:m.id},transaction:t});
  }
  for(const r of target.sideRoads){
    const data={...rf(r),originMilestoneId:mIds.get(r.originMilestoneId),destinationMilestoneId:r.destinationMilestoneId===null?null:mIds.get(r.destinationMilestoneId)};
    if(!oldS.has(r.id)||different(data,rf(oldS.get(r.id))))await SideRoad.update(data,{where:{id:sIds.get(r.id)},transaction:t});
  }
  for(const r of tx.values()){
    const data={...xf(r),milestoneId:mIds.get(r.milestoneId)};
    if(oldX.has(r.id)){if(stageX||different(data,xf(oldX.get(r.id))))await Resource.update(data,{where:{id:r.id},transaction:t});}
    else{const row=await Resource.create({...createId(r.id),...data},{transaction:t});xIds.set(r.id,row.id)}
  }
  for(const r of oldX.values())if(!tx.has(r.id))await Resource.destroy({where:{id:r.id},transaction:t});
  // Delete the removed ownership subgraph bottom-up. Surviving references have already been moved.
  let deadM=new Map([...oldM].filter(([id])=>!tm.has(id))),deadS=new Map([...oldS].filter(([id])=>!ts.has(id)));
  while(deadM.size||deadS.size){
    let progressed=false;
    for(const [id] of [...deadM])if(![...deadS.values()].some(r=>r.originMilestoneId===id)){
      await Milestone.destroy({where:{id},transaction:t});deadM.delete(id);progressed=true;
    }
    for(const [id] of [...deadS])if(![...deadM.values()].some(m=>m.roadType==='SIDE'&&m.roadId===id)){
      await SideRoad.destroy({where:{id},transaction:t});deadS.delete(id);progressed=true;
    }
    if(!progressed)fail('CIRCULAR_ROAD_OWNERSHIP','Cannot remove circular ownership');
  }
  return {milestone:mIds,side:sIds,resource:xIds};
}
export async function mutate(type,id,fn,{restore=false}={}){
  const jid=await locate(type,id);
  try{return await sequelize.transaction(async t=>{
    await lockJourney(t,jid);
    const before=await readMap(t,jid),target=clone(before);
    const result=await fn(target,before);
    graphValid(target,restore?'INVALID_MAP_SNAPSHOT':'INVALID_BRANCH_ACTIONS');
    recompute(target,before,{restore});
    const ids=await persist(t,before,target,{restore});
    return {graph:await readMap(t,jid),result,ids};
  })}catch(e){if(restore&&e instanceof UniqueConstraintError)fail('RESTORE_ID_CONFLICT','Snapshot ID conflict');throw e;}
}
