// Search the complete published review inventory, including locally entered listings.
function matchesSearch(d,f){
  return (!f.op||d.operation===f.op)&&(!f.town||d.town===f.town)&&(!f.area||d.area===f.area)&&(!f.type||d.type===f.type)
    &&(!f.beds||(d.beds!=null&&Number(d.beds)>=Number(f.beds)))
    &&(!f.min||d.price>=Number(f.min))&&(!f.max||d.price<=Number(f.max));
}
function createSearch(review){
  const form=el('searchForm'),chosen=new Set();
  let rows=[],applied={},sort='';
  try{
    const saved=JSON.parse(sessionStorage.getItem('neo-search-v1')||'{}');
    applied=saved.filters||{};sort=saved.sort||'';
    for(const id of (saved.ids||[]).slice(0,2))chosen.add(id);
  }catch{}
  const save=()=>{try{sessionStorage.setItem('neo-search-v1',JSON.stringify({filters:applied,sort,ids:[...chosen]}));}catch{}};
  const options=(field,values,all,value)=>{
    const select=form.elements[field];select.replaceChildren(new Option(all,''));
    for(const v of [...new Set(values.filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es')))select.add(new Option(v,v));
    select.value=value||'';if(select.selectedIndex<0)select.value='';
  };
  function areas(town,value){options('area',rows.filter(r=>!town||r.details.town===town).map(r=>r.details.area),'Todas',value);}
  function restore(){
    options('town',rows.map(r=>r.details.town),'Todos',applied.town);
    areas(form.elements.town.value,applied.area);
    options('type',rows.map(r=>r.details.type),'Todos',applied.type);
    for(const key of ['op','beds','min','max'])form.elements[key].value=applied[key]||'';
    el('order').value=sort;
  }
  const cost=d=>money.format(d.price)+' MXN'+(d.operation==='Renta'?' / mes':'');
  function updateSelection(){
    for(const cb of el('cards').querySelectorAll('input')){
      cb.checked=chosen.has(cb.value);cb.disabled=!cb.checked&&chosen.size===2;
    }
    show('comparisonBar',chosen.size>0);el('selectionCount').textContent=chosen.size===1?'Elige otro inmueble para comparar':'2 inmuebles seleccionados';
    el('openCompare').disabled=chosen.size!==2;save();
  }
  function render(){
    const f=applied;
    const matches=rows.filter(({details:d})=>matchesSearch(d,f));
    if(sort)matches.sort((a,b)=>(a.details.price-b.details.price)*(sort==='desc'?-1:1));
    el('resultCount').textContent=matches.length+(matches.length===1?' inmueble':' inmuebles');el('cards').replaceChildren();
    if(!matches.length)el('cards').append(node('p','No hay coincidencias. Amplía tu presupuesto o limpia los filtros.'));
    for(const {id,details:d} of matches){
      const card=node('article','');card.className='search-card';
      const a=link('','?id='+encodeURIComponent(id)+'&origen=Buscador');const copy=node('div','');copy.className='card-copy';
      copy.append(node('p',d.operation+' · '+d.type),node('strong',cost(d)),node('h3',d.title),node('p',d.area+' · '+d.town+(d.beds==null?'':' · '+d.beds+' rec.')));
      a.append(picture(id,0),copy);const label=node('label',''),cb=document.createElement('input');cb.type='checkbox';cb.value=id;
      cb.onchange=()=>{if(cb.checked)chosen.add(id);else chosen.delete(id);updateSelection();};
      label.append(cb,node('span','Comparar'));card.append(a,label);el('cards').append(card);
    }
    updateSelection();
  }
  form.elements.town.onchange=()=>areas(form.elements.town.value,'');
  form.onsubmit=e=>{
    e.preventDefault();const f=Object.fromEntries(new FormData(form));
    if(f.min&&f.max&&Number(f.min)>Number(f.max)){notice('El precio máximo debe ser igual o mayor al mínimo.');form.elements.max.focus();return;}
    notice('');applied=f;render();
  };
  el('order').onchange=e=>{sort=e.target.value;render();};
  el('clearSearch').onclick=()=>{applied={};sort='';notice('');restore();render();};
  el('clearCompare').onclick=()=>{chosen.clear();updateSelection();};
  el('closeCompare').onclick=()=>el('comparison').close();
  el('openCompare').onclick=()=>{
    const pair=[...chosen].map(id=>rows.find(r=>r.id===id));
    if(pair.length!==2||pair.some(x=>!x))return;
    const table=document.createElement('table'),head=table.createTHead().insertRow();head.append(node('th',''));
    for(const r of pair){
      const th=node('th',''),a=link(r.details.title,'?id='+encodeURIComponent(r.id)+'&origen=Buscador');
      a.onclick=()=>el('comparison').close();th.append(picture(r.id,0),a);head.append(th);
    }
    const body=table.createTBody();
    for(const [label,get] of [['Operación',d=>d.operation],['Precio',cost],['Tipo',d=>d.type],['Municipio',d=>d.town],['Colonia',d=>d.area],['Construcción',d=>d.size?d.size+' m²':'Sin dato'],['Recámaras',d=>d.beds??'Sin dato']]){
      const tr=body.insertRow();tr.append(node('th',label),...pair.map(r=>node('td',get(r.details))));
    }
    el('compareContent').replaceChildren(table);el('comparison').showModal();
  };
  return ()=>{rows=review.published();for(const id of chosen)if(!rows.some(r=>r.id===id))chosen.delete(id);restore();render();};
}
