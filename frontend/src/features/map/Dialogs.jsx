import React,{useEffect,useState} from 'react';
import {Modal,ErrorBox,IconButton} from '../../lib/components.jsx';
import {useMap} from './store.js';
import {roadNodes,branchNodes} from './graph.jsx';
const split=s=>{const [roadType,id]=s.split(':');return {roadType,roadId:Number(id)}};
const roadOpts=map=>[{id:map.mainRoad.id,type:'MAIN',name:map.mainRoad.name},...map.sideRoads.map(r=>({id:r.id,type:'SIDE',name:map.milestones.find(m=>m.id===r.rootMilestoneId)?.name||'Side road'}))];
const milestoneDialogs=new Set(['insert','branch','move','reparent','roadSettings','delete','resource']);
export default function MapDialog({type,extra,map,m:initialMilestone,close,choose}){
 // Keep the dialog bound to the original milestone, not the changing selection.
 const [targetId]=useState(initialMilestone?.id);
 const m=map.milestones.find(n=>n.id===targetId);
 const mutate=useMap(s=>s.mutate);
 const selectedRoad=m?.roadType==='SIDE'?map.sideRoads.find(r=>r.id===m.roadId):null;
 const roads=roadOpts(map);
 const [name,setName]=useState(type==='renameMain'?map.mainRoad.name:type==='resource'?extra?.title||'':'');
 const [desc,setDesc]=useState(''),[requirement,setRequirement]=useState(type==='branch'?'REQUIRED':selectedRoad?.requirementType||'REQUIRED'),[road,setRoad]=useState(m?m.roadType+':'+m.roadId:'MAIN:'+map.mainRoad.id);
 const [after,setAfter]=useState(type==='insert'?String(m?.id):'append'),[target,setTarget]=useState(''),[destination,setDestination]=useState(selectedRoad?.destinationMilestoneId??''),[url,setUrl]=useState(extra?.url||''),[actions,setActions]=useState({}),[error,setError]=useState(null),[busy,setBusy]=useState(false),[search,setSearch]=useState('');
 // A successful deletion can refresh the map before the awaiting submit handler
 // closes the dialog. Close safely instead of dereferencing a missing milestone.
 const missingTarget=(milestoneDialogs.has(type)&&!m)||
  (['reparent','roadSettings'].includes(type)&&!selectedRoad)||
  (type==='delete'&&m?.isRoot&&!selectedRoad);
 useEffect(()=>{if(missingTarget)close()},[missingTarget,close]);
 if(missingTarget)return null;
 const outgoing=m?map.sideRoads.filter(r=>r.originMilestoneId===m.id):[],subtree=selectedRoad?branchNodes(map,selectedRoad.id):new Set();
 const {roadType,roadId}=split(road),members=roadNodes(map,roadType,roadId).filter(n=>type!=='move'||n.id!==m.id);
 const afterValue=after==='append'?undefined:after===''?null:Number(after);
 const titles={append:'Append milestone',insert:'Insert milestone',branch:'Add side road',move:'Move / reorder milestone',reparent:'Reparent side road',roadSettings:'Road settings',delete:m?.isRoot?'Delete side road?':'Delete milestone?',resource:extra?'Edit resource':'Add resource',renameMain:'Rename main road',search:'Find milestone'};
 async function save(e){e?.preventDefault();setBusy(true);setError(null);
  try{
    if(type==='append'||type==='insert'){
      const prev=afterValue===undefined?members.at(-1):members.find(n=>n.id===afterValue),next=prev?members[members.indexOf(prev)+1]:members[0];
      let x=prev&&next?(prev.x+next.x)/2:prev?prev.x+175:next?next.x-175:100,y=prev?.y??next?.y??0;
      await mutate('/milestones','POST',{name,description:desc||null,roadType,roadId,afterMilestoneId:afterValue,x,y});
    }
    if(type==='branch')await mutate('/milestones/'+m.id+'/side-roads','POST',{name,requirementType:requirement,x:m.x+110,y:m.y+(requirement==='REQUIRED'?-145:145)});
    if(type==='move'){
      const prev=afterValue===undefined?members.at(-1):members.find(n=>n.id===afterValue),next=prev?members[members.indexOf(prev)+1]:members[0];
      await mutate('/milestones/'+m.id+'/move','POST',{roadType,roadId,afterMilestoneId:afterValue===undefined?(prev?.id??null):afterValue,x:prev&&next?(prev.x+next.x)/2:prev?prev.x+175:next?next.x-175:m.x,y:prev?.y??next?.y??m.y});
    }
    if(type==='reparent'){const o=map.milestones.find(n=>n.id===Number(target)),old=map.milestones.find(n=>n.id===selectedRoad.originMilestoneId);await mutate('/side-roads/'+selectedRoad.id+'/reparent','POST',{originMilestoneId:o.id,offsetX:o.x-old.x,offsetY:o.y-old.y})}
    if(type==='roadSettings')await mutate('/side-roads/'+selectedRoad.id,'PATCH',{requirementType:requirement,destinationMilestoneId:destination===''?null:Number(destination)});
    if(type==='renameMain')await mutate('/main-roads/'+map.mainRoad.id,'PATCH',{name});
    if(type==='delete'){
      if(m.isRoot)await mutate('/side-roads/'+selectedRoad.id,'DELETE');
      else if(outgoing.length)await mutate('/milestones/'+m.id+'/smart-delete','POST',{branches:outgoing.map(r=>({sideRoadId:r.id,...(actions[r.id]&&actions[r.id]!=='DELETE'?{action:'REATTACH',newOriginMilestoneId:Number(actions[r.id])}:{action:'DELETE'})}))});
      else await mutate('/milestones/'+m.id,'DELETE');
    }
    if(type==='resource'){
      const trimmed=url.trim();let parsed;try{parsed=new URL(trimmed)}catch{throw Error('Enter a valid HTTP or HTTPS URL.')}
      if(!['http:','https:'].includes(parsed.protocol)||!parsed.hostname)throw Error('Only HTTP and HTTPS URLs are allowed.');
      if(m.resources.some(r=>r.id!==extra?.id&&r.url===trimmed))throw Error('This URL already exists in the milestone.');
      await mutate(extra?'/resources/'+extra.id:'/milestones/'+m.id+'/resources',extra?'PATCH':'POST',{title:name.trim(),url:trimmed});
    }
    close();
  }catch(e){setError(e)}finally{setBusy(false)}
 }
 async function deleteResource(){setBusy(true);try{await mutate('/resources/'+extra.id,'DELETE');close()}catch(e){setError(e)}finally{setBusy(false)}}
 const memberOptions=<><option value="append">Append at end</option>{roadType==='MAIN'&&<option value="">Insert at start</option>}{members.map(n=><option key={n.id} value={n.id}>After {n.name}</option>)}</>;
 return <Modal title={titles[type]} onClose={close}>{type==='search'?<><input autoFocus placeholder="Search milestones" value={search} onChange={e=>setSearch(e.target.value)}/><div className="search-results">{map.milestones.filter(n=>n.name.toLowerCase().includes(search.toLowerCase())).map(n=><button key={n.id} onClick={()=>{choose(n.id);close()}}>{n.name}</button>)}</div></>:<form onSubmit={save}>
 {['append','insert','branch','renameMain','resource'].includes(type)&&<label>{type==='resource'?'Title (optional)':'Name'}<input required={type!=='resource'} value={name} maxLength={type==='resource'?255:150} onChange={e=>setName(e.target.value)}/></label>}
 {['append','insert'].includes(type)&&<label>Description (optional)<textarea value={desc} onChange={e=>setDesc(e.target.value)}/></label>}
 {['append','move','insert'].includes(type)&&<><label>Road<select disabled={type==='insert'} value={road} onChange={e=>{setRoad(e.target.value);setAfter('append')}}>{roads.map(r=><option key={r.type+r.id} value={r.type+':'+r.id}>{r.name}</option>)}</select></label><label>Position<select value={after} disabled={type==='insert'} onChange={e=>setAfter(e.target.value)}>{memberOptions}</select></label></>}
 {['branch','roadSettings'].includes(type)&&<label>Requirement<select value={requirement} onChange={e=>setRequirement(e.target.value)}><option value="REQUIRED">Required — solid amber</option><option value="OPTIONAL">Optional — dashed blue</option></select><small>Required work contributes to the origin’s completion; optional work does not.</small></label>}
 {type==='reparent'&&<label>New origin<select required value={target} onChange={e=>setTarget(e.target.value)}><option value="">Choose milestone</option>{map.milestones.filter(n=>!subtree.has(n.id)).map(n=><option key={n.id} value={n.id}>{n.name}</option>)}</select></label>}
 {type==='roadSettings'&&<label>Visual destination (optional)<select value={destination} onChange={e=>setDestination(e.target.value)}><option value="">Not connected</option>{map.milestones.filter(n=>!subtree.has(n.id)).map(n=><option key={n.id} value={n.id}>{n.name}</option>)}</select><small>This connection does not affect completion.</small></label>}
 {type==='resource'&&<label>URL<input type="url" required maxLength={2048} value={url} onChange={e=>setUrl(e.target.value)}/></label>}
 {type==='delete'&&<><p>Delete <strong>{m.name}</strong>{m.isRoot?' and every owned branch and milestone':''}?</p>{!m.isRoot&&outgoing.map(r=><label key={r.id}>{map.milestones.find(n=>n.id===r.rootMilestoneId)?.name}<select value={actions[r.id]||'DELETE'} onChange={e=>setActions({...actions,[r.id]:e.target.value})}><option value="DELETE">Delete branch and descendants</option>{map.milestones.filter(n=>n.id!==m.id&&!branchNodes(map,r.id).has(n.id)).map(n=><option key={n.id} value={n.id}>Move to {n.name}</option>)}</select></label>)}<small>Map deletions can be undone in this session.</small></>}
 <ErrorBox error={error}/><div className="dialog-actions">{type==='resource'&&extra&&<button type="button" className="danger ghost" onClick={deleteResource}>Remove</button>}<span className="spacer"/><button type="button" onClick={close}>Cancel</button><button disabled={busy} type="submit" className={type==='delete'?'danger':'primary'}>{busy?'Saving…':type==='delete'?'Delete':(['append','insert','branch'].includes(type)?'Create':'Save')}</button></div></form>}</Modal>
}
