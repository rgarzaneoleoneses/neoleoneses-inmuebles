import { readFileSync, writeFileSync } from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const photo=file=>'data:image/webp;base64,'+readFileSync(new URL('../inmuebles/nn-gsy407/'+file,import.meta.url)).toString('base64');
const initial={id:'NN-GSY407',owner:'demo@example.invalid',state:'publicado',advertiser:{name:'Rednorte · ficha de muestra',email:'demo@example.invalid',phone:'Número de muestra'},details:{title:'Casa en El Barrial',operation:'Venta',type:'Casa',town:'Santiago',area:'El Barrial',price:10500000,size:352,beds:3,description:'Viñedos de Sicilia · Carretera Nacional. 3 recámaras, 352 m² de construcción y 200 m² de terreno. Ficha de referencia del piloto.'},photos:['portada.webp','foto-2.webp','foto-3.webp'].map(photo)};
const listings=[initial,...JSON.parse(read('preview/listings/catalog.json')).map(({id,...details})=>({
  id,details:{...details,description:'Ficha de referencia del inventario consultado en NocNok el 29 de noviembre de 2026.'},
  state:'publicado',owner:initial.owner,advertiser:initial.advertiser,
  photos:['data:image/webp;base64,'+readFileSync(new URL('../preview/listings/'+id+'.webp',import.meta.url)).toString('base64')]
}))];
const towns=JSON.parse(read('municipios-nl.json')).map(t=>t.name);
const script=read('preview/model.js')+'\n'+read('preview/search.js')+'\nwindow.portalReview=createReview('+JSON.stringify(listings)+','+JSON.stringify(towns)+');\n'+read('portal/app.js');
const html=read('portal/index.html').replace(/<section id="catalog"[\s\S]*?<\/section>/,()=>read('preview/search.html')).replace('<section id="listing" hidden>','<section id="listing" hidden><a id="backSearch" href="#">Volver a resultados</a>').replace('<link rel="stylesheet" href="estilo.css">',()=>'<style>'+read('portal/estilo.css')+read('preview/search.css')+'\n.review-note{background:#edf1ff;padding:10px 20px;text-align:center;color:#172955}.lead-preview{white-space:pre-line;background:#f0f4fc;padding:16px;border-radius:8px}</style>').replace('<script type="module" src="app.js"></script>','').replace('</header>','</header><div class="review-note">Vista de prueba · Usa datos ficticios. Los cambios se guardan en este navegador.</div>').replace('href="/"','href="#"').replace('href="/portal/"','href="#"').replace('href="?vista=cuenta"','href="#vista=cuenta"').replace('</body>',()=>'<script>'+script+'</script></body>');
writeFileSync(process.argv[2]||new URL('../portal/preview.html',import.meta.url),html);
