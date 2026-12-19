import test from 'node:test';
import assert from 'node:assert/strict';
import {graphValid,metrics,roadMetrics,recompute,actual,stateHash,canonical} from '../src/features/progress/service.js';
import {addSide,addMilestone,patchMilestone,reparent,removeSide,smartDelete,addResource,reorderResources,validURL} from '../src/features/map/operations.js';
import {restoreSchema} from '../src/features/map/validation.js';
const node=(id,roadType,roadId,isRoot,name,status='NOT_STARTED',position=1000,x=0,y=0)=>({id,roadType,roadId,isRoot,name,status,position,x,y,description:null,notes:null,resources:[]});
const sample=()=>({journey:{id:1,name:'Learning'},mainRoad:{id:1,name:'Main'},sideRoads:[{id:1,originMilestoneId:1,destinationMilestoneId:2,requirementType:'REQUIRED'},{id:2,originMilestoneId:1,destinationMilestoneId:null,requirementType:'OPTIONAL'},{id:3,originMilestoneId:4,destinationMilestoneId:null,requirementType:'REQUIRED'}],milestones:[node(1,'MAIN',1,false,'Authentication'),node(2,'MAIN',1,false,'Comments','COMPLETED',2000,160),node(3,'SIDE',1,true,'Redis','COMPLETED',1000,100,-100),node(4,'SIDE',2,true,'OAuth','NOT_STARTED',1000,100,100),node(5,'SIDE',3,true,'Access Token','NOT_STARTED',1000,240,200)]});
test('required branching replaces parent task; optionality inherited',()=>{
 const g=sample();graphValid(g);recompute(g);
 assert.equal(g.milestones[0].status,'COMPLETED');assert.equal(actual(g,1),false);
 assert.deepEqual(metrics(g),{status:'COMPLETED',coreProgress:100,optionalProgress:0,overallProgress:66.67,totalTasks:3,completedTasks:2,coreTasks:2,completedCoreTasks:2,optionalTasks:1,completedOptionalTasks:0});
 assert.equal(roadMetrics(g,'SIDE',2).isCompleted,false);
 patchMilestone(g,5,{status:'COMPLETED'});recompute(g);
 assert.equal(g.milestones[3].status,'COMPLETED');assert.equal(metrics(g).overallProgress,100);
});
test('adding an incomplete required road reopens existing parent',()=>{
 const g=sample();recompute(g);const before=structuredClone(g);
 addSide(g,1,{name:'Cookies',requirementType:'REQUIRED',x:250,y:-150});
 graphValid(g);recompute(g,before);assert.equal(g.milestones[0].status,'IN_PROGRESS');assert.equal(metrics(g).coreProgress,66.67);
 assert.throws(()=>patchMilestone(g,1,{status:'COMPLETED'}),{code:'AUTOMATIC_COMPLETION_REQUIRED'});
});
test('removing final required road transforms parent into manual leaf',()=>{
 const g=sample();recompute(g);const before=structuredClone(g);removeSide(g,1);graphValid(g);recompute(g,before);assert.equal(actual(g,1),true);assert.equal(g.milestones[0].status,'IN_PROGRESS');
});
test('reparent preserves descendants and rejects ownership cycle',()=>{
 const g=sample();assert.throws(()=>reparent(g,2,{originMilestoneId:5,offsetX:0,offsetY:0}),{code:'CIRCULAR_ROAD_OWNERSHIP'});
 reparent(g,2,{originMilestoneId:2,offsetX:10,offsetY:20});graphValid(g);assert.equal(g.sideRoads[1].originMilestoneId,2);assert.equal(g.milestones[4].x,250);
});
test('smart delete moves selected branch, cascades the other, detaches destinations',()=>{
 const g=sample();smartDelete(g,1,{branches:[{sideRoadId:1,action:'REATTACH',newOriginMilestoneId:2},{sideRoadId:2,action:'DELETE'}]});
 graphValid(g);assert.deepEqual(g.sideRoads.map(r=>r.id),[1]);assert.deepEqual(g.milestones.map(m=>m.id),[2,3]);assert.equal(g.sideRoads[0].originMilestoneId,2);
});
test('inserting in a full gap rebalances and keeps main road straight',()=>{
 const g=sample();g.milestones[1].position=1001;
 const id=addMilestone(g,{roadId:1,roadType:'MAIN',name:'Inserted',x:80,y:150,afterMilestoneId:1});graphValid(g);
 assert.deepEqual(g.milestones.filter(m=>m.roadType==='MAIN').sort((a,b)=>a.position-b.position).map(m=>m.id),[1,id,2]);
 assert.equal(g.milestones.find(m=>m.id===id).y,0);
});
test('resource validation, default title, ordering and hash',()=>{
 const g=sample(),one=addResource(g,2,{url:' https://github.com/example '});
 const two=addResource(g,2,{url:'https://example.com/article',title:' Article '});
 assert.equal(g.milestones[1].resources[0].title,'github.com');assert.throws(()=>addResource(g,2,{url:'https://github.com/example'}),{code:'DUPLICATE_RESOURCE_URL'});assert.throws(()=>validURL('javascript:alert(1)'),{code:'INVALID_RESOURCE_URL'});
 const before=stateHash(g);reorderResources(g,2,{resourceIds:[two,one]});assert.notEqual(stateHash(g),before);graphValid(g);const reordered=structuredClone(g);reordered.milestones.reverse();assert.equal(stateHash(g),stateHash(reordered));
});
test('snapshot strictness and stable hash',()=>{
 const g=sample();graphValid(g);const snapshot=canonical(g);assert.ok(restoreSchema.safeParse({expectedStateHash:stateHash(g),snapshot}).success);assert.equal(restoreSchema.safeParse({expectedStateHash:'bad',snapshot}).success,false);
});
