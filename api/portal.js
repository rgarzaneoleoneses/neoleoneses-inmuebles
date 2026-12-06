import {production} from '../server/runtime.js';
const reads=new Set(['me','mine','minePhotos','catalog','listing','photo','retry','f04Maintain']);
export const handlerFor = (getService) => async function handler(req,res){
  res.setHeader('Cache-Control','private, no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  try{
    const url=new URL(req.url,'https://portal.invalid'),op=url.searchParams.get('op');
    if(req.method!==(reads.has(op)?'GET':'POST'))return res.status(405).end();
    if(['retry','f04Maintain'].includes(op) && (!process.env.CRON_SECRET || req.headers.authorization!=='Bearer '+process.env.CRON_SECRET))return res.status(403).end();
    if(req.method==='POST'){
      if(req.headers.origin!=='https://'+req.headers.host || !req.headers['content-type']?.startsWith('application/json'))return res.status(403).end();
    }
    const token=/\bneo_session=([0-9a-f]{64})\b/.exec(req.headers.cookie||'')?.[1];
    const result=await getService()({op,body:req.body||{},token,ip:req.headers['x-vercel-forwarded-for']?.split(',')[0]||req.socket.remoteAddress,...Object.fromEntries(['id','photo','offset'].map(k=>[k,url.searchParams.get(k)||'']))});
    if(result.session||op==='logout'){
      res.setHeader('Set-Cookie','neo_session='+(result.session||'')+'; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age='+(result.session?604800:0));
      return res.json({ok:true});
    }
    if(result.image){res.setHeader('Content-Type','image/webp');return res.end(Buffer.from(result.image,'base64'));}
    res.json(result);
  }catch(e){
    // Leave credentials and query parameters out of logs while retaining the
    // database/network error code needed to diagnose production failures.
    let dbHost='invalid-url';
    try{dbHost=new URL(process.env.DATABASE_URL).hostname;}catch{}
    console.error('portal.error', {op:new URL(req.url,'https://portal.invalid').searchParams.get('op'),code:e.code||e.cause?.code||null,name:e.name,status:e.status||500,dbHost});
    res.status(e.status||500).json({error:e.status?e.message:'No se pudo completar la operación. Intenta de nuevo.'});
  }
}

export default handlerFor(production);
