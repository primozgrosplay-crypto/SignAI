import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

export type StoredMessage={id:string;role:'customer'|'ai'|'admin';text:string;createdAt:string};
export type TestCustomer={id:string;name:string;summary:string;facts:string[];createdAt:string;updatedAt:string};
export type TestSession={id:string;customerId:string;messages:StoredMessage[];requirements:any[];createdAt:string;updatedAt:string};
export type LearningCandidate={id:string;question:string;aiAnswer:string;adminAnswer:string;reason:string;source:'test_chat'|'manual'|'auto'|'admin_correction';status:'waiting'|'review'|'approved'|'ignored';count:number;createdAt:string;updatedAt:string};
export type StoredKnowledge={id:string;title:string;category:string;content:string;keywords:string[];status:'approved'|'draft';sourceCandidateId?:string;createdAt:string;updatedAt:string};
type Store={customers:TestCustomer[];sessions:TestSession[];learningCandidates:LearningCandidate[];knowledge:StoredKnowledge[]};
const file=path.join(process.cwd(),process.env.SIGNAI_LOCAL_DEV==='1'?'.signai-local/app-data':'data','signai-local.json');
const empty=():Store=>({customers:[],sessions:[],learningCandidates:[],knowledge:[]});
function normalize(raw:any):Store{return {customers:Array.isArray(raw?.customers)?raw.customers:[],sessions:Array.isArray(raw?.sessions)?raw.sessions:[],learningCandidates:Array.isArray(raw?.learningCandidates)?raw.learningCandidates:[],knowledge:Array.isArray(raw?.knowledge)?raw.knowledge:[]};}
function ensure(){fs.mkdirSync(path.dirname(file),{recursive:true});if(!fs.existsSync(file))fs.writeFileSync(file,JSON.stringify(empty(),null,2),'utf8');}
function read():Store{ensure();try{return normalize(JSON.parse(fs.readFileSync(file,'utf8')))}catch{return empty()}}
function write(s:Store){ensure();fs.writeFileSync(file,JSON.stringify(s,null,2),'utf8')}
const id=()=>crypto.randomUUID();
export function listCustomers(){return read().customers.sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));}
export function createCustomer(name='ลูกค้าทดลอง'){const s=read(),now=new Date().toISOString();const c:TestCustomer={id:id(),name,summary:'ยังไม่มีสรุป',facts:[],createdAt:now,updatedAt:now};s.customers.push(c);write(s);return c;}
export function getCustomer(customerId:string){return read().customers.find(x=>x.id===customerId)||null;}
export function saveMemory(customerId:string,summary:string,facts:string[]){const s=read(),c=s.customers.find(x=>x.id===customerId);if(!c)return null;c.summary=summary||c.summary;c.facts=[...new Set(facts.filter(Boolean))].slice(0,20);c.updatedAt=new Date().toISOString();write(s);return c;}
export function createSession(customerId:string){const s=read(),now=new Date().toISOString();const session:TestSession={id:id(),customerId,messages:[],requirements:[],createdAt:now,updatedAt:now};s.sessions.push(session);write(s);return session;}
export function getSession(sessionId:string){return read().sessions.find(x=>x.id===sessionId)||null;}
export function saveSession(sessionId:string,messages:StoredMessage[],requirements:any[]){const s=read(),x=s.sessions.find(x=>x.id===sessionId);if(!x)return null;x.messages=messages;x.requirements=requirements;x.updatedAt=new Date().toISOString();const c=s.customers.find(c=>c.id===x.customerId);if(c)c.updatedAt=x.updatedAt;write(s);return x;}
export function customerSessions(customerId:string){return read().sessions.filter(x=>x.customerId===customerId).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));}
export function listLearning(){return read().learningCandidates.sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));}
export function createLearning(input:Partial<LearningCandidate>){const s=read(),now=new Date().toISOString();const question=(input.question||'').trim();const existing=s.learningCandidates.find(x=>x.status!=='ignored'&&x.question.trim().toLowerCase()===question.toLowerCase());if(existing){existing.count+=1;existing.aiAnswer=input.aiAnswer||existing.aiAnswer;existing.reason=input.reason||existing.reason;existing.updatedAt=now;write(s);return existing;}const c:LearningCandidate={id:id(),question,aiAnswer:input.aiAnswer||'',adminAnswer:input.adminAnswer||'',reason:input.reason||'ส่งจาก Test Chat เพื่อให้แอดมินตรวจ',source:input.source||'test_chat',status:'waiting',count:1,createdAt:now,updatedAt:now};s.learningCandidates.push(c);write(s);return c;}
export function updateLearning(candidateId:string,patch:Partial<LearningCandidate>){const s=read(),c=s.learningCandidates.find(x=>x.id===candidateId);if(!c)return null;Object.assign(c,patch,{id:c.id,updatedAt:new Date().toISOString()});write(s);return c;}
export function listStoredKnowledge(){return read().knowledge.sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));}
export function saveKnowledge(input:Partial<StoredKnowledge>){const s=read(),now=new Date().toISOString();let k=input.id?s.knowledge.find(x=>x.id===input.id):undefined;if(k){Object.assign(k,input,{id:k.id,updatedAt:now});write(s);return k;}k={id:`KB-L-${String(s.knowledge.length+1).padStart(3,'0')}`,title:input.title||'ความรู้ใหม่',category:input.category||'เรียนรู้จากแชท',content:input.content||'',keywords:input.keywords||[],status:input.status||'draft',sourceCandidateId:input.sourceCandidateId,createdAt:now,updatedAt:now};s.knowledge.push(k);write(s);return k;}
export function approveLearning(candidateId:string,title:string,content:string,keywords:string[]){const s=read(),c=s.learningCandidates.find(x=>x.id===candidateId);if(!c)return null;const now=new Date().toISOString();const k:StoredKnowledge={id:`KB-L-${String(s.knowledge.length+1).padStart(3,'0')}`,title:title||c.question,category:'เรียนรู้จากแชท',content:content||c.adminAnswer,keywords:[...new Set(keywords.filter(Boolean))],status:'approved',sourceCandidateId:c.id,createdAt:now,updatedAt:now};s.knowledge.push(k);c.status='approved';c.adminAnswer=content||c.adminAnswer;c.updatedAt=now;write(s);return {candidate:c,knowledge:k};}
export function clearTestData(){write(empty());}
