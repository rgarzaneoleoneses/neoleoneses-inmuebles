// Export both existing screens so that the portable review starts at the project's actual home.
import {readFileSync, writeFileSync} from 'node:fs';
const read = name => readFileSync(new URL('../'+name,import.meta.url));
const output = process.argv[2];
if (!output) throw Error('Indica un archivo HTML de salida.');
const catalogRoute = '?pantalla=catalogo';
const home = read('index.html').toString()
  .replaceAll('/portal/preview.html',catalogRoute)
  .replace("fetch('/municipios-nl.json')","Promise.resolve(new Response("+JSON.stringify(read('municipios-nl.json').toString())+"))")
  .replace(/"\/photos\/([\w-]+\.jpg)"/g, (_,file)=>JSON.stringify('data:image/jpeg;base64,'+read('photos/'+file).toString('base64')));
const catalog = read('portal/preview.html').toString()
  .replace('class="logo" href="#"','class="logo" aria-label="Volver a la portada de Neoleoneses" href="?"')
  .replace('<nav>','<nav><a href="?">Mapa</a> ');
const pack = value=>JSON.stringify(value).replaceAll('<','\\u003c');
const bootstrap = 'const view=new URLSearchParams(location.search).get("pantalla");'+
  'const html=view==="catalogo"?'+pack(catalog)+':'+pack(home)+';'+
  'document.open();document.write(html);document.close();';
writeFileSync(output,'<!doctype html><html lang="es"><meta charset="utf-8"><title>Neoleoneses Inmuebles</title><body><script>'+bootstrap+'</script></body></html>');
