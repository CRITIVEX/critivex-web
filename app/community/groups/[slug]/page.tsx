'use client';
import {useEffect,useMemo,useState} from 'react';
import {useParams} from 'next/navigation';
import Link from 'next/link';
import Announcements from '../announcements';
import Events from '../events';
import Channels from '../channels';
import CommunityRules from '../community-rules';
import MemberManagement from '../member-management';
import {browserClient} from '../../../../lib/supabase';
type Community={id:string;name:string;description:string;visibility:string};
export default function Community(){
 const slug=useParams<{slug:string}>().slug,c=useMemo(browserClient,[]),[uid,U]=useState(''),[g,G]=useState<Community|null>(null),[role,R]=useState(''),[busy,B]=useState(false),[error,E]=useState(''),[ready,T]=useState(false),[rev,V]=useState(0);
 useEffect(()=>{if(!c)return;const {data:{subscription}}=c.auth.onAuthStateChange((_e,s)=>U(s?.user.id??''));return()=>subscription.unsubscribe()},[c]);
 useEffect(()=>{G(null);R('');T(false);if(!c){T(true);return}let active=true;async function load(){const r=await c!.from('gaming_communities').select('id,name,description,visibility').eq('slug',slug).maybeSingle();if(!active)return;if(r.error)E('Unable to load community.');G(r.data);if(r.data&&uid){const m=await c!.from('gaming_community_members').select('role').eq('community_id',r.data.id).eq('user_id',uid).maybeSingle();if(active)R(m.data?.role??'')}if(active)T(true)}void load();return()=>{active=false}},[c,slug,uid,rev]);
 async function membership(){if(!c||!g||!uid||busy)return;B(true);E('');try{const r=await c.rpc(role?'leave_gaming_community':'join_gaming_community',{g:g.id});if(r.error)throw r.error;V(v=>v+1)}catch{E('Unable to update membership.')}finally{B(false)}}
 return <main><Link href="/community/groups">← Gaming communities</Link>{error&&<p role="alert">{error}</p>}{!ready?<p>Loading…</p>:!g?<p>Community unavailable or private.</p>:<section className="panel"><h1>{g.name}</h1><small>{g.visibility}{role?' · '+role:''}</small><p>{g.description}</p>{uid?role==='owner'?<p>You own this community.</p>:<button disabled={busy} onClick={()=>void membership()}>{role?'Leave community':'Join community'}</button>:<Link href="/account">Sign in to join</Link>}</section>}{g&&role&&<Announcements key={g.id+':'+uid} id={g.id} uid={uid} role={role}/>}{g&&<CommunityRules key={g.id+':'+uid} id={g.id} uid={uid} role={role}/>}{g&&role&&<Events key={g.id+':'+uid} id={g.id} uid={uid} role={role}/>}{g&&role&&<Channels key={g.id+':'+uid} id={g.id} uid={uid} role={role}/>}{g&&role&&<MemberManagement key={g.id+':'+uid+':'+rev} id={g.id} uid={uid} role={role} refresh={()=>V(v=>v+1)}/>}</main>
}
