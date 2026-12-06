// Server-side only. Do not import this module from a browser bundle.
const BASE_URL = 'https://api.nocnok.com';

export class NocnokError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'NocnokError';
    this.status = status;
  }
}

export function createNocnokClient({ apiKey, fetchImpl = fetch } = {}) {
  if (typeof window !== 'undefined') {
    throw new Error('Nocnok must be called from the server');
  }
  if (typeof apiKey !== 'string' || !apiKey.trim()) {
    throw new Error('NOCNOK_API_KEY is required on the server');
  }

  async function request(path, body) {
    const response = await fetchImpl(new URL(path, BASE_URL), {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        'x-api-key': apiKey,
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(10000),
    });
    // Do not include response bodies in errors: upstream errors can echo private data.
    if (!response.ok) throw new NocnokError(`Nocnok returned HTTP ${response.status}`, response.status);
    let result;
    try {
      result = await response.json();
    } catch {
      throw new NocnokError('Nocnok returned invalid JSON', response.status);
    }
    if (result?.success !== true || result?.statusCode !== 200 || !('data' in result)) {
      throw new NocnokError('Nocnok returned an unsuccessful response', response.status);
    }
    return result.data;
  }

  return {
    async searchPublished({ operation, pageNumber = 1, pageSize = 10 } = {}) {
      if (!['Sale', 'Rent'].includes(operation)) throw new RangeError('Select Sale or Rent');
      if (!Number.isInteger(pageNumber) || pageNumber < 1) throw new RangeError('Invalid pageNumber');
      if (!Number.isInteger(pageSize) || pageSize < 10 || pageSize > 100) throw new RangeError('Invalid pageSize');
      const data = await request('/v1/sites/properties/search', { operation, pageNumber, pageSize, sortBy: 'Code', sortDirection: 'Ascending' });
      if (!Array.isArray(data?.items) || !Number.isInteger(data?.totalItems)) {
        throw new NocnokError('Nocnok returned an invalid property page', 200);
      }
      return data;
    },
    async getPublished(code) {
      if (typeof code !== 'string' || !/^NN-[A-Z0-9-]{3,32}$/i.test(code)) {
        throw new TypeError('Invalid property code');
      }
      return request(`/v1/sites/properties/${encodeURIComponent(code)}`);
    },
  };
}
