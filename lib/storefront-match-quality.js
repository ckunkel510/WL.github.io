"use strict";
const {normalizeText,tokens,editDistanceAtMostOne}=require('../api/ai-product-search')._test;
const VERSION='auto-1';
function result(autoAssist,reason){return {version:VERSION,autoAssist,reason};}
function assess(query,ranked){
 if(!query)return result(false,'exact_product');
 if(!ranked.length)return result(true,'empty_results');
 const compact=normalizeText(query).replace(/\s+/g,''),top=ranked[0],product=top.product||top;
 if(top.exactIdentifier||['productId','productCode','gtin','mpn'].some(k=>product[k]&&normalizeText(product[k]).replace(/\s+/g,'')===compact))return result(false,'exact_identifier');
 if(top.exactDimension||top.score>=480)return result(false,'matched_family');
 const wanted=tokens(query);
 const best=Math.max(...ranked.slice(0,3).map(entry=>{
  if(entry.match)return Math.max(entry.match.titleCoverage,entry.match.categoryCoverage);
  const p=entry.product||entry,have=tokens([p.title,p.category,p.brand].join(' '));
  return wanted.filter(t=>have.some(word=>word===t||t.length>=4&&word.length>=4&&(word.startsWith(t)||t.startsWith(word)||editDistanceAtMostOne(t,word)))).length/Math.max(1,wanted.length);
 }));
 return best>=0.6?result(false,'strong_matches'):result(true,'weak_matches');
}
module.exports={VERSION,assess,result};
