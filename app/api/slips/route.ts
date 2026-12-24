import {NextRequest,NextResponse} from 'next/server';
import {createHash} from 'node:crypto';
import {createSupabaseServer} from '../../../lib/supabase-server';
import {thunderSlipStatus,verifyThunderSlip} from '../../../lib/thunder-slip';

export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=60;

async function access(req:NextRequest,write=false){
 if(req.cookies.get('signai-app-mode')?.value!=='online')return null;
 const s=await createSupabaseServer();
 const {data:{user}}=await s.auth.getUser();
 if(!user)return null;
 const {data:allowed,error}=await s.rpc('app_has_permission',{required_permission:write?'finance.write':'finance.read'});
 if(error||allowed!==true)return null;
 return {s,user};
}
const denied=()=>NextResponse.json({error:'ไม่มีสิทธิ์เข้าถึงรายการสลิป'},{status:403});
function imageType(bytes:Buffer){
 if(bytes.length>=8&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return 'image/png';
 if(bytes.length>=3&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255)return 'image/jpeg';
 if(bytes.length>=12&&bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP')return 'image/webp';
 return '';
}
export async function GET(req:NextRequest){
 try{
  const a=await access(req);if(!a)return denied();
  const {data,error}=await a.s.from('slip_verifications').select('id,status,bank_name,sender_name,amount,expected_amount,transaction_ref,transaction_at,note,created_at,account_matched,source_conversation_id').order('created_at',{ascending:false}).limit(100);
  if(error)return NextResponse.json({...await thunderSlipStatus(),enabled:false,items:[],error:'กรุณาติดตั้ง migration 011_slip_verification.sql'},{status:503});
  const {data:issues,error:issueError}=await a.s.from('slip_inbox_jobs').select('id,conversation_id,status,created_at').eq('status','review').order('created_at',{ascending:false}).limit(50);
  if(issueError)return NextResponse.json({...await thunderSlipStatus(),enabled:false,items:[],error:'กรุณาติดตั้ง migration 011_slip_verification.sql'},{status:503});
  return NextResponse.json({...await thunderSlipStatus(),items:data||[],issues:issues||[]});
 }catch{return NextResponse.json({error:'โหลดรายการสลิปไม่สำเร็จ'},{status:500})}
}
export async function POST(req:NextRequest){
 try{
  const a=await access(req,true);if(!a)return denied();
  if(!(await thunderSlipStatus()).enabled)return NextResponse.json({error:'Thunder ยังปิดใช้งานอยู่'},{status:403});
  const length=Number(req.headers.get('content-length')||0);
  if(!length||length>4*1024*1024+65536)return NextResponse.json({error:'รูปต้องมีขนาดไม่เกิน 4 MB'},{status:413});
  const form=await req.formData(),file=form.get('image'),expected=Number(form.get('expectedAmount'));
  if(!(file instanceof File)||file.size===0||file.size>4*1024*1024||!Number.isFinite(expected)||expected<=0||expected>9999999999||Math.abs(Math.round(expected*100)-expected*100)>0.000001)
   return NextResponse.json({error:'กรุณาระบุยอดที่คาดหวังและรูปไม่เกิน 4 MB'},{status:400});
  const bytes=Buffer.from(await file.arrayBuffer()),type=imageType(bytes);
  if(!type)return NextResponse.json({error:'รองรับ JPEG, PNG และ WebP เท่านั้น'},{status:400});
  const hash=createHash('sha256').update(bytes).digest('hex');
  const {data:row,error:insertError}=await a.s.from('slip_verifications').insert({image_hash:hash,status:'verifying',expected_amount:expected,created_by:a.user.id}).select('id').single();
  if(insertError?.code==='23505')return NextResponse.json({error:'รูปนี้เคยส่งตรวจแล้ว กรุณาดูประวัติรายการ'},{status:409});
  if(insertError||!row)return NextResponse.json({error:'บันทึกรายการไม่ได้ กรุณาตรวจ migration และสิทธิ์บัญชี'},{status:503});
  let patch:Record<string,unknown>;
  try{
   const verified=await verifyThunderSlip(new File([bytes], 'slip.'+(type==='image/jpeg'?'jpg':type.split('/')[1]),{type}),expected);
   if(!verified.ok)patch={status:'review',note:'บริการตรวจไม่สำเร็จ ('+verified.code+') กรุณาตรวจสอบกับบัญชีธนาคาร'};
   else {
    const validDate=Number.isFinite(Date.parse(verified.date))?new Date(verified.date).toISOString():null;
    const complete=Boolean(verified.bankCode&&verified.reference&&verified.amount);
    const passed=complete&&verified.duplicate===false&&verified.accountMatched&&verified.amountMatched&&Math.round((verified.amount||0)*100)===Math.round(expected*100);
    patch={status:verified.duplicate?'duplicate':passed?'passed':'review',bank_code:verified.bankCode||null,bank_name:verified.bankName||null,sender_name:verified.senderName||null,amount:verified.amount,account_matched:verified.accountMatched&&verified.duplicate===false,transaction_ref:verified.duplicate?null:verified.reference||null,transaction_at:validDate,note:verified.duplicate?'พบรายการซ้ำ':passed?'ตรวจผู้รับและยอดเงินตรงแล้ว':'ต้องตรวจสอบผู้รับ ยอดเงิน หรือเลขอ้างอิงเพิ่มเติม'};
   }
  }catch{patch={status:'review',note:'ติดต่อ Thunder ไม่สำเร็จ กรุณาตรวจสอบกับบัญชีธนาคารก่อนส่งซ้ำ'}}
  let {error:updateError}=await a.s.from('slip_verifications').update({...patch,updated_at:new Date().toISOString()}).eq('id',row.id);
  if(updateError?.code==='23505'){
   const retry=await a.s.from('slip_verifications').update({status:'duplicate',transaction_ref:null,note:'เลขอ้างอิงนี้มีในระบบแล้ว',updated_at:new Date().toISOString()}).eq('id',row.id);
   updateError=retry.error;
  }
  if(updateError)return NextResponse.json({error:'บันทึกผลตรวจไม่สำเร็จ กรุณาตรวจรายการก่อนส่งซ้ำ'},{status:500});
  return NextResponse.json({ok:true,id:row.id});
 }catch{return NextResponse.json({error:'ตรวจสลิปไม่สำเร็จ'},{status:500})}
}


export async function PATCH(req:NextRequest){
 try{
  const a=await access(req,true);if(!a)return denied();
  const b=await req.json(),id=String(b.id||''),expected=Number(b.expectedAmount);
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)||!Number.isFinite(expected)||expected<=0||expected>9999999999||Math.abs(Math.round(expected*100)-expected*100)>0.000001)
   return NextResponse.json({error:'กรุณาระบุรายการและยอดเงินให้ถูกต้อง'},{status:400});
  const {data:row,error}=await a.s.from('slip_verifications').select('status,amount,account_matched,transaction_ref').eq('id',id).single();
  if(error||!row)return NextResponse.json({error:'ไม่พบรายการสลิป'},{status:404});
  if(row.status!=='review'||!row.account_matched||!row.transaction_ref||Math.round(Number(row.amount)*100)!==Math.round(expected*100))
   return NextResponse.json({error:'บัญชีผู้รับ เลขอ้างอิง หรือยอดเงินยังไม่ตรงกัน'},{status:409});
  const now=new Date().toISOString();
  const result=await a.s.from('slip_verifications').update({status:'passed',expected_amount:expected,reviewed_by:a.user.id,reviewed_at:now,updated_at:now,note:'พนักงานยืนยันยอดที่คาดหวังแล้ว'}).eq('id',id).eq('status','review').select('id').maybeSingle();
  if(result.error||!result.data)return NextResponse.json({error:'ยืนยันรายการไม่สำเร็จ กรุณาโหลดใหม่'},{status:409});
  return NextResponse.json({ok:true});
 }catch{return NextResponse.json({error:'ยืนยันรายการไม่สำเร็จ'},{status:500})}
}

