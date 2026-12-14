"use strict";

const { getPublishedProductContent } = require("../api/product-content");

const PRIVATE_DETAIL = /\b(?:(?:average|purchase|landed|supplier|vendor)\s+(?:cost|price)|margin|markup|profit|vendor terms|supplier pricing)\b/i;
function text(value, limit = 900) {
  const result = String(value ?? "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, limit);
  return PRIVATE_DETAIL.test(result) ? "" : result;
}
function publishedDetails(content, productId) {
  if (!content || String(content.productId) !== String(productId)) return null;
  // Explicit allowlist: never spread source rows, merchant data or unknown keys.
  return {
    description: text(content.description, 1800),
    features: (Array.isArray(content.features) ? content.features : []).map(value => text(value, 300)).filter(Boolean).slice(0, 20),
    specifications: (Array.isArray(content.specifications) ? content.specifications : []).map(row => ({
      name: text(row?.name, 100), value: text(row?.value, 400)
    })).filter(row => row.name && row.value).slice(0, 30),
    detailSource: "published-product-content",
    detailsCheckedAt: text(content.fetchedAt, 40)
  };
}
async function enrichProduct(product, lookup = getPublishedProductContent) {
  try {
    const details = publishedDetails(await lookup(product.productId), product.productId);
    return details ? { ...product, ...details, detailsStatus: "available" }
      : { ...product, detailsStatus: "not_published" };
  } catch {
    // Keep verified catalog identity/price when supplementary details fail.
    return { ...product, detailsStatus: "temporarily_unavailable" };
  }
}
function detailLines(product, query) {
  if (!/\b(?:what|how|specifications?|specs?|material|bristles?|made|features?|compatible|compatibility|dimensions?|weight|capacity)\b/i.test(query)) return [];
  const words = String(query).toLowerCase().match(/[a-z]{3,}/g) || [];
  const specs = (product.specifications || []).filter(row => words.some(word => row.name.toLowerCase().includes(word.replace(/s$/, "")))).slice(0, 8);
  const lines = product.description ? [product.description] : [];
  lines.push(...specs.map(row => `${row.name}: ${row.value}`));
  if (!lines.length && product.detailsStatus === "temporarily_unavailable") lines.push("Additional published specifications are temporarily unavailable; use the product details link below.");
  return lines;
}
module.exports = { enrichProduct, publishedDetails, detailLines };
