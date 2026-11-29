'use client';
import {useEffect,useMemo,useState} from 'react';
import {browserClient} from '../../../lib/supabase';
type Request={sender_id:string;recipient_id:string;body:string;status:string;created_at:string};
export function useMessagePermission(uid:string,peer:string,revision:number){
 const c=useMemo(browserClient,[]),[result,R]=useState<{key:string;allowed:boolean}|null>(null),key=uid+':'+peer;
 useEffect(()=>{if(!c||!uid||!peer||uid===peer)return;let active=true;async function load(){const r=await c!.rpc('can_start_dm',{peer});if(active)R({key,allowed:!r.error&&r.data===true})}void load();const timer=setInterval(()=>void load(),10000);return()=>{active=false;clearInterval(timer)}},[c,uid,peer,key,revision]);
 return result?.key===key?result.allowed:null;
}
export function RequestComposer({uid,peer,refresh}:{uid:string;peer:string;refresh:()=>void}){
 const c=useMemo(browserClient,[]),[intro,I]=useState(''),[status,S]=useState(''),[busy,B]=useState(false),[error,E]=useState('');
 useEffect(()=>{I('');S('');E('');if(!c||!uid||!peer)return;let active=true;void Promise.resolve(c.from('message_requests').select('status').eq('sender_id',uid).eq('recipient_id',peer).maybeSingle()).then(r=>{if(active)S(r.data?.status??'')});return()=>{active=false}},[c,uid,peer]);
 async function send(){if(!c||busy||!intro.trim())return;B(true);E('');try{const r=await c.rpc('request_dm',{peer,intro});if(r.error)throw r.error;S('pending');I('');refresh()}catch{E('Request could not be sent. The recipient may be unavailable or a request already exists.')}finally{B(false)}}
 return <section><h3>Message request</h3>{status?<p>{status==='pending'?'Awaiting approval.':status==='declined'?'Request declined.':'Request accepted. Refreshing conversation permissions.'}</p>:<form onSubmit={e=>{e.preventDefault();void send()}}><p>Send an introduction before starting this conversation.</p><textarea aria-label="Introduction" maxLength={500} value={intro} onChange={e=>I(e.target.value)} required/><button disabled={busy||!intro.trim()}>Send request</button></form>}{error&&<p role="alert">{error}</p>}</section>
}
export function RequestInbox({uid,open,revision,refresh}:{uid:string;open:(id:string)=>void;revision:number;refresh:()=>void}){
 const c=useMemo(browserClient,[]),[rows,R]=useState<Request[]>([]),[names,N]=useState<Record<string,string>>({}),[busy,B]=useState(false),[error,E]=useState('');
 useEffect(()=>{R([]);N({});if(!c||!uid)return;let active=true;async function load(){const r=await c!.from('message_requests').select('sender_id,recipient_id,body,status,created_at').eq('recipient_id',uid).eq('status','pending').order('created_at',{ascending:false}).limit(100);if(!active)return;if(r.error){E('Unable to load requests.');return}const items=(r.data??[]) as Request[];R(items);if(items.length){const p=await c!.from('profiles').select('user_id,username,display_name').in('user_id',items.map(x=>x.sender_id));if(active)N(Object.fromEntries((p.data??[]).map(x=>[x.user_id,x.display_name||x.username||'Player'])))}}void load();const timer=setInterval(()=>void load(),10000);return()=>{active=false;clearInterval(timer)}},[c,uid,revision]);
 async function respond(peer:string,accept:boolean){if(!c||busy)return;B(true);E('');try{const r=await c.rpc('respond_dm_request',{peer,accept_request:accept});if(r.error)throw r.error;R(old=>old.filter(x=>x.sender_id!==peer));refresh();if(accept)open(peer)}catch{E('Unable to respond to request.')}finally{B(false)}}
 return <section><h3>Message requests ({rows.length})</h3>{rows.map(r=><article key={r.sender_id}><strong>{names[r.sender_id]||'Player'}</strong><p>{r.body}</p><button disabled={busy} onClick={()=>void respond(r.sender_id,true)}>Accept</button><button disabled={busy} onClick={()=>void respond(r.sender_id,false)}>Decline</button></article>)}{error&&<p role="alert">{error}</p>}</section>
}
