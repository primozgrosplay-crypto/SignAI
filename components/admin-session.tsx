'use client';
import {useEffect,useState} from 'react';
import {usePathname,useRouter} from 'next/navigation';
export default function AdminSession(){
 const pathname=usePathname();const router=useRouter();const [user,setUser]=useState<{email:string}|null>(null);
 useEffect(()=>{if(pathname==='/login'){setUser(null);return}fetch('/api/auth/status',{cache:'no-store'}).then(r=>r.json()).then(x=>setUser(x.authenticated?x.user:null)).catch(()=>setUser(null))},[pathname]);
 if(pathname==='/login')return null;
 async function logout(){await fetch('/api/auth',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action:'logout'})});router.replace('/login');router.refresh()}
 return <div className="admin-session"><div className="admin-dot"/><div className="admin-copy"><span>Admin</span><small>{user?.email||'ตรวจสอบ Session...'}</small></div><button onClick={logout}>Logout</button></div>
}
