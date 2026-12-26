import {NextResponse} from 'next/server';
import {loadFacebookConfig} from '../../../lib/facebook-config';

export const dynamic='force-dynamic';

async function readJson(url:string){
 const r=await fetch(url,{cache:'no-store'});
 const data=await r.json().catch(()=>({}));
 return {ok:r.ok,status:r.status,data};
}

export async function GET(){
 try{
  const c=await loadFacebookConfig();

  if(!c.pageAccessToken){
   return NextResponse.json({ok:false,step:'config',error:'ไม่มี Page Access Token'},{status:400});
  }
  if(!c.pageId){
   return NextResponse.json({ok:false,step:'config',error:'ไม่มี Page ID'},{status:400});
  }

  const token=encodeURIComponent(c.pageAccessToken);
  const pageId=encodeURIComponent(c.pageId);

  const page=await readJson(
   `https://graph.facebook.com/v24.0/${pageId}?fields=id,name&access_token=${token}`
  );

  if(!page.ok){
   return NextResponse.json({
    ok:false,
    step:'page',
    httpStatus:page.status,
    facebookError:page.data?.error||page.data
   },{status:502});
  }

  const conversations=await readJson(
   `https://graph.facebook.com/v24.0/${pageId}/conversations?platform=messenger&fields=id,participants,updated_time&limit=10&access_token=${token}`
  );

  if(!conversations.ok){
   return NextResponse.json({
    ok:false,
    step:'conversations',
    page:{id:page.data?.id,name:page.data?.name},
    httpStatus:conversations.status,
    facebookError:conversations.data?.error||conversations.data
   },{status:502});
  }

  const rows=conversations.data?.data||[];

  return NextResponse.json({
   ok:true,
   page:{id:page.data?.id,name:page.data?.name},
   conversationsReturned:rows.length,
   hasNextPage:!!conversations.data?.paging?.next,
   sample:rows.slice(0,3).map((x:any)=>({
    id:x.id,
    updated_time:x.updated_time,
    participants:(x.participants?.data||[]).map((y:any)=>({
     id:y.id,
     name:y.name
    }))
   }))
  });
 }catch(e:any){
  return NextResponse.json({
   ok:false,
   step:'server',
   error:e?.message||'unknown error'
  },{status:500});
 }
}
