"use strict";
const {performance} = require("node:perf_hooks");
const {getAiCatalogProducts} = require("./ai-product-catalog");
const {searchCatalog, prepareCatalog, normalizeText, publicProduct, SENSITIVE_REQUEST} = require("./ai-product-search")._test;
const {intentFilter}=require("../lib/storefront-intent");
const searchContent=require("../lib/search-content-catalog");
const {prepareLumber,searchLumber}=require("../lib/storefront-lumber");
const {relatedQuery,prepareTerms,searchRelated}=require("../lib/storefront-terms");

// A separate shopping response keeps the existing chat/search contract at three
// recommendations. This endpoint returns only a bounded page of public fields.
function select(ranked) {
  if (!ranked.length) return [];
  if (ranked[0].exactIdentifier) return [ranked[0]];
  return ranked.filter(item => ranked[0].score - item.score <= 75);
}
function input(body) {
  if(body?.productId!==undefined){const productId=String(body.productId);return /^[1-9]\d{0,19}$/.test(productId)&&!body.query?{productId,page:1,pageSize:6}:null;}
  const query = String(body?.query || "").replace(/\s+/g, " ").trim();
  const page = Number(body?.page ?? 1), pageSize = Number(body?.pageSize ?? 12);
  if (!query || query.length > 200 || !Number.isInteger(page) || page < 1 || page > 7 || ![6,12].includes(pageSize)) return null;
  if (/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(query)) return null;
  if (/(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}/.test(query)) return null;
  return {query,page,pageSize};
}
function createHandler(readCatalog = getAiCatalogProducts) {
  let indexedProducts=null, index=null, lumber=null, terms=null, enrichedProducts=null, enrichmentId="";
  const rankedQueries=new Map();
  return async function(req,res) {
    res.setHeader("Content-Type","application/json; charset=utf-8");
    res.setHeader("Cache-Control","private, no-store");
    res.setHeader("X-Robots-Tag","noindex, nofollow");
    function send(status,payload) { res.statusCode=status;return res.end(JSON.stringify(payload)); }
    if (req.method !== "POST") {res.setHeader("Allow","POST");return send(405,{success:false});}
    const started=performance.now();
    try {
      const body=typeof req.body === "string" ? JSON.parse(req.body) : req.body;
      const request=input(body);if(!request)return send(400,{success:false,error:"Use a product search and a valid page."});
      if(SENSITIVE_REQUEST.test(request.query||""))return send(200,{success:true,results:[],total:0,hasMore:false,page:request.page,pageSize:request.pageSize});
      const [catalog,enrichment]=await Promise.all([readCatalog(),searchContent.active()]);const catalogDone=performance.now();
      if(!catalog.fresh || !catalog.products.length)return send(503,{success:false,error:"Catalog is being refreshed. Please try again shortly."});
      // A CMS product reference is an exact PID lookup, not a text search. An
      // unrelated manufacturer's MPN can be identical to a native product ID.
      if(request.productId){let product=catalog.products.find(p=>String(p.productId)===request.productId);if(product){const content=await searchContent.read([request.productId],enrichment);product=searchContent.merge(product,content.get(request.productId));}return send(200,{success:true,results:product?[publicProduct(product,1)]:[],total:product?1:0,page:1,pageSize:6,hasMore:false});}
      if(indexedProducts!==catalog.products||enrichmentId!==(enrichment?.id||"")){indexedProducts=catalog.products;enrichmentId=enrichment?.id||"";const content=await searchContent.read(catalog.products.map(p=>String(p.productId)),enrichment);enrichedProducts=catalog.products.map(p=>searchContent.merge(p,content.get(String(p.productId))));index=prepareCatalog(enrichedProducts);lumber=prepareLumber(enrichedProducts);terms=prepareTerms(enrichedProducts);rankedQueries.clear();}
      const key=normalizeText(request.query);
      let chosen=rankedQueries.get(key);
      if(!chosen){chosen=searchRelated(terms,request.query);if(chosen===null)chosen=searchLumber(lumber,request.query);if(chosen===null)chosen=select(searchCatalog(enrichedProducts,relatedQuery(request.query),40,index,intentFilter(request.query)));rankedQueries.set(key,chosen);if(rankedQueries.size>32)rankedQueries.delete(rankedQueries.keys().next().value);}
      const offset=(request.page-1)*request.pageSize,results=chosen.slice(offset,offset+request.pageSize).map((entry,i)=>publicProduct(entry.product,offset+i+1));
      const done=performance.now(),timing={catalogMs:Math.round(catalogDone-started),searchMs:Math.round(done-catalogDone),totalMs:Math.round(done-started)};
      res.setHeader("Server-Timing",`catalog;dur=${timing.catalogMs}, search;dur=${timing.searchMs}`);
      return send(200,{success:true,results,total:chosen.length,capped:chosen.length===40,page:request.page,pageSize:request.pageSize,hasMore:offset+results.length<chosen.length,catalogUpdatedAt:catalog.active?.createdAt || "",timing});
    } catch(_) {return send(503,{success:false,error:"Search is temporarily unavailable."});}
  };
}
module.exports=createHandler();
module.exports._test={createHandler,input,select};
