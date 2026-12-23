import { useMemo,useState } from "react";
import { CalendarRange,ChevronLeft,ChevronRight,ClipboardCopy } from "lucide-react";
import { Link } from "react-router-dom";
import { useAppData } from "../../app/AppDataProvider";
import { Empty } from "../../components/ui/Modal";
import { monthlyCopy,monthTitle,shiftMonth,summarizeMonth } from "../../lib/cockpit";
import { dateLabel,minutesLabel } from "../../lib/format";
import { logicalDayKey } from "../../lib/habits";
const signed=(n:number)=>n===0?"Stable":(n>0?"+":"−")+minutesLabel(Math.abs(n));
const countLabel=(n:number)=>n+(n===1?" session":" sessions");
export function MonthlyReview(){
 const {sessions,clients,projects,settings,loading,error}=useAppData();
 const latest=logicalDayKey(new Date(),Number(settings?.day_rollover_hour??5)).slice(0,7);
 const [picked,setPicked]=useState<string|null>(null);const month=picked??latest;
 const [notice,setNotice]=useState("");const [manual,setManual]=useState(false);
 const summary=useMemo(()=>summarizeMonth(month,sessions,clients,projects),[month,sessions,clients,projects]);const recap=monthlyCopy(month,summary);
 function change(value:string){if(/^\d{4}-(0[1-9]|1[0-2])$/.test(value)&&value<=latest&&value>="2000-01"){setPicked(value===latest?null:value);setNotice("");setManual(false);}}
 async function copy(){try{await navigator.clipboard.writeText(recap);setNotice("Bilan copié.");setManual(false);}catch{setManual(true);setNotice("Copie le bilan depuis le champ ci-dessous.");}}
 return <section className="page cockpit-workspace">
  <header className="page-intro cockpit-intro"><div><p className="eyebrow">Freelance</p><h1>Bilan mensuel<span>.</span></h1></div><Link className="button subtle" to="/freelance">Ouvrir Freelance</Link></header>
  <section className="panel cockpit-panel">
   <header className="cockpit-inline"><h2 className="month-review-title"><CalendarRange size={19}/>{monthTitle(month)}</h2>
    <div className="month-controls"><button className="icon-button" aria-label="Mois précédent" onClick={()=>change(shiftMonth(month,-1))} disabled={month==="2000-01"}><ChevronLeft size={17}/></button><input type="month" min="2000-01" max={latest} value={month} onChange={e=>change(e.target.value)} aria-label="Choisir le mois"/><button className="icon-button" aria-label="Mois suivant" disabled={month>=latest} onClick={()=>change(shiftMonth(month,1))}><ChevronRight size={17}/></button></div>
   </header>
   {loading&&!sessions.length?<p role="status">Chargement des sessions…</p>:error&&!sessions.length?<p>Aucune donnée vérifiée pour le moment.</p>:<>
    <dl className="cockpit-metrics"><div><dt>Ce mois</dt><dd>{minutesLabel(summary.minutes)}</dd><small>{countLabel(summary.count)}</small></div><div><dt>Mois précédent</dt><dd>{minutesLabel(summary.priorMinutes)}</dd><small>{countLabel(summary.priorCount)}</small></div><div><dt>Écart de temps</dt><dd>{summary.priorCount?signed(summary.minutes-summary.priorMinutes):"—"}</dd><small>{summary.priorCount?"Par rapport au mois précédent":"Pas de session le mois précédent"}</small></div></dl>
    <p className="cockpit-muted">Le bilan reprend les titres et descriptions publiques réellement enregistrés. Les sessions en cours ne comptent pas.</p>
    {!!summary.count&&<button className="button subtle" onClick={()=>void copy()}><ClipboardCopy size={16}/> Copier le bilan</button>}
    {notice&&<p className="cockpit-muted" role="status">{notice}</p>}
    {manual&&<textarea className="recap-copy" aria-label="Bilan à copier" readOnly value={recap} rows={8} onFocus={e=>e.currentTarget.select()}/>}
   </>}
  </section>
  {summary.groups.length>0?<section className="panel cockpit-panel"><h2>Travail réalisé</h2><div className="review-groups">{summary.groups.map((g,index)=><ReviewGroup key={month+g.key} g={g} first={index===0}/>)}</div></section>:!loading&&!error&&<section className="panel cockpit-panel"><Empty>Aucune session enregistrée ce mois-ci.</Empty></section>}
 </section>;
}
function ReviewGroup({g,first}:{g:ReturnType<typeof summarizeMonth>["groups"][number];first:boolean}){
 const [open,setOpen]=useState(first);
 return <div className="review-group"><button className="review-summary" aria-expanded={open} onClick={()=>setOpen(v=>!v)}><span><strong>{g.client}</strong><small>{g.label}</small></span><b>{minutesLabel(g.minutes)}</b><ChevronRight size={16}/></button>
 {open&&<ul className="review-sessions">{g.sessions.map(s=><li key={s.id}><time dateTime={s.session_date}>{dateLabel(s.session_date)}</time><div><strong>{s.title}</strong>{s.public_description?.trim()&&s.public_description.trim()!==s.title.trim()&&<p>{s.public_description.trim()}</p>}</div></li>)}</ul>}</div>;
}
