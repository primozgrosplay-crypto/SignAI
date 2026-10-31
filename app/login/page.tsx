'use client';
import {FormEvent,useEffect,useState} from 'react';
import {useRouter} from 'next/navigation';

export default function LoginPage(){
 const router=useRouter();
 const [email,setEmail]=useState('');
 const [password,setPassword]=useState('');
 const [loading,setLoading]=useState(false);
 const [error,setError]=useState('');
 const [configured,setConfigured]=useState(true);
 useEffect(()=>{fetch('/api/auth/status',{cache:'no-store'}).then(r=>r.json()).then(x=>{setConfigured(Boolean(x.configured));if(x.authenticated)router.replace('/dashboard')}).catch(()=>{})},[router]);
 async function submit(e:FormEvent){
  e.preventDefault();setLoading(true);setError('');
  try{const r=await fetch('/api/auth',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action:'login',email,password})});const j=await r.json();if(!r.ok||!j.ok)throw new Error(j.error||'Login ไม่สำเร็จ');router.replace('/dashboard');router.refresh()}catch(e:any){setError(e.message||'Login ไม่สำเร็จ')}finally{setLoading(false)}
 }
 return <div className="login-wrap"><div className="login-card"><div className="login-brand">SignAI</div><div className="eyebrow">ADMIN ACCESS</div><h1>เข้าสู่ระบบ</h1><p className="muted">ใช้บัญชี Admin ที่สร้างไว้ใน Supabase Authentication</p>{!configured&&<div className="notice warn">ยังไม่ได้ตั้งค่า Supabase กรุณากลับไปตั้งค่าฐานข้อมูลก่อน</div>}<form onSubmit={submit} className="login-form"><label>Email<input type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="admin@example.com" required disabled={!configured}/></label><label>Password<input type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="••••••••" required disabled={!configured}/></label>{error&&<div className="notice error">{error}</div>}<button className="primary-btn" disabled={loading||!configured}>{loading?'กำลังเข้าสู่ระบบ...':'Login'}</button></form><div className="login-foot">Session จะถูกเก็บด้วย Supabase Auth และหมดอายุตามระบบความปลอดภัยของ Supabase</div></div></div>
}
