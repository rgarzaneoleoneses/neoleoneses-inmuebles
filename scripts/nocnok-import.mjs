import { readFileSync } from 'node:fs';
import pg from 'pg';
import { createNocnokClient } from '../server/nocnok-client.mjs';
import { importSelected } from '../server/nocnok-import.mjs';

const [flag, path] = process.argv.slice(2);
if (flag !== '--apply' || !path || process.argv.length !== 4) {
  console.error('Usage: node scripts/nocnok-import.mjs --apply /private/path/authorized-codes.txt');
  process.exitCode = 2;
} else {
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 2 });
  try {
    const codes = readFileSync(path, 'utf8').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    const client = createNocnokClient({ apiKey: process.env.NOCNOK_API_KEY });
    const db = { transaction: async work => {
      const tx = await pool.connect();
      try { await tx.query('BEGIN'); const value = await work(tx); await tx.query('COMMIT'); return value; }
      catch (error) { await tx.query('ROLLBACK'); throw error; }
      finally { tx.release(); }
    } };
    const { rows: [owner] } = await pool.query('SELECT id,verified FROM accounts WHERE id=$1', [process.env.NEO_PILOT_OWNER_ID]);
    if (!owner?.verified) throw new Error('Pilot account missing or contact destination not verified');
    const result = await importSelected({ client, db, ownerId: owner.id, codes });
    console.log(JSON.stringify({ created: result.created, updated: result.updated,
      unchanged: result.unchanged, skipped: result.skipped.length }));
  } catch (error) {
    console.error('Import failed:', error.message);
    process.exitCode = 1;
  } finally { await pool.end(); }
}
