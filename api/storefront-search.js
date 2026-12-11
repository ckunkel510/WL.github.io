"use strict";
const {performance} = require("node:perf_hooks");
const {getAiCatalogProducts} = require("./ai-product-catalog");
const {searchCatalog, prepareCatalog, normalizeText, publicProduct, SENSITIVE_REQUEST} = require("./ai-product-search")._test;
const {intentFilter,prepareIntentProduct}=require("../lib/storefront-intent");
const searchContent=require("../lib/search-content-catalog");
const compiled=require("../lib/storefront-index");
const quality=require("../lib/storefront-match-quality");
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
function createHandler(readCatalog = getAiCatalogProducts,readIndex = readCatalog===getAiCatalogProducts?compiled.forRequest:async()=>null) {
  let basicProducts=null, basic=null, indexed=null, building=null;
  function basicIndex(products) {
    if(basicProducts!==products){basicProducts=products;basic={lumber:prepareLumber(products),terms:prepareTerms(products)};}
    return basic;
  }
  async function preparedIndex(products,enrichment) {
    const id=enrichment?.id||"";
    if(indexed?.source===products&&indexed.id===id)return indexed;
    if(building?.source===products&&building.id===id)return building.promise;
    const promise=(async()=>{
      const content=await searchContent.read(products.map(p=>String(p.productId)),enrichment);
      const enriched=products.map(p=>prepareIntentProduct(searchContent.merge(p,content.get(String(p.productId)))));
      return {source:products,id,products:enriched,index:prepareCatalog(enriched,{lazy:true}),queries:new Map()};
    })();
    building={source:products,id,promise};
    try{const ready=await promise;if(building?.promise===promise)indexed=ready;return ready;}
    finally{if(building?.promise===promise)building=null;}
  }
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
      if(SENSITIVE_REQUEST.test(request.query||""))return send(200,{success:true,results:[],total:0,hasMore:false,page:request.page,pageSize:request.pageSize,matchQuality:quality.result(false,"restricted_request")});
      const prepared=await readIndex(request);
      if(prepared){
        const catalogDone=performance.now();
        if(prepared.cached!==undefined){const offset=(request.page-1)*request.pageSize,results=prepared.cached.slice(offset,offset+request.pageSize);const timing={catalogMs:Math.round(catalogDone-started),searchMs:0,totalMs:Math.round(performance.now()-started)};return send(200,{success:true,results,total:prepared.cached.length,capped:prepared.cached.length===40,page:request.page,pageSize:request.pageSize,hasMore:offset+results.length<prepared.cached.length,indexVersion:prepared.meta.id,engine:'compiled-1',cached:true,matchQuality:prepared.quality,timing});}
        if(request.productId){const p=prepared.byId.get(request.productId);await compiled.remember(prepared,request,p?[compiled.present(p,1)]:[]);return send(200,{success:true,results:p?[compiled.present(p,1)]:[],total:p?1:0,page:1,pageSize:6,hasMore:false,indexVersion:prepared.meta.id});}
        const chosen=compiled.ranked(prepared,request.query),offset=(request.page-1)*request.pageSize,results=chosen.slice(offset,offset+request.pageSize).map((e,i)=>compiled.present(e.product,offset+i+1));
        const matchQuality=quality.assess(request.query,chosen);await compiled.remember(prepared,request,chosen.map((e,i)=>compiled.present(e.product,i+1)),matchQuality);
        const timing={catalogMs:Math.round(catalogDone-started),searchMs:Math.round(performance.now()-catalogDone),totalMs:Math.round(performance.now()-started)};
        res.setHeader('Server-Timing',`catalog;dur=${timing.catalogMs}, search;dur=${timing.searchMs}`);
        return send(200,{success:true,results,total:chosen.length,capped:chosen.length===40,page:request.page,pageSize:request.pageSize,hasMore:offset+results.length<chosen.length,catalogUpdatedAt:prepared.meta.catalogUpdatedAt,indexVersion:prepared.meta.id,engine:'compiled-1',matchQuality,timing});
      }
      const [catalog,enrichment]=await Promise.all([readCatalog(),searchContent.active()]);const catalogDone=performance.now();
      if(!catalog.fresh || !catalog.products.length)return send(503,{success:false,error:"Catalog is being refreshed. Please try again shortly."});
      // A CMS product reference is an exact PID lookup, not a text search. An
      // unrelated manufacturer's MPN can be identical to a native product ID.
      if(request.productId){let product=catalog.products.find(p=>String(p.productId)===request.productId);if(product){const content=await searchContent.read([request.productId],enrichment);product=searchContent.merge(product,content.get(request.productId));}return send(200,{success:true,results:product?[publicProduct(product,1)]:[],total:product?1:0,page:1,pageSize:6,hasMore:false});}
      const key=normalizeText(request.query);
      // Lumber and board requests use their small, strict family indexes. They
      // do not wait for thousands of unrelated long descriptions to tokenize.
      const basic=basicIndex(catalog.products);
      let chosen=searchRelated(basic.terms,request.query);
      if(chosen===null)chosen=searchLumber(basic.lumber,request.query);
      if(chosen===null){
        const prepared=await preparedIndex(catalog.products,enrichment);
        chosen=prepared.queries.get(key);
        if(!chosen){chosen=select(searchCatalog(prepared.products,relatedQuery(request.query),40,prepared.index,intentFilter(request.query)));prepared.queries.set(key,chosen);if(prepared.queries.size>32)prepared.queries.delete(prepared.queries.keys().next().value);}
      }
      const offset=(request.page-1)*request.pageSize,results=chosen.slice(offset,offset+request.pageSize).map((entry,i)=>publicProduct(entry.product,offset+i+1));
      const done=performance.now(),timing={catalogMs:Math.round(catalogDone-started),searchMs:Math.round(done-catalogDone),totalMs:Math.round(done-started)};
      res.setHeader("Server-Timing",`catalog;dur=${timing.catalogMs}, search;dur=${timing.searchMs}`);
      return send(200,{success:true,results,total:chosen.length,capped:chosen.length===40,page:request.page,pageSize:request.pageSize,hasMore:offset+results.length<chosen.length,catalogUpdatedAt:catalog.active?.createdAt || "",matchQuality:quality.assess(request.query,chosen),timing});
    } catch(_) {return send(503,{success:false,error:"Search is temporarily unavailable."});}
  };
}
module.exports=createHandler();
module.exports._test={createHandler,input,select};
