// This adapter is included only in the standalone review page.
function createReview(initial, towns) {
  const key = 'neoleoneses-review-v1';
  let data;
  try { data = JSON.parse(localStorage.getItem(key)); } catch {}
  if (!data) data = {accounts:{}, items:[], leads:[], current:''};
  function persist(next){
    try { localStorage.setItem(key, JSON.stringify(next)); }
    catch { throw Error('No se pudo guardar en este navegador. Prueba con menos fotos o abre el archivo en una ventana normal.'); }
    data=next;
  }
  const accounts = () => Object.values(data.accounts);
  const current = () => accounts().find(a=>a.email===data.current);
  const list = () => [...data.items,...initial];
  const get = id => list().find(item=>item.id===id && item.state==='publicado');
  function phone(value){
    const s=String(value||'').replace(/[ ()+-]/g,'');
    if(!/^(52)?\d{10}$/.test(s))throw Error('Escribe un celular mexicano de 10 dígitos.');
    return s.length===10?'52'+s:s;
  }
  let pendingEmail='';
  return {towns,
    published:()=>list().filter(item=>item.state==='publicado'),
    photo:(id,index)=>get(id)?.photos[index],
    inbox:()=>data.leads.filter(x=>x.owner===data.current),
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
      if(op==='catalog')return list().filter(x=>x.state==='publicado').slice(extra.offset,Number(extra.offset)+24);
      if(op==='listing'||op==='lead'){
        const item=get(extra.id);if(!item)throw Error('Esta propiedad ya no está disponible.');
        const owner=item.advertiser||data.accounts[item.owner];
        if(op==='listing')return {...item,count:item.photos.length,name:owner.name};
        if(!body.consent||body.name.trim().length<2||!['telefono','whatsapp'].includes(body.action))throw Error('Completa el nombre y la autorización.');
        const visitorPhone=phone(body.phone);
        const lead={owner:item.owner,to:owner.email,ref:item.id,title:item.details.title,name:body.name.trim(),phone:visitorPhone,email:body.email.trim(),action:body.action,request:body.request};
        if(!data.leads.some(x=>x.request===lead.request))persist({...data,leads:[lead,...data.leads]});
        return {phone:owner.phone,lead,message:'Hola, vi '+item.details.title+' en Neoleoneses Inmuebles. Me interesa la propiedad. ¿Me puedes compartir más información? Referencia: '+item.id};
      }
      if(!a)throw Object.assign(Error('Ingresa con tu cuenta de prueba.'),{status:401});
      if(op==='me')return a;
      if(op==='logout'){persist({...data,current:''});return {};}
      if(op==='profile'){
        const number=phone(body.phone);if(body.name.trim().length<2)throw Error('Escribe el nombre público.');
        const next=structuredClone(data);
        next.accounts[a.email]={...a,name:body.name.trim(),kind:body.kind,phone:number,verified:true};
        persist(next);return {};
      }
      if(op==='mine')return data.items.filter(i=>i.owner===a.email);
      if(op==='minePhotos'){
        const item=data.items.find(i=>i.id===extra.id&&i.owner===a.email);
        if(!item)throw Object.assign(Error('Anuncio no disponible para esta cuenta.'),{status:404});
        return item.photos;
      }
      if(op==='save'){
        const next=structuredClone(data);
        const prior=next.items.find(i=>i.id===body.id);
        if(body.id&&(!prior||prior.owner!==a.email))throw Error('Anuncio no disponible para esta cuenta.');
        const {title,town,area,description,type,operation}=body;
        const price=Number(body.price),photos=body.photos??prior?.photos??[];
        const beds=body.beds===''||body.beds==null?null:Number(body.beds);
        if(beds!==null&&(!Number.isInteger(beds)||beds<0||beds>20))throw Error('Indica entre 0 y 20 recámaras, o deja el campo vacío.');
        if(title.trim().length<2)throw Error('Escribe el título.');
        if(body.state==='publicado'&&(!a.verified||!town||!area.trim()||!description.trim()||!(price>0)||!photos.length))throw Error('Completa el perfil, municipio, colonia, precio, descripción y una foto antes de publicar.');
        const item={id:prior?.id||crypto.randomUUID(),owner:a.email,details:{title,town,area,description,type,operation,price,beds},photos,state:body.state,revision:(prior?.revision||0)+1};
        if(prior)next.items[next.items.indexOf(prior)]=item;else next.items.unshift(item);
        persist(next);return {id:item.id};
      }
      throw Error('Acción desconocida.');
    }
  };
}
