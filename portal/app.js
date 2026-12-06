const el=id=>document.getElementById(id);
const review=window.portalReview;
const reviewSearch=review && createSearch(review);
let listingId,source='Enlace directo';
const money=new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN',maximumFractionDigits:2});
let editing=null, accountEmail='', offset=0, action, contact, busy=false, stagedPhotos=[], currentProfile;
let contacts={}, requestIds={};
function url(op,extra={}){return '/api/portal?'+new URLSearchParams({op,...extra});}
async function api(op,body,extra){
  if(review)return review.api(op,body,extra);
  const response=await fetch(url(op,extra),body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const data=await response.json();
  if(!response.ok)throw Object.assign(new Error(data.error||'No se pudo completar.'),{status:response.status});
  return data;
}
async function importApi(method){
  const response=await fetch('/api/nocnok-import',method==='POST'?{method,headers:{'Content-Type':'application/json'},body:'{}'}:{});
  const data=await response.json();
  if(!response.ok)throw Error(data.error||'No se pudo avanzar la importación.');
  return data;
}
function notice(s){el('notice').textContent=s;}
function node(tag,text){const n=document.createElement(tag);n.textContent=text;return n;}
function link(label,href){const a=node('a',label);a.href=review&&href.startsWith('?')?'#'+href.slice(1):href;return a;}
function fields(form){return Object.fromEntries(new FormData(form));}
function show(id,on=true){el(id).hidden=!on;}
async function perform(fn){
  if(busy)return;
  busy=true;
  try{notice('');await fn();}catch(e){notice(e.message);el('notice').scrollIntoView({block:'nearest'});}
  finally{busy=false;}
}
function submit(id,fn){el(id).onsubmit=e=>{e.preventDefault();perform(()=>fn(e))};}
function picture(id,index){const img=document.createElement('img');img.alt='Foto '+(index+1)+' de la propiedad';img.loading=index?'lazy':'eager';img.src=review?review.photo(id,index):url('photo',{id,photo:index});return img;}
async function catalog(){
  const rows=await api('catalog',undefined,{offset});show('more',rows.length===24);
  if(!rows.length&&!offset)el('cards').textContent='Aún no hay propiedades publicadas.';
  for(const r of rows){
    const a=link('','?id='+r.id+'&origen=Buscador');a.className='card';
    a.append(picture(r.id,0),node('h2',r.details.title),node('p',r.details.operation+' · '+money.format(r.details.price)+' · '+r.details.town));el('cards').append(a);
  }
  offset+=rows.length;
}
el('more').onclick=()=>perform(catalog);
async function ficha(){
  const l=await api('listing',undefined,{id:listingId});
  el('title').textContent=l.details.title;el('place').textContent=[l.details.operation,l.details.type,l.details.area,l.details.town,...(l.details.beds==null?[]:[l.details.beds+' recámaras'])].join(' · ');
  el('price').textContent=money.format(l.details.price)+' MXN'+(l.details.operation==='Renta'?' al mes':'');el('description').textContent=l.details.description;
  el('agency').textContent=l.name;el('recipient').textContent=l.name;
  for(let i=0;i<l.count;i++)el('photos').append(picture(l.id,i));
  show('listing');if(review)review.recordView(l.id,source);
}
function leadPreview(l){
  const box=node('div','');box.className='lead-preview';box.append(node('strong','Vista previa del correo al anunciante'),node('p','Para: '+l.to+'\nPropiedad: '+l.title+' · '+l.ref+'\nNombre: '+l.name+'\nCelular: +'+l.phone+(l.email?'\nCorreo: '+l.email:'')+'\nAcción: '+(l.action==='whatsapp'?'Enviar WhatsApp':'Ver teléfono')));return box;
}
function reveal(){
  if(review){
    el('result').replaceChildren(node('strong',action==='telefono'?contact.phone:'Mensaje que el visitante enviaría por WhatsApp'),node('p',action==='telefono'?'':contact.message),leadPreview(contact.lead));
    if(action==='telefono')review.recordInteraction('phone_reveal',contact.lead.request);
    else{
      const button=node('button','Simular clic a WhatsApp');button.type='button';
      button.onclick=()=>{review.recordInteraction('whatsapp_click',contact.lead.request);button.disabled=true;notice('Clic simulado. No se envió un mensaje ni se confirmó conversación.');};
      el('result').append(button);
    }
    show('lead',false);return;
  }
  const a=action==='whatsapp'?link('Abrir WhatsApp y enviar mi mensaje',contact.whatsapp):link('+'+contact.phone,'tel:+'+contact.phone);
  a.className='action';el('result').replaceChildren(a);show('lead',false);a.focus();
}
for(const [id,channel] of [['wa','whatsapp'],['tel','telefono']])el(id).onclick=()=>{
  action=channel;
  contact=contacts[channel]||null;
  if(contact)return reveal();
  el('result').replaceChildren();
  show('lead');el('continue').textContent=channel==='telefono'?'Continuar para ver teléfono':'Continuar a WhatsApp';el('lead').elements.name.focus();
};
submit('lead',async()=>{
  const data=fields(el('lead'));
  const request=requestIds[action] ||= crypto.randomUUID();
  contact=await api('lead',{...data,consent:el('lead').elements.consent.checked,request,action,source},{id:listingId});
  contacts[action]=contact;
  reveal();
});
submit('access',async()=>{
  accountEmail=el('access').elements.email.value;await api('code',{email:accountEmail});show('login');notice(review?'Código de muestra: 12345678. Escríbelo para entrar.':'Revisa tu correo para continuar.');el('login').elements.code.focus();
});
submit('login',async()=>{
  await api('login',{email:accountEmail,code:el('login').elements.code.value});await dashboard();
});
async function dashboard(){
  const a=await api('me');
  currentProfile=a;
  show('account');show('dashboard');show('access',false);show('login',false);
  for(const key of ['name','kind','phone'])el('profile').elements[key].value=a[key];
  el('verification').textContent=a.verified?(review?'WhatsApp de prueba guardado.':'WhatsApp verificado.'):a.phone?'WhatsApp pendiente de verificación por el equipo del portal. Puedes guardar borradores.':'Registra el WhatsApp donde recibirás las consultas.';
  if(!review && a.email==='admin@rednorte.com.mx'){
    let box=el('nocnokImport');if(!box){box=node('section','');box.id='nocnokImport';el('profile').after(box);}
    const progress=await importApi('GET');
    const button=node('button','Traer inmuebles desde NocNok');button.type='button';button.disabled=!a.verified||!progress.remaining;
    button.onclick=()=>perform(async()=>{
      button.disabled=true;
      try{
        let stalled=0,last=-1,current=progress;
        while(current.remaining && stalled<2){
          current=await importApi('POST');
          const done=current.imported+current.skipped;
          box.querySelector('p').textContent=`${done} de ${current.total} códigos revisados · ${current.imported} importados · ${current.skipped} excluidos.`;
          stalled=done===last?stalled+1:0;last=done;
        }
        notice(current.remaining?'La importación se detuvo temporalmente. Puedes reanudarla con el mismo botón.':'Importación terminada. Revisa los inmuebles publicados.');
        await dashboard();
      }finally{button.disabled=false;}
    });
    box.replaceChildren(node('h2','Inventario de Rednorte'),node('p',`${progress.imported+progress.skipped} de ${progress.total} códigos revisados · ${progress.imported} importados · ${progress.skipped} excluidos.`),button);
  }
  if(review){
    let inbox=el('reviewInbox');
    if(!inbox){inbox=node('section','');inbox.id='reviewInbox';el('dashboard').append(inbox);}
    const leads=review.inbox();inbox.replaceChildren(node('h2','Consultas recibidas'),...(leads.length?leads.map(l=>{
      const row=node('div','');row.append(leadPreview(l));
      const button=node('button','Confirmar conversación recibida (simulación)');button.type='button';button.className='quiet';
      button.disabled=review.metrics().some(e=>e.type==='conversation_received'&&e.request===l.request);
      button.onclick=()=>perform(async()=>{await api('confirmConversation',{request:l.request,evidence:'Confirmación ficticia del anunciante'});await dashboard();notice('Confirmación ficticia registrada.');});
      row.append(button);return row;
    }):[node('p','Todavía no hay consultas para esta cuenta.')]));
    let metrics=el('reviewMetrics');if(!metrics){metrics=node('section','');metrics.id='reviewMetrics';el('dashboard').append(metrics);}
    const events=review.metrics(),types=['listing_view','contact_request','phone_reveal','whatsapp_click','conversation_received'];
    const titles=['Vistas','Solicitudes','Teléfonos mostrados','Clics a WhatsApp','Conversaciones confirmadas'];
    const summary=node('p',types.map((type,i)=>titles[i]+': '+events.filter(e=>e.type===type).length).join(' · '));
    const table=document.createElement('table'),head=table.createTHead().insertRow();
    for(const title of ['Propiedad','Origen',...titles])head.append(node('th',title));
    const groups=new Map();for(const event of events){const key=JSON.stringify([event.listingId,event.source]);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(event);}
    const tableBody=table.createTBody();
    for(const [key,rows] of groups){const tr=tableBody.insertRow();for(const value of [...JSON.parse(key),...types.map(type=>rows.filter(e=>e.type===type).length)])tr.append(node('td',String(value)));}
    const scroll=node('div','');scroll.className='metrics-table';scroll.append(table);
    const channels=node('p',['telefono','whatsapp'].map(channel=>{
      const subset=events.filter(e=>e.channel===channel);
      return (channel==='telefono'?'Teléfono':'WhatsApp')+': '+subset.filter(e=>e.type==='contact_request').length+' solicitudes · '+subset.filter(e=>e.type===(channel==='telefono'?'phone_reveal':'whatsapp_click')).length+' interacciones · '+subset.filter(e=>e.type==='conversation_received').length+' confirmadas';
    }).join(' | '));
    metrics.replaceChildren(node('h2','Medición ficticia de mi cuenta'),node('p','Sólo este navegador. Sin envío de eventos ni confirmación automática de conversaciones.'),summary,scroll,node('h3','Por canal'),channels);
  }
  const list=await api('mine');el('mine').replaceChildren();
  for(const item of list){
    const row=node('div','');row.className='card';
    row.append(node('h3',item.details.title),node('p',item.state+(item.details.dueDate&&item.state==='publicado'?' · reconfirmar el '+item.details.dueDate:'')));
    if(item.reminder)row.append(node('p','Aviso: faltan 7 días o menos para confirmar disponibilidad. Si no confirmas antes del '+item.details.pauseDate+', el anuncio se pausará.'));
    if(item.state==='pausado'&&item.details.pauseDate<=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Monterrey',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()))row.append(node('p','Plazo vencido · anuncio pausado. Reconfirma para publicarlo de nuevo.'));
    if(!['vendido','rentado','retirado'].includes(item.state)){
      const edit=node('button','Editar');edit.className='quiet';edit.onclick=()=>perform(()=>editor(item));row.append(edit);
      const controls={publicado:[['Pausar','pause'],['Confirmar disponibilidad','reconfirm'],[item.details.operation==='Renta'?'Rentado':'Vendido','close'],['Retirar','withdraw']],pausado:[['Reconfirmar y publicar','republish'],[item.details.operation==='Renta'?'Rentado':'Vendido','close'],['Retirar','withdraw']],borrador:[['Retirar','withdraw']]}[item.state]||[];
      for(const [label,action] of controls){const button=node('button',label);button.className='quiet';button.onclick=()=>perform(async()=>{await api('transition',{id:item.id,revision:item.revision,action});await dashboard();notice('Estado actualizado.');});row.append(' ',button);}
    }
    if(item.state==='publicado')row.append(' ',link('Ver ficha','?id='+item.id));
    el('mine').append(row);
  }
}
submit('profile',async()=>{await api('profile',fields(el('profile')));await dashboard();notice('Perfil guardado.');});
el('logout').onclick=()=>perform(async()=>{await api('logout',{});if(review)await route();else location.reload();});
async function editor(item){
  editing=item;const form=el('editor');form.reset();stagedPhotos=[];
  if(item)for(const [key,value] of Object.entries(item.details))if(form.elements[key])form.elements[key].value=value??'';
  if(item)stagedPhotos=await api('minePhotos',undefined,{id:item.id});
  show('publishPreview',false);show('editor');renderPhotoOrder();form.elements.title.focus();
}
el('new').onclick=()=>perform(()=>editor(null));
function renderPhotoOrder(){
  const container=el('photoOrder');container.replaceChildren();
  if(!stagedPhotos.length){container.append(node('p','Aún no hay fotos.'));return;}
  stagedPhotos.forEach((src,index)=>{
    const item=node('div','');item.className='photo-item';const img=document.createElement('img');img.src=src;img.alt='Foto '+(index+1);
    item.append(img,node('p',index===0?'Portada · foto 1':'Foto '+(index+1)));
    for(const [label,delta] of [['←',-1],['→',1]]){
      const button=node('button',label);button.type='button';button.title=delta<0?'Mover foto antes':'Mover foto después';
      button.setAttribute('aria-label',button.title+' '+(index+1));button.disabled=index+delta<0||index+delta>=stagedPhotos.length;
      button.onclick=()=>{[stagedPhotos[index],stagedPhotos[index+delta]]=[stagedPhotos[index+delta],stagedPhotos[index]];renderPhotoOrder();};item.append(button);
    }
    const remove=node('button','Quitar');remove.type='button';remove.setAttribute('aria-label','Quitar foto '+(index+1));
    remove.onclick=()=>{stagedPhotos.splice(index,1);renderPhotoOrder();};item.append(remove);container.append(item);
  });
}
async function photo(file){
  if(file.size>18e6)throw Error('Elige una foto de menos de 18 MB.');
  const img=await createImageBitmap(file), scale=Math.min(1,1000/Math.max(img.width,img.height));
  const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));
  canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);img.close();
  return canvas.toDataURL('image/jpeg',.75);
}
el('editor').elements.pictures.onchange=()=>perform(async()=>{
  const input=el('editor').elements.pictures,files=[...input.files];
  const added=[];try{
    if(stagedPhotos.length+files.length>6)throw Error('Elige hasta seis fotos en total. Quita una antes de agregar otra.');
    for(const file of files)added.push(await photo(file));stagedPhotos.push(...added);renderPhotoOrder();
  }
  finally{input.value='';}
});
function listingData(){const data=fields(el('editor'));delete data.pictures;return data;}
async function saveEditor(state){
  const data=listingData();
  await api('save',{...data,photos:stagedPhotos,id:editing?.id,revision:editing?.revision,state});
  show('editor',false);show('publishPreview',false);await dashboard();notice(state==='publicado'?'Inmueble publicado.':editing?.state==='publicado'&&state==='borrador'?'Cambios guardados; anuncio pausado.':'Anuncio guardado.');
}
submit('editor',async e=>saveEditor(e.submitter?.value||'borrador'));
el('previewListing').onclick=()=>perform(async()=>{
  const form=el('editor'),d=listingData();
  if(!form.reportValidity())return;
  if(!currentProfile?.verified||!d.town||!d.area.trim()||!d.description.trim()||!(Number(d.price)>0)||!stagedPhotos.length)
    throw Error('Para publicar verifica tu WhatsApp y completa municipio, colonia, precio, descripción y una foto.');
  el('previewTitle').textContent=d.title;el('previewPrice').textContent=money.format(Number(d.price));
  el('previewPlace').textContent=[d.operation,d.type,d.area,d.town,...(d.beds===''?[]:[d.beds+' recámaras'])].join(' · ');
  el('previewDescription').textContent=d.description;el('previewAdvertiser').textContent='Anunciante: '+currentProfile.name;
  el('previewPhotos').replaceChildren(...stagedPhotos.map((src,i)=>{const img=document.createElement('img');img.src=src;img.alt='Foto '+(i+1);return img;}));
  show('editor',false);show('publishPreview');el('publishPreview').scrollIntoView({block:'start'});
});
el('backEditor').onclick=()=>{show('publishPreview',false);show('editor');};
el('confirmPublish').onclick=()=>perform(()=>saveEditor('publicado'));
async function route(){
  const params=new URLSearchParams(review?location.hash.slice(1):location.search);
  source=params.get('origen')||new URLSearchParams(location.search).get('origen')||'Enlace directo';
  listingId=params.get('id');contact=null;contacts={};requestIds={};action=null;offset=0;editing=null;
  for(const id of ['catalog','account','dashboard','listing','login','editor','lead','publishPreview'])show(id,false);
  for(const id of ['photos','result','cards'])el(id).replaceChildren();
  el('lead').reset();show('access');notice('');
  if(listingId)return ficha();
  if(params.get('vista')==='cuenta'){
    show('account');
    if(el('editor').elements.town.length===1){
      const names=review?review.towns:(await (await fetch('/municipios-nl.json')).json()).map(t=>t.name);
      for(const name of [...names].sort((a,b)=>a.localeCompare(b,'es')))el('editor').elements.town.add(new Option(name,name));
    }
    try{await dashboard();}catch(e){if(e.status!==401)throw e;}
  }else{show('catalog');if(reviewSearch)reviewSearch();else await catalog();}
}
if(review)window.addEventListener('hashchange',()=>route().catch(e=>notice(e.message)));
route().catch(e=>notice(e.message));
