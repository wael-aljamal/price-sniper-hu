import seedSnapshot from '../data/gvh-snapshot-2026-12-25.json' with { type: 'json' };

const SNAPSHOT_DATE = '2026-12-25';
const DEFAULT_CACHE_TTL = 86400;
const NOT_FOUND_TTL = 3600;
const SOURCES = [
  { name: 'GVH Árfigyelő attributed snapshot', type: 'dated shelf-price snapshot', coverage: 'Food/grocery, drugstore, household and baby products; 500 products; VAT included; 24 sampled products checked, full snapshot fidelity not independently verified; current availability unverified.', date: SNAPSHOT_DATE },
  { name: 'Open Food Facts / Open Beauty Facts', type: 'metadata only', coverage: 'Product metadata; no prices.' },
  { name: 'eMAG / Alza / Árukereső / Temu / Amazon', type: 'not directly price-connected', coverage: 'No public CORS-open price API; marketplace APIs are seller-only. Backend/partner integration or BYOK is needed.' },
  { name: 'SerpApi / Google Shopping', type: 'optional dated item-only quotes', coverage: 'Requires a server-side key; titles are conservatively relevance-checked; unknown shipping prevents a landed total or cheapest recommendation.' },
  { name: 'Offline trilingual dictionary', type: 'query expansion', coverage: 'Arabic, English and Hungarian aliases; not a price source.' }
];

const DICTIONARY = [
  { aliases: ['حليب', 'milk', 'tejet', 'tej'], category: 'Food / dairy' },
  { aliases: ['خبز', 'bread', 'kenyér'], category: 'Food / bakery' },
  { aliases: ['بيض', 'eggs', 'egg', 'tojás', 'tojas'], category: 'Food / eggs' },
  { aliases: ['دجاج', 'chicken', 'csirke', 'csirkemell', 'csirkehússal'], category: 'Food / meat' },
  { aliases: ['جبن', 'cheese', 'sajt'], category: 'Food / dairy' },
  { aliases: ['أرز', 'رز', 'rice', 'rizs'], category: 'Food / pantry' },
  { aliases: ['سكر', 'sugar', 'cukor', 'kristálycukor', 'porcukor'], category: 'Food / pantry' },
  { aliases: ['زيت', 'oil', 'étolaj', 'olaj'], category: 'Food / pantry' },
  { aliases: ['تلفزيون', 'tv', 'television', 'tévé'], category: 'Electronics' },
  { aliases: ['شبشب', 'slipper', 'slippers', 'papucs'], category: 'Shoes' },
  { aliases: ['جاكيت', 'jacket', 'dzseki'], category: 'Fashion' },
  { aliases: ['موبايل', 'phone', 'mobile phone', 'mobile', 'telefon'], category: 'Electronics' }
];

// Editable, explicitly estimated online rule defaults. These are not live quotes.
const ONLINE_DEFAULTS = [
  { store: 'Temu', shipping: 0, minOrder: 0, deliveryDays: 10, taxPct: 0 },
  { store: 'eMAG', shipping: 1490, minOrder: 0, deliveryDays: 3, taxPct: 0 },
  { store: 'Alza', shipping: 990, minOrder: 0, deliveryDays: 2, taxPct: 0 },
  { store: 'Amazon.de', shipping: 2490, minOrder: 0, deliveryDays: 5, taxPct: 0 },
  { store: 'HU grocery delivery', shipping: 1290, minOrder: 8000, deliveryDays: 1, taxPct: 0 }
];

let runtimeCacheStats = { hits: 0, misses: 0 };

function normalizeText(value) {
  return String(value ?? '')
    .normalize('NFD').replace(/[\u0300-\u036f\u064B-\u065F\u0670]/g, '')
    .toLocaleLowerCase('hu-HU').replace(/[ـ]/g, '').trim();
}
function words(value) {
  return normalizeText(value).match(/[\p{L}\p{N}]+/gu) || [];
}
const HU_SUFFIXES = ['etek', 'atok', 'otok', 'etek', 'ok', 'ek', 'ak', 'k', 'et', 'at', 'ot', 'nek', 'nak', 'ben', 'ban', 'bol', 'val', 'vel', 'hoz', 'hez', 'hoz', 'ra', 're', 'on', 'en', 'an', 'ig', 'ert', 'es', 'os', 'as', 'is', 'ital'];
function tokenMatches(alias, productWords) {
  const aliasWords = words(alias);
  if (!aliasWords.length) return false;
  if (aliasWords.length > 1) {
    const phrase = aliasWords.join(' ');
    const haystack = ` ${productWords.join(' ')} `;
    if (haystack.includes(` ${phrase} `)) return true;
    return false;
  }
  const needle = aliasWords[0];
  return productWords.some(token => {
    if (token === needle) return true;
    // Tolerate common Hungarian case/number endings, but never match an arbitrary substring.
    return HU_SUFFIXES.some(suffix => token.length > needle.length + 1 && token.endsWith(suffix) && token.slice(0, -suffix.length) === needle);
  });
}
function expandQuery(query) {
  const normalized = normalizeText(query);
  const inputTokens = words(normalized);
  const groups = DICTIONARY.filter(group => group.aliases.some(alias => tokenMatches(alias, inputTokens)));
  const covered = new Set();
  for (const group of groups) for (const alias of group.aliases) {
    const aliasTokens = words(alias);
    if (!aliasTokens.length) continue;
    for (let i = 0; i <= inputTokens.length - aliasTokens.length; i++) {
      if (aliasTokens.every((token, j) => tokenMatches(token, [inputTokens[i + j]]))) {
        for (let j = 0; j < aliasTokens.length; j++) covered.add(i + j);
      }
    }
  }
  const ignored = new Set(['a', 'an', 'the', 'egy', 'az', 'and', 'or', 'of', 'for', 'to', 'with', 'db', 'pcs', 'piece', 'pieces', 'kg', 'g', 'mg', 'l', 'ml', 'cl', 'm', 'cm', 'mm']);
  const unknownTerms = inputTokens.filter((token, i) => !covered.has(i) && !ignored.has(token) && !/^\d+(?:[.,]\d+)?$/.test(token));
  return {
    aliases: [...new Set(groups.flatMap(g => g.aliases))],
    conceptGroups: groups.map(g => g.aliases), unknownTerms: [...new Set(unknownTerms)],
    matchedTerms: [...new Set([...groups.flatMap(g => g.aliases), ...unknownTerms])],
    category: groups[0]?.category || guessCategory(query)
  };
}
function guessCategory(query) {
  const q = normalizeText(query);
  if (/تلفزيون|\btv\b|television|موبايل|\bphone\b|mobile|telefon/.test(q)) return 'Electronics';
  if (/شبشب|slipper|papucs/.test(q)) return 'Shoes';
  if (/جاكيت|jacket|dzseki/.test(q)) return 'Fashion';
  if (/خبز|bread|kenyer/.test(q)) return 'Food / bakery';
  if (/حليب|milk|tej/.test(q)) return 'Food / dairy';
  return 'grocery, household or general merchandise';
}
function toCanonicalProduct(p, index = 0, sourceDate = SNAPSHOT_DATE) {
  if (!p || typeof p !== 'object') return null;
  const stores = {};
  const rawStores = p.stores && typeof p.stores === 'object' ? p.stores : {};
  for (const [shop, raw] of Object.entries(rawStores)) {
    if (!raw || typeof raw !== 'object') continue;
    const price = Number(raw.priceHuf ?? raw.p ?? raw.price);
    if (!Number.isFinite(price) || price < 0) continue;
    const unitPrice = calculateUnitPrice(price, p.pkg, p.unit);
    stores[shop] = { p: price, u: unitPrice, promo: Boolean(raw.promo) };
  }
  const name = String(p.name ?? p.title ?? '').trim();
  if (!name && !p.ean && !p.id) return null;
  return {
    id: String(p.id ?? p.ean ?? index), ean: String(p.ean ?? p.id ?? ''), name,
    cat: String(p.cat ?? p.category ?? ''), sub: String(p.sub ?? p.subcategory ?? ''),
    unit: String(p.unit ?? ''), pkg: String(p.pkg ?? ''), minUnit: Number(p.minUnit) || 0,
    stores, sourceDate: String(p.sourceDate ?? sourceDate), source: String(p.source ?? 'GVH Árfigyelő')
  };
}
function calculateUnitPrice(price, pkg, unit) {
  const quantity = Number(pkg);
  if (!Number.isFinite(quantity) || quantity <= 0 || !['kg', 'l', 'db', 'm'].includes(String(unit || '').toLowerCase())) return null;
  return Math.round(price / quantity);
}
function normalizeProducts(body) {
  const list = Array.isArray(body) ? body : Array.isArray(body?.products) ? body.products : Array.isArray(body?.data?.products) ? body.data.products : null;
  if (!list) throw new Error('Expected a JSON array or an object with a products array.');
  return list.map((p, i) => toCanonicalProduct(p, i, body?.snapshotDate ?? SNAPSHOT_DATE)).filter(Boolean);
}
async function kvRead(kv, key) {
  if (!kv) return null;
  let val;
  try { val = await kv.get(key); } catch { return null; }
  if (val == null) return null;
  if (typeof val === 'string') { try { return JSON.parse(val); } catch { return val; } }
  return val;
}
async function kvWrite(kv, key, value, options) {
  if (!kv) return;
  try { await kv.put(key, JSON.stringify(value), options); return true; } catch { return false; }
}
async function loadCatalog(env) {
  const stored = await kvRead(env.PRICE_CACHE, 'gvh:catalog');
  if (stored) {
    try {
      const products = normalizeProducts(stored);
      const meta = await kvRead(env.PRICE_CACHE, 'gvh:meta') || {};
      return { products, meta: { count: products.length, snapshotDate: meta.snapshotDate || SNAPSHOT_DATE, source: meta.source || 'GVH Árfigyelő', revision: String(stored.revision || meta.revision || meta.ingestedAt || 'stored') } };
    } catch { /* Ignore malformed KV data and fall back to the bundled dated snapshot. */ }
  }
  const products = normalizeProducts(seedSnapshot);
  return { products, meta: { count: products.length, snapshotDate: seedSnapshot.snapshotDate || SNAPSHOT_DATE, source: seedSnapshot.source || 'GVH Árfigyelő (bundled dated snapshot)', revision: `bundled-${seedSnapshot.snapshotDate || SNAPSHOT_DATE}` } };
}
function allPrices(product) {
  return Object.entries(product.stores || {}).map(([shop, value]) => ({
    shop, priceHuf: value.p, unitPrice: value.u, unitPriceVerified: value.u != null, unitLabel: product.unit || '', date: product.sourceDate || SNAPSHOT_DATE,
    source: 'GVH Árfigyelő'
  })).filter(row => Number.isFinite(row.priceHuf)).sort((a, b) => a.priceHuf - b.priceHuf || (a.unitPrice ?? Infinity) - (b.unitPrice ?? Infinity));
}
function onlineRules(env) {
  if (env.ONLINE_RULES_JSON) {
    try {
      const custom = JSON.parse(env.ONLINE_RULES_JSON);
      if (Array.isArray(custom)) return custom;
    } catch { /* Keep safe documented defaults on invalid optional config. */ }
  }
  return ONLINE_DEFAULTS;
}
function onlineOptions(_itemPrice, env) {
  return onlineRules(env).map(rule => ({
    store: String(rule.store || 'Online option'), itemPriceHuf: null,
    taxPct: Math.max(0, Number(rule.taxPct) || 0), taxHuf: null,
    shippingHuf: rule.shipping != null && Number.isFinite(Number(rule.shipping)) ? Math.max(0, Number(rule.shipping)) : null,
    minOrderHuf: Number.isFinite(Number(rule.minOrder)) ? Math.max(0, Number(rule.minOrder)) : null,
    minOrderGapHuf: null, totalHuf: null,
    deliveryDays: Number.isFinite(Number(rule.deliveryDays)) ? Number(rule.deliveryDays) : null,
    deliveryLabel: Number.isFinite(Number(rule.deliveryDays)) ? `${Number(rule.deliveryDays)} day${Number(rule.deliveryDays) === 1 ? '' : 's'} (estimated)` : 'Estimated',
    source: 'Editable rule defaults (estimated costs only; no seller item price)', sourceDate: '', verified: false
  }));
}
function recommendation(title, totalHuf, store, deliveryDays, deliveryLabel, source, sourceDate, mathBreakdown) {
  return { title, totalHuf, store, deliveryDays, deliveryLabel, source, sourceDate, mathBreakdown };
}
function getMatchInfo(product, expanded) {
  const productWords = words(`${product.name} ${product.sub}`);
  const groupMatches = (expanded.conceptGroups || []).every(group => group.some(alias => tokenMatches(alias, productWords)));
  const literalMatches = (expanded.unknownTerms || []).every(term => tokenMatches(term, productWords));
  if (!groupMatches || !literalMatches) return null;
  const aliases = expanded.aliases.filter(alias => tokenMatches(alias, productWords));
  return [...aliases, ...(expanded.unknownTerms || [])];
}
function localProductSort(a, b) {
  const aMin = Math.min(...allPrices(a).map(x => x.priceHuf));
  const bMin = Math.min(...allPrices(b).map(x => x.priceHuf));
  const aUnit = Math.min(...allPrices(a).map(x => x.unitPrice ?? Infinity));
  const bUnit = Math.min(...allPrices(b).map(x => x.unitPrice ?? Infinity));
  return aMin - bMin || aUnit - bUnit || a.name.localeCompare(b.name);
}
async function serpShopping(query, env, expanded) {
  if (!env.SERPAPI_KEY) return { status: 'not_configured', results: [] };
  try {
    const url = new URL('https://serpapi.com/search.json');
    url.search = new URLSearchParams({ engine: 'google_shopping', q: query, gl: 'hu', hl: 'hu', currency: 'HUF', api_key: env.SERPAPI_KEY }).toString();
    const response = await fetch(url.toString(), { headers: { Accept: 'application/json' } });
    if (response.status === 401) return { status: 'error', results: [] };
    if (response.status === 429) return { status: 'quota_exceeded', results: [] };
    if (!response.ok) return { status: 'error', results: [] };
    const json = await response.json();
    const sourceDate = new Date().toISOString().slice(0, 10);
    const results = (Array.isArray(json.shopping_results) ? json.shopping_results : []).map(row => {
      const rawPrice = Number(String(row.extracted_price ?? row.price ?? '').replace(/[^\d.,-]/g, '').replace(',', '.'));
      const title = String(row.title || '');
      if (!Number.isFinite(rawPrice) || rawPrice < 0 || !title || !getMatchInfo({ name: title, sub: '' }, expanded)) return null;
      return {
        store: String(row.source || row.merchant || 'Google Shopping result'), title,
        priceHuf: Math.round(rawPrice), itemPriceHuf: Math.round(rawPrice), shippingHuf: null,
        totalHuf: null, totalStatus: 'unknown_shipping', priceType: 'quoted item-only',
        deliveryDays: null, deliveryLabel: 'Not specified', source: 'SerpApi / Google Shopping',
        sourceDate, verified: false, relevanceVerified: true
      };
    }).filter(Boolean);
    return { status: 'ok', results };
  } catch {
    // Never leak upstream URL, key, or exception text.
    return { status: 'error', results: [] };
  }
}
function buildNoPrice(query, category) {
  return recommendation('No verified price found', null, '', null, '', 'No verified price', '', `No verified local shelf price found for "${query}" in ${category}. Any online listing is shown only as a dated item-price quote when title relevance passes; unknown shipping is not treated as zero. No prices invented; no landed price invented.`);
}
async function searchResponse(query, lang, env, catalog) {
  const expanded = expandQuery(query);
  const matching = catalog.products.filter(p => allPrices(p).length && getMatchInfo(p, expanded)).sort(localProductSort);
  const primary = matching[0];
  const serp = await serpShopping(query, env, expanded);
  const stores = primary ? allPrices(primary) : [];
  const online = primary ? onlineOptions(null, env) : [];
  online.push(...serp.results);
  let rec = buildNoPrice(query, expanded.category);
  const noPriceFound = !primary;
  if (primary) {
    const cheapest = allPrices(primary)[0];
    rec = recommendation(primary.name, cheapest.priceHuf, cheapest.shop, null, 'In-store; current availability unverified', 'GVH Árfigyelő dated snapshot', primary.sourceDate || catalog.meta.snapshotDate || SNAPSHOT_DATE,
      `Dated shelf price ${cheapest.priceHuf} HUF; VAT included. No shipping added for in-store purchase. Verify current price and availability.`);
  }
  const ttl = noPriceFound && serp.results.length === 0 ? NOT_FOUND_TTL : serp.status === 'ok' ? 604800 : DEFAULT_CACHE_TTL;
  const body = {
    recommendation: rec, stores, onlineBreakdown: online, matchedTerms: primary ? expanded.matchedTerms : [], noPriceFound,
    sources: SOURCES, serpApiStatus: serp.status, query, lang, cacheTtlSeconds: ttl
  };
  return { body, cacheable: serp.status !== 'error' && serp.status !== 'quota_exceeded', ttl };
}
function jsonResponse(body, status, origin, cacheControl = 'no-store', extra = {}) {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, X-Ingest-Secret',
    'Cache-Control': cacheControl, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
    'X-Frame-Options': 'DENY', 'Permissions-Policy': 'camera=(), microphone=(), geolocation=()', ...extra
  });
  return new Response(JSON.stringify(body), { status, headers });
}
function errorBody(code, message) { return { error: { code, message } }; }
async function ingestProducts(products, env, source = 'POST /api/ingest') {
  const normalized = normalizeProducts(products);
  const snapshotDate = products?.snapshotDate || SNAPSHOT_DATE;
  const revision = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const meta = { count: normalized.length, snapshotDate, ingestedAt: new Date().toISOString(), source, revision };
  const catalogStored = await kvWrite(env.PRICE_CACHE, 'gvh:catalog', { products: normalized, revision });
  const metaStored = await kvWrite(env.PRICE_CACHE, 'gvh:meta', meta);
  return { ...meta, persisted: Boolean(catalogStored && metaStored) };
}
async function fetchOfficialFeed(env) {
  const response = await fetch(env.GVH_FEED_URL, { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`GVH feed returned HTTP ${response.status}`);
  const data = await response.json();
  return data;
}
async function handleRequest(request, env = {}) {
  const origin = String(env.ALLOWED_ORIGIN || '*');
  const url = new URL(request.url);
  const method = request.method.toUpperCase();
  if (method === 'OPTIONS') return new Response(null, { status: 204, headers: {
    'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Ingest-Secret', 'Access-Control-Max-Age': '86400',
    'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY'
  } });
  if (method === 'GET' && url.pathname === '/api/health') {
    const catalog = await loadCatalog(env);
    let storedCacheEntries = null;
    try { if (env.PRICE_CACHE?.list) storedCacheEntries = (await env.PRICE_CACHE.list({ prefix: 'cache:' })).keys.length; } catch { /* cache metrics are best effort */ }
    return jsonResponse({ status: 'ok', cache: { ...runtimeCacheStats, storedEntries: storedCacheEntries }, catalogCount: catalog.products.length,
      snapshotDate: catalog.meta.snapshotDate || SNAPSHOT_DATE, serpApiConfigured: Boolean(env.SERPAPI_KEY) }, 200, origin, 'no-store');
  }
  if (method === 'POST' && url.pathname === '/api/ingest') {
    if (!env.INGEST_SECRET || request.headers.get('x-ingest-secret') !== env.INGEST_SECRET) return jsonResponse(errorBody('UNAUTHORIZED', 'Missing or invalid x-ingest-secret.'), 401, origin, 'no-store');
    let raw = '';
    try { raw = await request.text(); } catch { return jsonResponse(errorBody('BAD_REQUEST', 'Unable to read request body.'), 400, origin, 'no-store'); }
    let payload;
    if (raw.trim()) {
      try { payload = JSON.parse(raw); } catch { return jsonResponse(errorBody('BAD_JSON', 'Request body must be valid JSON.'), 400, origin, 'no-store'); }
    } else if (env.GVH_FEED_URL) {
      try { payload = await fetchOfficialFeed(env); } catch { return jsonResponse(errorBody('FEED_ERROR', 'Could not fetch or parse the configured GVH feed.'), 502, origin, 'no-store'); }
    } else return jsonResponse(errorBody('BODY_OR_FEED_REQUIRED', 'Provide JSON products or configure GVH_FEED_URL.'), 400, origin, 'no-store');
    try {
      const meta = await ingestProducts(payload, env, raw.trim() ? 'POST /api/ingest' : 'Configured GVH_FEED_URL');
      return jsonResponse({ status: 'ok', ...meta }, 200, origin, 'no-store');
    } catch (error) {
      return jsonResponse(errorBody('INVALID_PRODUCTS', error.message || 'Invalid product payload.'), 400, origin, 'no-store');
    }
  }
  if (method === 'GET' && url.pathname === '/api/search') {
    const rawQuery = String(url.searchParams.get('q') ?? '').replace(/[\u0000-\u001F\u007F]/g, '').trim();
    if (!rawQuery) return jsonResponse(errorBody('EMPTY_QUERY', 'Query parameter q is required.'), 400, origin, 'no-store');
    if (rawQuery.length > 120) return jsonResponse(errorBody('QUERY_TOO_LONG', 'Query must be at most 120 characters.'), 400, origin, 'no-store');
    const langRaw = String(url.searchParams.get('lang') || 'en').toLowerCase();
    const lang = ['ar', 'en', 'hu'].includes(langRaw) ? langRaw : 'en';
    const catalog = await loadCatalog(env);
    const cacheKey = `cache:${catalog.meta.revision}:${lang}:${normalizeText(rawQuery).replace(/\s+/g, ' ')}`;
    const cached = await kvRead(env.PRICE_CACHE, cacheKey);
    if (cached) {
      runtimeCacheStats.hits++;
      return jsonResponse(cached, 200, origin, 'public, max-age=3600', { 'X-Cache': 'HIT' });
    }
    runtimeCacheStats.misses++;
    const result = await searchResponse(rawQuery, lang, env, catalog);
    if (result.cacheable) await kvWrite(env.PRICE_CACHE, cacheKey, result.body, { expirationTtl: result.ttl });
    return jsonResponse(result.body, 200, origin, 'public, max-age=3600', { 'X-Cache': 'MISS' });
  }
  const productMatch = url.pathname.match(/^\/api\/product\/([^/]+)$/);
  if (method === 'GET' && productMatch) {
    let ean;
    try { ean = decodeURIComponent(productMatch[1]); } catch { return jsonResponse(errorBody('BAD_EAN', 'Invalid product identifier.'), 400, origin); }
    const catalog = await loadCatalog(env);
    const product = catalog.products.find(p => p.ean === ean || p.id === ean);
    if (!product) return jsonResponse(errorBody('NOT_FOUND', 'No GVH product found for that identifier.'), 404, origin);
    return jsonResponse({ product: { ...product, stores: Object.fromEntries(Object.entries(product.stores).map(([shop, p]) => [shop, { shop, priceHuf: p.p, unitPrice: p.u, unitPriceVerified: p.u != null, unitLabel: product.unit, date: product.sourceDate || SNAPSHOT_DATE, source: 'GVH Árfigyelő' }])) } }, 200, origin, 'public, max-age=3600');
  }
  return jsonResponse(errorBody('NOT_FOUND', 'Unknown route.'), 404, origin, 'no-store');
}

export default {
  fetch(request, env, ctx) { return handleRequest(request, env, ctx); },
  async scheduled(_event, env, _ctx) {
    if (!env.GVH_FEED_URL) { console.log('GVH_FEED_URL is not configured; catalog unchanged.'); return; }
    try {
      const payload = await fetchOfficialFeed(env);
      const meta = await ingestProducts(payload, env, 'Daily scheduled GVH_FEED_URL');
      console.log(`GVH catalog refreshed: ${meta.count} products; snapshot ${meta.snapshotDate}.`);
    } catch {
      console.log('GVH scheduled refresh failed; existing catalog unchanged.');
    }
  }
};
