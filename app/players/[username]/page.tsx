import {createClient} from '@supabase/supabase-js';
import {notFound} from 'next/navigation';
import Link from 'next/link';
import Social from './social';
import GamingPlatforms from './gaming-platforms';
import Favourites from './favourites';
import ProfileLinks from './profile-links';
import Appearance from './appearance';
import Privacy from './privacy';
import {PlayerStatus} from '../../presence';
import Affiliations from '../../community/affiliations';
import {Badge} from '../../community/distinctions';
import Tabs from './tabs';
import Achievements from './achievements';
export const dynamic='force-dynamic';
export const metadata={title:'Player profile',robots:{index:false,follow:false}};
type Props={params:Promise<{username:string}>};
function image(value:string|null){try{const u=new URL(value??'');return u.protocol==='https:'?u.href:null}catch{return null}}
export default async function Player({params}:Props){
 const {username}=await params;if(!/^[A-Za-z0-9_]{3,24}$/.test(username))notFound();
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
 if(!url||!key)return <section className="panel"><h1>Profile unavailable</h1></section>;
 const c=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:(input,init)=>fetch(input,{...init,cache:'no-store'})}});
 const {data:p,error}=await c.from('profiles').select('user_id,username,display_name,bio,avatar_url,banner_url').ilike('username',username.replace(/_/g,'\\_')).eq('is_public',true).maybeSingle();
 if(error)return <section className="panel"><h1>Profile temporarily unavailable</h1></section>;if(!p)notFound();
 const [collections,reviews]=await Promise.all([c.from('game_collections').select('id,name,description,cover_url').eq('user_id',p.user_id).eq('is_public',true).order('created_at',{ascending:false}).limit(12),c.from('player_reviews').select('id,body,created_at,game_id').eq('user_id',p.user_id).eq('status','approved').order('created_at',{ascending:false}).limit(12)]);
 const ids=[...new Set((reviews.data??[]).map(r=>r.game_id))];
 const games=ids.length?await c.from('games').select('id,title,slug').in('id',ids):{data:[]};
 const distinction=await c.from('player_distinctions').select('kind').eq('user_id',p.user_id).maybeSingle();
 const organisation=await c.from('verified_organisations').select('user_id,category').eq('user_id',p.user_id).maybeSingle();
 const kind=distinction.data?.kind??null;
 const staff=await c.rpc('player_staff_label',{player:p.user_id});
 const label=staff.data==='COMMUNITY ADMIN'||staff.data==='COMMUNITY MOD'?staff.data:organisation.data?(organisation.data.category==='government'?'VERIFIED GOVERNMENT':'VERIFIED ORGANISATION'):'COMMUNITY MEMBER';
 const avatar=image(p.avatar_url),banner=image(p.banner_url),name=p.display_name||p.username;
 return <div className="cvx-public-player"><div className="cvx-public-breadcrumb"><Link href="/community">Community</Link><span>/</span><span>@{p.username}</span></div><section className="cvx-overview-hero"><div className="cvx-overview-banner cvx-public-banner">{banner&&<img src={banner} alt="" referrerPolicy="no-referrer"/>}<span>CRITIVEX / PLAYER PROFILE</span></div><div className="cvx-overview-identity"><div className="cvx-overview-avatar cvx-public-avatar">{avatar?<img src={avatar} alt="" referrerPolicy="no-referrer"/>:name.slice(0,1).toUpperCase()}</div><div className="cvx-overview-name"><span className="eyebrow">{label}</span><h1>{name} <Badge kind={organisation.data?(organisation.data.category==='government'?'government':'organisation'):kind}/><Affiliations id={p.user_id}/></h1><p>@{p.username} <PlayerStatus id={p.user_id}/></p><ProfileLinks id={p.user_id} header/><Appearance id={p.user_id} header/></div></div></section><Tabs achievements={<Achievements id={p.user_id}/>} posts={<Social id={p.user_id} name={name} official={kind==='founder'||kind==='official'}/>} about={<><section className="panel" id="about"><span className="eyebrow">PLAYER IDENTITY</span><h2>About</h2><p className="cvx-public-bio">{p.bio||'No biography yet.'}</p><Link className="text-link" href="/community">Explore community →</Link></section><Favourites id={p.user_id}/><GamingPlatforms id={p.user_id}/><ProfileLinks id={p.user_id}/><Appearance id={p.user_id}/><Privacy id={p.user_id}/></>} collections={<section className="panel" id="collections"><span className="eyebrow">CURATED BY @{p.username}</span><h2>Public collections</h2>{collections.error?<p>Collections temporarily unavailable.</p>:collections.data?.length?<div className="cvx-public-collections">{collections.data.map(item=><Link key={item.id} className="cvx-public-collection" href={'/collections/'+item.id}><div>{image(item.cover_url)?<img src={image(item.cover_url)!} alt="" referrerPolicy="no-referrer" loading="lazy"/>:<span>CVX</span>}</div><strong>{item.name}</strong><p>{item.description}</p></Link>)}</div>:<p>No public collections yet.</p>}</section>} reviews={<section className="panel" id="reviews"><span className="eyebrow">COMMUNITY CONTRIBUTIONS</span><h2>Latest reviews</h2>{reviews.error?<p>Reviews temporarily unavailable.</p>:reviews.data?.length?reviews.data.map(r=>{const g=games.data?.find(g=>g.id===r.game_id);return <article className="cvx-public-review" key={r.id}><div>{g?<Link href={'/games/'+encodeURIComponent(g.slug)}>{g.title}</Link>:<strong>Game review</strong>}<time dateTime={r.created_at}>{r.created_at.slice(0,10)}</time></div><p>{r.body}</p></article>}):<p>No published reviews yet.</p>}</section>}/></div>
}
