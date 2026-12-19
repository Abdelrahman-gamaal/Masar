import React from 'react';
import {Handle,Position,BaseEdge,EdgeLabelRenderer} from '@xyflow/react';
import {Check,Pause,ChevronDown,ChevronRight} from 'lucide-react';
import {colors,pct,labels} from '../../lib/api.js';
export function MilestoneNode({data,selected}){
 const m=data.m,c=colors[m.status];
 return <div className={'milestone-node '+(data.dim?'dim':'')} aria-label={m.name+', '+labels[m.status]}>
  <Handle id="target" type="target" position={Position.Left} className="map-handle"/>
  <span className={'milestone-dot '+(selected?'node-selected':'')} style={{'--node-color':c,background:m.status==='IN_PROGRESS'?'#222a32':c}}>
    {m.status==='COMPLETED'?<Check size={14} strokeWidth={2.6}/>:m.status==='ON_HOLD'?<Pause size={13}/>:m.status==='IN_PROGRESS'?<span className="inner-dot"/>:null}
  </span>
  {!m.isRoot&&<span className="milestone-name">{m.name}</span>}
  <Handle id="source" type="source" position={Position.Right} className="map-handle"/>
 </div>
}
export function RoadLabel({data}){const {road,root,count,closed,toggle}=data;return <button className="road-label nodrag nopan" style={{color:road.requirementType==='REQUIRED'?'var(--gold)':'var(--blue)'}} onClick={()=>toggle(road.id)} aria-label={(closed?'Expand ':'Collapse ')+root.name}>{closed?<ChevronRight size={14}/>:<ChevronDown size={14}/>}<span>{root.name}</span><b>{pct(road.progress)}</b><small>{count} {count===1?'stop':'stops'}</small></button>}
export function RoadEdge({id,sourceX,sourceY,targetX,targetY,data}){
 const dx=targetX-sourceX,dy=targetY-sourceY;
 let path;
 if(data.main)path='M'+sourceX+' '+sourceY+' L'+targetX+' '+targetY;
 else if(data.first)path='M'+sourceX+' '+sourceY+' C'+sourceX+' '+(sourceY+dy*.68)+' '+targetX+' '+(targetY-dy*.35)+' '+targetX+' '+targetY;
 else{const amp=Math.min(50,Math.abs(dx)*.24)*(data.index%2?1:-1);path='M'+sourceX+' '+sourceY+' C'+(sourceX+dx*.4)+' '+(sourceY+amp)+' '+(targetX-dx*.4)+' '+(targetY+amp)+' '+targetX+' '+targetY}
 return <BaseEdge id={id} path={path} style={{stroke:data.color,strokeWidth:data.main?3:2.5,strokeDasharray:data.optional?'7 6':undefined,strokeLinecap:'round',opacity:data.dim?.35:1}}/>
}
export const nodeTypes={milestone:MilestoneNode,roadLabel:RoadLabel};
export const edgeTypes={road:RoadEdge};
export const roadNodes=(map,type,id)=>map.milestones.filter(m=>m.roadType===type&&m.roadId===id).sort((a,b)=>a.position-b.position||a.id-b.id);
export function branchNodes(map,id){const roads=new Set(),nodes=new Set();function visit(rid){if(roads.has(rid))return;roads.add(rid);for(const m of roadNodes(map,'SIDE',rid)){nodes.add(m.id);map.sideRoads.filter(r=>r.originMilestoneId===m.id).forEach(r=>visit(r.id))}}visit(id);return nodes}
export function buildGraph(map,selected,collapsed,filter,focus,toggle){
 const hidden=new Set();
 for(const r of map.sideRoads)if(collapsed[r.id])for(const id of branchNodes(map,r.id))hidden.add(id);
 const related=new Set([selected]);if(selected)for(const r of map.sideRoads.filter(r=>r.originMilestoneId===selected))for(const id of branchNodes(map,r.id))related.add(id);
 const selectedM=map.milestones.find(m=>m.id===selected);if(selectedM){for(const m of roadNodes(map,selectedM.roadType,selectedM.roadId))related.add(m.id)}
 const dim=m=>(focus&&selected&&!related.has(m.id))||(filter!=='ALL'&&m.status!==filter);
 const nodes=map.milestones.filter(m=>!hidden.has(m.id)).map(m=>({id:'m'+m.id,type:'milestone',position:{x:m.x-65,y:m.y-12},data:{m,dim:dim(m)},selected:m.id===selected,draggable:true,ariaLabel:m.name+', '+labels[m.status]}));
 const edges=[];
 const main=roadNodes(map,'MAIN',map.mainRoad.id);const add=(a,b,data,id)=>{if(!a||!b||hidden.has(a.id)||hidden.has(b.id))return;edges.push({id,source:'m'+a.id,target:'m'+b.id,sourceHandle:'source',targetHandle:'target',type:'road',selectable:false,data:{...data,dim:dim(a)&&dim(b)}})};
 for(let i=1;i<main.length;i++)add(main[i-1],main[i],{main:true,color:main[i-1].status==='COMPLETED'&&main[i].status==='COMPLETED'?'#35b68d':'#768089'},'main-'+i);
 for(const r of map.sideRoads){
  const origin=map.milestones.find(m=>m.id===r.originMilestoneId),ns=roadNodes(map,'SIDE',r.id),root=ns[0];if(!origin||!root||hidden.has(origin.id))continue;
  const closed=Boolean(collapsed[r.id]),same=map.sideRoads.filter(x=>x.originMilestoneId===origin.id&&x.requirementType===r.requirementType),index=same.indexOf(r),above=r.requirementType==='REQUIRED';
  const labelPos=closed?{x:origin.x+12,y:origin.y+(above?-45:32)+(above?-1:1)*index*28}:{x:root.x-54,y:root.y+(root.y<origin.y?-52:27)};
  nodes.push({id:'r'+r.id,type:'roadLabel',position:labelPos,data:{road:r,root,count:ns.length,closed,toggle},draggable:false,selectable:false,connectable:false,focusable:false,zIndex:4});
  if(closed)continue;
  const list=[origin,...ns];if(r.destinationMilestoneId!==null){const d=map.milestones.find(m=>m.id===r.destinationMilestoneId);if(d)list.push(d)}
  for(let i=1;i<list.length;i++)add(list[i-1],list[i],{main:false,first:i===1,index:i,optional:r.requirementType==='OPTIONAL',color:r.requirementType==='OPTIONAL'?'#6298e8':'#e1b35e'},'side-'+r.id+'-'+i);
 }
 return {nodes,edges,hidden};
}
