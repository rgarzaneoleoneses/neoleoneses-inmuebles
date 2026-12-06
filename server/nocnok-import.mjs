import { randomUUID } from 'node:crypto';
import { availability } from './f04.js';

const types = {
  House: 'Casa', Apartment: 'Departamento', Land: 'Terreno', Ranch: 'Terreno',
  CountryHouse: 'Casa', Warehouse: 'Bodega', IndustrialWarehouse: 'Bodega',
  Shop: 'Local', MedicalOffice: 'Oficina', Office: 'Oficina', Building: 'Oficina',
};
const picture = value => typeof value === 'string' && /^https:\/\/s3\.amazonaws\.com\/nocnok-img\/[\w./%-]+$/i.test(value);
const canonical = value => JSON.stringify(value, (_, item) => item && !Array.isArray(item) && typeof item === 'object'
  ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => a.localeCompare(b))) : item);
const cleanDescription = value => String(value || '').split(/\r?\n/)
  .filter(line => !/^\s*(contacto|whatsapp|cel|celular|tel[eé]fono|asesor|correo|email)\b/i.test(line))
  .join('\n').replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi, '[contacto disponible en el portal]')
  .replace(/(?:\+?52[\s.-]?)?(?:\(?\d{2,3}\)?[\s.-]?){1,2}\d{3,4}[\s.-]?\d{4}\b/g, '[contacto disponible en el portal]')
  .trim().slice(0, 3000);

export function mapNocnokProperty(raw, operation) {
  if (!raw || raw.status !== 'Published' || raw.state !== 'Nuevo León') return null;
  if (!['Sale', 'Rent'].includes(operation)) throw new RangeError('Invalid operation');
  const isSale = operation === 'Sale', price = Number(isSale ? raw.salePrice : raw.rentPrice);
  if (!(isSale ? raw.isSale : raw.isRent) || !Number.isFinite(price) || price <= 0 || raw.currencyCode !== 'MXN') return null;
  const type = types[raw.type], town = String(raw.municipality || '').trim();
  const title = String(raw.title || '').trim().slice(0, 120);
  const photos = Array.isArray(raw.pictureUrls) ? raw.pictureUrls.filter(picture).slice(0, 6) : [];
  const description = cleanDescription(raw.description);
  if (!type || !town || title.length < 2 || !description || !photos.length) return null;
  return { code: raw.code, operation: isSale ? 'Venta' : 'Renta', photos,
    details: { title, town, area: String(raw.settlement || town).slice(0, 100), description,
      price, type, operation: isSale ? 'Venta' : 'Renta', beds: Number.isInteger(raw.bedrooms) ? raw.bedrooms : null,
      sourceProvider: 'NocNok', sourceCode: raw.code } };
}

export async function importSelected({ client, db, ownerId, codes, clock = () => new Date() }) {
  if (!/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(ownerId)) throw new Error('Invalid owner ID');
  if (!Array.isArray(codes) || codes.length > 1000 || !codes.length ||
      codes.some(code => typeof code !== 'string' || !/^NN-[A-Z0-9-]{3,32}$/i.test(code))) throw new Error('Invalid code list');
  const result = { created: 0, updated: 0, unchanged: 0, skipped: [] };
  for (const code of new Set(codes)) {
    let raw;
    try { raw = await client.getPublished(code); }
    catch { result.skipped.push({ code, reason: 'unavailable' }); continue; }
    if (raw?.code !== code) { result.skipped.push({ code, reason: 'code mismatch' }); continue; }
    let eligible = 0;
    for (const operation of ['Sale', 'Rent']) {
      const mapped = mapNocnokProperty(raw, operation);
      if (!mapped) continue;
      eligible++;
      await db.transaction(async tx => {
        const { rows: [source] } = await tx.query(
          `SELECT s.listing,l.details,l.photos,l.state FROM listing_sources s JOIN listings l ON l.id=s.listing
           WHERE s.owner=$1 AND s.provider='nocnok' AND s.code=$2 AND s.operation=$3 FOR UPDATE OF s,l`,
          [ownerId, code, mapped.operation]);
        if (source) {
          const previous = source.details;
          const details = { ...previous, ...mapped.details };
          if (canonical(details) !== canonical(previous) || canonical(mapped.photos) !== canonical(source.photos)) {
            await tx.query('UPDATE listings SET details=$2,photos=$3,revision=revision+1 WHERE id=$1',
              [source.listing, JSON.stringify(details), JSON.stringify(mapped.photos)]);
            result.updated++;
          } else result.unchanged++;
          await tx.query('UPDATE listing_sources SET last_seen=now() WHERE listing=$1', [source.listing]);
        } else {
          const id = randomUUID(), details = { ...mapped.details, ...availability(mapped.operation, clock()) };
          await tx.query(`INSERT INTO listings(id,owner,state,details,photos) VALUES($1,$2,'publicado',$3,$4)`,
            [id, ownerId, JSON.stringify(details), JSON.stringify(mapped.photos)]);
          await tx.query(`INSERT INTO listing_sources(owner,provider,code,operation,listing) VALUES($1,'nocnok',$2,$3,$4)`,
            [ownerId, code, mapped.operation, id]);
          result.created++;
        }
      });
    }
    if (!eligible) result.skipped.push({ code, reason: 'incomplete or not published in Nuevo León' });
  }
  return result;
}
