import pg from 'pg';
const [email, phone]=process.argv.slice(2);
if(!email||!/^52\d{10}$/.test(phone))throw Error('Indica correo y WhatsApp confirmado con lada 52.');
const db=new pg.Client(process.env.DATABASE_URL);await db.connect();
try{
 const r=await db.query('UPDATE accounts SET verified=true WHERE email=$1 AND phone=$2',[email.toLowerCase(),phone]);
 if(r.rowCount!==1)throw Error('No coincide con una cuenta registrada.');
}finally{await db.end();}
