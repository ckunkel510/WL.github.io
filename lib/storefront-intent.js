"use strict";
const {normalizeText}=require('../api/ai-product-search')._test;
// Reviewed family/use relationships add discovery terms only. They never infer
// formulation, price, inventory or shipping eligibility. Add sources with rules.
const USE_RELATIONS=[{
 id:'valspar-barn-fence-exterior',
 sources:['https://www.valspar.ca/en/products/exterior-paints-primers/barn-fence-exterior-paint','https://www.valspar.com/en/products/exterior-paints-primers/barn-fence-oil-aluminum-exterior-paint'],
 matches:product=>{const name=normalizeText(product.title),family=normalizeText([product.title,product.category].join(' '));return /\bvalspar\b/.test(name+' '+normalizeText(product.brand))&&/\bbarn (?:and )?fence\b/.test(family)&&/\bpaint\b/.test(name);},
 terms:'Usage: exterior outdoor'
}];
function useFacts(product){return USE_RELATIONS.filter(rule=>rule.matches(product)).map(rule=>rule.terms).join(' ');}
function prepareIntentProduct(product){const facts=useFacts(product);return facts?{...product,searchText:[product.searchText,facts].filter(Boolean).join(' ')}:product;}
// Explicit use/formulation requirements are constraints, rather than loose
// keyword votes. Reviewed specifications supply evidence across the catalog.
function intentEvidence(product){
 if(product.searchEvidence&&typeof product.searchEvidence.facts==='string')return product.searchEvidence;
 const detail=product.searchText&&String(product.searchText).includes(String(product.description||''))?product.searchText:[product.description,product.searchText].join(' ');
 return {title:normalizeText(product.title),category:normalizeText(product.category),facts:normalizeText([product.title,product.category,detail,useFacts(product)].join(' '))};
}
function intentFilter(query){
 const q=normalizeText(query),oil=/\boil bas(?:e|ed)\b/.test(q),water=/\bwater bas(?:e|ed)\b|\blatex\b/.test(q),exterior=/\b(?:exterior|outdoor)\b/.test(q);
 const accessory=/\b(?:thinner|brush|additive|pail|scraper|tape|mask|coverall|conditioner)\b/.test(q),paint=/\bpaint\b/.test(q)&&!accessory&&!/\b(?:primer|stain)\b/.test(q);
 if(!oil&&!water&&!exterior&&!paint)return null;
 return product=>{
  const {title,category,facts}=intentEvidence(product);
  if(oil){if(/\b(?:latex|water base|water based)\b/.test(title)||/\bbase type water\b/.test(facts))return false;if(!/\boil\b|\balkyd\b/.test(title+' '+category)&&!/\bbase type oil\b|\bvehicle type alkyd\b|\boil bas(?:e|ed)\b/.test(facts))return false;}
  if(water){if(/\boil bas(?:e|ed)\b/.test(title))return false;if(!/\b(?:latex|water base|water based|waterborne)\b|\bbase type water\b/.test(facts))return false;}
  if(exterior&&!/\b(?:exterior|outdoor)\b/.test(facts))return false;
  if(paint){const leaf=normalizeText(String(product.category||'').split('>').slice(2).join(' '));if(!/\bpaint\b/.test(title)&&/\b(?:stains?|varnishes?|urethanes?|clear finishes)\b/.test(leaf))return false;if(/\b(?:thinner|brush|additive|pail|scraper|tape|mask|coverall|conditioner)\b/.test(title))return false;if(/\b(?:primer|stain|lacquer|urethane)\b/.test(title)&&!/\bpaint\b/.test(title))return false;if(!/\bpaint\b/.test(title+' '+category))return false;}
  return true;
 };
}
module.exports={intentFilter,prepareIntentProduct,USE_RELATIONS,intentEvidence};
