import { createHash } from 'node:crypto';
import AppError from '../../utils/AppError.js';

export const fail = (code, message, status = 409) => { throw new AppError(message, status, code); };
export const actual = (g, id) => !g.sideRoads.some(r => r.originMilestoneId === id && r.requirementType === 'REQUIRED');
export const outgoing = (g, id) => g.sideRoads.filter(r => r.originMilestoneId === id);
export const owned = (g, type, id) => g.milestones.filter(m => m.roadType === type && m.roadId === id).sort((a,b)=>a.position-b.position||a.id-b.id);
export const rootOf = (g,id) => owned(g,'SIDE',id).find(m=>m.isRoot);
export const getMilestone = (g,id) => g.milestones.find(m=>m.id===id) || fail('MILESTONE_NOT_FOUND','Milestone not found',404);
export const getSide = (g,id) => g.sideRoads.find(r=>r.id===id) || fail('ROAD_NOT_FOUND','Side road not found',404);
export function descendants(g, roadId) {
  const roads=new Set(), nodes=new Set();
  function visit(id) {
    if(roads.has(id)) return;
    roads.add(id);
    for(const m of owned(g,'SIDE',id)) {
      nodes.add(m.id);
      for(const r of outgoing(g,m.id))visit(r.id);
    }
  }
  visit(roadId);return {roads,nodes};
}
export function graphValid(g, code='INVALID_MAP_SNAPSHOT') {
  const invalid=m=>fail(code,m,code==='INVALID_MAP_SNAPSHOT'?400:409);
  const ms=new Map(), rs=new Map(), resourceIds=new Set();
  if(!g.mainRoad||!g.mainRoad.name?.trim())invalid('Invalid main road');
  for(const r of g.sideRoads) {
    if(rs.has(r.id)||!['REQUIRED','OPTIONAL'].includes(r.requirementType))invalid('Invalid or duplicate road');
    rs.set(r.id,r);
  }
  const positions=new Set();
  for(const m of g.milestones) {
    if(ms.has(m.id)||!Number.isFinite(m.x)||!Number.isFinite(m.y)||!Number.isInteger(m.position))invalid('Invalid or duplicate milestone');
    if(m.roadType==='MAIN' ? m.roadId!==g.mainRoad.id||m.isRoot : m.roadType!=='SIDE'||!rs.has(m.roadId))invalid('Invalid milestone ownership');
    const key=m.roadType+':'+m.roadId+':'+m.position;
    if(positions.has(key))invalid('Duplicate milestone position');positions.add(key);ms.set(m.id,m);
    const rp=new Set(), urls=new Set();
    for(const x of m.resources) {
      if(resourceIds.has(x.id)||x.milestoneId!==m.id||rp.has(x.position)||urls.has(x.url)||!Number.isInteger(x.position)||x.position<1)invalid('Invalid resource ownership or ordering');
      resourceIds.add(x.id);rp.add(x.position);urls.add(x.url);
    }
  }
  const roots=owned(g,'MAIN',g.mainRoad.id);
  if(roots.length&&roots.some(n=>n.y!==roots[0].y))invalid('Main road must share one horizontal axis');
  for(const r of g.sideRoads) {
    if(!ms.has(r.originMilestoneId)||r.destinationMilestoneId!==null&&!ms.has(r.destinationMilestoneId))invalid('Invalid road reference');
    const ns=owned(g,'SIDE',r.id);
    if(!ns.length||!ns[0].isRoot||ns.filter(n=>n.isRoot).length!==1)invalid('Side road must have exactly one first root');
  }
  const active=new Set(), seen=new Set();
  function walk(m) {
    if(active.has(m.id))fail(code==='INVALID_MAP_SNAPSHOT'?code:'CIRCULAR_ROAD_OWNERSHIP','Ownership cycle',code==='INVALID_MAP_SNAPSHOT'?400:409);
    if(seen.has(m.id))return;
    active.add(m.id);
    for(const r of outgoing(g,m.id))for(const child of owned(g,'SIDE',r.id))walk(child);
    active.delete(m.id);seen.add(m.id);
  }
  roots.forEach(walk);
  if(seen.size!==g.milestones.length)fail(code==='INVALID_MAP_SNAPSHOT'?code:'CIRCULAR_ROAD_OWNERSHIP','Unreachable or circular ownership',code==='INVALID_MAP_SNAPSHOT'?400:409);
  for(const r of g.sideRoads)if(r.destinationMilestoneId!==null&&descendants(g,r.id).nodes.has(r.destinationMilestoneId))fail(code==='INVALID_MAP_SNAPSHOT'?code:'INVALID_ROAD_DESTINATION','Destination cannot be in the owned subtree',code==='INVALID_MAP_SNAPSHOT'?400:409);
}
export function tasks(g,type='MAIN',id=g.mainRoad.id,optional=false,includeOptional=true) {
  const result=[];
  for(const m of owned(g,type,id)) {
    const rs=outgoing(g,m.id);
    if(!rs.some(r=>r.requirementType==='REQUIRED'))result.push({m,optional});
    for(const r of rs)if(includeOptional||r.requirementType==='REQUIRED')result.push(...tasks(g,'SIDE',r.id,optional||r.requirementType==='OPTIONAL',includeOptional));
  }
  return result;
}
export function recompute(g,before=null,{restore=false}={}) {
  // Preserve explicit leaf state for snapshot restores. For normal mutations, a former parent reopens.
  if(before&&!restore)for(const m of g.milestones)if(actual(g,m.id)&&before.milestones.some(x=>x.id===m.id)&&!actual(before,m.id))m.status='IN_PROGRESS';
  for(const m of g.milestones) {
    const required=outgoing(g,m.id).filter(r=>r.requirementType==='REQUIRED');
    if(!required.length)continue;
    const leaves=required.flatMap(r=>tasks(g,'SIDE',r.id,false,false)).map(t=>t.m.status);
    const previous=before?.milestones.find(n=>n.id===m.id)?.status??m.status;
    const incomplete=leaves.filter(s=>s!=='COMPLETED');
    m.status=!incomplete.length?'COMPLETED':
      leaves.every(s=>s==='NOT_STARTED')?
        (['COMPLETED','IN_PROGRESS'].includes(restore?m.status:previous)?'IN_PROGRESS':'NOT_STARTED'):
      incomplete.every(s=>s==='ON_HOLD')?'ON_HOLD':'IN_PROGRESS';
  }
  return g;
}
const count=a=>a.filter(t=>t.m.status==='COMPLETED').length;
const percent=(n,d)=>d?Math.round(n/d*10000)/100:0;
export function metrics(g) {
  const a=tasks(g),c=a.filter(x=>!x.optional),o=a.filter(x=>x.optional);
  const completedTasks=count(a),completedCoreTasks=count(c),completedOptionalTasks=count(o);
  return {status:c.length&&completedCoreTasks===c.length?'COMPLETED':a.some(t=>t.m.status!=='NOT_STARTED')?'IN_PROGRESS':'NOT_STARTED',
    coreProgress:percent(completedCoreTasks,c.length),optionalProgress:o.length?percent(completedOptionalTasks,o.length):null,
    overallProgress:percent(completedTasks,a.length),totalTasks:a.length,completedTasks,coreTasks:c.length,completedCoreTasks,optionalTasks:o.length,completedOptionalTasks};
}
export function roadMetrics(g,type,id) {
  const a=tasks(g,type,id),c=tasks(g,type,id,false,false);
  return {progress:percent(count(a),a.length),isCompleted:c.length>0&&count(c)===c.length,totalTasks:a.length,completedTasks:count(a)};
}
export function summary(g){return {...g.journey,...metrics(g)}}
export function milestoneDto(g,m){return {...m,isActualTask:actual(g,m.id),resources:[...m.resources].sort((a,b)=>a.position-b.position||a.id-b.id)}}
export function roadDto(g,r){return {...r,rootMilestoneId:rootOf(g,r.id)?.id,...roadMetrics(g,'SIDE',r.id)}}
export function canonical(g) {
  return {mainRoad:{id:g.mainRoad.id,name:g.mainRoad.name},
    sideRoads:[...g.sideRoads].sort((a,b)=>a.id-b.id).map(r=>({id:r.id,originMilestoneId:r.originMilestoneId,destinationMilestoneId:r.destinationMilestoneId??null,requirementType:r.requirementType})),
    milestones:[...g.milestones].sort((a,b)=>a.id-b.id).map(m=>({id:m.id,roadType:m.roadType,roadId:m.roadId,name:m.name,status:m.status,isRoot:Boolean(m.isRoot),position:m.position,x:Number(m.x)||0,y:Number(m.y)||0,description:m.description??null,notes:m.notes??null,resources:[...m.resources].sort((a,b)=>a.id-b.id).map(r=>({id:r.id,milestoneId:r.milestoneId,title:r.title,url:r.url,position:r.position}))}))};
}
export const stateHash=g=>createHash('sha256').update(JSON.stringify(canonical(g))).digest('hex');
export function mapDto(g){return {journey:summary(g),mainRoad:{...g.mainRoad,...roadMetrics(g,'MAIN',g.mainRoad.id)},sideRoads:g.sideRoads.map(r=>roadDto(g,r)),milestones:g.milestones.map(m=>milestoneDto(g,m)),stateHash:stateHash(g)}}
export function aggregate(graphs){
  const result={journeys:{total:graphs.length,notStarted:0,inProgress:0,completed:0},tasks:{total:0,completed:0,core:0,completedCore:0,optional:0,completedOptional:0}};
  for(const g of graphs){const s=metrics(g);result.journeys[{NOT_STARTED:'notStarted',IN_PROGRESS:'inProgress',COMPLETED:'completed'}[s.status]]++;for(const [k,v] of Object.entries({total:s.totalTasks,completed:s.completedTasks,core:s.coreTasks,completedCore:s.completedCoreTasks,optional:s.optionalTasks,completedOptional:s.completedOptionalTasks}))result.tasks[k]+=v;}
  const t=result.tasks;result.progress={core:percent(t.completedCore,t.core),optional:t.optional?percent(t.completedOptional,t.optional):null,overall:percent(t.completed,t.total)};return result;
}
