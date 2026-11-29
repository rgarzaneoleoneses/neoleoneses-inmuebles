import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import sharp from 'sharp';
import {service} from '../server/portal.js';

test('dos cuentas, publicación, consentimiento, entrega y retiro',async t=>{
 const db=new PGlite();t.after(()=>db.close());
 await db.exec(readFileSync(new URL('../server/schema.sql',import.meta.url),'utf8'));
 const inbox=[];let unavailable=false;
 const app=service({db,secret:'solo-prueba',mail:async(to,subject,text)=>{
   if(unavailable)throw Error('correo de prueba temporalmente fuera de servicio');
   inbox.push({to,subject,text});
 }});
 async function register(email,phone){
   await app({op:'code',body:{email}});
   const code=inbox.at(-1).text.match(/\d{8}/)[0];
   const {session:token}=await app({op:'login',body:{email,code}});
   await assert.rejects(app({op:'login',body:{email,code}}));
   await app({op:'profile',token,body:{phone,name:'Cuenta de prueba',kind:'Asesor'}});
   return token;
 }
 const token=await register('a@example.invalid','8100000001'),other=await register('b@example.invalid','8100000002');
 const img=await sharp({create:{width:3,height:3,channels:3,background:'blue'}}).png().toBuffer();
 const data={title:'Anuncio de prueba',operation:'Venta',type:'Casa',town:'Santiago',area:'Zona de prueba',description:'Datos ficticios',price:100,photos:['data:image/png;base64,'+img.toString('base64')]};
 const {id}=await app({op:'save',token,body:{...data,state:'borrador'}});
 assert.deepEqual(await app({op:'catalog'}),[]);
 const update={...data,id,revision:1,state:'publicado'};
 await assert.rejects(app({op:'save',token,body:update}));
 await db.query('UPDATE accounts SET verified=true WHERE email=$1',['a@example.invalid']);
 await assert.rejects(app({op:'save',token:other,body:update}),{status:404});
 await app({op:'save',token,body:update});
 await assert.rejects(app({op:'save',token,body:update}),{status:409});
 assert.equal((await app({op:'catalog'})).length,1);
 const publicPage=await app({op:'listing',id});assert.ok(!publicPage.email&&!publicPage.phone);
 assert.ok((await app({op:'photo',id,photo:'0'})).image);
 const lead={name:'Visitante de prueba',phone:'8100000003',request:randomUUID(),action:'whatsapp',consent:true};
 for(const invalid of [{name:''},{phone:'123'},{email:'invalido'},{consent:false}])await assert.rejects(app({op:'lead',id,body:{...lead,...invalid}}));
 unavailable=true;
 const result=await app({op:'lead',id,body:lead});assert.match(result.whatsapp,/wa.me\/528100000001\?/);assert.ok(decodeURIComponent(result.whatsapp).includes(data.title));
 unavailable=false;await app({op:'retry'});await app({op:'lead',id,body:lead});
 const messages=inbox.filter(m=>m.subject.includes('Consulta'));assert.equal(messages.length,1);assert.equal(messages[0].to,'a@example.invalid');assert.match(messages[0].text,/Visitante de prueba/);
 const tel=await app({op:'lead',id,body:{...lead,action:'telefono',request:randomUUID(),email:'visitante@example.invalid'}});
 assert.equal(tel.phone,'528100000001');assert.match(inbox.at(-1).text,/visitante@example.invalid/);
 await app({op:'save',token,body:{...update,revision:2,state:'retirado'}});
 assert.deepEqual(await app({op:'catalog'}),[]);
 await assert.rejects(app({op:'listing',id}),{status:404});await assert.rejects(app({op:'lead',id,body:lead}),{status:404});
});
