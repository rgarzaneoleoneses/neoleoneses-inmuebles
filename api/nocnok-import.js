import {createHash} from 'node:crypto';
import pg from 'pg';
import {createNocnokClient} from '../server/nocnok-client.mjs';
import {importSelected} from '../server/nocnok-import.mjs';

const pool = new pg.Pool({connectionString:process.env.DATABASE_URL,max:3});
const digest = value => createHash('sha256').update(value).digest('hex');
const db = {transaction:async work=>{
  const tx=await pool.connect();
  try {await tx.query('BEGIN');const result=await work(tx);await tx.query('COMMIT');return result;}
  catch(error){await tx.query('ROLLBACK');throw error;} finally {tx.release();}
}};

export default async function handler(req,res){
  res.setHeader('Cache-Control','private, no-store');
  try {
    if(!['GET','POST'].includes(req.method))return res.status(405).end();
    if(req.method==='POST' && (req.headers.origin!=='https://'+req.headers.host || !req.headers['content-type']?.startsWith('application/json')))return res.status(403).end();
    const token=/\bneo_session=([0-9a-f]{64})\b/.exec(req.headers.cookie||'')?.[1];
    if(!token)return res.status(401).json({error:'Inicia sesión con la cuenta de Rednorte.'});
    const {rows:[owner]}=await pool.query(`SELECT a.id,a.verified FROM accounts a JOIN sessions s ON s.owner=a.id
      WHERE s.hash=$1 AND s.expires>now() AND a.email='admin@rednorte.com.mx'`,[digest(token)]);
    if(!owner)return res.status(403).json({error:'Sólo la cuenta de Rednorte puede iniciar esta importación.'});
    const {rows:[counts]}=await pool.query(`SELECT count(*)::int AS total,
      count(*) FILTER (WHERE state='imported')::int AS imported,
      count(*) FILTER (WHERE state='skipped')::int AS skipped,
      count(*) FILTER (WHERE state IN ('pending','processing'))::int AS remaining
      FROM nocnok_import_queue WHERE owner=$1`,[owner.id]);
    if(req.method==='GET')return res.json({...counts,verified:owner.verified});
    if(!owner.verified)return res.status(409).json({error:'Confirma primero el WhatsApp de Rednorte para publicar sus propiedades.'});
    if(!process.env.NOCNOK_API_KEY)return res.status(503).json({error:'La conexión a NocNok aún no está configurada.'});
    const client=createNocnokClient({apiKey:process.env.NOCNOK_API_KEY});
    const {rows:jobs}=await pool.query(`UPDATE nocnok_import_queue SET state='processing',claimed_at=now()
      WHERE (owner,code) IN (SELECT owner,code FROM nocnok_import_queue WHERE owner=$1
        AND (state='pending' OR (state='processing' AND claimed_at<now()-interval '2 minutes'))
        ORDER BY code LIMIT 5 FOR UPDATE SKIP LOCKED) RETURNING code`,[owner.id]);
    for(const job of jobs){
      let state='imported',note=null;
      try {
        const result=await importSelected({client,db,ownerId:owner.id,codes:[job.code]});
        if(result.skipped.length){state=result.skipped[0].reason==='unavailable'?'pending':'skipped';note=result.skipped[0].reason;}
      } catch(error){state='pending';note='retry';console.error('nocnok.import.error',{code:error.code||null,name:error.name});}
      await pool.query(`UPDATE nocnok_import_queue SET state=$3,note=$4,completed_at=CASE WHEN $3 IN ('imported','skipped') THEN now() ELSE NULL END
        WHERE owner=$1 AND code=$2`,[owner.id,job.code,state,note]);
    }
    const {rows:[after]}=await pool.query(`SELECT count(*) FILTER (WHERE state='imported')::int AS imported,
      count(*) FILTER (WHERE state='skipped')::int AS skipped,
      count(*) FILTER (WHERE state IN ('pending','processing'))::int AS remaining
      FROM nocnok_import_queue WHERE owner=$1`,[owner.id]);
    res.json({...counts,...after,processed:jobs.length});
  } catch(error){
    console.error('nocnok.import.error',{code:error.code||null,name:error.name});
    res.status(500).json({error:'No se pudo avanzar la importación. Intenta de nuevo.'});
  }
}
