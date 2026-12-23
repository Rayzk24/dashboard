import type { Client, Project, Purchase, WorkSession } from "../types/domain";
import { compareSessionsNewestFirst } from "./finance";
import { dateLabel, minutesLabel } from "./format";
export type Timer = { status:"running"|"paused"|"stopped"; accumulated_ms:number; running_since:string|null };
export type TimerAction = "start"|"pause"|"resume"|"stop";
export function elapsed(timer: Timer|null, now: number) {
 if (!timer) return 0;
 const start=timer.running_since ? Date.parse(timer.running_since) : now;
 return Math.min(315360000000, timer.accumulated_ms+(timer.status==="running" && Number.isFinite(start) ? Math.max(0, now-start):0));
}
export function transition(timer: Timer|null, action: TimerAction, now: number): Timer|null {
 if (action==="start" && (!timer || timer.status==="stopped")) return { status:"running", accumulated_ms:0, running_since:new Date(now).toISOString() };
 if (!timer) return null;
 if (action==="pause" && timer.status==="running") return { status:"paused", accumulated_ms:elapsed(timer,now), running_since:null };
 if (action==="resume" && timer.status==="paused") return { ...timer, status:"running", running_since:new Date(now).toISOString() };
 if (action==="stop" && timer.status!=="stopped") return { status:"stopped", accumulated_ms:elapsed(timer,now), running_since:null };
 return null;
}
export function durationParts(ms:number) {
 const s=Math.floor(ms/1000); return [Math.floor(s/3600),Math.floor(s/60)%60,s%60];
}
export function parseBudget(input:string) {
 const n=input.trim().replace(",",".");
 if (!n) return null;
 if (!/^\d{1,6}(\.\d{1,2})?$/.test(n)) throw new Error("Entre un montant positif avec deux décimales au maximum.");
 return Math.round(Number(n)*100);
}
export function plannedImpact(purchases:Purchase[], spendable:number|null) {
 const planned=purchases.filter(p=>p.status==="planned");
 const cost=planned.reduce((sum,p)=>sum+Math.round(Math.max(0,Number(p.estimated_price)||0)*100),0);
 return {cost, missing:planned.filter(p=>p.estimated_price===null).length, remaining:spendable===null ? null : spendable-cost};
}
export function projectLink(input:string, github=false):string|null {
 const clean=input.trim(); if(!clean)return null;
 try{
  const url=new URL(clean);
  if(!["https:","http:"].includes(url.protocol)||url.username||url.password||url.href.length>400||
   (github&&(url.hostname!=="github.com"||url.protocol!=="https:"||url.port||url.pathname==="/"))) throw new Error();
  return url.href;
 }catch{throw new Error(github?"Entre un lien https://github.com/ valide.":"Entre un lien de site commençant par https:// ou http://.");}
}
export function shiftMonth(month:string, delta:number) {
 const [year,m]=month.split("-").map(Number); return new Date(Date.UTC(year,m-1+delta,1,12)).toISOString().slice(0,7);
}
export function monthTitle(month:string){return new Intl.DateTimeFormat("fr-FR",{month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(month+"-01T12:00:00Z"));}
export function summarizeMonth(month:string,sessions:WorkSession[],clients:Client[],projects:Project[]) {
 const finished=sessions.filter(s=>!s.is_running);
 const current=finished.filter(s=>s.session_date.startsWith(month+"-")).sort(compareSessionsNewestFirst);
 const prior=finished.filter(s=>s.session_date.startsWith(shiftMonth(month,-1)+"-"));
 const length=(s:WorkSession)=>Math.max(0,Number(s.duration_minutes)||0);
 const total=(rows:WorkSession[])=>rows.reduce((sum,s)=>sum+length(s),0);
 const groups=new Map<string,{key:string;client:string;label:string;minutes:number;sessions:WorkSession[]}>();
 for(const s of current){
  const key=s.client_id+"/"+(s.project_id??"");
  const group=groups.get(key)??{key,client:clients.find(c=>c.id===s.client_id)?.name??"Client sans nom",label:s.project_id?projects.find(p=>p.id===s.project_id)?.name??"Mission indisponible":"Sans mission",minutes:0,sessions:[]};
  group.minutes+=length(s); group.sessions.push(s); groups.set(key,group);
 }
 return {count:current.length,minutes:total(current),priorCount:prior.length,priorMinutes:total(prior),groups:[...groups.values()].sort((a,b)=>b.minutes-a.minutes||a.label.localeCompare(b.label,"fr"))};
}
export function monthlyCopy(month:string,r:ReturnType<typeof summarizeMonth>){
 const count=(n:number)=>n+(n===1?" session":" sessions");
 return ["Bilan freelance · "+monthTitle(month),count(r.count)+" · "+minutesLabel(r.minutes),"Mois précédent : "+count(r.priorCount)+" · "+minutesLabel(r.priorMinutes),...r.groups.flatMap(g=>["",g.client+" · "+g.label+" ("+minutesLabel(g.minutes)+")",...g.sessions.map(s=>"• "+dateLabel(s.session_date)+" : "+s.title+(s.public_description?.trim()&&s.public_description.trim()!==s.title.trim()?" — "+s.public_description.trim():""))])].join("\n");
}
