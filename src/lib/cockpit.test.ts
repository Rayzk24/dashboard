import { describe,it,expect } from "vitest";
import { elapsed,monthlyCopy,parseBudget,plannedImpact,projectLink,shiftMonth,summarizeMonth,transition } from "./cockpit";
import type { Client,Project,Purchase,WorkSession } from "../types/domain";
describe("private Dashboard tools",()=>{
 it("tracks timestamps through reload, pauses, resumes and stops without session side effects",()=>{
  const t=Date.parse("2026-12-23T12:00:00Z");
  const running=transition(null,"start",t)!;expect(transition(running,"start",t+500)).toBeNull();
  const paused=transition(running,"pause",t+65_000)!;expect(elapsed(JSON.parse(JSON.stringify(paused)),t+360_000)).toBe(65_000);
  const resumed=transition(paused,"resume",t+360_000)!;
  const stopped=transition(resumed,"stop",t+415_000)!;expect(elapsed(stopped,t+900_000)).toBe(120_000);
  expect(transition(stopped,"resume",t+900_000)).toBeNull();
  expect(elapsed(resumed,t+1000)).toBe(65_000);
 });
 it("keeps savings separate and subtracts only priced planned purchases",()=>{
  expect(parseBudget("120,50")).toBe(12050);expect(parseBudget("")).toBeNull();expect(parseBudget("0")).toBe(0);
  expect(()=>parseBudget("-20")).toThrow();expect(()=>parseBudget("1.234")).toThrow();
  const purchases=[{status:"planned",estimated_price:20},{status:"bought",estimated_price:8},{status:"planned",estimated_price:null},{status:"considering",estimated_price:5}] as Purchase[];
  expect(plannedImpact(purchases,10000)).toEqual({cost:2000,missing:1,remaining:8000});
  expect(plannedImpact(purchases,null).remaining).toBeNull();
  expect(plannedImpact(purchases,1000).remaining).toBe(-1000);
 });
 it("accepts web links and rejects harmful schemes or false GitHub domains",()=>{
  expect(projectLink("https://github.com/Test/Repo",true)).toBe("https://github.com/Test/Repo");
  expect(()=>projectLink("https://github.com.example.com/R/P",true)).toThrow();
  expect(()=>projectLink("javascript:alert(1)")).toThrow();expect(projectLink("")).toBeNull();
 });
 it("compares the prior calendar month and recaps only recorded public work",()=>{
  const base={client_id:"client",project_id:"mission",title:"Résultat réel",public_description:"Détail public",private_notes:"Ne pas copier",is_running:false,duration_minutes:50,created_at:"2026-12-23"};
  const rows=[{...base,id:"a",session_date:"2026-12-02"},{...base,id:"b",session_date:"2026-11-30",duration_minutes:15},{...base,id:"c",session_date:"2026-12-23",is_running:true}] as WorkSession[];
  const result=summarizeMonth("2026-12",rows,[{id:"client",name:"Exemple"}] as Client[],[{id:"mission",name:"Interface"}] as Project[]);
  expect(shiftMonth("2027-01",-1)).toBe("2026-12");
  expect(result).toMatchObject({count:1,minutes:50,priorCount:1,priorMinutes:15});
  expect(result.groups[0].label).toBe("Interface");
  expect(monthlyCopy("2026-12",result)).toContain("Résultat réel — Détail public");
  expect(monthlyCopy("2026-12",result)).not.toContain("Ne pas copier");
 });
});
