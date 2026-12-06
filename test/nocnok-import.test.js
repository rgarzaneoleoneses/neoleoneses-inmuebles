import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { mapNocnokProperty, importSelected } from '../server/nocnok-import.mjs';

const base = { code: 'NN-ABC123', status: 'Published', state: 'Nuevo León', municipality: 'Monterrey',
  settlement: 'Centro', currencyCode: 'MXN', type: 'House', title: 'Casa en Monterrey',
  description: 'Casa amplia\nContacto: Asesor 8182736600\nCorreo: persona@example.com\nCerca de parques',
  pictureUrls: ['https://s3.amazonaws.com/nocnok-img/photo.webp'], isSale: true, salePrice: 3000000,
  isRent: true, rentPrice: 25000 };

test('one source can form separate sale and rent variants without exposing contact details', () => {
  const sale = mapNocnokProperty(base, 'Sale'), rent = mapNocnokProperty(base, 'Rent');
  assert.equal(sale.details.price, 3000000);
  assert.equal(rent.details.price, 25000);
  assert.equal(sale.details.operation, 'Venta');
  assert.equal(rent.details.operation, 'Renta');
  assert.equal(sale.details.description, 'Casa amplia\nCerca de parques');
  assert.equal('streetName' in sale.details, false);
  assert.equal('geolocation' in sale.details, false);
});

test('outside Nuevo León, nonpublished and incomplete properties cannot enter the pilot', () => {
  assert.equal(mapNocnokProperty({ ...base, state: 'Tamaulipas' }, 'Sale'), null);
  assert.equal(mapNocnokProperty({ ...base, status: 'Paused' }, 'Sale'), null);
  assert.equal(mapNocnokProperty({ ...base, pictureUrls: [] }, 'Sale'), null);
  assert.equal(mapNocnokProperty({ ...base, currencyCode: 'USD' }, 'Sale'), null);
});

test('importing twice keeps the same listing and updates its price within the same account', async t => {
  const pg = new PGlite();t.after(() => pg.close());
  await pg.exec(readFileSync(new URL('../server/schema.sql', import.meta.url), 'utf8'));
  await pg.exec(readFileSync(new URL('../server/migrations/003-nocnok-source.sql', import.meta.url), 'utf8'));
  const owner = randomUUID();
  await pg.query('INSERT INTO accounts(id,email,name,verified) VALUES($1,$2,$3,true)', [owner, 'rednorte@example.invalid', 'Rednorte ficticio']);
  const db = { transaction: async work => {
    await pg.query('BEGIN');
    try { const result = await work(pg);await pg.query('COMMIT');return result; }
    catch (error) { await pg.query('ROLLBACK');throw error; }
  } };
  let property = { ...base, isRent: false };
  const client = { getPublished: async () => property };
  const args = { client, db, ownerId: owner, codes: [base.code], clock: () => new Date('2026-12-06T18:00:00Z') };
  assert.equal((await importSelected(args)).created, 1);
  const { rows: [first] } = await pg.query('SELECT id,details FROM listings');
  assert.equal((await pg.query("SELECT id FROM listings WHERE state='publicado'")).rows.length, 1);
  assert.equal((await importSelected(args)).unchanged, 1);
  property = { ...property, salePrice: 3200000 };
  assert.equal((await importSelected(args)).updated, 1);
  const { rows: [last] } = await pg.query('SELECT id,details FROM listings');
  assert.equal(last.id, first.id);
  assert.equal(last.details.price, 3200000);
  assert.equal(last.details.confirmedAt, first.details.confirmedAt);
  assert.equal((await pg.query('SELECT id FROM listings')).rows.length, 1);
});
