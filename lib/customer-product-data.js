'use strict';

// Shared output boundary for the customer catalog and published product text.
// Source text is data: unknown keys and internal economics never reach chat.
const INTERNAL_ECONOMICS = /\b(?:costs?|cogs|margin|mark[ -]?up|profit|supplier|vendor|wholesale\s+(?:price|pricing)|purchase\s+price|dealer\s+price|invoice\s+price|acquisition\s+price|buying\s+price)\b/i;
function customerText(value, limit = 900) {
  if (value !== null && typeof value === 'object') return '';
  const cleaned = String(value ?? '').replace(/&#(?:x([0-9a-f]+)|(\d+));?/gi,(_,hex,decimal)=>{const n=parseInt(hex || decimal,hex?16:10);return n>0 && n<=0x10ffff?String.fromCodePoint(n):'';}).replace(/[\u200b-\u200d\ufeff]/g,'').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  return INTERNAL_ECONOMICS.test(cleaned.normalize('NFKC')) ? '' : cleaned.slice(0, limit);
}
module.exports = { customerText, INTERNAL_ECONOMICS };
