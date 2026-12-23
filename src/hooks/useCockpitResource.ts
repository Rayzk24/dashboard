import { useState,useRef,useEffect,useCallback } from "react";
// Separate resource failures never suppress the existing Dashboard data.
export function useCockpitResource<T>(id:string,load:(id:string)=>Promise<T>,poll?:number){
 const [value,setValue]=useState<T>();const [error,setError]=useState("");const [pending,setPending]=useState(false);
 const sequence=useRef(0);const lock=useRef(false);
 const refresh=useCallback(async()=>{if(lock.current)return;const op=++sequence.current;
  try {const snapshot=await load(id);if(op===sequence.current){setValue(snapshot);setError("");}}
  catch(e){if(op===sequence.current)setError(e instanceof Error?e.message:"Synchronisation impossible.");}
 },[id,load]);
 useEffect(()=>{void refresh();const onFocus=()=>{if(!document.hidden)void refresh();};
  window.addEventListener("focus",onFocus);document.addEventListener("visibilitychange",onFocus);const ticker=poll?window.setInterval(onFocus,poll):undefined;
  return()=>{sequence.current++;window.removeEventListener("focus",onFocus);document.removeEventListener("visibilitychange",onFocus);window.clearInterval(ticker);};
 },[refresh,poll]);
 async function mutate<R>(operation:()=>Promise<R>,merge:(previous:T|undefined,result:R)=>T){
  if(lock.current)return;lock.current=true;const op=++sequence.current;setPending(true);
  try{const row=await operation();if(op===sequence.current){setValue(prev=>merge(prev,row));setError("");}return row;}
  catch(e){lock.current=false;void refresh();throw e;}
  finally{lock.current=false;setPending(false);}
 }
 return {value,error,pending,refresh,mutate};
}
