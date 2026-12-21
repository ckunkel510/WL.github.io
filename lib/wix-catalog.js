'use strict';

const { customerText } = require('./customer-product-data');
const COLLECTION_ID = 'Products';
const TYPES = Object.freeze({
  _id: 'TEXT', productId: 'NUMBER', title: 'TEXT', productCode: 'TEXT',
  description: 'TEXT', brand: 'TEXT', priceValue: 'NUMBER', currency: 'TEXT',
  availability: 'TEXT', mainImageUrl: 'URL', webTrackUrl: 'URL',
  productType: 'TEXT', gtin: 'TEXT', mpn: 'TEXT', merchantObservedAt: 'TEXT',
  sourceCurrent: 'BOOLEAN',
});
const KEYS = Object.keys(TYPES);
const OPERATORS = ['$eq', '$ne', '$gt', '$gte', '$lt', '$lte', '$contains', '$startsWith', '$endsWith', '$hasSome', '$exists', '$isEmpty', '$isNotEmpty'];

function invalid(message = 'Unsupported catalog query') {
  const error = new Error(message); error.status = 400; return error;
}
function field(key) {
  if (!Object.hasOwn(TYPES, key)) throw invalid('Unknown catalog field');
  return key;
}
function clean(value, length) { return customerText(value, length); }
function safeUrl(value, host, pathname) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.hostname === host && !url.username && !url.password &&
      (!pathname || url.pathname.toLowerCase() === pathname) ? url : null;
  } catch { return null; }
}
function catalogItem(product, now = Date.now()) {
  const id = String(product?.productId || '');
  if (!/^[1-9]\d{0,15}$/.test(id) || !Number.isSafeInteger(Number(id))) return null;
  // The shared sanitizer can blank legitimate titles such as "Margin Trowel".
  // Keep the verified identity without reintroducing any filtered text.
  const productCode = clean(product.productCode, 80);
  const title = clean(product.title, 180) || (productCode ? 'SKU ' + productCode : 'Product ' + id);
  const destination = safeUrl(product.productUrl, 'webtrack.woodsonlumber.com', '/productdetail.aspx');
  if (!title || !destination || destination.searchParams.getAll('pid').length !== 1 || destination.searchParams.get('pid') !== id) return null;
  const image = safeUrl(product.imageUrl, 'images-woodsonlumber.sirv.com');
  const age = now - Date.parse(product.updatedAt || '');
  const sourceCurrent = Number.isFinite(age) && age >= -300000 && age <= 48 * 3600000;
  const price = Number(product.salePrice || product.price);
  return {
    _id: id, productId: Number(id), title, productCode,
    description: clean(product.description, 700), brand: clean(product.brand, 100),
    priceValue: sourceCurrent && Number.isFinite(price) && price > 0 ? price : null,
    currency: 'USD', availability: sourceCurrent && ['in_stock', 'out_of_stock', 'preorder', 'backorder'].includes(product.availability) ? product.availability : 'unknown',
    mainImageUrl: image ? image.href : '', webTrackUrl: destination.href,
    productType: clean(product.category, 260), gtin: clean(product.gtin, 32), mpn: clean(product.mpn, 100),
    merchantObservedAt: String(product.updatedAt || '').slice(0, 40), sourceCurrent,
  };
}
function collection() {
  return {
    id: COLLECTION_ID, displayName: 'Woodson Live Merchant Products', pagingMode: 'OFFSET',
    permissions: { read: 'ADMIN', insert: 'ADMIN', update: 'ADMIN', remove: 'ADMIN' },
    capabilities: { dataOperations: ['QUERY', 'COUNT'] },
    fields: KEYS.map((key) => ({
      key, displayName: key, type: TYPES[key],
      capabilities: { sortable: true, queryOperators: ['EQ', 'NE', 'HAS_SOME', 'EXISTS',
        ...(TYPES[key] === 'NUMBER' ? ['LT', 'LTE', 'GT', 'GTE'] : []),
        ...(TYPES[key] === 'TEXT' ? ['CONTAINS', 'STARTS_WITH', 'ENDS_WITH'] : [])] },
    })),
  };
}
function scalar(value) {
  if (value !== null && !['string', 'number', 'boolean'].includes(typeof value)) throw invalid();
  if (typeof value === 'string' && value.length > 500) throw invalid('Query value is too long');
  return value;
}
function comparison(actual, op, expected) {
  if (op === '$hasSome') return expected.includes(actual);
  if (op === '$exists') return expected ? actual !== null && actual !== undefined : actual === null || actual === undefined;
  if (op === '$isEmpty') return actual === '' || actual === null || actual === undefined;
  if (op === '$isNotEmpty') return actual !== '' && actual !== null && actual !== undefined;
  if (op === '$eq') return actual === expected;
  if (op === '$ne') return actual !== expected;
  if (op === '$gt') return actual !== null && actual > expected;
  if (op === '$gte') return actual !== null && actual >= expected;
  if (op === '$lt') return actual !== null && actual < expected;
  if (op === '$lte') return actual !== null && actual <= expected;
  const left = String(actual ?? '').toLocaleLowerCase('en-US');
  const right = String(expected ?? '').toLocaleLowerCase('en-US');
  if (op === '$contains') return left.includes(right);
  if (op === '$startsWith') return left.startsWith(right);
  if (op === '$endsWith') return left.endsWith(right);
  throw invalid();
}
function compileFilter(filter = {}, budget = { remaining: 100 }, depth = 0) {
  if (!filter || typeof filter !== 'object' || Array.isArray(filter) || depth > 8) throw invalid();
  const checks = [];
  for (const [key, value] of Object.entries(filter)) {
    if (--budget.remaining < 0) throw invalid('Query is too complex');
    if (key === '$and' || key === '$or') {
      if (!Array.isArray(value) || !value.length || value.length > 20) throw invalid();
      const children = value.map((entry) => compileFilter(entry, budget, depth + 1));
      checks.push((item) => key === '$and' ? children.every((check) => check(item)) : children.some((check) => check(item)));
    } else if (key === '$not') {
      const child = compileFilter(value, budget, depth + 1); checks.push((item) => !child(item));
    } else {
      field(key);
      const operations = value !== null && typeof value === 'object' && !Array.isArray(value) ? Object.entries(value) : [['$eq', value]];
      if (!operations.length) throw invalid();
      for (const [op, expected] of operations) {
        if (--budget.remaining < 0 || !OPERATORS.includes(op)) throw invalid();
        if (op === '$hasSome') {
          if (!Array.isArray(expected) || expected.length > 100) throw invalid();
          expected.forEach(scalar);
        } else scalar(expected);
        checks.push((item) => comparison(item[key], op, expected));
      }
    }
  }
  return (item) => checks.every((check) => check(item));
}
function boundedInteger(value, fallback, maximum) {
  if (value === undefined) return fallback;
  if (!Number.isInteger(value) || value < 0 || value > maximum) throw invalid('Invalid catalog pagination');
  return value;
}
function queryItems(products, request, now = Date.now()) {
  if (request.collectionId !== COLLECTION_ID) throw invalid('Unknown catalog collection');
  if (request.includeReferencedItems?.length) throw invalid('Catalog references are not supported');
  const query = request.query || {};
  if (query.cursorPaging) throw invalid('Use offset paging');
  const filter = compileFilter(query.filter || {});
  const sort = query.sort?.length ? query.sort : [{ fieldName: '_id', order: 'ASC' }];
  if (!Array.isArray(sort) || sort.length > 4) throw invalid();
  sort.forEach((entry) => { field(entry.fieldName); if (entry.order && !['ASC', 'DESC'].includes(entry.order)) throw invalid(); });
  const limit = boundedInteger(query.paging?.limit, 50, 100);
  const offset = boundedInteger(query.paging?.offset, 0, 50000);
  const projection = query.fields?.length ? query.fields : KEYS;
  if (!Array.isArray(projection) || projection.length > KEYS.length) throw invalid();
  projection.forEach(field);
  if (!Array.isArray(products) || products.length > 50000) throw new Error('Catalog source is unavailable');
  const ids = new Set();
  const items = products.map((product) => catalogItem(product, now)).filter((item) => {
    if (!item) return false;
    if (ids.has(item._id)) throw new Error('Catalog source contains duplicate IDs');
    ids.add(item._id); return filter(item);
  });
  items.sort((a, b) => {
    for (const entry of sort) {
      const x = a[entry.fieldName], y = b[entry.fieldName];
      const result = x === y ? 0 : x === null ? -1 : y === null ? 1 : x < y ? -1 : 1;
      if (result) return entry.order === 'DESC' ? -result : result;
    }
    return a._id < b._id ? -1 : a._id > b._id ? 1 : 0;
  });
  return {
    items: items.slice(offset, offset + limit).map((item) => Object.fromEntries([...new Set(['_id', ...projection])].map((key) => [key, item[key]]))),
    pagingMetadata: { count: Math.min(limit, Math.max(0, items.length - offset)), offset, ...(request.returnTotalCount ? { total: items.length } : {}) },
  };
}
module.exports = { COLLECTION_ID, TYPES, collection, catalogItem, compileFilter, queryItems, invalid };
