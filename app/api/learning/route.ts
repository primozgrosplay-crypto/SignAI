import {NextResponse} from 'next/server';
import {approveLearning,createLearning,listLearning,updateLearning} from '../../../lib/test-store';
export async function GET(){return NextResponse.json({items:listLearning()});}
export async function POST(req:Request){const b=await req.json();if(b.action==='create')return NextResponse.json({item:createLearning(b.item||{})});if(b.action==='update')return NextResponse.json({item:updateLearning(b.id,b.patch||{})});if(b.action==='approve')return NextResponse.json(approveLearning(b.id,b.title||'',b.content||'',b.keywords||[])||{error:'not found'},{status:200});return NextResponse.json({error:'unknown action'},{status:400});}
