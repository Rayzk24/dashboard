import { useState,type FormEvent } from "react";
import { Pencil,Wallet } from "lucide-react";
import { useAppData } from "../../app/AppDataProvider";
import { Modal } from "../../components/ui/Modal";
import { useCockpitResource } from "../../hooks/useCockpitResource";
import { parseBudget,plannedImpact } from "../../lib/cockpit";
import { euro } from "../../lib/format";
import { loadBudget,saveBudget,type Budget } from "../../services/cockpit";
const money=(c:number|null|undefined)=>c==null?"Non renseigné":euro(c/100);
const input=(c:number|null|undefined)=>c==null?"":(c/100).toFixed(2).replace(".",",");
export function BudgetPanel(){
 const {userId,purchases,loading}=useAppData();const r=useCockpitResource(userId,loadBudget);
 const [editor,setEditor]=useState<{base:Budget|null}|null>(null);const [error,setError]=useState("");
 const value=r.value,empty=value?.spendable_cents==null&&value?.savings_cents==null;
 const impact=plannedImpact(purchases,value?.spendable_cents??null);
 async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();if(!editor)return;const fd=new FormData(e.currentTarget);setError("");try{
  const budget={spendable_cents:parseBudget(String(fd.get("spendable")??"")),savings_cents:parseBudget(String(fd.get("savings")??""))};
  if(await r.mutate(()=>saveBudget(userId,editor.base,budget),(_,row)=>row))setEditor(null);
 }catch(e){setError(e instanceof Error?e.message:"Enregistrement impossible.");}}
 return <section className="panel cockpit-panel budget-panel">
  <header className="cockpit-inline"><div><p className="eyebrow">Argent personnel</p><h2><Wallet size={19}/> Budget et tirelire</h2></div>
   <button className="button subtle" disabled={value===undefined||r.pending} onClick={()=>{setError("");setEditor({base:value??null});}}><Pencil size={15}/> {empty?"Renseigner":"Mettre à jour"}</button></header>
  {r.error&&<p role="alert" className="cockpit-notice">{r.error} <button className="text-link" onClick={()=>void r.refresh()}>Réessayer</button></p>}
  {value===undefined?!r.error&&<p role="status">Chargement du budget…</p>:empty?<p>Renseigne ton argent disponible hors tirelire pour voir ce qu’il resterait après tes achats prévus.</p>:<dl className="cockpit-metrics">
   <div><dt>Disponible hors tirelire</dt><dd>{money(value?.spendable_cents)}</dd></div><div><dt>Tirelire séparée</dt><dd>{money(value?.savings_cents)}</dd></div>
   <div><dt>Achats prévus</dt><dd>{loading?"…":money(impact.cost)}</dd></div><div><dt>Reste estimé</dt><dd className={(impact.remaining??0)<0?"cockpit-warning":""}>{loading?"…":money(impact.remaining)}</dd></div>
  </dl>}
  {!empty&&impact.missing>0&&<p>{impact.missing} {impact.missing===1?"achat prévu sans prix n’est pas inclus.":"achats prévus sans prix ne sont pas inclus."}</p>}
  <p className="cockpit-muted">Montants saisis à la main. Aucun règlement ou achat ne les modifie automatiquement.</p>
  {editor&&<Modal title="Mettre à jour mon budget" onClose={()=>{if(!r.pending)setEditor(null);}}><form className="cockpit-form" onSubmit={submit}>
   <p>Deux montants séparés. Laisse vide si tu ne souhaites pas noter un montant.</p>
   <label className="field"><span>Disponible hors tirelire (€)</span><input name="spendable" inputMode="decimal" maxLength={9} defaultValue={input(editor.base?.spendable_cents)}/><small>L’argent que tu peux dépenser, sans compter la tirelire.</small></label>
   <label className="field"><span>Tirelire (€)</span><input name="savings" inputMode="decimal" maxLength={9} defaultValue={input(editor.base?.savings_cents)}/><small>L’argent mis de côté, séparé du disponible.</small></label>
   {error&&<p role="alert" className="cockpit-notice">{error}</p>}<button className="button primary" disabled={r.pending}>{r.pending?"Enregistrement…":"Enregistrer"}</button>
  </form></Modal>}
 </section>;
}
