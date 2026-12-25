import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';

class MemoryKV {
  constructor() { this.data = new Map(); }
  async get(key) { return this.data.has(key) ? this.data.get(key) : null; }
  async put(key, value, _options = {}) { this.data.set(key, String(value)); }
  async delete(key) { this.data.delete(key); }
  async list({ prefix = '' } = {}) {
    return { keys: [...this.data.keys()].filter(key => key.startsWith(prefix)).map(name => ({ name })), list_complete: true, cursor: '' };
  }
}

const sampleProducts = [
  { id: '1001', ean: '1001', name: 'Friss tej 1 l', cat: 'Tejtermék', sub: 'Tej', unit: 'l', stores: {
    Aldi: { p: 399, u: 399 }, Tesco: { p: 389, u: 389 }, Auchan: { p: 429, u: 429 }
  } },
  { id: '2001', ean: '2001', name: 'Rizs 1 kg', cat: 'Tartós élelmiszerek', sub: 'Rizs', unit: 'kg', stores: {
    Lidl: { p: 799, u: 799 }, Tesco: { p: 849, u: 849 }
  } },
  { id: '2002', ean: '2002', name: 'Pick sertéspárizsi 400g', cat: 'Hús', sub: 'Párizsi', unit: 'kg', stores: {
    Aldi: { p: 689, u: 1722 }, Tesco: { p: 699, u: 1748 }
  } },
  { id: '3001', ean: '3001', name: 'Fehér kenyér 500 g', sub: 'Kenyér', unit: 'kg', stores: { Tesco: { p: 499, u: 998 } } },
  { id: '3002', ean: '3002', name: 'Tojás 10 db', sub: 'Tojás', unit: 'db', stores: { Lidl: { p: 799, u: 80 } } },
  { id: '3003', ean: '3003', name: 'Csirkemell filé', sub: 'Csirke', unit: 'kg', stores: { Auchan: { p: 1999, u: 1999 } } },
  { id: '3004', ean: '3004', name: 'Trappista sajt', sub: 'Sajt', unit: 'kg', stores: { Aldi: { p: 999, u: 999 } } }
];
function env(extra = {}) { return { PRICE_CACHE: new MemoryKV(), ...extra }; }
function req(path, options = {}) { return new Request(`https://api.example${path}`, options); }
async function json(response) { return response.json(); }
async function seeded(e = env()) {
  const response = await worker.fetch(req('/api/ingest', {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-ingest-secret': 'local-test-secret' },
    body: JSON.stringify({ products: sampleProducts })
  }), { ...e, INGEST_SECRET: 'local-test-secret' });
  assert.equal(response.status, 200);
  return e;
}

test('health returns status, snapshot info, cache statistics and non-secret configuration state', async () => {
  const e = env();
  const response = await worker.fetch(req('/api/health'), e);
  assert.equal(response.status, 200);
  const body = await json(response);
  assert.equal(body.status, 'ok');
  assert.equal(body.catalogCount, 500);
  assert.equal(body.snapshotDate, '2026-12-25');
  assert.equal(body.serpApiConfigured, false);
  assert.ok(body.cache);
});

test('ingest rejects missing secret and accepts authorized products', async () => {
  const e = env({ INGEST_SECRET: 'local-test-secret' });
  const unauthorized = await worker.fetch(req('/api/ingest', { method: 'POST', body: JSON.stringify(sampleProducts) }), e);
  assert.equal(unauthorized.status, 401);
  const response = await worker.fetch(req('/api/ingest', {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-ingest-secret': 'local-test-secret' },
    body: JSON.stringify({ products: sampleProducts })
  }), e);
  assert.equal(response.status, 200);
  const body = await json(response);
  assert.equal(body.count, sampleProducts.length);
  const health = await json(await worker.fetch(req('/api/health'), e));
  assert.equal(health.catalogCount, sampleProducts.length);
});

test('Arabic milk query expands trilingually, returns all stores and five online rows; cache miss then hit', async () => {
  const e = await seeded();
  const first = await worker.fetch(req('/api/search?q=%D8%AD%D9%84%D9%8A%D8%A8&lang=ar'), e);
  assert.equal(first.status, 200);
  assert.equal(first.headers.get('X-Cache'), 'MISS');
  const firstText = await first.text();
  const body = JSON.parse(firstText);
  assert.equal(Object.keys(body)[0], 'recommendation');
  assert.equal(typeof body.recommendation.totalHuf, 'number');
  assert.equal(body.stores.length, 3);
  assert.equal(body.onlineBreakdown.length, 5);
  assert.ok(body.matchedTerms.includes('حليب'));
  assert.ok(body.matchedTerms.includes('milk'));
  assert.ok(body.matchedTerms.includes('tej'));
  assert.equal(body.noPriceFound, false);
  assert.equal(body.serpApiStatus, 'not_configured');
  assert.equal(body.recommendation.totalHuf, 389);
  assert.deepEqual(Object.keys(body.stores[0]).sort(), ['date', 'priceHuf', 'shop', 'source', 'unitLabel', 'unitPrice', 'unitPriceVerified']);
  const second = await worker.fetch(req('/api/search?q=%D8%AD%D9%84%D9%8A%D8%A8&lang=ar'), e);
  assert.equal(second.headers.get('X-Cache'), 'HIT');
  assert.deepEqual((await json(second)).recommendation, body.recommendation);
});

test('Hungarian accusative tejet matches the base form tej', async () => {
  const e = await seeded();
  const response = await worker.fetch(req('/api/search?q=tejet&lang=hu'), e);
  const body = await json(response);
  assert.equal(body.noPriceFound, false);
  assert.equal(body.recommendation.title, 'Friss tej 1 l');
  assert.ok(body.matchedTerms.includes('tej'));
});

test('unmatched TV query reports no invented prices without a SerpApi key', async () => {
  const e = await seeded();
  const response = await worker.fetch(req('/api/search?q=TV&lang=en'), e);
  const body = await json(response);
  assert.equal(body.noPriceFound, true);
  assert.equal(body.recommendation.totalHuf, null);
  assert.equal(body.recommendation.title, 'No verified price found');
  assert.equal(body.stores.length, 0);
  assert.equal(body.onlineBreakdown.length, 0);
  assert.equal(body.serpApiStatus, 'not_configured');
  assert.match(body.recommendation.mathBreakdown, /Electronics/);
  assert.match(body.recommendation.mathBreakdown, /No prices invented/);
});

test('rizs matching uses word boundaries and excludes Pick sertéspárizsi', async () => {
  const e = await seeded();
  const response = await worker.fetch(req('/api/search?q=rizs&lang=hu'), e);
  const body = await json(response);
  assert.equal(body.noPriceFound, false);
  assert.equal(body.recommendation.title, 'Rizs 1 kg');
  assert.equal(body.stores.some(row => row.shop === 'Pick sertéspárizsi'), false);
  assert.ok(body.matchedTerms.includes('rizs'));
});

test('product EAN lookup returns a catalog product and unknown EAN is an honest 404', async () => {
  const e = await seeded();
  const found = await worker.fetch(req('/api/product/1001'), e);
  assert.equal(found.status, 200);
  assert.equal((await json(found)).product.ean, '1001');
  const missing = await worker.fetch(req('/api/product/does-not-exist'), e);
  assert.equal(missing.status, 404);
  assert.equal((await json(missing)).error.code, 'NOT_FOUND');
});

test('query length over 120 and empty queries are rejected with JSON errors', async () => {
  const long = await worker.fetch(req(`/api/search?q=${'x'.repeat(121)}`), env());
  assert.equal(long.status, 400);
  assert.equal((await json(long)).error.code, 'QUERY_TOO_LONG');
  const empty = await worker.fetch(req('/api/search?q=%20%20'), env());
  assert.equal(empty.status, 400);
  assert.equal((await json(empty)).error.code, 'EMPTY_QUERY');
});

test('CORS headers are present and OPTIONS returns 204', async () => {
  const e = env({ ALLOWED_ORIGIN: 'https://frontend.example' });
  const options = await worker.fetch(req('/api/search', { method: 'OPTIONS' }), e);
  assert.equal(options.status, 204);
  assert.equal(options.headers.get('Access-Control-Allow-Origin'), 'https://frontend.example');
  assert.match(options.headers.get('Access-Control-Allow-Methods'), /GET/);
  const search = await worker.fetch(req('/api/search?q=milk'), e);
  assert.equal(search.headers.get('Access-Control-Allow-Origin'), 'https://frontend.example');
  assert.equal(search.headers.get('X-Cache'), 'MISS');
});

test('SerpApi results are parsed without leaking the configured key and use long cache TTL', async t => {
  const secret = 'SERPAPI_TEST_SECRET_MUST_NOT_LEAK';
  const e = await seeded(env({ SERPAPI_KEY: secret }));
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async input => {
    const url = new URL(String(input));
    assert.equal(url.hostname, 'serpapi.com');
    assert.equal(url.searchParams.get('api_key'), secret);
    return new Response(JSON.stringify({ shopping_results: [{ title: 'Milk listing', source: 'Example Shop', extracted_price: 1200 }] }), {
      status: 200, headers: { 'content-type': 'application/json' }
    });
  };
  t.after(() => { globalThis.fetch = originalFetch; });
  const response = await worker.fetch(req('/api/search?q=milk&lang=en'), e);
  const responseText = await response.text();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('X-Cache'), 'MISS');
  assert.equal(responseText.includes(secret), false);
  const body = JSON.parse(responseText);
  assert.equal(body.serpApiStatus, 'ok');
  assert.equal(body.cacheTtlSeconds, 604800);
  const quote = body.onlineBreakdown.find(row => row.source === 'SerpApi / Google Shopping');
  assert.equal(quote.priceHuf, 1200);
  assert.equal(quote.totalHuf, null);
  assert.equal(quote.shippingHuf, null);
  assert.equal(quote.verified, false);
  assert.equal(quote.priceType, 'quoted item-only');
  assert.match(quote.sourceDate, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(body.recommendation.source, 'GVH Árfigyelő dated snapshot');
  assert.equal(body.recommendation.deliveryLabel, 'In-store; current availability unverified');
  assert.equal(body.recommendation.deliveryDays, null);
  assert.equal(body.sources.find(source => source.name.startsWith('GVH')).type, 'dated shelf-price snapshot');
  assert.equal(body.recommendation.totalHuf, 389);
  assert.ok(body.onlineBreakdown.filter(row => row.source.startsWith('Editable rule')).every(row => row.itemPriceHuf === null && row.totalHuf === null));
  const cachedValues = [...e.PRICE_CACHE.data.values()].join('\n');
  assert.equal(cachedValues.includes(secret), false);
});

test('quota and upstream errors are not cached', async t => {
  const e = await seeded(env({ SERPAPI_KEY: 'another-local-secret' }));
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response('quota', { status: 429 });
  t.after(() => { globalThis.fetch = originalFetch; });
  const response = await worker.fetch(req('/api/search?q=milk&lang=en'), e);
  const body = await json(response);
  assert.equal(body.serpApiStatus, 'quota_exceeded');
  assert.equal(response.headers.get('X-Cache'), 'MISS');
  assert.equal([...e.PRICE_CACHE.data.keys()].some(key => key.startsWith('cache:')), false);
});


test('online rules never borrow local shelf prices or compete as recommendations', async () => {
  const e = await seeded();
  const body = await json(await worker.fetch(req('/api/search?q=milk'), e));
  assert.equal(body.recommendation.source, 'GVH Árfigyelő dated snapshot');
  assert.equal(body.recommendation.totalHuf, 389);
  assert.equal(body.onlineBreakdown.length, 5);
  for (const row of body.onlineBreakdown) {
    assert.equal(row.itemPriceHuf, null);
    assert.equal(row.taxHuf, null);
    assert.equal(row.minOrderGapHuf, null);
    assert.equal(row.totalHuf, null);
    assert.equal(row.verified, false);
  }
});

test('SerpApi excludes unrelated title rows and reports matching prices as dated item-only quotes', async t => {
  const e = await seeded(env({ SERPAPI_KEY: 'relevance-test-key' }));
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ shopping_results: [
    { title: 'Milk listing', source: 'Relevant Shop', extracted_price: 1200 },
    { title: 'Television 55 inch', source: 'Unrelated Shop', extracted_price: 99 }
  ] }), { status: 200, headers: { 'content-type': 'application/json' } });
  t.after(() => { globalThis.fetch = originalFetch; });
  const body = await json(await worker.fetch(req('/api/search?q=milk'), e));
  const rows = body.onlineBreakdown.filter(row => row.source === 'SerpApi / Google Shopping');
  assert.equal(rows.length, 1);
  assert.equal(rows[0].store, 'Relevant Shop');
  assert.equal(rows[0].relevanceVerified, true);
  assert.equal(rows[0].verified, false);
  assert.equal(rows[0].shippingHuf, null);
  assert.equal(rows[0].totalHuf, null);
  assert.equal(body.recommendation.source, 'GVH Árfigyelő dated snapshot');
});

test('relevant SerpApi quotes retain the long cache TTL without becoming a recommendation', async t => {
  const e = env({ SERPAPI_KEY: 'item-only-ttl-test' });
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ shopping_results: [
    { title: 'TV television set', source: 'Electronics Shop', extracted_price: 50000 }
  ] }), { status: 200, headers: { 'content-type': 'application/json' } });
  t.after(() => { globalThis.fetch = originalFetch; });
  const response = await worker.fetch(req('/api/search?q=TV'), e);
  const body = await json(response);
  assert.equal(body.noPriceFound, true);
  assert.equal(body.recommendation.totalHuf, null);
  assert.equal(body.cacheTtlSeconds, 604800);
  assert.equal(body.onlineBreakdown[0].totalHuf, null);
});

test('query matching ANDs recognized concepts and residual unknown literals', async () => {
  const e = await seeded();
  const mixedKnown = await json(await worker.fetch(req('/api/search?q=milk%20rice'), e));
  assert.equal(mixedKnown.noPriceFound, true);
  assert.equal(mixedKnown.stores.length, 0);
  const knownAndUnknown = await json(await worker.fetch(req('/api/search?q=milk%20organic'), e));
  assert.equal(knownAndUnknown.noPriceFound, true);
  assert.equal(knownAndUnknown.stores.length, 0);
  const matchingKnownAndUnknown = await json(await worker.fetch(req('/api/search?q=rice%201%20kg'), e));
  assert.equal(matchingKnownAndUnknown.recommendation.title, 'Rizs 1 kg');
});

test('ingesting a revised catalog bypasses the prior query cache', async () => {
  const e = await seeded();
  const first = await worker.fetch(req('/api/search?q=rice'), e);
  assert.equal((await json(first)).recommendation.totalHuf, 799);
  assert.equal(first.headers.get('X-Cache'), 'MISS');
  const replacement = [{ id: 'rice-new', ean: 'rice-new', name: 'Új rizs 1 kg', unit: 'kg', pkg: '1', stores: { Fresh: { p: 500, u: 500 } } }];
  const ingested = await worker.fetch(req('/api/ingest', {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-ingest-secret': 'local-test-secret' },
    body: JSON.stringify({ products: replacement })
  }), { ...e, INGEST_SECRET: 'local-test-secret' });
  assert.equal(ingested.status, 200);
  const after = await worker.fetch(req('/api/search?q=rice'), e);
  assert.equal(after.headers.get('X-Cache'), 'MISS');
  const result = await json(after);
  assert.equal(result.recommendation.totalHuf, 500);
  assert.equal(result.recommendation.store, 'Fresh');
});

test('Dove package prices are recalculated from package quantity, not inconsistent supplied u values', async () => {
  const response = await worker.fetch(req('/api/product/8720181565854'), env());
  assert.equal(response.status, 200);
  const product = (await json(response)).product;
  assert.equal(product.stores.dm.unitPrice, 7625);
  assert.equal(product.stores.dm.unitPriceVerified, true);
  assert.equal(product.stores.Tesco.unitPrice, 6995);
  assert.equal(product.stores.Rossmann.unitPrice, 10000);
  // The product detail route confirms unknown unit-price values are null and explicitly unverified.
  const noPkgEnv = env();
  await worker.fetch(req('/api/ingest', {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-ingest-secret': 'local-test-secret' },
    body: JSON.stringify([{ id: 'no-pkg', name: 'No package info', unit: 'kg', stores: { Shop: { p: 500, u: 1 } } }])
  }), { ...noPkgEnv, INGEST_SECRET: 'local-test-secret' });
  const unknown = await json(await worker.fetch(req('/api/product/no-pkg'), noPkgEnv));
  assert.equal(unknown.product.stores.Shop.unitPrice, null);
  assert.equal(unknown.product.stores.Shop.unitPriceVerified, false);
});

test('KV get and put failures degrade to the bundled catalog without failing search or health', async () => {
  const brokenKV = {
    async get() { throw new Error('simulated read failure'); },
    async put() { throw new Error('simulated write failure'); },
    async list() { throw new Error('simulated list failure'); }
  };
  const e = env({ PRICE_CACHE: brokenKV });
  const health = await worker.fetch(req('/api/health'), e);
  assert.equal(health.status, 200);
  assert.equal((await json(health)).catalogCount, 500);
  const response = await worker.fetch(req('/api/search?q=milk'), e);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('X-Cache'), 'MISS');
  assert.equal((await json(response)).recommendation.source, 'GVH Árfigyelő dated snapshot');
});

test('ingest reports when KV persistence is unavailable instead of throwing', async () => {
  const e = env({ PRICE_CACHE: { async get() { throw new Error('down'); }, async put() { throw new Error('down'); } }, INGEST_SECRET: 'local-test-secret' });
  const response = await worker.fetch(req('/api/ingest', {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-ingest-secret': 'local-test-secret' },
    body: JSON.stringify({ products: sampleProducts })
  }), e);
  assert.equal(response.status, 200);
  assert.equal((await json(response)).persisted, false);
});
