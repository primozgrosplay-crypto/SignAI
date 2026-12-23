'use client';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import AdminSession from './admin-session';
const links=[['⌂','Dashboard','/dashboard'],['▣','Inbox','/inbox'],['✦','บอต AI','/bot'],['♙','ลูกค้า','/customers'],['▤','งาน / ใบสั่ง','/jobs'],['▧','ใบเสนอราคา','/quotes'],['◫','วิเคราะห์','/analytics'],['฿','การเงิน','/finance'],['◉','Test Chat','/test-chat'],['▥','ฐานความรู้','/knowledge'],['✦','การเรียนรู้ AI','/learning'],['⚙','ตั้งค่า','/settings']];
export default function AppSidebar(){const p=usePathname();if(p==='/login')return null;return <aside className="side"><div className="brand"><span className="brandmark">✦</span><span className="brand-copy"><b>SignAI</b><small>ระบบบริหารงานร้านทำป้าย<br/>และงานผลิตสื่อครบวงจร</small></span></div><nav className="nav">{links.map(([i,n,h])=><Link key={h} href={h} className={p===h?'active':''}><span className="navicon">{i}</span><span>{n}</span>{h==='/inbox'&&<i className="navbadge">•</i>}</Link>)}</nav><div className="sidebar-promo"><div className="promo-neon">SignAI</div><b>โซลูชันสำหรับ<br/>ธุรกิจป้ายครบวงจร</b></div><AdminSession/></aside>}
