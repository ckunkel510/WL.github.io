"use strict";
const {normalizeText}=require('../api/ai-product-search')._test;
// Explicit use/formulation requirements are constraints, rather than loose
// keyword votes. Reviewed specifications supply evidence across the catalog.
function intentFilter(query){
 const q=normalizeText(query),oil=/\boil bas(?:e|ed)\b/.test(q),water=/\bwater bas(?:e|ed)\b|\blatex\b/.test(q),exterior=/\b(?:exterior|outdoor)\b/.test(q);
 const accessory=/\b(?:thinner|brush|additive|pail|scraper|tape|mask|coverall|conditioner)\b/.test(q),paint=/\bpaint\b/.test(q)&&!accessory&&!/\b(?:primer|stain)\b/.test(q);
 if(!oil&&!water&&!exterior&&!paint)return null;
 return product=>{
  const title=normalizeText(product.title),category=normalizeText(product.category),facts=normalizeText([product.title,product.category,product.description,product.searchText].join(' '));
  if(oil){if(/\b(?:latex|water base|water based)\b/.test(title)||/\bbase type water\b/.test(facts))return false;if(!/\boil\b|\balkyd\b/.test(title+' '+category)&&!/\bbase type oil\b|\bvehicle type alkyd\b|\boil bas(?:e|ed)\b/.test(facts))return false;}
  if(water){if(/\boil bas(?:e|ed)\b/.test(title))return false;if(!/\b(?:latex|water base|water based|waterborne)\b|\bbase type water\b/.test(facts))return false;}
  if(exterior&&!/\b(?:exterior|outdoor)\b/.test(facts))return false;
  if(paint){const leaf=normalizeText(String(product.category||'').split('>').slice(2).join(' '));if(!/\bpaint\b/.test(title)&&/\b(?:stains?|varnishes?|urethanes?|clear finishes)\b/.test(leaf))return false;if(/\b(?:thinner|brush|additive|pail|scraper|tape|mask|coverall|conditioner)\b/.test(title))return false;if(/\b(?:primer|stain|lacquer|urethane)\b/.test(title)&&!/\bpaint\b/.test(title))return false;if(!/\bpaint\b/.test(title+' '+category))return false;}
  return true;
 };
}
module.exports={intentFilter};
