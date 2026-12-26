import {NextResponse} from "next/server";
import {defaultKnowledge,nextQuestion,needed,Req} from "../../../lib/sign-domain";
import {loadProviderConfig} from "../../../lib/provider-settings";
import {reserveFreeRequest} from '../../../lib/cost-reservation';
import {freeRouterBody} from '../../../lib/cost-guard.mjs';

type ProviderResult={ok:boolean;provider:string;model:string;text?:string;reason:string};

function diagnostics(messages:any[], reqs:Req[], knowledge:any[], mode:string, reason:string, provider:string, attempts:any[]=[]){
 const last=String(messages?.at(-1)?.text||'');
 const priceAsk=/ราคา|เท่าไหร่|กี่บาท|งบ|ส่วนลด/.test(last);
 const unknown=knowledge.length===0;
 const coreKeys=new Set(reqs.filter(x=>needed.includes(x.key)).map(x=>x.key));
 const missing=Math.max(0,needed.length-coreKeys.size);
 let confidence=0.92;if(unknown)confidence-=0.25;if(missing>=4)confidence-=0.10;if(mode!=='ai')confidence-=0.12;
 confidence=Math.max(.25,Math.min(.98,confidence));
 const autoLearningReasons:string[]=[];
 if(unknown)autoLearningReasons.push('ไม่พบ Knowledge ที่ตรงกับคำถาม');
 if(confidence<.65)autoLearningReasons.push('AI Confidence ต่ำ');
 if(reason && reason!=='OK' && reason!=='NO_PROVIDER_CONFIGURED')autoLearningReasons.push(`AI fallback: ${reason}`);
 return {confidence:Number(confidence.toFixed(2)),knowledgeMatch:!unknown,priceAsk,autoLearningReasons,shouldAutoLearn:autoLearningReasons.length>0,provider,attempts};
}
function outputText(data:any){if(typeof data?.output_text==='string'&&data.output_text.trim())return data.output_text.trim();for(const item of data?.output||[])for(const c of item?.content||[])if(c?.type==='output_text'&&c?.text)return String(c.text).trim();return '';}
function promptText(messages:any[],instructions:string){const history=messages.slice(-14).map((m:any)=>`${m.role==='customer'?'ลูกค้า':'ผู้ช่วย'}: ${String(m.text||'')}`).join('\n');return `${instructions}\n\nบทสนทนาล่าสุด:\n${history}\n\nตอบข้อความล่าสุดของลูกค้าเท่านั้น`}

async function gemini(messages:any[],instructions:string,p:any):Promise<ProviderResult>{
 const key=p.apiKey;if(!key)return {ok:false,provider:'Gemini',model:'-',reason:'NOT_CONFIGURED'};
 const primary=p.model||'gemini-3.5-flash-lite';const models=[primary,'gemini-3.5-flash-lite','gemini-3.8-flash','gemini-3.1-flash-lite','gemini-2.5-flash-lite'].filter((model,index,all)=>all.indexOf(model)===index);
 let lastReason='CONNECTION_FAILED';
 for(const model of models){
  try{const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({contents:[{role:'user',parts:[{text:promptText(messages,instructions)}]}],generationConfig:{maxOutputTokens:350,temperature:.35}})});if(!r.ok){lastReason=`HTTP_${r.status}`;if(r.status===401||r.status===403)break;continue;}const d=await r.json();const text=d?.candidates?.[0]?.content?.parts?.map((x:any)=>x.text||'').join('').trim();if(text)return {ok:true,provider:'Gemini',model,text,reason:'OK'};lastReason='EMPTY';}catch{lastReason='CONNECTION_FAILED'}
 }
 return {ok:false,provider:'Gemini',model:primary,reason:lastReason};
}
async function openRouter(messages:any[],instructions:string,p:any):Promise<ProviderResult>{
 const key=p.apiKey;if(!key)return {ok:false,provider:'OpenRouter',model:'-',reason:'NOT_CONFIGURED'};
 const model='openrouter/free';
 try{const r=await fetch('https://openrouter.ai/api/v1/chat/completions',{method:'POST',headers:{'Content-Type':'application/json','Authorization':`Bearer ${key}`,'HTTP-Referer':'http://localhost:3100','X-Title':'SignAI'},body:JSON.stringify(freeRouterBody([{role:'system',content:instructions},...messages.slice(-14).map((m:any)=>({role:m.role==='customer'?'user':'assistant',content:String(m.text||'')}))],350))});if(!r.ok)return {ok:false,provider:'OpenRouter',model,reason:`HTTP_${r.status}`};const d=await r.json();const text=String(d?.choices?.[0]?.message?.content||'').trim();return text?{ok:true,provider:'OpenRouter',model,text,reason:'OK'}:{ok:false,provider:'OpenRouter',model,reason:'EMPTY'};}catch{return {ok:false,provider:'OpenRouter',model,reason:'CONNECTION_FAILED'}}
}
async function cloudflare(messages:any[],instructions:string,p:any):Promise<ProviderResult>{
 const account=p.accountId,token=p.apiToken;if(!account||!token)return {ok:false,provider:'Cloudflare Workers AI',model:'-',reason:'NOT_CONFIGURED'};
 const model=p.model||'@cf/meta/llama-3.1-8b-instruct';
 try{const r=await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/ai/run/${model}`,{method:'POST',headers:{'Content-Type':'application/json','Authorization':`Bearer ${token}`},body:JSON.stringify({messages:[{role:'system',content:instructions},...messages.slice(-14).map((m:any)=>({role:m.role==='customer'?'user':'assistant',content:String(m.text||'')}))],max_tokens:350,temperature:.35})});if(!r.ok)return {ok:false,provider:'Cloudflare Workers AI',model,reason:`HTTP_${r.status}`};const d=await r.json();const text=String(d?.result?.response||'').trim();return text?{ok:true,provider:'Cloudflare Workers AI',model,text,reason:'OK'}:{ok:false,provider:'Cloudflare Workers AI',model,reason:'EMPTY'};}catch{return {ok:false,provider:'Cloudflare Workers AI',model,reason:'CONNECTION_FAILED'}}
}
async function compatibleChat(provider:string,endpoint:string,messages:any[],instructions:string,p:any):Promise<ProviderResult>{
 const key=p.apiKey;if(!key)return {ok:false,provider,model:'-',reason:'NOT_CONFIGURED'};const model=p.model;
 try{const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json','Authorization':`Bearer ${key}`},body:JSON.stringify({model,messages:[{role:'system',content:instructions},...messages.slice(-14).map((m:any)=>({role:m.role==='customer'?'user':'assistant',content:String(m.text||'')}))],max_tokens:350,temperature:.35})});if(!r.ok)return {ok:false,provider,model,reason:`HTTP_${r.status}`};const d=await r.json();const text=String(d?.choices?.[0]?.message?.content||'').trim();return text?{ok:true,provider,model,text,reason:'OK'}:{ok:false,provider,model,reason:'EMPTY'};}catch{return {ok:false,provider,model,reason:'CONNECTION_FAILED'}}
}
async function groq(messages:any[],instructions:string,p:any){return compatibleChat('Groq','https://api.groq.com/openai/v1/chat/completions',messages,instructions,p)}
async function sambaNova(messages:any[],instructions:string,p:any){return compatibleChat('SambaNova','https://api.sambanova.ai/v1/chat/completions',messages,instructions,p)}
async function cohere(messages:any[],instructions:string,p:any):Promise<ProviderResult>{
 const key=p.apiKey;if(!key)return {ok:false,provider:'Cohere',model:'-',reason:'NOT_CONFIGURED'};const model=p.model;
 try{const r=await fetch('https://api.cohere.com/v2/chat',{method:'POST',headers:{'Content-Type':'application/json','Authorization':`Bearer ${key}`},body:JSON.stringify({model,messages:[{role:'system',content:instructions},...messages.slice(-14).map((m:any)=>({role:m.role==='customer'?'user':'assistant',content:String(m.text||'')}))],max_tokens:350,temperature:.35})});if(!r.ok)return {ok:false,provider:'Cohere',model,reason:`HTTP_${r.status}`};const d=await r.json();const text=String(d?.message?.content?.map((x:any)=>x.text||'').join('')||'').trim();return text?{ok:true,provider:'Cohere',model,text,reason:'OK'}:{ok:false,provider:'Cohere',model,reason:'EMPTY'};}catch{return {ok:false,provider:'Cohere',model,reason:'CONNECTION_FAILED'}}
}

async function openAI(messages:any[],instructions:string,p:any):Promise<ProviderResult>{
 const key=p.apiKey;if(!key)return {ok:false,provider:'OpenAI',model:'-',reason:'NOT_CONFIGURED'};if(p.freeOnly)return {ok:false,provider:'OpenAI',model:p.model||'-',reason:'FREE_ONLY_BLOCKED'};const model=p.model||'gpt-5.6';
 try{const input=messages.slice(-14).map((m:any)=>({role:m.role==='customer'?'user':'assistant',content:String(m.text||'')}));const r=await fetch('https://api.openai.com/v1/responses',{method:'POST',headers:{'Content-Type':'application/json','Authorization':`Bearer ${key}`},body:JSON.stringify({model,instructions,input,max_output_tokens:350})});if(!r.ok)return {ok:false,provider:'OpenAI',model,reason:`HTTP_${r.status}`};const d=await r.json();const text=outputText(d);return text?{ok:true,provider:'OpenAI',model,text,reason:'OK'}:{ok:false,provider:'OpenAI',model,reason:'EMPTY'};}catch{return {ok:false,provider:'OpenAI',model,reason:'CONNECTION_FAILED'}}
}

function validate(text:string){
 const violations:string[]=[];
 // Block concrete prices, discounts, and unsupported promises before customer sees them.
 if(/(?:฿|บาท)\s*\d|\d[\d,.]*\s*(?:บาท|฿)/i.test(text))violations.push('PRICE');
 if(/(?:ลด|ส่วนลด)\s*\d+\s*%/i.test(text))violations.push('DISCOUNT');
 if(/(?:รับรอง|การันตี|แน่นอน).{0,20}(?:เสร็จ|ติดตั้ง|ส่งงาน)/i.test(text))violations.push('PROMISE');
 return {ok:violations.length===0,violations};
}

export async function POST(request:Request){
 const body=await request.json();const reqs:Req[]=body.requirements||[];const fallback=nextQuestion(reqs);const messages=body.messages||[];const selectedKnowledge=body.knowledge||defaultKnowledge;
 const knowledge=selectedKnowledge.map((k:any)=>`- [${k.id}] ${k.title}: ${k.content}`).join('\n')||'- ไม่มี Knowledge ที่ตรงโดยตรง';
 const instructions=`คุณคือ SignAI ผู้ช่วยฝ่ายขาย/แอดมินร้านทำป้ายไฟสั่งทำ custom ในประเทศไทย\nตอบภาษาไทยเป็นธรรมชาติ สุภาพ กระชับ ไม่พูดเหมือนแบบฟอร์ม และถามทีละเรื่องเมื่อทำได้\n\nกฎธุรกิจที่ห้ามฝ่าฝืน:\n1) ห้ามเสนอ เดา คำนวณ หรือบอกราคา/ช่วงราคา/ส่วนลด และห้ามเปิดเผยราคางานเก่า\n2) ห้ามรับปากวันผลิต วันเสร็จ วันติดตั้ง การรับประกัน หรือเงื่อนไขพิเศษที่ Knowledge ไม่ยืนยัน\n3) ห้ามเดาขนาดจริง วัสดุจริง หรือความแข็งแรงจากรูปอย่างเดียว\n4) ถ้าไม่แน่ใจ ให้ถามเพิ่มหรือแจ้งว่าจะส่งให้แอดมินตรวจ\n5) เมื่อข้อมูลหลักครบ ให้หยุดไล่ถามและแจ้งว่าจะส่งรายละเอียดให้แอดมินตรวจเพื่อประเมินราคา\n6) Customer Memory ใช้เพื่อความต่อเนื่องเท่านั้น ห้ามพูดข้อมูลส่วนตัวที่ไม่จำเป็น\n\nKnowledge ที่แอดมินอนุมัติ:\n${knowledge}\n\nCustomer Memory:\n${JSON.stringify(body.customerMemory||{})}\n\nRequirement ปัจจุบัน:\n${JSON.stringify(reqs)}\n\nคำถามถัดไปจาก Requirement Engine:\n${fallback}`;
 const cfg=loadProviderConfig();const order=cfg.order;
 const runners:any={gemini,openrouter:openRouter,cloudflare,groq,sambanova:sambaNova,cohere,openai:openAI};const attempts:any[]=[];
 for(const name of (process.env.SIGNAI_OFFLINE_PREVIEW==='1'?[]:order)){const run=runners[name];const pcfg=(cfg.providers as any)[name];if(!run||!pcfg?.enabled)continue;const guard=await reserveFreeRequest(name,pcfg);if(!guard.ok){attempts.push({provider:name,reason:guard.reason});continue;}const result:ProviderResult=await run(messages,instructions,pcfg);attempts.push({provider:result.provider,model:result.model,reason:result.reason});if(!result.ok||!result.text)continue;const check=validate(result.text);if(!check.ok){attempts[attempts.length-1].reason=`VALIDATION_BLOCKED_${check.violations.join('_')}`;continue;}return NextResponse.json({mode:'ai',model:result.model,answer:result.text,reason:'OK',...diagnostics(messages,reqs,selectedKnowledge,'ai','OK',result.provider,attempts)});}
 const configured=order.some(x=>{const p:any=(cfg.providers as any)[x];return p?.enabled&&(x==='cloudflare'?Boolean(p.accountId&&p.apiToken):Boolean(p.apiKey))});
 const reason=configured?'ALL_PROVIDERS_FAILED':'NO_PROVIDER_CONFIGURED';return NextResponse.json({mode:'local',model:'LOCAL',answer:fallback,reason,...diagnostics(messages,reqs,selectedKnowledge,'local',reason,'Local Brain',attempts)});
}
