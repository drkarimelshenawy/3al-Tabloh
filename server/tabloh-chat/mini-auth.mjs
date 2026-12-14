import {createHmac,timingSafeEqual} from 'node:crypto';
// Telegram Mini Apps: validate raw initData, never trust initDataUnsafe.
export function verifyInitData(raw,botToken,now=Date.now()){
 if(typeof raw!=='string'||!raw||raw.length>10000||typeof botToken!=='string')return null;
 try{
  const p=new URLSearchParams(raw),seen=new Set(),rows=[];
  for(const [k,v] of p){if(seen.has(k)||!/^[a-z_]+$/.test(k))return null;seen.add(k);if(k!=='hash')rows.push([k,v]);}
  const hash=p.get('hash'),stamp=p.get('auth_date');if(!/^[a-f0-9]{64}$/.test(hash||'')||!/^\d{1,12}$/.test(stamp||''))return null;
  const t=Number(stamp)*1000;if(t>now+30000||now-t>300000)return null;
  rows.sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
  const secret=createHmac('sha256','WebAppData').update(botToken).digest();
  const expected=createHmac('sha256',secret).update(rows.map(([k,v])=>k+'='+v).join('\n')).digest();
  if(!timingSafeEqual(expected,Buffer.from(hash,'hex')))return null;
  const user=JSON.parse(p.get('user')||'null');if(!Number.isSafeInteger(user?.id)||user.id<=0||user.is_bot===true)return null;
  return {channel:'telegram',actorId:String(user.id)};
 }catch{return null;}
}
