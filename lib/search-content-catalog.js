"use strict";
let Redis=null;try{({Redis}=require('@upstash/redis'));}catch{}
let client=null;const memory={active:null,snapshots:new Map()},ACTIVE='wl:search-content:active',TTL=7*86400;
const clean=(v,n=2000)=>String(v??'').replace(/\s+/g,' ').trim().slice(0,n);
function redis(){if(client)return client;if(!Redis||!((process.env.KV_REST_API_URL&&process.env.KV_REST_API_TOKEN)||(process.env.UPSTASH_REDIS_REST_URL&&process.env.UPSTASH_REDIS_REST_TOKEN)))return null;return client=Redis.fromEnv();}
function fresh(meta,now=Date.now()){const age=now-Date.parse(meta?.sourceUpdatedAt||'');return !!meta&&Number.isFinite(age)&&age>=-300000&&age<=48*3600000;}
function row(value){const pid=clean(value.productId,20);if(!/^[1-9]\d{0,19}$/.test(pid))return null;return {productId:pid,description:clean(value.description,700),searchText:clean(value.description,2000),gtin:clean(value.gtin,32),mpn:clean(value.mpn,100)};}
async function active(){try{const r=redis(),meta=r?await r.get(ACTIVE):memory.active;return fresh(meta)?meta:null;}catch{return null;}}
async function read(ids,meta){const result=new Map();if(!fresh(meta))return result;const r=redis();try{
 if(!r)return memory.snapshots.get(meta.id)||result;
 for(let i=0;i<ids.length;i+=3000){const chunks=[];for(let j=i;j<Math.min(ids.length,i+3000);j+=500)chunks.push(ids.slice(j,j+500));const values=await Promise.all(chunks.map(chunk=>r.hmget('wl:search-content:'+meta.id,...chunk)));for(const valuesPage of values)for(const [pid,value] of Object.entries(valuesPage||{})){if(!value)continue;const parsed=typeof value==='string'?JSON.parse(value):value;if(parsed.productId===pid)result.set(pid,parsed);}}
 }catch{return new Map();}return result;}
function merge(product,content){
 if(!content||String(product.productId)!==content.productId)return product;
 for(const key of ['gtin','mpn'])if(product[key]&&content[key]&&clean(product[key]).toLowerCase()!==clean(content[key]).toLowerCase())return product;
 return {...product,description:content.description||product.description,searchText:content.searchText||''};
}
async function publish(rows,sourceUpdatedAt){
 const meta={id:'reviewed-'+Date.now()+'-'+require('node:crypto').randomBytes(3).toString('hex'),sourceUpdatedAt,count:rows.length};
 if(!fresh(meta))throw Error('source_not_fresh');const r=redis(),previous=await active();
 if(previous&&rows.length<previous.count*.8)throw Error('source_count_dropped');
 const products=new Map();for(const value of rows){const p=row(value);if(!p||!p.description||products.has(p.productId))throw Error('invalid_source');products.set(p.productId,p);}
 if(r){const key='wl:search-content:'+meta.id;const entries=[...products];for(let i=0;i<entries.length;i+=400){const chunk={};for(const [pid,p] of entries.slice(i,i+400))chunk[pid]=JSON.stringify(p);await r.hset(key,chunk);if(i===0)await r.expire(key,TTL);}await r.expire(key,TTL);if(Number(await r.hlen(key))!==rows.length)throw Error('incomplete_snapshot');await r.set(ACTIVE,meta,{ex:TTL});}
 else {if(process.env.VERCEL_ENV==='production')throw Error('storage_unavailable');memory.snapshots.set(meta.id,products);memory.active=meta;}
 return meta;
}
module.exports={active,read,merge,publish,fresh,row,redis};
