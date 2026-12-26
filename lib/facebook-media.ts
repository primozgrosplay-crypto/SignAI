export type FacebookMedia={kind:'image'|'video'|'audio'|'file';url:string};
export function facebookCdnUrl(value:unknown):string{
 if(typeof value!=='string')return '';
 try{const u=new URL(value);const allowed=['fbcdn.net','fbsbx.com','cdninstagram.com','fbcdn-profile-a.akamaihd.net'];
  if(u.protocol!=='https:'||u.username||u.password||u.port||!allowed.some(h=>u.hostname===h||u.hostname.endsWith('.'+h)))return '';
  return u.toString();
 }catch{return ''}
}
export function facebookMedia(input:unknown):FacebookMedia[]{
 const raw=Array.isArray(input)?input:((input as any)?.data||[]);
 if(!Array.isArray(raw))return [];
 return raw.flatMap((a:any)=>{
  const url=facebookCdnUrl(a?.payload?.url||a?.image_data?.url||a?.video_data?.url||a?.file_url||a?.url);
  if(!url)return [];
  const type=String(a?.type||'').toLowerCase();
  const kind:FacebookMedia['kind']=type==='image'||a?.image_data?'image':type==='video'||a?.video_data?'video':type==='audio'?'audio':'file';
  return [{kind,url}];
 });
}
