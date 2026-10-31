import {NextResponse} from 'next/server';
import {listStoredKnowledge,saveKnowledge} from '../../../lib/test-store';
export async function GET(){return NextResponse.json({items:listStoredKnowledge()});}
export async function POST(req:Request){const b=await req.json();if(b.action==='save')return NextResponse.json({item:saveKnowledge(b.item||{})});return NextResponse.json({error:'unknown action'},{status:400});}
