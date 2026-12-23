'use client';
import {useEffect,useState} from 'react';
import {usePathname,useRouter} from 'next/navigation';
export default function AdminSession(){
 const pathname=usePathname();const router=useRouter();const [user,setUser]=useState<{email:string}|null>(null);const [open,setOpen]=useState(false);const [dark,setDark]=useState(false);const [font,setFont]=useState('normal');
 useEffect(()=>{const savedTheme=localStorage.getItem('signai-theme')||'light';const savedFont=localStorage.getItem('signai-font-size')||'normal';setDark(savedTheme==='dark');setFont(savedFont);document.documentElement.dataset.theme=savedTheme;document.documentElement.dataset.fontSize=savedFont},[]);
 useEffect(()=>{if(pathname==='/login')return;fetch('/api/auth/status',{cache:'no-store'}).then(r=>r.json()).then(x=>setUser(x.authenticated?x.user:null)).catch(()=>setUser(null))},[pathname]);
 if(pathname==='/login')return null;
 function setTheme(enabled:boolean){setDark(enabled);const value=enabled?'dark':'light';localStorage.setItem('signai-theme',value);document.documentElement.dataset.theme=value}
 function setFontSize(value:string){setFont(value);localStorage.setItem('signai-font-size',value);document.documentElement.dataset.fontSize=value}
 async function logout(){await fetch('/api/auth',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action:'logout'})});router.replace('/login');router.refresh()}
 return <div className={`admin-session-wrap${open?' is-open':''}`}><button className="admin-session-trigger" onClick={()=>setOpen(v=>!v)} aria-expanded={open}><span className="admin-dot"/><span className="admin-copy"><b>Admin</b><small>{user?.email||'ตรวจสอบ Session...'}</small></span><span className="admin-chevron">{open?'⌃':'⌄'}</span></button>{open&&<div className="admin-preferences"><div className="admin-pref-title">การแสดงผล</div><div className="admin-pref-row"><span>ขนาดตัวอักษร</span><div className="font-size-options">{[['small','ก−'],['normal','ก'],['large','ก+']].map(([value,label],i)=><button key={value} className={font===value?'selected':''} onClick={()=>setFontSize(value)} aria-label={['ตัวอักษรเล็ก','ตัวอักษรปกติ','ตัวอักษรใหญ่'][i]}>{label}</button>)}</div></div><div className="admin-pref-row"><span>โหมดมืด</span><button className={`theme-switch${dark?' enabled':''}`} onClick={()=>setTheme(!dark)} role="switch" aria-checked={dark}><i/></button></div><button className="admin-logout" onClick={logout}>ออกจากระบบ</button></div>}</div>
}
