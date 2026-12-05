import {randomUUID} from 'node:crypto';

export const monterreyDay = instant => new Intl.DateTimeFormat('en-CA',{
  timeZone:'America/Monterrey',year:'numeric',month:'2-digit',day:'2-digit'
}).format(instant);

export const dayShift = (date,days) => new Date(Date.parse(date+'T12:00:00Z')+days*86400000).toISOString().slice(0,10);

export function availability(operation,instant,cycleId=randomUUID()) {
  const confirmedAt=monterreyDay(instant),days=operation==='Renta'?30:90;
  return {cycleId,confirmedAt,dueDate:dayShift(confirmedAt,days),reminderDate:dayShift(confirmedAt,days-7),pauseDate:dayShift(confirmedAt,days+1)};
}

// A scheduled caller may invoke this repeatedly. No schedule is installed here.
export async function runF04Maintenance({db,clock=()=>new Date(),limit=100}) {
  const today=monterreyDay(clock());
  if(!Number.isInteger(limit)||limit<1||limit>500)throw Error('Límite de lote inválido.');
  return db.transaction(async tx=>{
    const {rows}=await tx.query(`SELECT l.id,l.details,a.email FROM listings l
      JOIN accounts a ON a.id=l.owner
      WHERE l.state='publicado' AND (
        (l.details->>'pauseDate')::date <= $1::date OR
        ((l.details->>'dueDate')::date - 7 <= $1::date AND (l.details->>'dueDate')::date >= $1::date
         AND NOT EXISTS (SELECT 1 FROM listing_reminders r WHERE r.listing=l.id AND
           r.cycle_key=coalesce(l.details->>'cycleId',(l.details->>'confirmedAt')||':'||(l.details->>'dueDate'))))
      ) ORDER BY l.id LIMIT $2 FOR UPDATE OF l SKIP LOCKED`,[today,limit]);
    let paused=0,queued=0;
    for(const item of rows){
      if(item.details.pauseDate<=today){
        const result=await tx.query("UPDATE listings SET state='pausado',revision=revision+1 WHERE id=$1 AND state='publicado' AND details->>'pauseDate'=$2",[item.id,item.details.pauseDate]);
        paused+=result.rowCount;
      }else if(item.details.dueDate>=today){
        const cycle=item.details.cycleId||item.details.confirmedAt+':'+item.details.dueDate;
        const result=await tx.query(`INSERT INTO listing_reminders(id,listing,cycle_key,recipient,due_date)
          VALUES($1,$2,$3,$4,$5) ON CONFLICT(listing,cycle_key) DO NOTHING`,[randomUUID(),item.id,cycle,item.email,item.details.dueDate]);
        queued+=result.rowCount;
      }
    }
    return {today,examined:rows.length,queued,paused,more:rows.length===limit};
  });
}

// Wire to the O03 sender only after its remitente and delivery contract are approved.
export async function deliverF04Reminders({db,mail,clock=()=>new Date(),limit=10}) {
  if(typeof mail!=='function')throw Error('Falta el remitente O03.');
  if(!Number.isInteger(limit)||limit<1||limit>100)throw Error('Límite de lote inválido.');
  let sent=0,failed=0;const seen=[];
  for(let index=0;index<limit;index++){
    const result=await db.transaction(async tx=>{
      const {rows:[r]}=await tx.query(`SELECT r.id,r.cycle_key,r.recipient,r.due_date,l.details,l.state
        FROM listing_reminders r JOIN listings l ON l.id=r.listing
        WHERE r.sent IS NULL AND r.attempts<5 AND r.id <> ALL($1::uuid[]) ORDER BY r.created,r.id
        LIMIT 1 FOR UPDATE OF l,r SKIP LOCKED`,[seen]);
      if(!r)return 'empty';
      seen.push(r.id);
      if(r.state!=='publicado'||(r.details.cycleId||r.details.confirmedAt+':'+r.details.dueDate)!==r.cycle_key||String(r.due_date).slice(0,10)<monterreyDay(clock())){
        await tx.query("UPDATE listing_reminders SET attempts=5,last_error='Ciclo inactivo; no enviar' WHERE id=$1",[r.id]);
        return 'skipped';
      }
      try{
        await mail(r.recipient,'Confirma la disponibilidad de tu inmueble','Tu anuncio «'+r.details.title+'» necesita confirmación de disponibilidad a más tardar el '+r.due_date+'. Ingresa a Mis inmuebles para reconfirmar.',r.id);
        await tx.query('UPDATE listing_reminders SET sent=now(),attempts=attempts+1,last_error=NULL WHERE id=$1',[r.id]);
        return 'sent';
      }catch(e){
        await tx.query('UPDATE listing_reminders SET attempts=attempts+1,last_error=$2 WHERE id=$1',[r.id,String(e.message||'Fallo de correo').slice(0,200)]);
        return 'failed';
      }
    });
    if(result==='empty')break;
    if(result==='sent')sent++;
    if(result==='failed')failed++;
  }
  return {sent,failed};
}
