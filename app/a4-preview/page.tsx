'use client';
import {useEffect,useState} from 'react';
import {A4Data,A4Paper,decodeA4} from '../../components/a4-document';
export default function SharedA4(){
 const [data,setData]=useState<A4Data|null>(null),[error,setError]=useState(false);
 useEffect(()=>{try{const d=decodeA4(location.hash.slice(1));if(!d.title||!Array.isArray(d.lines))throw Error();setData(d)}catch{setError(true)}},[]);
 return <main className="shared-a4">{error?<p>ลิงก์เอกสารไม่ถูกต้อง</p>:data?<><button onClick={()=>window.print()}>พิมพ์ A4 / บันทึก PDF</button><A4Paper data={data}/></>:<p>กำลังโหลด...</p>}</main>
}
