import {createHash} from 'node:crypto';
import sharp from 'sharp';
import jsQR from 'jsqr';
import {thunderInboxEnabled,verifyThunderSlip} from './thunder-slip';

function trustedImageUrl(value:string){
 try{
  const url=new URL(value);
  return url.protocol==='https:'&&!url.username&&!url.password&&!url.port&&
   (url.hostname.endsWith('.fbcdn.net')||url.hostname.endsWith('.fbsbx.com'));
 }catch{return false}
}

export async function enqueueSlipImages(s:any,messageId:string,conversationId:string,attachments:any[]){
 if(!await thunderInboxEnabled())return;
 const rows=(attachments||[]).flatMap((a:any,index:number)=>{
  const url=String(a?.payload?.url||'');
  return a?.type==='image'&&trustedImageUrl(url)?[{message_id:messageId,conversation_id:conversationId,attachment_index:index,image_url:url,status:'queued'}]:[];
 });
 if(!rows.length)return;
 const {error}=await s.from('slip_inbox_jobs').upsert(rows,{onConflict:'message_id,attachment_index',ignoreDuplicates:true});
 if(error)throw error;
}

async function downloadImage(url:string){
 if(!trustedImageUrl(url))throw new Error('untrusted_url');
 const r=await fetch(url,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)});
 if(!r.ok||!r.body||Number(r.headers.get('content-length')||0)>4194304)throw new Error('image_unavailable');
 const reader=r.body.getReader(),parts:Uint8Array[]=[];let size=0;
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>4194304){await reader.cancel();throw new Error('image_too_large')}parts.push(value)}
 return Buffer.concat(parts);
}

// Called by the authenticated Facebook sync worker. Each job is claimed once.
export async function processSlipInboxJob(s:any){
 if(!await thunderInboxEnabled())return false;
 const {data:jobs,error}=await s.rpc('claim_slip_inbox_job');
 if(error)throw error;
 const job=jobs?.[0];if(!job)return false;
 let status='review';
 try{
  const image=await downloadImage(job.image_url);
  const hash=createHash('sha256').update(image).digest('hex');
  const {data:existing,error:lookupError}=await s.from('slip_verifications').select('id').eq('image_hash',hash).maybeSingle();
  if(lookupError)throw lookupError;
  if(existing){status='duplicate'}else{
   const decoded=await sharp(image,{limitInputPixels:25000000}).rotate().resize({width:1800,height:1800,fit:'inside',withoutEnlargement:true}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
   const qr=jsQR(new Uint8ClampedArray(decoded.data),decoded.info.width,decoded.info.height);
   // Only Thai QR candidates are sent to the provider. Bank verification decides validity.
   if(!qr?.data.startsWith('000201')||!qr.data.includes('A000000677'))status='skipped';
   else{
    const {data:row,error:insertError}=await s.from('slip_verifications').insert({image_hash:hash,status:'verifying',source_message_id:job.message_id,source_conversation_id:job.conversation_id}).select('id').single();
    if(insertError?.code==='23505')status='duplicate';
    else{
     if(insertError||!row)throw insertError||new Error('insert_failed');
     let patch:Record<string,unknown>;
     try{
      const v=await verifyThunderSlip(qr.data);
      if(!v.ok)patch={status:'review',note:'ตรวจผ่าน Thunder ไม่สำเร็จ ('+v.code+')'};
      else patch={status:v.duplicate?'duplicate':'review',bank_code:v.bankCode||null,bank_name:v.bankName||null,sender_name:v.senderName||null,amount:v.amount,account_matched:v.accountMatched&&v.duplicate===false,transaction_ref:v.duplicate?null:v.reference||null,transaction_at:Number.isFinite(Date.parse(v.date))?new Date(v.date).toISOString():null,note:v.duplicate?'พบรายการซ้ำ':v.accountMatched?'พบผู้รับตรงบัญชี กรุณายืนยันยอดที่คาดหวัง':'กรุณาตรวจบัญชีผู้รับและยอดเงิน'};
     }catch{patch={status:'review',note:'ติดต่อ Thunder ไม่สำเร็จ กรุณาตรวจบัญชีธนาคารก่อนส่งซ้ำ'}}
     const updated=await s.from('slip_verifications').update({...patch,updated_at:new Date().toISOString()}).eq('id',row.id);
     if(updated.error?.code==='23505')await s.from('slip_verifications').update({status:'duplicate',transaction_ref:null,note:'เลขอ้างอิงนี้มีในระบบแล้ว'}).eq('id',row.id);
     else if(updated.error)throw updated.error;
     status=patch.status==='duplicate'?'duplicate':'complete';
    }
   }
  }
 }catch{status='review'}
 await s.from('slip_inbox_jobs').update({status,image_url:null,updated_at:new Date().toISOString()}).eq('id',job.id);
 return true;
}

