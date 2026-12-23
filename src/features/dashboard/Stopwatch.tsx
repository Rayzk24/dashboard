import { useEffect,useState } from "react";
import { ClipboardCopy,Pause,Play,Square,Timer } from "lucide-react";
import { useAppData } from "../../app/AppDataProvider";
import { SessionForm } from "../../components/ui/Forms";
import { Modal } from "../../components/ui/Modal";
import { useCockpitResource } from "../../hooks/useCockpitResource";
import { durationParts,elapsed,transition,type TimerAction } from "../../lib/cockpit";
import { loadTimer,saveTimer } from "../../services/cockpit";
export function Stopwatch(){
 const {userId,clients}=useAppData();const r=useCockpitResource(userId,loadTimer,12000);const timer=r.value;
 const [now,setNow]=useState(Date.now);const [notice,setNotice]=useState("");const [error,setError]=useState("");
 const [dialog,setDialog]=useState<"guard"|"entry"|"reset"|null>(null);
 useEffect(()=>{if(timer?.status!=="running")return;const id=window.setInterval(()=>setNow(Date.now()),250);return()=>window.clearInterval(id);},[timer?.status]);
 const milliseconds=elapsed(timer??null,now);
 const [h,m,s]=durationParts(milliseconds);
 const clock=[h,m,s].map(x=>String(x).padStart(2,"0")).join(":");
 const phrase=[h?h+" h":"",m?m+" min":"",s||(!h&&!m)?s+" s":""].filter(Boolean).join(" ");
 const status=timer?.status==="running"?"En cours":timer?.status==="paused"?"En pause":timer?.status==="stopped"?"Terminé":"Mesure ton temps sans créer de session.";
 async function act(action:TimerAction){if(timer===undefined||r.pending)return;
  const at=Date.now();const next=transition(timer,action,at);if(!next)return;
  setNow(at);setNotice("");setError("");
  try {const saved=await r.mutate(()=>saveTimer(userId,timer,next),(_,v)=>v);
   if(saved){setDialog(null);if(action==="stop")setNotice("Chrono arrêté. Aucune session n’a été créée.");}
  } catch(e){setError(e instanceof Error?e.message:"Le chrono n’a pas été synchronisé.");}
 }
 async function copy(){try{await navigator.clipboard.writeText(phrase);setNotice("Durée copiée.");}catch{setNotice("Durée à copier : "+phrase);}}
 return <section className="slab stopwatch-panel" aria-label="Chrono indépendant">
  <div className="stopwatch-summary"><span className="cockpit-icon"><Timer size={19}/></span><div><h2>Chrono</h2><p>{status}</p></div>{timer&&<span className={"stopwatch-time "+timer.status} aria-label="Temps mesuré">{clock}</span>}</div>
  <div className="stopwatch-actions">{timer===undefined?!r.error&&<span role="status">Chargement…</span>:!timer?
   <button className="button subtle" disabled={r.pending} onClick={()=>void act("start")}><Play size={16}/> Démarrer</button>:
   timer.status==="stopped"?<><button className="button primary" onClick={()=>void copy()}><ClipboardCopy size={16}/> Copier la durée</button><button className="button subtle" disabled={r.pending} onClick={()=>setDialog("reset")}>Nouveau</button>{milliseconds>=1000&&clients.some(c=>c.status!=="archived")&&<button className="text-link" onClick={()=>setDialog("guard")}>Saisie manuelle</button>}</>:
   <>{timer.status==="running"?<button className="button subtle" disabled={r.pending} onClick={()=>void act("pause")}><Pause size={15}/> Pause</button>:<button className="button primary" disabled={r.pending} onClick={()=>void act("resume")}><Play size={15}/> Reprendre</button>}<button className="button subtle" disabled={r.pending} onClick={()=>void act("stop")}><Square size={15}/> Arrêter</button></>}
  </div>
  {notice&&<p className="cockpit-muted" role="status">{notice}</p>}
  {(error||r.error)&&<p role="alert" className="cockpit-notice">{error||r.error} <button className="text-link" onClick={()=>{setError("");void r.refresh();}}>Réessayer</button></p>}
  {dialog==="reset"&&<Modal title="Démarrer un nouveau chrono" onClose={()=>setDialog(null)}><div className="cockpit-form"><p>La dernière durée sera remplacée. Copie-la d’abord si tu veux la garder.</p>{error&&<p role="alert">{error}</p>}<button className="button primary" disabled={r.pending} onClick={()=>void act("start")}>Démarrer un nouveau chrono</button></div></Modal>}
  {dialog==="guard"&&<Modal title="Créer une session manuellement ?" onClose={()=>setDialog(null)}><div className="cockpit-form"><p>Si Codex a déjà ajouté cette session, ne la saisis pas ici. Le chrono seul n’ajoute rien au Dashboard.</p><button className="button primary" onClick={()=>setDialog("entry")}>Codex ne l’a pas enregistrée</button></div></Modal>}
  {dialog==="entry"&&<Modal title="Ajouter une session" onClose={()=>setDialog(null)}><SessionForm checkDuplicate initialDurationMinutes={Math.max(1,Math.round(milliseconds/60000))} onDone={()=>setDialog(null)}/></Modal>}
 </section>;
}
