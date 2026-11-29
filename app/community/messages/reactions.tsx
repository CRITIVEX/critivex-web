'use client';
import {useEffect,useMemo,useState,useRef} from 'react';
import {browserClient} from '../../../lib/supabase';
const emojis=['👍','❤️','😂','😮','😢','🔥'];
type Reaction={message_id:string;user_id:string;emoji:string};
export function useReactions(ids:string[],uid:string,group=false){
 const c=useMemo(browserClient,[]),table=group?'group_reactions':'dm_reactions',key=ids.join(','),[rows,R]=useState<Reaction[]>([]),[error,E]=useState(''),[busy,B]=useState(false),[rev,V]=useState(0);const lock=useRef(false);
 useEffect(()=>{R([]);E('');if(!c||!uid||!key)return;let active=true,seq=0;async function load(){const n=++seq;const r=await c!.from(table).select('message_id,user_id,emoji').in('message_id',key.split(','));if(active&&n===seq){if(r.error)E('Reactions unavailable.');else R(r.data??[])}}void load();const channel=c.channel('reactions:'+crypto.randomUUID()).on('postgres_changes',{event:'*',schema:'public',table},()=>void load()).subscribe(()=>void load());const timer=setInterval(()=>void load(),10000);return()=>{active=false;clearInterval(timer);void c.removeChannel(channel)}},[c,uid,key,table,rev]);
 async function toggle(id:string,emoji:string){if(!c||!uid||lock.current)return;lock.current=true;B(true);E('');try{const own=rows.some(r=>r.message_id===id&&r.user_id===uid&&r.emoji===emoji);const r=own?await c.from(table).delete().eq('message_id',id).eq('user_id',uid).eq('emoji',emoji):await c.from(table).insert({message_id:id,emoji});if(r.error)throw r.error;V(v=>v+1)}catch{E('Unable to update reaction.')}finally{lock.current=false;B(false)}}
 return {rows,error,busy,toggle,uid};
}
export function Reactions({id,state}:{id:string;state:ReturnType<typeof useReactions>}){
 return <div className="cvx-message-reactions">{emojis.map(e=>{const items=state.rows.filter(r=>r.message_id===id&&r.emoji===e);return <button key={e} type="button" aria-label={'React '+e} aria-pressed={items.some(r=>r.user_id===state.uid)} disabled={state.busy} onClick={()=>void state.toggle(id,e)}>{e}{items.length?' '+items.length:''}</button>})}</div>
}
