'use client';
import {useEffect,useMemo,useState} from 'react';
import {browserClient} from '../../../lib/supabase';
const types:Record<string,string>={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'};
export function Attachment({file,setFile,disabled}:{file:File|null;setFile:(f:File|null)=>void;disabled:boolean}){
 const [preview,P]=useState(''),[error,E]=useState('');
 useEffect(()=>{if(!file){P('');return}const url=URL.createObjectURL(file);P(url);return()=>URL.revokeObjectURL(url)},[file]);
 return <div><label>Attach image<input type="file" accept="image/jpeg,image/png,image/webp" disabled={disabled} onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(!f)return;if(!types[f.type]||f.size>5242880){E('Choose a JPEG, PNG or WebP up to 5 MB.');return}E('');setFile(f)}}/></label>{error&&<p role="alert">{error}</p>}{preview&&<><img src={preview} alt="Attachment preview" style={{maxWidth:'100%',maxHeight:180}}/><button type="button" disabled={disabled} onClick={()=>setFile(null)}>Remove image</button></>}</div>
}
export async function uploadAttachment(c:NonNullable<ReturnType<typeof browserClient>>,uid:string,file:File|null){if(!file)return null;if(!types[file.type]||file.size>5242880)throw Error('Invalid attachment');const path=uid+'/'+crypto.randomUUID()+'.'+types[file.type];const r=await c.storage.from('message-images').upload(path,file,{contentType:file.type,upsert:false});if(r.error)throw r.error;return path}
export function MessageImage({path,uid}:{path:string|null;uid:string}){
 const c=useMemo(browserClient,[]),[image,I]=useState<{key:string;url:string}|null>(null);const key=uid+':'+path;
 useEffect(()=>{if(!c||!path||!uid)return;let active=true;async function load(){const r=await c!.storage.from('message-images').createSignedUrl(path!,120);if(active)I(r.error?null:{key,url:r.data.signedUrl})}void load();const timer=setInterval(()=>void load(),90000);return()=>{active=false;clearInterval(timer)}},[c,path,uid,key]);
 if(!path)return null;return image?.key===key?<img src={image.url} alt="Message attachment" loading="lazy" referrerPolicy="no-referrer" style={{maxWidth:'100%',maxHeight:360,objectFit:'contain'}}/>:<small>Image unavailable or loading…</small>
}
