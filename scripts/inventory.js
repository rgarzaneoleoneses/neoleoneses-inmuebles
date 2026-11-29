import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const photo=file=>'/inmuebles/nn-gsy407/'+file;
const initial={id:'NN-GSY407',owner:'demo@example.invalid',state:'publicado',advertiser:{name:'Rednorte · ficha de muestra',email:'demo@example.invalid',phone:'Número de muestra'},details:{title:'Casa en El Barrial',operation:'Venta',type:'Casa',town:'Santiago',area:'El Barrial',price:10500000,size:352,beds:3,description:'Viñedos de Sicilia · Carretera Nacional. 3 recámaras, 352 m² de construcción y 200 m² de terreno. Ficha de referencia del piloto.'},photos:['portada.webp','foto-2.webp','foto-3.webp'].map(photo)};
export const inventory=[initial,...JSON.parse(read('preview/listings/catalog.json')).map(({id,...details})=>({
  id,details:{...details,description:'Ficha de referencia del inventario consultado en NocNok el 29 de noviembre de 2026.'},
  state:'publicado',owner:initial.owner,advertiser:initial.advertiser,
  photos:['/preview/listings/'+id+'.webp']
}))];
export const municipalCenters=JSON.parse(read('municipios-nl.json')).map(({name,bbox})=>({name,lon:(bbox[0]+bbox[2])/2,lat:(bbox[1]+bbox[3])/2}));
