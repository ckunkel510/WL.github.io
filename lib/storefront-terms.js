"use strict";
const {normalizeText}=require("../api/ai-product-search")._test;
// Curated product relationships are transparent and can grow from failed real
// searches. They expand retrieval, never invent a product or relax modifiers.
const BOARD_TERM=/\b(?:sheet\s*rock|gypsum(?:\s+boards?)?|drywall(?:\s+boards?)?|plaster\s*boards?)\b/gi;
const ACCESSORY=/\b(?:tapes?|mud|compounds?|screws?|nails?|fasteners?|clips?|rasps?|cutters?|anchors?|repairs?|patch|tools?|saws?|lifts?|sanders?|sanding|knives?|knife|trowels?|corners?|beads?|primers?|textures?)\b/i;
function relatedQuery(query){
 query=String(query).replace(/\b(oil|water)[\s-]+bas(?:e|ed)\b/gi,'$1');
 if(!String(query).match(BOARD_TERM))return query;
 const expanded=String(query).replace(BOARD_TERM,"drywall");
 return /\bmud\b/i.test(expanded)?expanded.replace(/\bdrywall\s*/i,"").replace(/\bmud\b/i,"joint compound"):expanded;
}
function prepareTerms(products){return products.filter(p=>{
 const title=String(p.title||""),category=String(p.category||"");
 const boardTitle=/\b(?:gypsum boards?|drywall (?:boards?|panels?)|sheetrock|plasterboards?)\b/i.test(title)||/\bdrywall\b/i.test(title)&&/\b\d{1,2}\s*[xX×]\s*\d{1,2}\b/.test(title);
 return !ACCESSORY.test(title+" "+category)&&(/^Gypsum\b/i.test(category)||boardTitle);
}).map(product=>({product,text:normalizeText(product.title+" "+product.category+" "+product.brand)}));}
function searchRelated(index,query){
 if(!String(query).match(BOARD_TERM)||ACCESSORY.test(query))return null;
 let rest=String(query).replace(BOARD_TERM," ");
 const fraction=rest.match(/\b(?:1\/[248]|3\/[48]|5\/8)\b/);
 if(fraction)rest=rest.replace(fraction[0]," ");
 const normalized=normalizeText(rest),size=normalized.match(/\b\d{1,2} x \d{1,2}\b/);
 const modifiers=normalized.replace(size?.[0]||"__none__","").split(" ").filter(t=>t&&!['i','need','want','show','me','find','for','a','the','and','board','boards','inch','inches','ft','foot','feet','x','rated'].includes(t));
 return index.filter(p=>(!fraction||String(p.product.title).includes(fraction[0]))&&(!size||p.text.includes(size[0]))&&modifiers.every(t=>p.text.split(" ").some(word=>word===t||t.length>=4&&word.startsWith(t))))
 .sort((a,b)=>Number(b.product.availability==='in_stock')-Number(a.product.availability==='in_stock')||a.product.title.localeCompare(b.product.title))
 .slice(0,40).map((p,i)=>({product:p.product,score:500-i}));
}
module.exports={relatedQuery,prepareTerms,searchRelated};
