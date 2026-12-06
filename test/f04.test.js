import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID,createHash} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {availability,runF04Maintenance,deliverF04Reminders,dayShift,monterreyDay} from '../server/f04.js';
import {service} from '../server/portal.js';
import {handlerFor} from '../api/portal.js';

async function fixture(operation='Renta'){
  const db=new PGlite();await db.exec(readFileSync(new URL('../server/schema.sql',import.meta.url),'utf8'));
  const owner=randomUUID(),id=randomUUID(),token='f04-test-token',initial=new Date('2026-12-01T18:00:00Z');
  await db.query('INSERT INTO accounts(id,email,name,phone,verified) VALUES($1,$2,$3,$4,true)',[owner,'due@example.invalid','Anunciante ficticio','528100000001']);
  await db.query("INSERT INTO sessions(hash,owner,expires) VALUES($1,$2,now()+interval '1 day')",[createHash('sha256').update(token).digest('hex'),owner]);
  const details={title:'Anuncio ficticio',town:'Monterrey',area:'Prueba',description:'Ejemplo',operation,price:100,...availability(operation,initial)};
  await db.query("INSERT INTO listings(id,owner,state,details,photos) VALUES($1,$2,'publicado',$3,$4)",[id,owner,JSON.stringify(details),JSON.stringify(['AAAA'])]);
  return {db,id,token,details};
}
const at=(date,hour='18:00:00')=>()=>new Date(date+'T'+hour+'Z');

test('F04: D−7 único, destinatario, reintento y cierre temporal de renta',async t=>{
  const {db,id,token,details}=await fixture();t.after(()=>db.close());
  assert.equal(details.dueDate,dayShift(details.confirmedAt,30));
  assert.equal(details.reminderDate,dayShift(details.dueDate,-7));
  assert.equal(details.pauseDate,dayShift(details.dueDate,1));
  assert.equal((await runF04Maintenance({db,clock:at(dayShift(details.reminderDate,-1))})).queued,0);
  assert.equal((await runF04Maintenance({db,clock:at(details.reminderDate)})).queued,1);
  assert.equal((await runF04Maintenance({db,clock:at(details.reminderDate)})).queued,0);
  let reminder=(await db.query('SELECT recipient,cycle_key,attempts,sent FROM listing_reminders')).rows[0];
  assert.equal(reminder.recipient,'due@example.invalid');assert.equal(reminder.cycle_key,details.cycleId);
  const app=service({db,mail:async()=>{},secret:'test',clock:at(details.reminderDate)});
  assert.equal((await app({op:'mine',token}))[0].reminder,true);
  assert.equal((await app({op:'catalog'})).length,1);
  let failing=true,delivery=[];
  const mail=async(...args)=>{delivery.push(args);if(failing)throw Error('correo simulado no disponible');};
  assert.deepEqual(await deliverF04Reminders({db,mail,clock:at(details.reminderDate)}),{sent:0,failed:1});
  reminder=(await db.query('SELECT attempts,last_error,sent FROM listing_reminders')).rows[0];
  assert.equal(reminder.attempts,1);assert.match(reminder.last_error,/simulado/);assert.equal(reminder.sent,null);
  failing=false;
  assert.deepEqual(await deliverF04Reminders({db,mail,clock:at(details.reminderDate)}),{sent:1,failed:0});
  assert.deepEqual(await deliverF04Reminders({db,mail,clock:at(details.reminderDate)}),{sent:0,failed:0});
  assert.equal(delivery.length,2);assert.equal(delivery[1][0],'due@example.invalid');assert.equal(delivery[0][3],delivery[1][3]);
  assert.equal((await runF04Maintenance({db,clock:at(details.dueDate)})).paused,0);
  assert.equal((await runF04Maintenance({db,clock:at(details.pauseDate)})).paused,1);
  assert.equal((await runF04Maintenance({db,clock:at(details.pauseDate)})).paused,0);
  assert.equal((await db.query('SELECT state,revision FROM listings WHERE id=$1',[id])).rows[0].state,'pausado');
  const expired=service({db,mail:async()=>{},secret:'test',clock:at(details.pauseDate)});
  assert.deepEqual(await expired({op:'catalog'}),[]);
  await assert.rejects(expired({op:'listing',id}),{status:404});
  await assert.rejects(expired({op:'lead',id}),{status:404});
});

test('F04: venta D+90/D+91, reconfirmación concurrente y ciclo antiguo sin correo',async t=>{
  const {db,id,token,details}=await fixture('Venta');t.after(()=>db.close());
  assert.equal(details.dueDate,dayShift(details.confirmedAt,90));
  assert.equal(details.pauseDate,dayShift(details.confirmedAt,91));
  const reminderDay=details.reminderDate;
  const first=await Promise.all([runF04Maintenance({db,clock:at(reminderDay)}),runF04Maintenance({db,clock:at(reminderDay)})]);
  assert.equal(first.reduce((n,x)=>n+x.queued,0),1);
  const app=service({db,mail:async()=>{},secret:'test',clock:at(reminderDay)});
  await app({op:'transition',token,body:{id,revision:1,action:'reconfirm'}});
  const newer=(await db.query('SELECT state,details FROM listings WHERE id=$1',[id])).rows[0];
  assert.notEqual(newer.details.cycleId,details.cycleId);
  assert.equal((await runF04Maintenance({db,clock:at(details.pauseDate)})).paused,0);
  assert.equal((await db.query('SELECT state FROM listings WHERE id=$1',[id])).rows[0].state,'publicado');
  const delivery=[];
  await deliverF04Reminders({db,clock:at(reminderDay),mail:async(...args)=>delivery.push(args)});
  assert.equal(delivery.length,0);
  assert.equal((await db.query('SELECT last_error FROM listing_reminders')).rows[0].last_error,'Ciclo inactivo; no enviar');
  const oldDue=details.dueDate;
  assert.equal((await runF04Maintenance({db,clock:at(dayShift(newer.details.dueDate,-7))})).queued,1);
  assert.equal((await db.query('SELECT count(*)::integer AS n FROM listing_reminders')).rows[0].n,2);
  assert.ok(newer.details.dueDate>oldDue);
});

test('F04: reconfirmar mientras se ejecuta la tarea conserva el ciclo vigente',async t=>{
  const {db,id,token,details}=await fixture('Renta');t.after(()=>db.close());
  const app=service({db,mail:async()=>{},secret:'test',clock:at(details.reminderDate)});
  const results=await Promise.all([
    runF04Maintenance({db,clock:at(details.reminderDate)}),
    app({op:'transition',token,body:{id,revision:1,action:'reconfirm'}})
  ]);
  assert.equal(results[1].state,'publicado');
  const current=(await db.query('SELECT details,state FROM listings WHERE id=$1',[id])).rows[0];
  assert.notEqual(current.details.cycleId,details.cycleId);
  assert.equal((await runF04Maintenance({db,clock:at(details.pauseDate)})).paused,0);
  const deliveries=[];
  await deliverF04Reminders({db,clock:at(details.reminderDate),mail:async(...args)=>deliveries.push(args)});
  assert.equal(deliveries.length,0);
  assert.equal((await db.query('SELECT state FROM listings WHERE id=$1',[id])).rows[0].state,'publicado');
});

test('F04: hora límite de Monterrey, sin tocar cerrados y reversión protegida',async t=>{
  assert.equal(monterreyDay(new Date('2026-12-05T05:59:59Z')),'2026-12-04');
  assert.equal(monterreyDay(new Date('2026-12-05T06:00:00Z')),'2026-12-05');
  const {db,id,details}=await fixture();t.after(()=>db.close());
  await db.query("UPDATE listings SET state='rentado' WHERE id=$1",[id]);
  assert.equal((await runF04Maintenance({db,clock:at(details.pauseDate)})).paused,0);
  assert.equal((await db.query('SELECT state FROM listings WHERE id=$1',[id])).rows[0].state,'rentado');
  await assert.rejects(db.exec(readFileSync(new URL('../server/migrations/001-f04-state.down.sql',import.meta.url),'utf8')));
  await db.exec('ROLLBACK');
  await db.exec(readFileSync(new URL('../server/migrations/002-f04-reminders.down.sql',import.meta.url),'utf8'));
  await db.query("UPDATE listings SET state='borrador' WHERE id=$1",[id]);
  await db.exec(readFileSync(new URL('../server/migrations/001-f04-state.down.sql',import.meta.url),'utf8'));
  await assert.rejects(db.query("UPDATE listings SET state='pausado' WHERE id=$1",[id]));
});

test('F04: tarea sin CRON_SECRET devuelve 403 antes del servicio',async()=>{
  let invoked=false;
  const handler=handlerFor(()=>{invoked=true;return async()=>({ok:true});});
  const req={url:'/api/portal?op=f04Maintain',method:'GET',headers:{},socket:{remoteAddress:'local'}};
  const res={setHeader(){},status(code){this.code=code;return this;},end(){this.ended=true;return this;}};
  await handler(req,res);
  assert.equal(res.code,403);assert.equal(invoked,false);
});

test('F04: migración incremental del log de avisos y reversión',async t=>{
  const db=new PGlite();t.after(()=>db.close());
  const schema=readFileSync(new URL('../server/schema.sql',import.meta.url),'utf8');
  const prior=schema.slice(0,schema.indexOf('CREATE TABLE IF NOT EXISTS listing_reminders'))+schema.slice(schema.indexOf('CREATE TABLE IF NOT EXISTS leads'));
  await db.exec(prior);
  await db.exec(readFileSync(new URL('../server/migrations/002-f04-reminders.sql',import.meta.url),'utf8'));
  assert.equal((await db.query("SELECT to_regclass('listing_reminders') AS found")).rows[0].found,'listing_reminders');
  await db.exec(readFileSync(new URL('../server/migrations/002-f04-reminders.down.sql',import.meta.url),'utf8'));
  assert.equal((await db.query("SELECT to_regclass('listing_reminders') AS found")).rows[0].found,null);
});
