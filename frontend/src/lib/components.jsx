import React,{useEffect,useRef} from 'react';
import {Link} from 'react-router-dom';
import {Map,Server,Code,Database,Network,Blocks,BookOpen,Brain,Globe,Terminal,Cpu,Layers,GraduationCap,Lightbulb,Rocket,Calculator,Folder,Book,X,CheckCircle2,CircleDot,Circle,PauseCircle} from 'lucide-react';
import {labels,colors,pct} from './api.js';
export const journeyIcons={map:Map,server:Server,code:Code,database:Database,network:Network,blocks:Blocks,'book-open':BookOpen,brain:Brain,globe:Globe,terminal:Terminal,cpu:Cpu,layers:Layers,'graduation-cap':GraduationCap,lightbulb:Lightbulb,rocket:Rocket,calculator:Calculator,folder:Folder,book:Book};
export const identityColors=['#9299A3','#2BA77E','#C5A05D','#638DC4','#A599CF','#CB7777'];
export function JourneyIcon({name,size=26,...rest}){const Icon=journeyIcons[name]||Map;return <Icon size={size} {...rest}/>;}
export function Status({value}){const I={COMPLETED:CheckCircle2,IN_PROGRESS:CircleDot,NOT_STARTED:Circle,ON_HOLD:PauseCircle}[value]||Circle;return <span className="status"><I size={14} color={colors[value]}/>{labels[value]}</span>}
export function Bar({value,color='var(--green)'}){return <div className="bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={value??0}><span style={{width:pct(value??0),background:color}}/></div>}
export function IconButton({icon:Icon,label,children,...props}){return <button type="button" className={'icon-button '+(props.className||'')} {...props} title={label} aria-label={label}>{Icon&&<Icon size={17}/>} {children}</button>}
export function Header({title,children,onBack}){return <header className="header">{onBack?<button className="brand ghost" onClick={onBack}><img src="/favicon.svg" className="masar-brand-icon" alt="" /><span>MASAR.</span></button>:<Link to="/" className="brand"><img src="/favicon.svg" className="masar-brand-icon" alt="" /><span>MASAR.</span></Link>}<span className="header-divider"/><span className="header-title">{title}</span><div className="spacer"/>{children}</header>}
export function Modal({title,onClose,children}){
 const ref=useRef(null);
 useEffect(()=>{const old=document.activeElement;const focus=ref.current?.querySelector('input,select,textarea,button');focus?.focus();const key=e=>{if(e.key==='Escape'){e.stopPropagation();onClose()}if(e.key==='Tab'){const items=[...ref.current.querySelectorAll('button,input,select,textarea,a[href]')].filter(e=>!e.disabled);if(!items.length)return;const first=items[0],last=items.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}};document.addEventListener('keydown',key);return()=>{document.removeEventListener('keydown',key);old?.focus()}},[onClose]);
 return <div className="overlay" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}><section ref={ref} className="dialog" role="dialog" aria-modal="true" aria-label={title}><div className="row"><h2>{title}</h2><span className="spacer"/><IconButton icon={X} label="Close" onClick={onClose}/></div>{children}</section></div>;
}
export function ErrorBox({error,retry}){if(!error)return null;return <div className="error-box" role="alert"><span>{error.message||error}</span>{retry&&<button onClick={retry}>Retry</button>}{error.details?.map((d,i)=><small key={i}>{d.field}: {d.message}</small>)}</div>}
export function Loading(){return <div className="loading" role="status">Loading…</div>}
