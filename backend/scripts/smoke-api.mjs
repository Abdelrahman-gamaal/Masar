import assert from 'node:assert/strict';
const base=process.env.PROGRESS_API_URL||'http://127.0.0.1:3000/api/v1';
let id;
async function call(path,method='GET',body,status){
 const res=await fetch(base+path,{method,headers:body===undefined?{}:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
 if(res.status===204){if(status)assert.equal(res.status,status);return null}
 const value=await res.json();if(status){assert.equal(res.status,status,JSON.stringify(value));return value}
 assert.ok(res.ok&&value.success,JSON.stringify(value));return value.data;
}
const load=()=>call('/journeys/'+id+'/map');
const snapshot=g=>({mainRoad:{id:g.mainRoad.id,name:g.mainRoad.name},sideRoads:g.sideRoads.map(({id,originMilestoneId,destinationMilestoneId,requirementType})=>({id,originMilestoneId,destinationMilestoneId,requirementType})),milestones:g.milestones.map(({id,roadType,roadId,name,status,isRoot,position,x,y,description,notes,resources})=>({id,roadType,roadId,name,status,isRoot,position,x,y,description,notes,resources:resources.map(({id,milestoneId,title,url,position})=>({id,milestoneId,title,url,position}))}))});
try{
 const j=await call('/journeys','POST',{name:'Smoke test '+Date.now()});id=j.id;
 let g=await load();
 const root=await call('/milestones','POST',{name:'Authentication',roadType:'MAIN',roadId:g.mainRoad.id,x:0,y:0});
 await call('/milestones/'+root.id+'/side-roads','POST',{name:'Redis',requirementType:'REQUIRED',x:120,y:-100});
 await call('/milestones/'+root.id+'/side-roads','POST',{name:'OAuth',requirementType:'OPTIONAL',x:120,y:100});
 g=await load();
 const required=g.sideRoads.find(r=>r.requirementType==='REQUIRED');
 const m=required.rootMilestoneId;
 await call('/milestones/'+m,'PATCH',{status:'COMPLETED',notes:'Smoke test'});
 g=await load();assert.equal(g.journey.coreProgress,100);assert.equal(g.milestones.find(n=>n.id===root.id).status,'COMPLETED');assert.equal(g.journey.optionalProgress,0);
 const a=await call('/milestones/'+m+'/resources','POST',{url:'https://github.com/example'}),b=await call('/milestones/'+m+'/resources','POST',{url:'https://example.com/article'});
 await call('/milestones/'+m+'/resources/order','PATCH',{resourceIds:[b.id,a.id]});
 g=await load();assert.equal(g.milestones.find(n=>n.id===m).resources[0].id,b.id);
 const before=g,old=snapshot(g);
 await call('/milestones/'+m,'PATCH',{name:'Redis updated'});
 const after=await load();
 const restored=await call('/journeys/'+id+'/map/restore','POST',{expectedStateHash:after.stateHash,snapshot:old});
 assert.equal(restored.stateHash,before.stateHash);
 const conflict=await call('/journeys/'+id+'/map/restore','POST',{expectedStateHash:after.stateHash,snapshot:old},409);assert.equal(conflict.error.code,'RESTORE_STATE_CONFLICT');
 console.log('Real MySQL API smoke test passed.');
}catch(e){console.error(e);process.exitCode=1}
finally{if(id)try{await call('/journeys/'+id,'DELETE')}catch(e){console.error('Temporary journey cleanup failed:',id,e);process.exitCode=1}}
