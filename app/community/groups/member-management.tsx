'use client';
import {useEffect,useMemo,useState} from 'react';
import {browserClient} from '../../../lib/supabase';
type Member={member_id:string;username:string|null;display_name:string|null;role:string};
export default function MemberManagement({id,uid,role,refresh}:{id:string;uid:string;role:string;refresh:()=>void}){
 const c=useMemo(browserClient,[]),[rows,R]=useState<Member[]>([]),[error,E]=useState(''),[busy,B]=useState(false),[q,Q]=useState('');
 useEffect(()=>{R([]);E('');if(!c||!uid||!role)return;let active=true;void Promise.resolve(c.rpc('community_roster',{g:id})).then(r=>{if(active){if(r.error)E('Unable to load members.');else R(r.data??[])}});return()=>{active=false}},[c,id,uid,role]);
 async function act(m:Member,action:string){if(!c||busy)return;if((action==='remove'||action==='transfer')&&!confirm(action==='transfer'?'Transfer ownership? You will become a moderator.':'Remove this member?'))return;B(true);E('');try{const r=await c.rpc('manage_community_member',{g:id,member:m.member_id,action});if(r.error)throw r.error;refresh()}catch{E('Action failed. Your permissions or membership may have changed.')}finally{B(false)}}
 if(!role)return null;
 return <section className="panel"><h2>Community members</h2><label>Search loaded members<input value={q} onChange={e=>Q(e.target.value)}/></label>{error&&<p role="alert">{error}</p>}{rows.filter(m=>(m.display_name||m.username||'Player').toLowerCase().includes(q.toLowerCase())).map(m=><article key={m.member_id}><strong>{m.display_name||m.username||'Player'}</strong><small> · {m.role}</small>{m.member_id!==uid&&m.role!=='owner'&&<div>{role==='owner'&&<><button disabled={busy} onClick={()=>void act(m,m.role==='moderator'?'demote':'promote')}>{m.role==='moderator'?'Remove moderator role':'Make moderator'}</button><button disabled={busy} onClick={()=>void act(m,'transfer')}>Transfer ownership</button></>}{(role==='owner'||(role==='moderator'&&m.role==='member'))&&<button disabled={busy} onClick={()=>void act(m,'remove')}>Remove member</button>}</div>}</article>)}<small>Showing up to 200 members.</small></section>
}
