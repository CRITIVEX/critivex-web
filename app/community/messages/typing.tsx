'use client';
import {useEffect,useMemo,useState,useRef} from 'react';
import {browserClient} from '../../../lib/supabase';
export function useTyping(uid:string,target:string,group:boolean){
 const c=useMemo(browserClient,[]),[count,C]=useState(0),last=useRef(0),timer=useRef<ReturnType<typeof setTimeout>|null>(null);
 useEffect(()=>{C(0);last.current=0;if(!c||!uid||!target||uid===target)return;let active=true,running=false;async function load(){if(running||document.visibilityState!=='visible')return;running=true;try{const r=await c!.rpc('chat_typing_count',{target,group_chat:group});if(active)C(r.error?0:Number(r.data)||0)}finally{running=false}}void load();const interval=setInterval(()=>void load(),2000);return()=>{active=false;clearInterval(interval);if(timer.current)clearTimeout(timer.current);void c.rpc('set_chat_typing',{target,group_chat:group,typing:false})}},[c,uid,target,group]);
 function change(value:string){if(!c||!uid||!target||uid===target)return;if(timer.current)clearTimeout(timer.current);const stop=()=>{last.current=0;void c.rpc('set_chat_typing',{target,group_chat:group,typing:false})};if(!value.trim()){stop();return}if(Date.now()-last.current>=2000){last.current=Date.now();void c.rpc('set_chat_typing',{target,group_chat:group,typing:true})}timer.current=setTimeout(stop,4000)}
 return {count,change};
}
export function TypingIndicator({count,name}:{count:number;name?:string}){return <p role="status" className="cvx-typing-indicator">{count>0?(name?name+' is typing…':count===1?'Someone is typing…':count+' people are typing…'):''}</p>}
