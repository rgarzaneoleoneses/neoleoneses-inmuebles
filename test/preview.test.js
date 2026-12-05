import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {runInNewContext} from 'node:vm';

test('filtros de recámaras distinguen anuncios sin dato',()=>{
  const source=readFileSync(new URL('../preview/search.js',import.meta.url),'utf8');
  const match=runInNewContext(source+'\nmatchesSearch');
  const base={operation:'Venta',town:'Monterrey',area:'Centro',type:'Casa',price:3000000,beds:3};
  assert.equal(match(base,{op:'Venta',town:'Monterrey',area:'Centro',type:'Casa',beds:'3',min:'2000000',max:'4000000'}),true);
  assert.equal(match(base,{beds:'4'}),false);
  assert.equal(match({...base,beds:null},{beds:'1'}),false);
  assert.equal(match({...base,beds:null},{beds:''}),true);
  assert.equal(match({...base,operation:'Renta'},{op:'Venta'}),false);
});

test('aviso simulado separa teléfono y WhatsApp de una misma ficha',async()=>{
  const source=readFileSync(new URL('../preview/model.js',import.meta.url),'utf8');
  const storage=new Map();
  const localStorage={getItem:key=>storage.get(key)||null,setItem:(key,value)=>storage.set(key,value)};
  const createReview=runInNewContext(source+'\ncreateReview',{localStorage,structuredClone,crypto:{randomUUID}});
  const review=createReview([],['Monterrey']);
  const email='asesor@example.invalid';
  await review.api('code',{email});await review.api('login',{email,code:'12345678'});
  await review.api('profile',{name:'Asesor de prueba',kind:'Asesor',phone:'8100000001'});
  const {id}=await review.api('save',{title:'Casa de prueba',town:'Monterrey',area:'Centro',type:'Casa',operation:'Venta',price:3000000,beds:'3',description:'Ficha ficticia',photos:['data:image/png;base64,AAAA'],state:'publicado'});
  const common={name:'Visitante de prueba',phone:'8100000002',email:'',consent:true};
  const phone=await review.api('lead',{...common,action:'telefono',request:randomUUID()},{id});
  const wa=await review.api('lead',{...common,action:'whatsapp',request:randomUUID()},{id});
  assert.equal(phone.lead.to,email);assert.equal(phone.lead.email,'');assert.equal(phone.lead.action,'telefono');
  assert.equal(wa.lead.action,'whatsapp');assert.equal(wa.lead.ref,id);assert.match(wa.message,/Casa de prueba/);assert.match(wa.message,new RegExp(id));
  assert.equal(review.inbox().length,2);
  await review.api('save',{title:'Casa de prueba',town:'Monterrey',area:'Centro',type:'Casa',operation:'Venta',price:3000000,beds:'3',description:'Ficha ficticia',id,revision:1,state:'retirado'});
  await assert.rejects(review.api('lead',{...common,action:'telefono',request:randomUUID()},{id}),/ya no está disponible/);
});

test('F04 preview separa pausa, reconfirmación y cierre de renta',async()=>{
  const source=readFileSync(new URL('../preview/model.js',import.meta.url),'utf8');
  const storage=new Map(),localStorage={getItem:key=>storage.get(key)||null,setItem:(key,value)=>storage.set(key,value)};
  const createReview=runInNewContext(source+'\ncreateReview',{localStorage,structuredClone,crypto:{randomUUID},Intl,Date});
  const review=createReview([],['Monterrey']);
  await review.api('code',{email:'a@example.invalid'});await review.api('login',{email:'a@example.invalid',code:'12345678'});
  await review.api('profile',{name:'Cuenta A',kind:'Asesor',phone:'8100000001'});
  const data={title:'Departamento ficticio',town:'Monterrey',area:'Centro',type:'Departamento',operation:'Renta',price:10000,description:'Sólo prueba',photos:['data:image/png;base64,AAAA'],state:'publicado'};
  const {id}=await review.api('save',data);
  let item=(await review.api('mine'))[0];assert.ok(item.details.dueDate);assert.equal(review.published().length,1);
  await review.api('transition',{id,revision:item.revision,action:'pause'});
  assert.equal(review.published().length,0);await assert.rejects(review.api('listing',{}, {id}),/ya no está disponible/);
  item=(await review.api('mine'))[0];await review.api('transition',{id,revision:item.revision,action:'republish'});
  item=(await review.api('mine'))[0];assert.equal(item.state,'publicado');assert.equal(review.published().length,1);
  await review.api('transition',{id,revision:item.revision,action:'reconfirm'});
  item=(await review.api('mine'))[0];await review.api('transition',{id,revision:item.revision,action:'close'});
  item=(await review.api('mine'))[0];assert.equal(item.state,'rentado');assert.equal(review.published().length,0);
  await assert.rejects(review.api('transition',{id,revision:item.revision,action:'republish'}),/Transición no permitida/);
});

test('F04 preview tiene aviso D−7 y venta vencida en cuenta ficticia',async()=>{
  const source=readFileSync(new URL('../preview/model.js',import.meta.url),'utf8');
  const storage=new Map(),localStorage={getItem:key=>storage.get(key)||null,setItem:(key,value)=>storage.set(key,value)};
  const createReview=runInNewContext(source+'\ncreateReview',{localStorage,structuredClone,crypto:{randomUUID},Intl,Date});
  const review=createReview([{photos:['data:image/webp;base64,AAAA']}],['Monterrey'],{f04Examples:true});
  await review.api('code',{email:'f04@example.invalid'});
  await review.api('login',{email:'f04@example.invalid',code:'12345678'});
  const items=await review.api('mine');
  assert.equal(items.length,2);
  assert.equal(items.find(x=>x.details.operation==='Renta').reminder,true);
  assert.equal(items.find(x=>x.details.operation==='Venta').state,'pausado');
});
