'use strict';

const crypto = require('node:crypto');
const { getAiCatalogProducts } = require('./ai-product-catalog');
const { COLLECTION_ID, collection, queryItems, invalid } = require('../lib/wix-catalog');
const MAX_BODY = 64 * 1024;

function verifyRequest(token, env = process.env, now = Date.now()) {
  if (!env.WIX_CATALOG_PUBLIC_KEY || !env.WIX_CATALOG_APP_ID) {
    const error = new Error('Wix catalog connection is not configured'); error.status = 503; throw error;
  }
  try {
    if (typeof token !== 'string' || token.length > MAX_BODY) throw new Error();
    const parts = token.trim().split('.');
    if (parts.length !== 3 || parts.some((part) => !/^[A-Za-z0-9_-]+$/.test(part))) throw new Error();
    const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString());
    if (header.alg !== 'RS256' || header.crit || header.jku || header.x5u || header.jwk) throw new Error();
    if (!crypto.verify('RSA-SHA256', Buffer.from(parts[0] + '.' + parts[1]), env.WIX_CATALOG_PUBLIC_KEY.replace(/\\n/g, '\n'), Buffer.from(parts[2], 'base64url'))) throw new Error();
    const claims = JSON.parse(Buffer.from(parts[1], 'base64url').toString());
    const seconds = now / 1000;
    const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
    if (claims.iss !== 'wix.com' || !audiences.includes(env.WIX_CATALOG_APP_ID) ||
        !Number.isFinite(claims.iat) || claims.iat > seconds ||
        !Number.isFinite(claims.exp) || claims.exp <= seconds ||
        (claims.nbf !== undefined && (!Number.isFinite(claims.nbf) || claims.nbf > seconds))) throw new Error();
    const data = typeof claims.data === 'string' ? JSON.parse(claims.data) : claims.data;
    if (!data?.request || typeof data.request !== 'object' || Array.isArray(data.request)) throw new Error();
    return data.request;
  } catch {
    const error = new Error('Unauthorized Wix catalog request'); error.status = 401; throw error;
  }
}
async function tokenBody(req) {
  if (typeof req.body === 'string') return req.body;
  if (Buffer.isBuffer(req.body)) return req.body.toString('utf8');
  if (req.body !== undefined) throw invalid('A signed Wix request is required');
  let body = '';
  for await (const chunk of req) {
    body += chunk.toString('utf8'); if (Buffer.byteLength(body) > MAX_BODY) throw invalid('Request body is too large');
  }
  return body;
}
function send(res, status, payload) {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  return res.status(status).json(payload);
}
function createHandler({ load = getAiCatalogProducts, env = process.env, now = Date.now } = {}) {
  return async function handler(req, res) {
    try {
      if (req.method !== 'POST') return send(res, 405, { message: 'Use POST for the Wix catalog connection' });
      const action = String(req.query?.action || '');
      if (!['v3/capabilities/get', 'v3/provision', 'v3/collections/get', 'v3/collections/list', 'v3/items/query', 'v3/items/count'].includes(action)) {
        return send(res, 405, { message: 'This catalog connection is read-only' });
      }
      const request = verifyRequest(await tokenBody(req), env, now());
      if (action === 'v3/capabilities/get') return send(res, 200, { supportsCollectionModifications: false,
        supportedFieldTypes: [...new Set(collection().fields.map((f) => f.type))] });
      if (action === 'v3/provision') return send(res, 200, { protocolVersion: 3, adapterVersion: 'woodson-read-only-1' });
      if (action.startsWith('v3/collections/')) {
        const ids = request.collectionIds;
        if (ids !== undefined && (!Array.isArray(ids) || ids.length > 10)) throw invalid();
        return send(res, 200, { collections: !ids?.length || ids.includes(COLLECTION_ID) ? [collection()] : [] });
      }
      const source = await load();
      if (!source?.fresh || !source.active || !source.products?.length ||
          (source.active.storedProducts && source.products.length !== Number(source.active.storedProducts))) {
        return send(res, 503, { message: 'A fresh verified merchant catalog is not available' });
      }
      const queryRequest = action === 'v3/items/count'
        ? { collectionId: request.collectionId, query: { filter: request.filter || {}, paging: { limit: 0 } }, returnTotalCount: true }
        : request;
      const result = queryItems(source.products, queryRequest, now());
      return send(res, 200, action === 'v3/items/count' ? { totalCount: result.pagingMetadata.total } : result);
    } catch (error) {
      const status = [400, 401, 503].includes(error.status) ? error.status : 503;
      if (status === 503) console.error('Wix catalog connection could not serve a validated request');
      return send(res, status, { message: status === 503 ? 'Wix catalog source is temporarily unavailable' : error.message });
    }
  };
}
module.exports = createHandler();
module.exports.createHandler = createHandler;
module.exports._test = { verifyRequest, tokenBody };
