import { createNocnokClient } from '../server/nocnok-client.mjs';

if (process.argv.slice(2).join(' ') !== '--live') {
  console.error('Read-only preflight. Run explicitly with --live after setting NOCNOK_API_KEY in a secure server environment.');
  process.exitCode = 2;
} else {
  try {
    const client = createNocnokClient({ apiKey: process.env.NOCNOK_API_KEY });
    const fields = ['code', 'state', 'municipality', 'pictureUrls', 'status', 'lastUpdatedAt'];
    const pages = [];
    for (const operation of ['Sale', 'Rent']) {
      const page = await client.searchPublished({ operation, pageNumber: 1, pageSize: 10 });
      pages.push({ operation, pageSize: page.items.length, totalPublished: page.totalItems,
        fieldsPresentInFirstItem: page.items.length ? fields.filter(field => Object.hasOwn(page.items[0], field)) : [] });
    }
    console.log(JSON.stringify({ connected: true, pages }));
  } catch (error) {
    console.error(error.name === 'NocnokError' ? `Preflight failed: ${error.message}` : 'Preflight failed before a valid response');
    process.exitCode = 1;
  }
}
