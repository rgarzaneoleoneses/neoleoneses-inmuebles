const el=id=>document.getElementById(id);
const review=window.portalReview;
const reviewSearch=review && createSearch(review);
let listingId;
const money=new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN',maximumFractionDigits:2});
let editing=null, accountEmail='', offset=0, action, contact, busy=false;
let requestId=crypto.randomUUID();
function url(op,extra={}){return '/api/portal?'+new URLSearchParams({op,...extra});}
async function api(op,body,extra){
  if(review)return review.api(op,body,extra);
  const response=await fetch(url(op,extra),body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const data=await response.json();
  if(!response.ok)throw Object.assign(new Error(data.error||'No se pudo completar.'),{status:response.status});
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
    const a=link('','?id='+r.id);a.className='card';
    a.append(picture(r.id,0),node('h2',r.details.title),node('p',r.details.operation+' · '+money.format(r.details.price)+' · '+r.details.town));el('cards').append(a);
  }
  offset+=rows.length;
}
el('more').onclick=()=>perform(catalog);
async function ficha(){
  const l=await api('listing',undefined,{id:listingId});
  el('title').textContent=l.details.title;el('place').textContent=[l.details.operation,l.details.type,l.details.area,l.details.town].join(' · ');
  el('price').textContent=money.format(l.details.price)+' MXN'+(l.details.operation==='Renta'?' al mes':'');el('description').textContent=l.details.description;
  el('agency').textContent=l.name;el('recipient').textContent=l.name;
  for(let i=0;i<l.count;i++)el('photos').append(picture(l.id,i));
  show('listing');
}
function leadPreview(l){
  const box=node('div','');box.className='lead-preview';box.append(node('strong','Vista previa del correo al anunciante'),node('p','Para: '+l.to+'\nPropiedad: '+l.title+' · '+l.ref+'\nNombre: '+l.name+'\nCelular: +'+l.phone+(l.email?'\nCorreo: '+l.email:'')));return box;
}
function reveal(){
  if(review){
    el('result').replaceChildren(node('strong',action==='telefono'?contact.phone:'Mensaje que el visitante enviaría por WhatsApp'),node('p',action==='telefono'?'':contact.message),leadPreview(contact.lead));
    show('lead',false);return;
  }
  const a=action==='whatsapp'?link('Abrir WhatsApp y enviar mi mensaje',contact.whatsapp):link('+'+contact.phone,'tel:+'+contact.phone);
  a.className='action';el('result').replaceChildren(a);show('lead',false);a.focus();
}
for(const [id,channel] of [['wa','whatsapp'],['tel','telefono']])el(id).onclick=()=>{
  action=channel;
  if(contact)return reveal();
  show('lead');el('continue').textContent=channel==='telefono'?'Continuar para ver teléfono':'Continuar a WhatsApp';el('lead').elements.name.focus();
};
submit('lead',async()=>{
  const data=fields(el('lead'));
  contact=await api('lead',{...data,consent:el('lead').elements.consent.checked,request:requestId,action},{id:listingId});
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
  show('account');show('dashboard');show('access',false);show('login',false);
  for(const key of ['name','kind','phone'])el('profile').elements[key].value=a[key];
  el('verification').textContent=a.verified?(review?'WhatsApp de prueba guardado.':'WhatsApp verificado.'):a.phone?'WhatsApp pendiente de verificación por el equipo del portal. Puedes guardar borradores.':'Registra el WhatsApp donde recibirás las consultas.';
  if(review){
    let inbox=el('reviewInbox');
    if(!inbox){inbox=node('section','');inbox.id='reviewInbox';el('dashboard').append(inbox);}
    const leads=review.inbox();inbox.replaceChildren(node('h2','Consultas recibidas'),...(leads.length?leads.map(leadPreview):[node('p','Todavía no hay consultas para esta cuenta.')]));
  }
  const list=await api('mine');el('mine').replaceChildren();
  for(const item of list){
    const row=node('div','');row.className='card';
    const edit=node('button','Editar');edit.className='quiet';edit.onclick=()=>editor(item);
    row.append(node('h3',item.details.title),node('p',item.state),edit);
    if(item.state==='publicado')row.append(' ',link('Ver ficha','?id='+item.id));
    el('mine').append(row);
  }
}
submit('profile',async()=>{await api('profile',fields(el('profile')));await dashboard();notice('Perfil guardado.');});
el('logout').onclick=()=>perform(async()=>{await api('logout',{});if(review)await route();else location.reload();});
function editor(item){
  editing=item;const form=el('editor');form.reset();
  if(item)for(const [key,value] of Object.entries(item.details))form.elements[key].value=value;
  show('editor');form.elements.title.focus();
}
el('new').onclick=()=>editor(null);
async function photo(file){
  if(file.size>18e6)throw Error('Elige una foto de menos de 18 MB.');
  const img=await createImageBitmap(file), scale=Math.min(1,1000/Math.max(img.width,img.height));
  const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));
  canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);img.close();
  return canvas.toDataURL('image/jpeg',.75);
}
submit('editor',async e=>{
  const f=el('editor'),data=fields(f);delete data.pictures;
  const files=[...f.elements.pictures.files];if(files.length>6)throw Error('Selecciona hasta seis fotos.');
  if(files.length){data.photos=[];for(const file of files)data.photos.push(await photo(file));}
  await api('save',{...data,id:editing?.id,revision:editing?.revision,state:e.submitter?.value||'borrador'});
  show('editor',false);await dashboard();notice('Anuncio guardado.');
});
async function route(){
  const params=new URLSearchParams(review?location.hash.slice(1):location.search);
  listingId=params.get('id');contact=null;action=null;offset=0;editing=null;requestId=crypto.randomUUID();
  for(const id of ['catalog','account','dashboard','listing','login','editor','lead'])show(id,false);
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
