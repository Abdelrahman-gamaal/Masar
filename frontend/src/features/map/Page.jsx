import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {useNavigate,useParams,useBlocker} from 'react-router-dom';
import {ReactFlow,ReactFlowProvider,Background,MiniMap,applyNodeChanges,useReactFlow,useUpdateNodeInternals} from '@xyflow/react';
import {Plus,GitBranch,Search,Focus,Undo2,Redo2,Maximize,Minus,Map as MapIcon,ChevronDown,SlidersHorizontal,MousePointer2,Pencil,Hand} from 'lucide-react';
import {Header,Bar,IconButton,ErrorBox,Loading} from '../../lib/components.jsx';
import {pct,labels} from '../../lib/api.js';
import {useMap,displayed} from './store.js';
import {nodeTypes,edgeTypes,buildGraph,roadNodes,branchNodes} from './graph.jsx';
import {Quick,Details} from './Details.jsx';
import MapDialog from './Dialogs.jsx';
const ignore=()=>{};
function Workspace(){
 const {id}=useParams(),navigate=useNavigate(),rf=useReactFlow(),s=useMap();
 const [panel,setPanel]=useState(false),[tab,setTab]=useState('notes'),[dialog,setDialog]=useState(null),[mini,setMini]=useState(false),[zoom,setZoom]=useState(100),[panMode,setPanMode]=useState(false),[nodes,setNodes]=useState([]);
 // Preserve dimensions measured by React Flow when syncing persistent graph data.
 const syncNodes=useCallback(next=>setNodes(previous=>{
  const measurements=new Map(previous.map(n=>[n.id,n.measured]));
  return next.map(n=>{
   const measured=measurements.get(n.id);
   return measured?{...n,measured}:n;
  });
 }),[]);
 const updateNodeInternals=useUpdateNodeInternals();
 const fitOnce=useRef(null);
 const map=useMemo(()=>displayed(s.confirmed,s.drafts,s.resourceOrder),[s.confirmed,s.drafts,s.resourceOrder]);
 const m=map?.milestones.find(n=>n.id===s.selected);
 const graph=useMemo(()=>map?buildGraph(map,s.selected,s.collapsed,s.filter,s.focus,s.toggle):{nodes:[],edges:[],hidden:new Set()},[map,s.selected,s.collapsed,s.filter,s.focus,s.toggle]);
 useEffect(()=>{s.open(Number(id));setPanel(false);fitOnce.current=null},[id]);
 useEffect(()=>{syncNodes(graph.nodes);if(map&&fitOnce.current!==id&&graph.nodes.length){fitOnce.current=id;setTimeout(()=>rf.fitView({padding:.3,maxZoom:1.15,duration:200}),80)}if(m&&graph.hidden.has(m.id)){s.select(null);setPanel(false)}},[graph]);
 useEffect(()=>{
  const frame=requestAnimationFrame(()=>{
   updateNodeInternals(graph.nodes.filter(n=>n.type==='milestone').map(n=>n.id));
  });
  return()=>cancelAnimationFrame(frame);
 },[graph,updateNodeInternals]);
 const pending=Object.keys(s.drafts).length>0||!!s.resourceOrder;
 const blocker=useBlocker(({currentLocation,nextLocation})=>(pending||s.busy>0)&&currentLocation.pathname!==nextLocation.pathname);
 useEffect(()=>{if(blocker.state==='blocked'){if(window.confirm('Changes are not confirmed yet. Leave this workspace anyway?'))blocker.proceed();else blocker.reset()}},[blocker]);
 useEffect(()=>{const f=e=>{if(pending||s.busy){e.preventDefault();e.returnValue=''}};window.addEventListener('beforeunload',f);return()=>window.removeEventListener('beforeunload',f)},[pending,s.busy]);
 const openDialog=useCallback((type,extra)=>setDialog({type,extra}),[]),close=useCallback(()=>setDialog(null),[]);
 const select=id=>{if(pending)s.flush().catch(ignore);s.select(id);setPanel(false)};
 const choose=id=>{const target=map.milestones.find(n=>n.id===id);if(target){for(const r of map.sideRoads)if(s.collapsed[r.id]&&branchNodes(map,r.id).has(id))s.toggle(r.id);select(id);rf.setCenter(target.x,target.y,{zoom:rf.getZoom(),duration:200})}};
 const goBack=async()=>{if(s.busy)return;try{if(pending)await s.flush();navigate('/')}catch{}};
 useEffect(()=>{const key=e=>{if(e.target instanceof HTMLElement&&(e.target.matches('input,textarea,select')||e.target.isContentEditable))return;if(dialog)return;if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();s.history(e.shiftKey).catch(ignore)}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='f'){e.preventDefault();openDialog('search')}if(e.shiftKey&&e.code==='Digit1'){e.preventDefault();rf.fitView({padding:.25,maxZoom:1.15,duration:200})}if(e.key==='Escape'){setPanel(false);s.select(null)}};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)},[dialog,s.history,rf,openDialog]);
 useEffect(()=>{if(s.selected&&!m&&map){s.select(null);setPanel(false)}},[map,s.selected,m]);
 const changed=changes=>setNodes(old=>applyNodeChanges(changes.map(c=>{if(c.type==='position'&&c.position){const n=old.find(n=>n.id===c.id);if(n?.data?.m?.roadType==='MAIN')return {...c,position:{...c.position,y:n.data.m.y-12}}}return c}),old));
 async function dragEnd(event,node){
  const n=node.data.m;if(!n||blocked){syncNodes(graph.nodes);return;}
  const x=node.position.x+65,y=n.roadType==='MAIN'?n.y:node.position.y+12,dx=x-n.x,dy=y-n.y;
  if(n.isRoot){
   const own=branchNodes(map,n.roadId);
   const candidate=map.milestones.filter(t=>!own.has(t.id)&&!graph.hidden.has(t.id)).sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0];
   const road=map.sideRoads.find(r=>r.id===n.roadId);
   try{await s.mutate('/side-roads/'+n.roadId+'/reparent','POST',{originMilestoneId:candidate&&Math.hypot(candidate.x-x,candidate.y-y)<55?candidate.id:road.originMilestoneId,offsetX:dx,offsetY:dy})}catch{syncNodes(graph.nodes)}return;
  }
  if(event.shiftKey){
   const arr=roadNodes(map,n.roadType,n.roadId).filter(m=>m.id!==n.id&&m.x<=x).sort((a,b)=>a.x-b.x);
   const root=roadNodes(map,n.roadType,n.roadId).find(m=>m.isRoot);
   try{await s.mutate('/milestones/'+n.id+'/reorder','POST',{afterMilestoneId:arr.at(-1)?.id??root?.id??null,x,y})}catch{syncNodes(graph.nodes)}return;
  }
  s.draft(n.id,{x,y});s.flush().catch(ignore);
 }
 if(!map||s.jid!==Number(id))return <><Header title="Map workspace" onBack={()=>navigate('/')}/><main className="page"><ErrorBox error={s.error} retry={()=>s.open(Number(id))}/>{s.loading&&<Loading/>}</main></>;
 const status=s.stale?'Reload needed':s.busy?'Saving…':pending?'Unsaved edits':'Saved';
 const blocked=s.stale||s.busy>0;
 return <div className="workspace"><Header title={map.journey.name} onBack={goBack}><span className="core-label">Core</span><b className="core-green">{pct(map.journey.coreProgress)}</b><div className="header-progress"><Bar value={map.journey.coreProgress}/></div><span className={'save-state '+(pending||s.stale?'warning':'')}>{status}</span></Header>
 <main className="canvas"><ReactFlow nodes={nodes.map(n=>n.draggable?{...n,draggable:!blocked&&!panMode}:n)} edges={graph.edges} nodeTypes={nodeTypes} edgeTypes={edgeTypes} onNodesChange={changed} onNodeClick={(e,n)=>n.id.startsWith('m')&&select(n.data.m.id)} onPaneClick={()=>select(null)} onNodeDragStop={dragEnd} onMoveEnd={(e,v)=>setZoom(Math.round(v.zoom*100))} nodesDraggable={!blocked&&!panMode} nodesConnectable={false} panOnDrag={panMode?[0,1,2]:[1,2]} zoomOnScroll minZoom={.15} maxZoom={3} deleteKeyCode={null} fitView={false} proOptions={{hideAttribution:true}}>
  <Background color="#363b40" gap={20} size={.8}/>{mini&&<MiniMap pannable zoomable nodeColor={n=>n.data.m?'#89939f':'transparent'} maskColor="#151719b0" style={{background:'#1b1e21',border:'1px solid #353b40',bottom:64,right:18}}/>}
 </ReactFlow>
 <div className="map-toolbar"><IconButton icon={MousePointer2} label="Select" className={!panMode?'selected':''} onClick={()=>setPanMode(false)}/><IconButton icon={Hand} label="Pan" className={panMode?'selected':''} onClick={()=>setPanMode(true)}/><span className="tool-sep"/><button className="primary" disabled={blocked} onClick={()=>openDialog('append')}><Plus size={17}/> Milestone</button><IconButton icon={GitBranch} label="Add side road" disabled={!m||blocked} onClick={()=>openDialog('branch')}/><IconButton icon={Search} label="Find milestone" onClick={()=>openDialog('search')}/><IconButton icon={Focus} label="Focus selected milestone" disabled={!m} className={s.focus?'selected':''} onClick={s.toggleFocus}/><select aria-label="Filter milestone status" value={s.filter} onChange={e=>s.setFilter(e.target.value)}><option value="ALL">All</option>{Object.entries(labels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select><IconButton icon={Pencil} label="Rename main road" disabled={blocked} onClick={()=>openDialog('renameMain')}/></div>
 {!map.milestones.length&&<div className="empty-map"><button className="primary" disabled={blocked} onClick={()=>openDialog('append')}><Plus size={20}/> Add first milestone</button></div>}
 {s.error&&<div className="map-error"><ErrorBox error={s.error}/><div className="row"><button onClick={()=>s.reload().catch(ignore)}>Reload map</button>{pending&&<><button onClick={()=>s.flush().catch(ignore)}>Retry edits</button><button onClick={s.discard}>Discard edits</button></>}<button onClick={s.clearError}>Dismiss</button></div></div>}
 {m&&!panel&&<Quick key={m.id} map={map} m={m} openPanel={t=>{setTab(t);setPanel(true)}} openDialog={openDialog}/>}
 {m&&panel&&<Details key={m.id} map={map} m={m} tab={tab} setTab={setTab} close={()=>setPanel(false)} openDialog={openDialog}/>}
 <div className="legend"><span style={{color:'var(--green)'}}>● Completed</span><span>● Not started</span><span style={{color:'var(--gold)'}}>━ Required</span><span style={{color:'var(--blue)'}}>┄ Optional</span></div>
 <div className="map-controls"><button onClick={s.collapseAll}><ChevronDown size={15}/>{Object.values(s.collapsed).some(Boolean)?'Expand':'Collapse'}</button><span className="tool-sep"/><IconButton icon={MapIcon} label="Minimap" onClick={()=>setMini(!mini)} className={mini?'selected':''}/><IconButton icon={Undo2} label="Undo" disabled={!s.past.length||blocked} onClick={()=>s.history(false).catch(ignore)}/><IconButton icon={Redo2} label="Redo" disabled={!s.future.length||blocked} onClick={()=>s.history(true).catch(ignore)}/><IconButton icon={Maximize} label="Fit view" onClick={()=>rf.fitView({padding:.25,maxZoom:1.15,duration:250})}/><span className="tool-sep"/><IconButton icon={Minus} label="Zoom out" onClick={()=>rf.zoomOut({duration:100})}/><small>{zoom}%</small><IconButton icon={Plus} label="Zoom in" onClick={()=>rf.zoomIn({duration:100})}/></div>
 {dialog&&<MapDialog key={dialog.type+String(dialog.extra?.id||'')} type={dialog.type} extra={dialog.extra} map={map} m={m} close={close} choose={choose}/>}</main></div>
}
export default function MapPage(){return <ReactFlowProvider><Workspace/></ReactFlowProvider>}
