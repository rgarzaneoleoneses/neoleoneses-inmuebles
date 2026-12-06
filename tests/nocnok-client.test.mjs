import assert from 'node:assert/strict';
import test from 'node:test';
import { createNocnokClient, NocnokError } from '../server/nocnok-client.mjs';

test('read-only page uses the server key and documented pagination', async () => {
  let calls = 0;
  const client = createNocnokClient({
    apiKey: 'test-only',
    fetchImpl: async (url, options) => {
      calls++;
      assert.equal(url.toString(), 'https://api.nocnok.com/v1/sites/properties/search');
      assert.equal(options.method, 'POST');
      assert.equal(options.headers['x-api-key'], 'test-only');
      assert.deepEqual(JSON.parse(options.body), { operation: 'Sale', pageNumber: 1, pageSize: 10, sortBy: 'Code', sortDirection: 'Ascending' });
      return { ok: true, status: 200, json: async () => ({ success: true, statusCode: 200, data: { totalItems: 1, items: [{ code: 'NN-ABC123' }] } }) };
    },
  });
  assert.equal((await client.searchPublished({ operation: 'Sale' })).totalItems, 1);
  assert.equal(calls, 1);
});

test('invalid paging and property codes cannot call the API', async () => {
  let calls = 0;
  const client = createNocnokClient({ apiKey: 'test-only', fetchImpl: async () => { calls++; } });
  await assert.rejects(client.searchPublished({ operation: 'Sale', pageSize: 101 }), RangeError);
  await assert.rejects(client.searchPublished({ operation: 'Lodging' }), RangeError);
  await assert.rejects(client.getPublished('../other'), TypeError);
  assert.equal(calls, 0);
});

test('upstream failures never echo response bodies or the key', async () => {
  const client = createNocnokClient({ apiKey: 'test-only', fetchImpl: async () => ({ ok: false, status: 429, text: async () => 'test-only private' }) });
  await assert.rejects(client.searchPublished({ operation: 'Rent' }), error => error instanceof NocnokError && error.status === 429 && !error.message.includes('test-only'));
});

test('an incomplete successful page is rejected', async () => {
  const client = createNocnokClient({ apiKey: 'test-only', fetchImpl: async () => ({ ok: true, status: 200, json: async () => ({ success: true, statusCode: 200, data: { items: [] } }) }) });
  await assert.rejects(client.searchPublished({ operation: 'Rent' }), /invalid property page/);
});
