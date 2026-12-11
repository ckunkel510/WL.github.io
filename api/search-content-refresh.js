"use strict";
const {authorized}=require('./ai-product-catalog-sync')._test;
const {parseCsv}=require('./product-content')._test;
const content=require('../lib/search-content-catalog');
const compiled=require('../lib/storefront-index');
const {getAiCatalogProducts}=require('./ai-product-catalog');
const FEED='https://images-woodsonlumber.sirv.com/merchant-feed/openai/woodson-openai-products.csv';
function products(csv){
 const rows=parseCsv(csv),headers=rows.shift()||[],indices=Object.fromEntries(['item_id','description','gtin','mpn'].map(k=>[k,headers.indexOf(k)]));
 if(Object.values(indices).some(i=>i<0))throw Error('invalid_headers');
 const url=headers.indexOf('url');return rows.filter(r=>r.some(Boolean)).map(r=>({productId:r[indices.item_id],description:r[indices.description],gtin:r[indices.gtin],mpn:r[indices.mpn],...(url>=0?{wixUrl:r[url]}:{})}));
}
module.exports=async function(req,res){
 res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type','application/json; charset=utf-8');
 const send=(status,data)=>{res.statusCode=status;return res.end(JSON.stringify(data));};
 if(req.method!=='POST')return send(405,{ok:false});if(!authorized(req))return send(401,{ok:false});
 try{const response=await fetch(FEED,{signal:AbortSignal.timeout(25000),cache:'no-store'});if(!response.ok)throw Error('source_unavailable');const sourceUpdatedAt=response.headers.get('last-modified');if(!content.fresh({sourceUpdatedAt}))throw Error('source_not_fresh');if(Number(response.headers.get('content-length'))>30000000)throw Error('source_oversized');const csv=await response.text();if(Buffer.byteLength(csv)>30000000)throw Error('source_oversized');const rows=products(csv);if(rows.length<1000||rows.length>30000)throw Error('source_count_invalid');const catalog=await getAiCatalogProducts();if(!catalog.fresh||!catalog.products.length)throw Error('catalog_not_fresh');const index=await compiled.publish(catalog.products,rows,sourceUpdatedAt,catalog.active?.createdAt||'');const result=await content.publish(rows,sourceUpdatedAt);return send(200,{ok:true,products:result.count,sourceUpdatedAt:result.sourceUpdatedAt,id:result.id,index:{id:index.id,count:index.count,compressedBytes:index.compressedBytes,vocabulary:index.vocabulary}});}
 catch(error){return send(503,{ok:false,error:['source_unavailable','source_not_fresh','source_oversized','source_count_invalid','source_count_dropped','invalid_headers','invalid_source','incomplete_snapshot'].includes(error.message)?error.message:'refresh_unavailable'});}
};
module.exports._test={products,FEED};
