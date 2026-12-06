import { randomBytes, randomUUID, randomInt, createHash, createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import {availability,dayShift,monterreyDay,runF04Maintenance} from './f04.js';

const towns = new Set(JSON.parse(readFileSync(new URL('../municipios-nl.json', import.meta.url))).map(t => t.name));
const digest = text => createHash('sha256').update(text).digest('hex');
const uuid = s => typeof s === 'string' && /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(s);
const activeSql = n => `(l.details->>'pauseDate' IS NULL OR (l.details->>'pauseDate')::date > $${n}::date)`;
function need(ok, message, status = 400) { if (!ok) throw Object.assign(new Error(message), {status}); }
function field(value, max) {
  need(typeof value === 'string' && value.trim().length <= max, 'Revisa los campos del formulario.');
  return value.trim();
}
function emailOf(s) {
  const email = field(s,254).toLowerCase();
  need(/^[^\s@<>;,]+@[^\s@<>;,]+\.[^\s@<>;,]+$/u.test(email), 'Revisa el correo.');
  return email;
}
function phoneOf(s) {
  const phone = field(s,30).replace(/[ ()+-]/g,'');
  need(/^\d{10}$/.test(phone) || /^52\d{10}$/.test(phone), 'Usa un celular mexicano de 10 dígitos.');
  return phone.length === 10 ? '52' + phone : phone;
}
async function photosOf(values) {
  need(Array.isArray(values) && values.length <= 6,'Elige hasta seis fotos.');
  return Promise.all(values.map(async value => {
    if (typeof value === 'string' && /^https:\/\/s3\.amazonaws\.com\/nocnok-img\/[\w./%-]+$/i.test(value)) return value;
    need(typeof value === 'string' && value.length <= 650000 && /^data:image\/(jpeg|png|webp);base64,/.test(value),'Foto no válida.');
    try {
      const bytes = Buffer.from(value.split(',')[1],'base64');
      const image = sharp(bytes,{limitInputPixels:20000000});
      need(['jpeg','png','webp'].includes((await image.metadata()).format),'Formato no permitido.');
      return (await image.rotate().resize({width:1280,height:1280,fit:'inside',withoutEnlargement:true}).webp({quality:76}).toBuffer()).toString('base64');
    } catch { throw Object.assign(new Error('No se pudo leer una foto.'),{status:400}); }
  }));
}

export function service({db,mail,secret,clock=()=>new Date()}) {
  const query = (sql,args=[]) => db.query(sql,args);
  async function rate(key,max,minutes) {
    const {rows} = await query(`INSERT INTO limits VALUES ($1,1,now()+$2*interval '1 minute')
      ON CONFLICT(bucket) DO UPDATE SET count=CASE WHEN limits.expires<=now() THEN 1 ELSE limits.count+1 END,
      expires=CASE WHEN limits.expires<=now() THEN excluded.expires ELSE limits.expires END RETURNING count`,[digest(key),minutes]);
    need(rows[0].count<=max,'Demasiados intentos. Intenta más tarde.',429);
  }
  async function deliver(id) {
    // Lock the row for the duration of SMTP to prevent competing workers.
    await db.transaction(async tx=>{
      const {rows:[l]}=await tx.query('SELECT * FROM leads WHERE id=$1 AND sent IS NULL FOR UPDATE SKIP LOCKED',[id]);
      if (!l) return;
      await mail(l.recipient,'Consulta por tu inmueble en Neoleoneses',l.message,l.id);
      await tx.query('UPDATE leads SET sent=now() WHERE id=$1',[id]);
    });
  }
  return async function run({op,body={},token='',ip='local',id='',photo='',offset=0}) {
    if(op==='code'){
      const email=emailOf(body.email);
      await rate('login:'+ip,20,15); await rate('code:'+email,4,15);
      const code=String(randomInt(10000000,100000000));
      const hash=createHmac('sha256',secret).update(email+':'+code).digest('hex');
      await query("INSERT INTO codes VALUES($1,$2,now()+interval '10 minutes',0) ON CONFLICT(email) DO UPDATE SET hash=excluded.hash,expires=excluded.expires,attempts=0",[email,hash]);
      await mail(email,'Tu código de Neoleoneses Inmuebles','Tu código es '+code+'. Vence en 10 minutos.');
      return {ok:true};
    }
    if(op==='login'){
      const email=emailOf(body.email),code=field(body.code,8);
      await rate('attempt:'+ip,30,15);
      const hash=createHmac('sha256',secret).update(email+':'+code).digest('hex');
      const {rows}=await query("UPDATE codes SET attempts=attempts+1,expires=CASE WHEN hash=$2 THEN now() ELSE expires END WHERE email=$1 AND expires>now() AND attempts<6 RETURNING hash=$2 AS ok",[email,hash]);
      need(rows[0]?.ok,'Código incorrecto o vencido.',401);
      const {rows:[a]}=await query('INSERT INTO accounts(id,email) VALUES($1,$2) ON CONFLICT(email) DO UPDATE SET email=excluded.email RETURNING id',[randomUUID(),email]);
      const session=randomBytes(32).toString('hex');
      await query("INSERT INTO sessions VALUES($1,$2,now()+interval '7 days')",[digest(session),a.id]);
      return {session};
    }
    if(op==='catalog'){
      const start=Number(offset); need(Number.isSafeInteger(start)&&start>=0,'Página inválida.');
      return (await query(`SELECT l.id,l.details FROM listings l JOIN accounts a ON a.id=l.owner WHERE l.state='publicado' AND a.verified AND ${activeSql(2)} ORDER BY l.id LIMIT 24 OFFSET $1`,[start,monterreyDay(clock())])).rows;
    }
    if(['listing','photo','lead'].includes(op)){
      need(uuid(id),'Ficha no disponible.',404);
      const {rows:[l]}=await query(`SELECT l.id,l.details,jsonb_array_length(l.photos) AS count,a.name,a.kind,a.email,a.phone,
        CASE WHEN $2 BETWEEN 0 AND 5 THEN l.photos->>$2 ELSE NULL END AS image
        FROM listings l JOIN accounts a ON a.id=l.owner WHERE l.id=$1 AND l.state='publicado' AND ${activeSql(3)} AND a.verified`,[id,op==='photo' && /^[0-5]$/.test(photo)?Number(photo):-1,monterreyDay(clock())]);
      need(l,'Esta propiedad ya no está disponible.',404);
      if(op==='photo'){
        need(l.image,'Foto no disponible.',404);
        if (/^https:\/\/s3\.amazonaws\.com\/nocnok-img\/[\w./%-]+$/i.test(l.image)) {
          const response=await fetch(l.image,{signal:AbortSignal.timeout(8000),redirect:'error'});
          need(response.ok && Number(response.headers.get('content-length')||0)<12000000,'Foto no disponible.',404);
          const chunks=[];let size=0;
          for await(const chunk of response.body){size+=chunk.length;need(size<12000000,'Foto no disponible.',404);chunks.push(chunk);}
          const raw=Buffer.concat(chunks);
          try{return {image:(await sharp(raw,{limitInputPixels:20000000}).resize({width:1280,height:1280,fit:'inside',withoutEnlargement:true}).webp({quality:76}).toBuffer()).toString('base64')};}
          catch{need(false,'Foto no disponible.',404);}
        }
        return {image:l.image};
      }
      if(op==='listing')return {id,details:l.details,count:l.count,name:l.name,kind:l.kind};
      const name=field(body.name,100),phone=phoneOf(body.phone),email=body.email?emailOf(body.email):null;
      need(name.length>=2 && body.consent===true && uuid(body.request) && ['whatsapp','telefono'].includes(body.action),'Completa nombre, celular y autorización.');
      await rate('lead:'+ip,30,15);
      const msg='Propiedad: '+l.details.title+' ('+id+')\nNombre: '+name+'\nCelular: +'+phone+(email?'\nCorreo: '+email:'')+'\nAcción solicitada: '+body.action;
      const record=await query(`INSERT INTO leads(id,listing,visitor,phone,email,action,consent,recipient,message)
        SELECT $1,l.id,$3,$4,$5,$6,'contacto-v1',a.email,$7 FROM listings l JOIN accounts a ON a.id=l.owner
        WHERE l.id=$2 AND l.state='publicado' AND ${activeSql(9)} AND a.verified AND a.phone=$8 ON CONFLICT(id) DO NOTHING RETURNING id`,[body.request,id,name,phone,email,body.action,msg,l.phone,monterreyDay(clock())]);
      if(!record.rows.length){
        const prior=await query('SELECT id FROM leads WHERE id=$1 AND listing=$2 AND phone=$3 AND visitor=$4 AND email IS NOT DISTINCT FROM $5',[body.request,id,phone,name,email]);
        need(prior.rows.length,'Vuelve a abrir el formulario.',409);
      }
      try{await deliver(body.request);}catch{/* The persisted row remains pending for the scheduled retry. */}
      return {phone:l.phone,whatsapp:'https://wa.me/'+l.phone+'?text='+encodeURIComponent('Hola, vi '+l.details.title+' en Neoleoneses Inmuebles (ref. '+id+'). Me interesa la propiedad, ¿me puedes compartir más información?')};
    }
    if(op==='retry'){
      const pending=await query('SELECT id FROM leads WHERE sent IS NULL ORDER BY created LIMIT 10');
      for(const l of pending.rows){try{await deliver(l.id);}catch{/* retry at next run */}}
      return {ok:true};
    }
    if(op==='f04Maintain')return runF04Maintenance({db,clock});
    const {rows:[a]}=await query('SELECT a.* FROM accounts a JOIN sessions s ON s.owner=a.id WHERE s.hash=$1 AND s.expires>now()',[digest(token)]);
    need(a,'Ingresa con tu correo.',401);
    if(op==='logout'){await query('DELETE FROM sessions WHERE hash=$1',[digest(token)]);return {ok:true};}
    if(op==='me')return a;
    if(op==='profile'){
      const name=field(body.name,100), phone=phoneOf(body.phone);
      need(name.length>=2 && ['Asesor','Inmobiliaria'].includes(body.kind),'Revisa tu perfil.');
      await db.transaction(async tx=>{
        const {rows:[previous]}=await tx.query('SELECT phone FROM accounts WHERE id=$1 FOR UPDATE',[a.id]);
        if(previous.phone!==phone)await tx.query("UPDATE listings SET state='borrador',revision=revision+1 WHERE owner=$1 AND state='publicado'",[a.id]);
        await tx.query('UPDATE accounts SET name=$2,kind=$3,verified=verified AND phone=$4,phone=$4 WHERE id=$1',[a.id,name,body.kind,phone]);
      });
      return {ok:true};
    }
    if(op==='mine'){
      const today=monterreyDay(clock());
      const rows=(await query(`SELECT id,CASE WHEN state='publicado' AND NOT ${activeSql(2)} THEN 'pausado' ELSE state END AS state,details,revision FROM listings l WHERE owner=$1 ORDER BY id`,[a.id,today])).rows;
      return rows.map(item=>({...item,reminder:Boolean(item.state==='publicado'&&item.details.dueDate&&
        (item.details.reminderDate||dayShift(item.details.dueDate,-7))<=today&&item.details.dueDate>=today)}));
    }
    if(op==='minePhotos'){
      need(uuid(id),'Anuncio inválido.');
      const {rows:[item]}=await query('SELECT photos FROM listings WHERE id=$1 AND owner=$2',[id,a.id]);
      need(item,'Anuncio no disponible para esta cuenta.',404);
      return item.photos.map(image=>image.startsWith('https://')?image:'data:image/webp;base64,'+image);
    }
    if(op==='transition'){
      need(uuid(body.id)&&Number.isInteger(body.revision),'Anuncio inválido.');
      return db.transaction(async tx=>{
        const {rows:[owner]}=await tx.query('SELECT verified FROM accounts WHERE id=$1 FOR UPDATE',[a.id]);
        const {rows:[item]}=await tx.query('SELECT state,details,revision,jsonb_array_length(photos) AS count FROM listings WHERE id=$1 AND owner=$2 FOR UPDATE',[body.id,a.id]);
        need(item,'Anuncio no disponible.',404);need(item.revision===body.revision,'El anuncio cambió. Vuelve a abrirlo.',409);
        const today=monterreyDay(clock());
        const effective=item.state==='publicado'&&item.details.pauseDate&&item.details.pauseDate<=today?'pausado':item.state;
        let next=effective,details=item.details;
        if(body.action==='pause'){need(effective==='publicado','Sólo se puede pausar un anuncio publicado.',409);next='pausado';}
        else if(body.action==='reconfirm'){need(effective==='publicado','Sólo se puede reconfirmar un anuncio publicado.',409);details={...details,...availability(details.operation,clock())};}
        else if(body.action==='close'){need(['publicado','pausado'].includes(effective),'Este anuncio ya está cerrado.',409);next=details.operation==='Renta'?'rentado':'vendido';}
        else if(body.action==='withdraw'){need(!['vendido','rentado','retirado'].includes(effective),'Este anuncio ya está cerrado.',409);next='retirado';}
        else if(body.action==='republish'){
          need(effective==='pausado','Sólo se puede republicar un anuncio pausado.',409);
          need(owner.verified&&item.count>0&&item.details.town&&item.details.area&&item.details.price>0&&item.details.description,'Completa los datos y verifica tu WhatsApp antes de republicar.');
          next='publicado';details={...details,...availability(details.operation,clock())};
        } else need(false,'Acción desconocida.');
        await tx.query('UPDATE listings SET state=$2,details=$3,revision=revision+1 WHERE id=$1',[body.id,next,JSON.stringify(details)]);
        return {id:body.id,state:next,revision:item.revision+1,details};
      });
    }
    if(op==='save'){
      const title=field(body.title,120),town=field(body.town,80),area=field(body.area,100),description=field(body.description,3000);
      const price=Number(body.price), state=body.state;
      need(title.length>=2 && ['borrador','publicado','retirado'].includes(state),'Indica título y estado.');
      need(['Casa','Departamento','Terreno','Local','Oficina','Bodega'].includes(body.type)&&['Venta','Renta'].includes(body.operation),'Revisa tipo y operación.');
      need(Number.isFinite(price)&&price>=0 && (!town||towns.has(town)),'Revisa el municipio y precio.');
      const beds=body.beds===undefined||body.beds===''||body.beds===null?null:Number(body.beds);
      need(beds===null||(Number.isInteger(beds)&&beds>=0&&beds<=20),'Indica entre 0 y 20 recámaras, o deja el campo vacío.');
      const details={title,town,area,description,price,type:body.type,operation:body.operation,beds};
      const images=body.photos===undefined?null:await photosOf(body.photos);
      return db.transaction(async tx=>{
        const {rows:[owner]}=await tx.query('SELECT verified FROM accounts WHERE id=$1 FOR UPDATE',[a.id]);
        let current;
        if(body.id){
          need(uuid(body.id),'Anuncio inválido.');
          current=(await tx.query('SELECT state,details,revision,jsonb_array_length(photos) AS count FROM listings WHERE id=$1 AND owner=$2 FOR UPDATE',[body.id,a.id])).rows[0];
          need(current,'Anuncio no disponible.',404);need(current.revision===body.revision,'El anuncio cambió. Vuelve a abrirlo.',409);
          need(!['vendido','rentado','retirado'].includes(current.state),'Un anuncio cerrado no se puede editar.',409);
        }
        if(state==='publicado')need(owner.verified && town && area && price>0 && description && (images?.length??current?.count)>0,'Para publicar verifica tu WhatsApp y completa ubicación, precio, descripción y foto.');
        const next=state==='borrador'&&current?.state==='publicado'?'pausado':state;
        const today=monterreyDay(clock());
        const wasActive=current?.state==='publicado'&&(!current.details.pauseDate||current.details.pauseDate>today);
        if(state==='publicado'&&(!wasActive||current?.details.operation!==body.operation))Object.assign(details,availability(body.operation,clock()));
        else if(current?.details?.confirmedAt)Object.assign(details,{confirmedAt:current.details.confirmedAt,dueDate:current.details.dueDate,pauseDate:current.details.pauseDate});
        const key=body.id||randomUUID();
        if(current)await tx.query('UPDATE listings SET details=$2,state=$3,photos=coalesce($4::jsonb,photos),revision=revision+1 WHERE id=$1',[key,JSON.stringify(details),next,images===null?null:JSON.stringify(images)]);
        else await tx.query('INSERT INTO listings(id,owner,state,details,photos) VALUES($1,$2,$3,$4,$5)',[key,a.id,state,JSON.stringify(details),JSON.stringify(images||[])]);
        return {id:key};
      });
    }
    throw Object.assign(new Error('Ruta desconocida.'),{status:404});
  };
}
