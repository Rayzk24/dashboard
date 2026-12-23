import { supabase } from "../lib/supabase";
import type { Timer } from "../lib/cockpit";
type Row={user_id:string;revision:number;updated_at:string};
export type Budget=Row & {spendable_cents:number|null;savings_cents:number|null};
export type Stopwatch=Row & Timer;
export type Status="active"|"paused"|"done"|"archived";
export type ProjectInput={title:string;description:string;status:Status;github_url:string|null;live_url:string|null;next_items:{id:string;title:string;done:boolean}[];milestones:{id:string;title:string;date:string}[]};
export type PersonalProject=Row & ProjectInput & {id:string};
type Table="dashboard_budget"|"dashboard_stopwatch"|"dashboard_personal_projects";
const conflict=()=>new Error("Modifié sur un autre appareil. Ferme puis rouvre l’éditeur pour vérifier la dernière version.");
function check(e:{code?:string}|null){if(e?.code==="23505")throw conflict();if(e)throw new Error("Synchronisation impossible. Vérifie ta connexion puis réessaie.");}
async function one<T>(table:Table,id:string){
 const{data,error}=await supabase.from(table).select("*").eq("user_id",id).maybeSingle();
 check(error);return data as T|null;
}
async function save<T>(table:Table,id:string,base:Row|null,fields:object,key?:string){
 const t=supabase.from(table);const updated_at=new Date().toISOString();
 if(!base){const {data,error}=await t.insert({...fields,user_id:id,updated_at,revision:1}).select().single();check(error);return data as T;}
 let query=t.update({...fields,updated_at,revision:base.revision+1}).eq("user_id",id).eq("revision",base.revision);
 if(key)query=query.eq("id",key);
 const{data,error}=await query.select().maybeSingle();check(error); if(!data)throw conflict();return data as T;
}
export const loadBudget=(id:string)=>one<Budget>("dashboard_budget",id);
export const loadTimer=(id:string)=>one<Stopwatch>("dashboard_stopwatch",id);
export const saveBudget=(id:string,row:Budget|null,v:Pick<Budget,"spendable_cents"|"savings_cents">)=>save<Budget>("dashboard_budget",id,row,v);
export const saveTimer=(id:string,row:Stopwatch|null,v:Timer)=>save<Stopwatch>("dashboard_stopwatch",id,row,{status:v.status,accumulated_ms:v.accumulated_ms,running_since:v.running_since});
export const saveProject=(id:string,row:PersonalProject|null,v:Partial<ProjectInput>)=>save<PersonalProject>("dashboard_personal_projects",id,row,v,row?.id);
export async function loadProjects(id:string){const {data,error}=await supabase.from("dashboard_personal_projects").select("*").eq("user_id",id).order("updated_at",{ascending:false});check(error);return (data??[]) as PersonalProject[];}
