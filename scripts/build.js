import './review.js';
import {cpSync,mkdirSync,rmSync} from 'node:fs';
rmSync('dist',{recursive:true,force:true});mkdirSync('dist');
for(const path of ['index.html','municipios-nl.json','photos','demo','preview','portal','inmuebles'])cpSync(path,'dist/'+path,{recursive:true});
