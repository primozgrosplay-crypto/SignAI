import {NextResponse} from 'next/server';import {publicConfig} from '../../../lib/provider-settings';import {loadRuntimeProviderConfig} from '../../../lib/provider-store';
export const dynamic='force-dynamic';
export async function GET(){const c=await loadRuntimeProviderConfig(),pub:any=publicConfig(c);return NextResponse.json({configured:pub.providers.some((x:any)=>x.configured&&x.enabled),provider:'Multi-AI Router',model:'ตามลำดับ Provider',...pub,localFallback:true,responseValidator:true,freeOnlyGuard:true});}
