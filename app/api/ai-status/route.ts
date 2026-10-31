import {NextResponse} from 'next/server';import {loadProviderConfig,publicConfig} from '../../../lib/provider-settings';
export const dynamic='force-dynamic';
export async function GET(){const c=loadProviderConfig(),pub:any=publicConfig(c);return NextResponse.json({configured:pub.providers.some((x:any)=>x.configured&&x.enabled),provider:'Multi-AI Router',model:'ตามลำดับ Provider',...pub,localFallback:true,responseValidator:true,freeOnlyGuard:true});}
