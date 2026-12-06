// This adapter is included only in the standalone review page.
function createReview(initial, towns, options={}) {
  const key = 'neoleoneses-review-v1';
  let data;
  try { data = JSON.parse(localStorage.getItem(key)); } catch {}
  if (!data) data = {accounts:{}, items:[], leads:[], events:[], current:''};
  data.events ||= [];
  const dateFrom=(date,days)=>new Date(Date.parse(date+'T12:00:00Z')+days*86400000).toISOString().slice(0,10);
  const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Monterrey',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const availabilityFrom=(operation,confirmedAt)=>{const days=operation==='Renta'?30:90;return {cycleId:crypto.randomUUID(),confirmedAt,dueDate:dateFrom(confirmedAt,days),reminderDate:dateFrom(confirmedAt,days-7),pauseDate:dateFrom(confirmedAt,days+1)};};
  if(options.f04Examples && !data.accounts['f04@example.invalid']){
    const email='f04@example.invalid',image=initial[0]?.photos[0]||'data:image/webp;base64,AAAA';
    data.accounts[email]={email,name:'Anunciante de prueba F04',kind:'Asesor',phone:'528100000001',verified:true};
    for(const [name,operation,age] of [['Renta ficticia · aviso en 7 días','Renta',23],['Venta ficticia · plazo vencido','Venta',91]]){
      data.items.push({id:crypto.randomUUID(),owner:email,details:{title:name,town:'Monterrey',area:'Zona de prueba',description:'Ejemplo ficticio de estado F04.',type:'Casa',operation,price:100, beds:2,...availabilityFrom(operation,dateFrom(today(),-age))},photos:[image],state:'publicado',revision:1});
    }
  }
  function persist(next){
    try { localStorage.setItem(key, JSON.stringify(next)); }
    catch { throw Error('No se pudo guardar en este navegador. Prueba con menos fotos o abre el archivo en una ventana normal.'); }
    data=next;
  }
  const accounts = () => Object.values(data.accounts);
  const current = () => accounts().find(a=>a.email===data.current);
  const list = () => [...data.items,...initial];
  const availability=operation=>availabilityFrom(operation,today());
  const stateOf=item=>item.state==='publicado'&&item.details.pauseDate&&item.details.pauseDate<=today()?'pausado':item.state;
  const get = id => list().find(item=>item.id===id && stateOf(item)==='publicado');
  const origins=new Set(['Instagram','Buscador','Enlace directo']);
  const sourceOf=value=>origins.has(value)?value:'Enlace directo';
  function record(type,item,source,channel='',request=''){
    const unique=type!=='listing_view';
    if(unique&&data.events.some(e=>e.type===type&&e.request===request))return false;
    const event={type,listingId:item.id,owner:item.owner,source:sourceOf(source),channel,request,time:new Date().toISOString()};
    persist({...data,events:[event,...data.events]});return true;
  }
  function phone(value){
    const s=String(value||'').replace(/[ ()+-]/g,'');
    if(!/^(52)?\d{10}$/.test(s))throw Error('Escribe un celular mexicano de 10 dígitos.');
    return s.length===10?'52'+s:s;
  }
  let pendingEmail='';
  return {towns,
    published:()=>list().filter(item=>stateOf(item)==='publicado'),
    photo:(id,index)=>get(id)?.photos[index],
    inbox:()=>data.leads.filter(x=>x.owner===data.current),
    metrics:()=>data.events.filter(e=>e.owner===data.current).map(e=>({...e})),
    recordView:(id,source)=>{const item=get(id);if(item)record('listing_view',item,source);},
    recordInteraction:(type,request)=>{
      if(!['phone_reveal','whatsapp_click'].includes(type))throw Error('Evento no permitido.');
      const lead=data.leads.find(x=>x.request===request),item=lead&&list().find(x=>x.id===lead.ref);
      if(!item||!lead||type!==(lead.action==='telefono'?'phone_reveal':'whatsapp_click'))throw Error('Solicitud no disponible.');
      return record(type,item,lead.source,lead.action,request);
    },
    async api(op,body={},extra={}){
      const a=current();
      if(op==='code'){pendingEmail=body.email.trim().toLowerCase();return {};}
      if(op==='login'){
        const email=body.email.trim().toLowerCase();
        if(email!==pendingEmail||body.code!=='12345678')throw Error('Usa el código de muestra 12345678.');
        const next=structuredClone(data);
        if(!Object.hasOwn(next.accounts,email))next.accounts[email]={email,name:'',kind:'Asesor',phone:'',verified:false};
        next.current=email;persist(next);pendingEmail='';return {};
      }
      if(op==='catalog')return list().filter(x=>stateOf(x)==='publicado').slice(extra.offset,Number(extra.offset)+24);
      if(op==='listing'||op==='lead'){
        const item=get(extra.id);if(!item)throw Error('Esta propiedad ya no está disponible.');
        const owner=item.advertiser||data.accounts[item.owner];
        if(op==='listing')return {...item,count:item.photos.length,name:owner.name};
        if(!body.consent||body.name.trim().length<2||!['telefono','whatsapp'].includes(body.action))throw Error('Completa el nombre y la autorización.');
        const visitorPhone=phone(body.phone);
        const lead={owner:item.owner,to:owner.email,ref:item.id,title:item.details.title,name:body.name.trim(),phone:visitorPhone,email:body.email.trim(),action:body.action,request:body.request,source:sourceOf(body.source)};
        if(!data.leads.some(x=>x.request===lead.request)){
          persist({...data,leads:[lead,...data.leads]});record('contact_request',item,lead.source,lead.action,lead.request);
        }
        return {phone:owner.phone,lead,message:'Hola, vi '+item.details.title+' en Neoleoneses Inmuebles. Me interesa la propiedad. ¿Me puedes compartir más información? Referencia: '+item.id};
      }
      if(!a)throw Object.assign(Error('Ingresa con tu cuenta de prueba.'),{status:401});
      if(op==='confirmConversation'){
        const lead=data.leads.find(x=>x.request===body.request&&x.owner===a.email);
        if(!lead)throw Error('Solicitud no disponible para esta cuenta.');
        if(body.evidence!=='Confirmación ficticia del anunciante')throw Error('Indica la confirmación ficticia del anunciante.');
        const item=list().find(x=>x.id===lead.ref);record('conversation_received',item,lead.source,lead.action,lead.request);
        return {};
      }
      if(op==='me')return a;
      if(op==='logout'){persist({...data,current:''});return {};}
      if(op==='profile'){
        const number=phone(body.phone);if(body.name.trim().length<2)throw Error('Escribe el nombre público.');
        const next=structuredClone(data);
        next.accounts[a.email]={...a,name:body.name.trim(),kind:body.kind,phone:number,verified:true};
        persist(next);return {};
      }
      if(op==='mine')return data.items.filter(i=>i.owner===a.email).map(i=>({...i,state:stateOf(i),reminder:stateOf(i)==='publicado'&&i.details.dueDate&&(i.details.reminderDate||dateFrom(i.details.dueDate,-7))<=today()&&i.details.dueDate>=today()}));
      if(op==='minePhotos'){
        const item=data.items.find(i=>i.id===extra.id&&i.owner===a.email);
        if(!item)throw Object.assign(Error('Anuncio no disponible para esta cuenta.'),{status:404});
        return item.photos;
      }
      if(op==='transition'){
        const next=structuredClone(data),item=next.items.find(i=>i.id===body.id&&i.owner===a.email);
        if(!item)throw Error('Anuncio no disponible para esta cuenta.');
        if(item.revision!==body.revision)throw Error('El anuncio cambió. Vuelve a abrirlo.');
        const state=stateOf(item),action=body.action;
        if(action==='pause'&&state==='publicado')item.state='pausado';
        else if(action==='reconfirm'&&state==='publicado')Object.assign(item.details,availability(item.details.operation));
        else if(action==='close'&&['publicado','pausado'].includes(state))item.state=item.details.operation==='Renta'?'rentado':'vendido';
        else if(action==='withdraw'&&!['vendido','rentado','retirado'].includes(state))item.state='retirado';
        else if(action==='republish'&&state==='pausado'){
          if(!a.verified||!item.photos.length||!item.details.town||!item.details.area||!(item.details.price>0)||!item.details.description)throw Error('Completa los datos y verifica tu WhatsApp antes de republicar.');
          item.state='publicado';Object.assign(item.details,availability(item.details.operation));
        }else throw Error('Transición no permitida.');
        item.revision++;persist(next);return {id:item.id,state:item.state,revision:item.revision,details:item.details};
      }
      if(op==='save'){
        const next=structuredClone(data);
        const prior=next.items.find(i=>i.id===body.id);
        if(body.id&&(!prior||prior.owner!==a.email))throw Error('Anuncio no disponible para esta cuenta.');
        if(prior&&['vendido','rentado','retirado'].includes(prior.state))throw Error('Un anuncio cerrado no se puede editar.');
        const {title,town,area,description,type,operation}=body;
        const price=Number(body.price),photos=body.photos??prior?.photos??[];
        const beds=body.beds===''||body.beds==null?null:Number(body.beds);
        if(beds!==null&&(!Number.isInteger(beds)||beds<0||beds>20))throw Error('Indica entre 0 y 20 recámaras, o deja el campo vacío.');
        if(title.trim().length<2)throw Error('Escribe el título.');
        if(body.state==='publicado'&&(!a.verified||!town||!area.trim()||!description.trim()||!(price>0)||!photos.length))throw Error('Completa el perfil, municipio, colonia, precio, descripción y una foto antes de publicar.');
        const state=body.state==='borrador'&&prior?.state==='publicado'?'pausado':body.state;
        const dates=body.state==='publicado'&&(stateOf(prior||{state:'borrador',details:{}})!=='publicado'||prior?.details.operation!==operation)?availability(operation):prior?.details?.confirmedAt?{cycleId:prior.details.cycleId,confirmedAt:prior.details.confirmedAt,dueDate:prior.details.dueDate,reminderDate:prior.details.reminderDate,pauseDate:prior.details.pauseDate}:{};
        const item={id:prior?.id||crypto.randomUUID(),owner:a.email,details:{title,town,area,description,type,operation,price,beds,...dates},photos,state,revision:(prior?.revision||0)+1};
        if(prior)next.items[next.items.indexOf(prior)]=item;else next.items.unshift(item);
        persist(next);return {id:item.id};
      }
      throw Error('Acción desconocida.');
    }
  };
}
