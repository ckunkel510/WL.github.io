'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { collection, catalogItem, queryItems, compileFilter } = require('../lib/wix-catalog');
const { createHandler, _test: { verifyRequest } } = require('../api/wix-catalog-adapter');
const now = Date.parse('2026-12-21T17:00:00Z');
const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const env = { WIX_CATALOG_PUBLIC_KEY: publicKey.export({ type: 'spki', format: 'pem' }), WIX_CATALOG_APP_ID: 'test-wix-app' };
function product(id, extra = {}) {
  return { productId: String(id), title: 'Fastener ' + id, productCode: 'SKU' + id, description: 'Public product description', brand: 'Example',
    price: id, availability: 'in_stock', productUrl: 'https://webtrack.woodsonlumber.com/ProductDetail.aspx?pid=' + id,
    imageUrl: 'https://images-woodsonlumber.sirv.com/products/' + id + '.jpg', updatedAt: '2026-12-21T08:00:00Z', ...extra };
}
function signed(request, claims = {}, header = {}) {
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const input = encode({ alg: 'RS256', typ: 'JWT', ...header }) + '.' + encode({ iss: 'wix.com', aud: env.WIX_CATALOG_APP_ID,
    iat: now / 1000 - 10, exp: now / 1000 + 60, data: { request, metadata: {} }, ...claims });
  return input + '.' + crypto.sign('RSA-SHA256', Buffer.from(input), privateKey).toString('base64url');
}
async function call(handler, action, body, method = 'POST') {
  const res = { headers: {}, setHeader(key, value) { this.headers[key] = value; }, status(code) { this.code = code; return this; }, json(value) { this.value = value; return this; } };
  await handler({ method, query: { action }, body }, res); return res;
}
test('each current SKU remains an independent CMS item without exposing internal fields', () => {
  const row = catalogItem(product(3838, { averageCost: 3, margin: 75, supplier: 'private', price: 43.69 }), now);
  assert.equal(row._id, '3838'); assert.equal(row.priceValue, 43.69);
  assert.equal(row.productCode, 'SKU3838'); assert.equal(row.sourceCurrent, true);
  assert.ok(!Object.keys(row).some((key) => /cost|margin|supplier/i.test(key)));
  assert.equal(collection().capabilities.dataOperations.join(','), 'QUERY,COUNT');
  assert.equal(collection().permissions.read, 'ADMIN');
  assert.equal(collection().pagingMode, 'OFFSET');
  assert.ok(collection().fields.every(f => f.capabilities.queryOperators.every(
    op => ['EQ','NE','GT','GTE','LT','LTE','STARTS_WITH','ENDS_WITH','CONTAINS','EXISTS','HAS_SOME'].includes(op))));
});
test('a filtered title keeps the SKU available without leaking the filtered value', () => {
  for (const title of ['Marshalltown Margin Trowel', 'ProFIt Fence Staples', 'supplier cost $5', '']) {
    const row = catalogItem(product(314199, { title }), now);
    assert.equal(row.title, 'SKU SKU314199');
    assert.equal(row.productId, 314199);
  }
});
test('partial storage reads cannot silently shrink the CMS collection', async () => {
  const handler = createHandler({ env, now: () => now, load: async () => ({ active: { storedProducts: 2 }, fresh: true, products: [product(1)] }) });
  assert.equal((await call(handler, 'v3/items/count', signed({ collectionId: 'Products' }))).code, 503);
});
test('expired individual observations keep identity while withdrawing prices and availability', () => {
  const row = catalogItem(product(1, { updatedAt: '2026-12-18T08:00:00Z', salePrice: 0.5 }), now);
  assert.equal(row._id, '1'); assert.equal(row.priceValue, null); assert.equal(row.availability, 'unknown'); assert.equal(row.sourceCurrent, false);
  assert.equal(catalogItem(product(1, { productUrl: 'https://webtrack.woodsonlumber.com/ProductDetail.aspx?pid=2' }), now), null);
});
test('realistic Wix filters, stable sorting, projection and pagination return the right SKU rows', () => {
  const rows = [product(1), product(2), product(3)];
  const result = queryItems(rows, { collectionId: 'Products', query: { filter: { $and: [{ productId: { $gte: 1 } }, { title: { $contains: 'fastener' } }] },
    sort: [{ fieldName: 'priceValue', order: 'DESC' }], fields: ['title', 'productCode'], paging: { limit: 1, offset: 1 } }, returnTotalCount: true }, now);
  assert.deepEqual(result.items, [{ _id: '2', title: 'Fastener 2', productCode: 'SKU2' }]);
  assert.deepEqual(result.pagingMetadata, { count: 1, offset: 1, total: 3 });
});
test('catalog fields, query complexity, pagination and duplicate IDs are checked', () => {
  assert.throws(() => compileFilter(JSON.parse('{"__proto__":{"$eq":1}}')), /Unknown catalog field/);
  assert.throws(() => compileFilter({ title: { $regex: '.*' } }), /Unsupported/);
  assert.throws(() => queryItems([product(1)], { collectionId: 'Products', query: { fields: ['averageCost'] } }, now), /Unknown catalog field/);
  assert.throws(() => queryItems([product(1)], { collectionId: 'Products', query: { paging: { limit: 10000 } } }, now), /pagination/);
  assert.throws(() => queryItems([product(1), product(1)], { collectionId: 'Products' }, now), /duplicate IDs/);
  let filter = { _id: '1' }; for (let i = 0; i < 10; i++) filter = { $not: filter };
  assert.throws(() => compileFilter(filter), /Unsupported/);
});
test('Wix signature, issuer, audience and token timestamps are all required', () => {
  assert.deepEqual(verifyRequest(signed({ collectionIds: ['Products'] }), env, now), { collectionIds: ['Products'] });
  for (const claims of [{ iss: 'other' }, { aud: 'other' }, { iat: now / 1000 + 60 }, { exp: now / 1000 - 1 }, { exp: undefined }]) {
    assert.throws(() => verifyRequest(signed({}, claims), env, now), /Unauthorized/);
  }
  assert.throws(() => verifyRequest(signed({}, {}, { alg: 'none' }), env, now), /Unauthorized/);
  assert.throws(() => verifyRequest(signed({}).replace(/.$/, '!'), env, now), /Unauthorized/);
  assert.throws(() => verifyRequest(signed({}), {}, now), /not configured/);
});
test('authentication precedes catalog reads and every write operation is rejected', async () => {
  let reads = 0;
  const handler = createHandler({ env, now: () => now, load: async () => { reads++; return { active: {}, fresh: true, products: [product(1)] }; } });
  assert.equal((await call(handler, 'v3/items/query', 'not-a-token')).code, 401);
  assert.equal(reads, 0);
  assert.equal((await call(handler, 'v3/items/update', signed({}))).code, 405);
  assert.equal(reads, 0);
  const response = await call(handler, 'v3/items/query', signed({ collectionId: 'Products', query: { filter: { _id: '1' } }, returnTotalCount: true }));
  assert.equal(response.code, 200); assert.equal(response.value.items[0]._id, '1'); assert.equal(reads, 1);
});
test('schema discovery works without catalog writes and a stale global source is unavailable', async () => {
  const handler = createHandler({ env, now: () => now, load: async () => ({ active: {}, fresh: false, products: [product(1)] }) });
  const schema = await call(handler, 'v3/collections/get', signed({ collectionIds: ['Products'] }));
  assert.equal(schema.code, 200); assert.equal(schema.value.collections[0].id, 'Products');
  const result = await call(handler, 'v3/items/query', signed({ collectionId: 'Products' }));
  assert.equal(result.code, 503); assert.equal(result.value.items, undefined);
});
