import pg from 'pg';
import nodemailer from 'nodemailer';
import {service} from './portal.js';

let app;
export function production(){
  if(app)return app;
  for(const key of ['DATABASE_URL','SMTP_URL','MAIL_FROM','AUTH_SECRET'])if(!process.env[key])throw Object.assign(new Error('Servicio pendiente de configuración.'),{status:503});
  const pool=new pg.Pool({connectionString:process.env.DATABASE_URL,max:3});
  const smtp=nodemailer.createTransport(process.env.SMTP_URL,{requireTLS:true,connectionTimeout:5000,socketTimeout:10000});
  const db={query:(sql,args)=>pool.query(sql,args),transaction:async work=>{
    const client=await pool.connect();
    try{await client.query('BEGIN');const result=await work(client);await client.query('COMMIT');return result;}
    catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
  }};
  app=service({db,secret:process.env.AUTH_SECRET,mail:(to,subject,text,id)=>smtp.sendMail({from:process.env.MAIL_FROM,to,subject,text,...(id?{messageId:'<'+id+'@neoleoneses-inmuebles>'}:{})})});
  return app;
}
