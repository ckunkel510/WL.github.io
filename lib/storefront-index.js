"use strict";
const {gzipSync,gunzipSync}=require('node:zlib');
const {createHash,randomBytes}=require('node:crypto');
const facts=require('./search-content-catalog');
const search=require('../api/ai-product-search')._test;
const {prepareIntentProduct,intentFilter,intentTraits}=require('./storefront-intent');
const {prepareLumber,searchLumber}=require('./storefront-lumber');
const {prepareTerms,searchRelated,relatedQuery}=require('./storefront-terms');
const quality=require('./storefront-match-quality');
const ACTIVE='wl:storefront:index:active',TTL=7*86400,CHUNK=400000,SCHEMA=1;
const queryMemory=new Map(),memory=new Map();let memoryMeta=null,hot=null,loading=null;
const hash=value=>createHash('sha256').update(value).digest('hex');
function wixUrl(value){try{const u=new URL(String(value));return u.origin==='https://www.woodsonlumber.com'&&u.pathname.startsWith('/products/')&&!u.search&&!u.hash?u.href:'';}catch{return '';}}
function publicRecord(p){
 const out={};for(const key of ['productId','productCode','title','description','searchText','brand','availability','productUrl','imageUrl','category','gtin','mpn'])if(p[key])out[key]=String(p[key]);
 if(wixUrl(p.wixUrl))out.wixUrl=wixUrl(p.wixUrl);out.searchIntent=intentTraits(p);return out;
}
function compile(products,rows=[]){
 const content=new Map(rows.map(p=>[String(p.productId),facts.row(p)]));
 const links=new Map(rows.map(p=>[String(p.productId),wixUrl(p.wixUrl)]));
 const records=products.map(p=>{const value=content.get(String(p.productId)),merged=facts.merge(p,value);return publicRecord(prepareIntentProduct({...merged,wixUrl:(value&&merged!==p?links.get(String(p.productId)):'')||p.wixUrl}));});
 const postings=Object.create(null);
 records.forEach((p,i)=>{const values=[p.productId,p.productCode,p.title,p.brand,p.category,p.description,p.searchText,p.gtin,p.mpn];for(const word of search.tokens(values.join(' ')))(postings[word]||(postings[word]=[])).push(i);});
 return {schema:SCHEMA,records,postings};
}
function materialize(data,meta){
 if(data.schema!==SCHEMA||!Array.isArray(data.records)||data.records.length!==meta.count||!data.postings)throw Error('invalid_index');
 const products=data.records,prepared=search.prepareCatalog(products,{lazy:true});
 return {meta,products,postings:data.postings,vocabulary:Object.keys(data.postings),prepared,byId:new Map(products.map(p=>[p.productId,p])),lumber:prepareLumber(products),terms:prepareTerms(products),queries:new Map()};
}
function candidates(index,query){
 const found=new Set();for(const word of search.tokens(relatedQuery(query))){
  for(const key of index.vocabulary){if(key!==word&&(word.length<4||!((key.length>=4&&(key.startsWith(word)||word.startsWith(key)))||search.editDistanceAtMostOne(word,key))))continue;for(const i of index.postings[key])found.add(i);}
 }
 return Array.from(found).sort((a,b)=>a-b).map(i=>index.products[i]);
}
function relevant(ranked){return !ranked.length?[]:ranked[0].exactIdentifier?[ranked[0]]:ranked.filter(x=>ranked[0].score-x.score<=75);}
function ranked(index,query){
 const key=search.normalizeText(query);if(index.queries.has(key))return index.queries.get(key);
 let result=searchRelated(index.terms,query);if(result===null)result=searchLumber(index.lumber,query);
 if(result===null){const rows=candidates(index,query);result=relevant(search.searchCatalog(rows,relatedQuery(query),40,{...index.prepared,products:rows},intentFilter(query)));}
 index.queries.set(key,result);if(index.queries.size>128)index.queries.delete(index.queries.keys().next().value);return result;
}
function present(product,rank){return {...search.publicProduct(product,rank),...(product.wixUrl?{wixUrl:product.wixUrl}:{})};}
async function publish(products,rows,sourceUpdatedAt,catalogUpdatedAt){
 if(!facts.fresh({sourceUpdatedAt}))throw Error('source_not_fresh');
 const data=compile(products,rows),serialized=JSON.stringify(data);if(Buffer.byteLength(serialized)>100*1024*1024)throw Error('index_too_large');const compressed=gzipSync(serialized),encoded=compressed.toString('base64');
 const meta={schema:SCHEMA,id:'compiled-'+Date.now()+'-'+randomBytes(3).toString('hex'),sourceUpdatedAt,catalogUpdatedAt,rawBytes:Buffer.byteLength(serialized),count:data.records.length,chunks:Math.ceil(encoded.length/CHUNK),checksum:hash(compressed)};
 const r=facts.redis(),previous=r?await r.get(ACTIVE):memoryMeta;
 if(previous&&meta.count<previous.count*.8)throw Error('source_count_dropped');
 if(r){const key='wl:storefront:index:'+meta.id;for(let i=0;i<meta.chunks;i++){await r.hset(key,{[String(i)]:encoded.slice(i*CHUNK,(i+1)*CHUNK)});if(i===0)await r.expire(key,TTL);}await r.expire(key,TTL);if(Number(await r.hlen(key))!==meta.chunks)throw Error('incomplete_snapshot');await r.set(ACTIVE,meta,{ex:TTL});}
 else{if(process.env.VERCEL_ENV==='production')throw Error('storage_unavailable');memory.set(meta.id,encoded);memoryMeta=meta;}
 hot=null;return {...meta,compressedBytes:compressed.length,vocabulary:Object.keys(data.postings).length};
}
async function metadata(){try{const r=facts.redis(),meta=r?await r.get(ACTIVE):memoryMeta;return meta&&meta.schema===SCHEMA&&facts.fresh(meta)?meta:null;}catch{return null;}}
async function active(suppliedMeta){
 try{
  const r=facts.redis(),meta=suppliedMeta||await metadata();if(!meta||meta.schema!==SCHEMA||!facts.fresh(meta))return null;
  if(hot?.meta.id===meta.id)return hot;if(loading?.id===meta.id)return loading.promise;
  const promise=(async()=>{let encoded;
   if(r){const keys=Array.from({length:meta.chunks},(_,i)=>String(i)),groups=[];for(let i=0;i<keys.length;i+=4)groups.push(keys.slice(i,i+4));const pages=await Promise.all(groups.map(group=>r.hmget('wl:storefront:index:'+meta.id,...group))),chunks=Object.assign({},...pages);encoded=keys.map(k=>{if(typeof chunks[k]!=='string')throw Error('incomplete_snapshot');return chunks[k];}).join('');}else encoded=memory.get(meta.id);
   const compressed=Buffer.from(encoded,'base64');if(hash(compressed)!==meta.checksum)throw Error('invalid_index');const data=JSON.parse(gunzipSync(compressed,{maxOutputLength:100*1024*1024}).toString('utf8'));return materialize(data,meta);
  })();loading={id:meta.id,promise};try{const value=await promise;if(loading?.promise===promise)hot=value;return value;}finally{if(loading?.promise===promise)loading=null;}
 }catch{return null;}
}
function queryKey(meta,request){return 'wl:storefront:query:'+meta.id+':'+quality.VERSION+':'+hash(request.productId?'pid:'+request.productId:'text:'+search.normalizeText(request.query));}
async function forRequest(request){
 const meta=await metadata();if(!meta)return null;const r=facts.redis(),key=queryKey(meta,request);
 try{const value=r?await r.get(key):queryMemory.get(key);if(value&&value.id===meta.id&&Array.isArray(value.products)&&value.products.length<=40&&value.quality?.version===quality.VERSION)return {meta,cached:value.products,quality:value.quality};}catch{}
 return active(meta);
}
async function remember(index,request,products,matchQuality=quality.assess(request.query,products)){
 try{const value={id:index.meta.id,products,quality:matchQuality},key=queryKey(index.meta,request),r=facts.redis();if(r)await r.set(key,value,{ex:86400});else queryMemory.set(key,value);}catch{}
}
module.exports={active,forRequest,remember,publish,compile,materialize,ranked,present,candidates,wixUrl};
