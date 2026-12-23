import { useState,type FormEvent } from "react";
import { ArrowUpRight,Check,ChevronLeft,FolderKanban,Pencil,Plus } from "lucide-react";
import { useAppData } from "../../app/AppDataProvider";
import { Empty,Modal } from "../../components/ui/Modal";
import { useCockpitResource } from "../../hooks/useCockpitResource";
import { projectLink } from "../../lib/cockpit";
import { dateLabel } from "../../lib/format";
import { logicalDayKey } from "../../lib/habits";
import { loadProjects,saveProject,type PersonalProject,type ProjectInput,type Status } from "../../services/cockpit";
const labels:Record<Status,string>={active:"En cours",paused:"En pause",done:"Terminé",archived:"Archivé"};
const ranks={active:0,paused:1,done:2,archived:3};
const errorText=(e:unknown)=>e instanceof Error?e.message:"Enregistrement impossible.";
export function PersonalProjectsPage(){
 const {userId,settings}=useAppData();const r=useCockpitResource(userId,loadProjects);
 const [selected,setSelected]=useState("");const [editing,setEditing]=useState<PersonalProject|"new"|null>(null);
 const [archived,setArchived]=useState(false);const [error,setError]=useState("");
 const projects=r.value??[];const project=projects.find(p=>p.id===selected);
 const today=logicalDayKey(new Date(),Number(settings?.day_rollover_hour??5));
 const rows=projects.filter(p=>archived||p.status!=="archived").sort((a,b)=>ranks[a.status]-ranks[b.status]||b.updated_at.localeCompare(a.updated_at));
 const save=(p:PersonalProject|null,fields:Partial<ProjectInput>)=>r.mutate(()=>saveProject(userId,p,fields),(before,row)=>[row,...(before??[]).filter(item=>item.id!==row.id)]);
 async function patch(fields:Partial<ProjectInput>){if(!project)return false;setError("");try{return !!await save(project,fields);}catch(e){setError(errorText(e));return false;}}
 return <section className="page cockpit-workspace">
  <header className="page-intro cockpit-intro"><div><p className="eyebrow">Espace personnel</p><h1>Projets<span>.</span></h1></div><button className="button primary" disabled={!r.value||r.pending} onClick={()=>setEditing("new")}><Plus size={16}/> Nouveau projet</button></header>
  {r.error&&<p role="alert" className="cockpit-notice">{r.error} <button className="text-link" onClick={()=>void r.refresh()}>Réessayer</button></p>}
  {!r.value&&!r.error&&<p role="status" className="panel cockpit-panel">Chargement des projets…</p>}
  {project?<><button className="button subtle" onClick={()=>{setSelected("");setError("");}}><ChevronLeft size={16}/> Tous les projets</button>
    <ProjectDetail key={project.id} p={project} today={today} pending={r.pending} error={error} patch={patch} edit={()=>setEditing(project)}/></>:r.value&&<>
    {projects.some(p=>p.status==="archived")&&<button className="button subtle" aria-pressed={archived} onClick={()=>setArchived(v=>!v)}>{archived?"Masquer les archives":"Afficher les archives"}</button>}
    {rows.length?<div className="project-grid">{rows.map(p=>{const next=p.next_items.find(item=>!item.done);const last=[...p.milestones].sort((a,b)=>b.date.localeCompare(a.date))[0];
      return <button type="button" className="project-tile" key={p.id} onClick={()=>{setSelected(p.id);setError("");}}><span className="project-tile-head"><span className="cockpit-icon"><FolderKanban size={18}/></span><span className={"cockpit-pill "+p.status}>{labels[p.status]}</span></span><strong>{p.title}</strong>{p.description&&<span className="project-description">{p.description}</span>}{next?<small><b>À suivre</b> {next.title}</small>:last&&<small><b>Dernière avancée</b> {last.title}</small>}</button>;
    })}</div>:<section className="panel cockpit-panel"><Empty>Aucun projet ici. Ajoute-en un pour garder ses liens, ses étapes et ses avancées.</Empty></section>}
   </>}
  {editing&&<Modal title={editing==="new"?"Nouveau projet personnel":"Modifier le projet"} onClose={()=>{if(!r.pending)setEditing(null);}}><ProjectEditor p={editing==="new"?null:editing} pending={r.pending} save={async(p,v)=>{const saved=await save(p,v);if(saved){setSelected(saved.id);setEditing(null);setError("");}}}/></Modal>}
 </section>;
}
function ProjectEditor({p,pending,save}:{p:PersonalProject|null;pending:boolean;save:(p:PersonalProject|null,v:Partial<ProjectInput>)=>Promise<void>}){
 const [error,setError]=useState("");
 async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();const fd=new FormData(e.currentTarget);const get=(k:string)=>String(fd.get(k)??"").trim();setError("");
  try{const title=get("title");if(!title)throw new Error("Donne un nom au projet.");await save(p,{title,description:get("description"),status:get("status") as Status,github_url:projectLink(get("github"),true),live_url:projectLink(get("site"))});}catch(reason){setError(errorText(reason));}}
 return <form className="cockpit-form" onSubmit={submit}>
  <label className="field"><span>Nom du projet</span><input name="title" required maxLength={90} defaultValue={p?.title}/></label>
  <label className="field"><span>Description (facultative)</span><textarea name="description" rows={3} maxLength={1000} defaultValue={p?.description}/></label>
  <label className="field"><span>Statut</span><select name="status" defaultValue={p?.status??"active"}>{Object.entries(labels).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
  <label className="field"><span>GitHub (facultatif)</span><input name="github" type="url" maxLength={400} placeholder="https://github.com/…" defaultValue={p?.github_url??""}/></label>
  <label className="field"><span>Site ou démo (facultatif)</span><input name="site" type="url" maxLength={400} placeholder="https://…" defaultValue={p?.live_url??""}/></label>
  {error&&<p className="cockpit-notice" role="alert">{error}</p>}<button className="button primary" disabled={pending}>{pending?"Enregistrement…":"Enregistrer"}</button>
 </form>;
}
function ProjectDetail({p,today,pending,error,patch,edit}:{p:PersonalProject;today:string;pending:boolean;error:string;patch:(v:Partial<ProjectInput>)=>Promise<boolean>;edit:()=>void}){
 const [step,setStep]=useState("");const [win,setWin]=useState("");const [date,setDate]=useState(today);
 const safe=(input:string|null,github=false)=>{try{return projectLink(input??"",github);}catch{return null;}};
 const gh=safe(p.github_url,true),site=safe(p.live_url);
 const closed=p.status==="archived";const disabled=closed||pending;
 async function addStep(e:FormEvent<HTMLFormElement>){e.preventDefault();if(!disabled&&step.trim()&&p.next_items.length<30&&await patch({next_items:[...p.next_items,{id:crypto.randomUUID(),title:step.trim(),done:false}]}))setStep("");}
 async function addWin(e:FormEvent<HTMLFormElement>){e.preventDefault();if(!disabled&&win.trim()&&date&&date<=today&&p.milestones.length<100&&await patch({milestones:[...p.milestones,{id:crypto.randomUUID(),title:win.trim(),date}]}))setWin("");}
 return <>
  <section className="panel cockpit-panel"><header className="cockpit-inline"><div><span className={"cockpit-pill "+p.status}>{labels[p.status]}</span><h2>{p.title}</h2></div><button className="button subtle" onClick={edit} disabled={pending}><Pencil size={15}/> Modifier</button></header>
   {p.description&&<p className="project-detail-description">{p.description}</p>}
   {(gh||site)&&<div className="cockpit-inline cockpit-links">{gh&&<a className="button subtle" href={gh} target="_blank" rel="noopener noreferrer">GitHub <ArrowUpRight size={14}/></a>}{site&&<a className="button subtle" href={site} target="_blank" rel="noopener noreferrer">Site / démo <ArrowUpRight size={14}/></a>}</div>}
   {error&&<p className="cockpit-notice" role="alert">{error}</p>}
  </section>
  <div className="cockpit-grid"><section className="panel cockpit-panel">
   <div className="cockpit-inline"><h2>Prochaines étapes</h2><small>{p.next_items.filter(x=>x.done).length}/{p.next_items.length}</small></div>
   {p.next_items.length?<ul className="project-steps">{p.next_items.map(x=><li key={x.id}><button className="project-step" aria-pressed={x.done} disabled={disabled} onClick={()=>void patch({next_items:p.next_items.map(y=>y.id===x.id?{...y,done:!y.done}:y)})}><span className="project-check">{x.done&&<Check size={14}/>}</span>{x.title}</button></li>)}</ul>:<p>Aucune prochaine étape.</p>}
   {!closed&&(p.next_items.length<30?<form className="cockpit-quick-add" onSubmit={addStep}><label className="field"><span>Nouvelle étape</span><input maxLength={180} value={step} onChange={e=>setStep(e.target.value)}/></label><button className="button subtle" disabled={pending||!step.trim()}>Ajouter</button></form>:<small>Limite de 30 étapes atteinte.</small>)}
  </section><section className="panel cockpit-panel"><h2>Avancées</h2>
   {p.milestones.length?<ol className="project-timeline">{[...p.milestones].sort((a,b)=>b.date.localeCompare(a.date)).map(x=><li key={x.id}><time dateTime={x.date}>{dateLabel(x.date)}</time><span>{x.title}</span></li>)}</ol>:<p>Aucune avancée enregistrée.</p>}
   {!closed&&(p.milestones.length<100?<form className="cockpit-quick-add" onSubmit={addWin}><label className="field"><span>Avancée accomplie</span><input maxLength={220} value={win} onChange={e=>setWin(e.target.value)}/></label><label className="field"><span>Date</span><input type="date" required max={today} value={date} onChange={e=>setDate(e.target.value)}/></label><button className="button subtle" disabled={pending||!win.trim()||!date||date>today}>Ajouter</button></form>:<small>Limite de 100 avancées atteinte.</small>)}
  </section></div>
 </>;
}
