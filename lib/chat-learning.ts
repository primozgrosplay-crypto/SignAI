// Build review candidates from real customer/admin exchanges. Never send messages or approve knowledge.
export async function analyzeChat(db:any,id:string,force=false){
 const {data:conv,error:ce}=await db.from('conversations').select('id,customer_id,ai_mode,updated_at').eq('id',id).maybeSingle();
 if(ce)throw ce;
 if(!conv||conv.ai_mode==='human')return {messages:0,pairs:0,learned:0};
 const {data:state,error:se}=await db.from('chat_learning_state').select('analyzed_updated_at').eq('conversation_id',id).maybeSingle();
 if(se)throw se;
 if(!force&&state?.analyzed_updated_at===conv.updated_at)return {messages:0,pairs:0,learned:0};
 const rows:any[]=[];
 for(let offset=0;;offset+=1000){
  const {data,error}=await db.from('messages').select('id,sender_type,body,created_at').eq('conversation_id',id).eq('is_test',false).order('created_at',{ascending:true}).order('id',{ascending:true}).range(offset,offset+999);
  if(error)throw error;rows.push(...(data||[]));if(!data||data.length<1000)break;
 }
 let pairs=0,learned=0;
 for(let i=0;i<rows.length;i++){
  const m=rows[i],question=String(m.body||'').trim().slice(0,1500);
  if(m.sender_type!=='customer'||!question||question.startsWith('[Attachment]')||question.startsWith('[ลูกค้าส่งไฟล์'))continue;
  const answers:string[]=[];
  for(let j=i+1;j<rows.length&&rows[j].sender_type!=='customer';j++){
   if(rows[j].sender_type==='admin'&&String(rows[j].body||'').trim())answers.push(String(rows[j].body).trim());
  }
  if(!answers.length)continue;
  pairs++;
  const answer=answers.join('\n').slice(0,4000);
  const {data:existing,error:ee}=await db.from('learning_candidates').select('id,status,source_message_id').eq('conversation_id',id).eq('question',question).limit(1).maybeSingle();
  if(ee)throw ee;
  if(existing){
   // Preserve reviewed decisions. Update only pending answers.
   if(existing.status==='pending'){
    const {error}=await db.from('learning_candidates').update({admin_answer:answer}).eq('id',existing.id).eq('status','pending');
    if(error)throw error;
   }
   continue;
  }
  const {error}=await db.from('learning_candidates').insert({conversation_id:id,customer_id:conv.customer_id,source_message_id:m.id,topic:'observe_history',question,admin_answer:answer,status:'pending'});
  if(error&&error.code!=='23505')throw error;
  if(!error)learned++;
 }
 const {error:writeError}=await db.from('chat_learning_state').upsert({conversation_id:id,analyzed_updated_at:conv.updated_at},{onConflict:'conversation_id'});
 if(writeError)throw writeError;
 return {messages:rows.length,pairs,learned};
}
export async function safelyAnalyzeChat(db:any,id:string){
 try{await analyzeChat(db,id)}catch{console.error('automatic_chat_learning_failed')}
}
export async function analyzePendingChats(db:any){
 const {data,error}=await db.from('conversations').select('id,updated_at,ai_mode').neq('ai_mode','human').order('updated_at',{ascending:false}).limit(1000);
 if(error)throw error;
 const {data:states,error:se}=await db.from('chat_learning_state').select('conversation_id,analyzed_updated_at').limit(10000);
 if(se)throw se;
 const done=new Map((states||[]).map((x:any)=>[x.conversation_id,x.analyzed_updated_at]));
 const pending=(data||[]).filter((x:any)=>done.get(x.id)!==x.updated_at).slice(0,100);
 for(let i=0;i<pending.length;i+=5)await Promise.all(pending.slice(i,i+5).map((x:any)=>safelyAnalyzeChat(db,x.id)));
}
