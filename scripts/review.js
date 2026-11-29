import { readFileSync, writeFileSync } from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
import {inventory, municipalCenters} from './inventory.js';
const towns=municipalCenters.map(t=>t.name);
const listings=inventory.map(item=>({...item,photos:item.photos.map(path=>'data:image/webp;base64,'+readFileSync(new URL('..'+path,import.meta.url)).toString('base64'))}));
writeFileSync(new URL('../preview/home-data.js',import.meta.url),'const pilotInventory='+JSON.stringify(inventory)+';\nconst municipalCenters='+JSON.stringify(municipalCenters)+';\n');
const script=read('preview/model.js')+'\n'+read('preview/search.js')+'\nwindow.portalReview=createReview('+JSON.stringify(listings)+','+JSON.stringify(towns)+');\n'+read('portal/app.js');
const html=read('portal/index.html').replace(/<section id="catalog"[\s\S]*?<\/section>/,()=>read('preview/search.html')).replace('<section id="listing" hidden>','<section id="listing" hidden><a id="backSearch" href="#">Volver a resultados</a>').replace('<link rel="stylesheet" href="estilo.css">',()=>'<style>'+read('portal/estilo.css')+read('preview/search.css')+'\n.review-note{background:#edf1ff;padding:10px 20px;text-align:center;color:#172955}.lead-preview{white-space:pre-line;background:#f0f4fc;padding:16px;border-radius:8px}</style>').replace('<script type="module" src="app.js"></script>','').replace('</header>','</header><div class="review-note">Vista de prueba · Usa datos ficticios. Los cambios se guardan en este navegador.</div>').replace('href="/portal/"','href="#"').replace('href="?vista=cuenta"','href="#vista=cuenta"').replace('</body>',()=>'<script>'+script+'</script></body>');
writeFileSync(process.argv[2]||new URL('../portal/preview.html',import.meta.url),html);
