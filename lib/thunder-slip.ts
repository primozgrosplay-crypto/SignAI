export function thunderSlipStatus(){
 const enabled=process.env.THUNDER_SLIP_ENABLED==='true' && Boolean(process.env.THUNDER_API_KEY?.trim());
 return {enabled,inboxEnabled:enabled && process.env.THUNDER_SLIP_AUTO_INBOX==='true'};
}
export function thunderInboxEnabled(){
 return thunderSlipStatus().enabled && process.env.THUNDER_SLIP_AUTO_INBOX==='true';
}

export async function verifyThunderSlip(input:File|string,expectedAmount?:number){
 if(!thunderSlipStatus().enabled)throw new Error('Thunder ยังไม่เปิดใช้งาน');
 const headers:Record<string,string>={Authorization:'Bearer '+process.env.THUNDER_API_KEY};
 let body:BodyInit;
 if(typeof input==='string'){
  headers['Content-Type']='application/json';
  body=JSON.stringify({payload:input,matchAccount:true,checkDuplicate:true,...(expectedAmount==null?{}:{matchAmount:expectedAmount})});
 }else{
  const form=new FormData();form.append('image',input);form.append('matchAccount','true');form.append('checkDuplicate','true');
  if(expectedAmount!=null)form.append('matchAmount',String(expectedAmount));
  body=form;
 }
 const response=await fetch('https://api.thunder.in.th/v2/verify/bank',{
  method:'POST',headers,body,signal:AbortSignal.timeout(30000),cache:'no-store'
 });
 const result=await response.json();
 if(!response.ok||!result.success)return {ok:false as const,code:String(result.error?.code||'PROVIDER_ERROR')};
 const d=result.data||{},raw=d.rawSlip||{},amount=Number(d.amountInSlip??raw.amount?.amount);
 return {ok:true as const,duplicate:typeof d.isDuplicate==='boolean'?d.isDuplicate:null,accountMatched:!!d.matchedAccount,
  amountMatched:d.isAmountMatched===true,amount:Number.isFinite(amount)&&amount>0?amount:null,
  bankCode:String(raw.sender?.bank?.id||''),bankName:String(raw.sender?.bank?.name||''),
  senderName:String(raw.sender?.account?.name?.th||raw.sender?.account?.name?.en||''),
  reference:String(raw.transRef||''),date:String(raw.date||'')};
}

