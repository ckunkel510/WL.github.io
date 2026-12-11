"use strict";
const {createHash}=require('node:crypto');
const {redis}=require('./search-content-catalog');
const {query}=require('./storefront-private');
const {normalizeText}=require('../api/ai-product-search')._test;
const TTL=30*86400,RECENT='wl:pilot:journeys:recent',memory={events:new Set(),journeys:new Map(),recent:[]};
const EVENTS=new Set(['search','result_click','product_view','add_confirmed','search_error','cart_error','feedback','ai_assist']);
const id=v=>/^[a-f0-9]{32}$/.test(String(v||'')),pid=v=>/^[1-9]\d{0,19}$/.test(String(v||''));
function clean(value){
 if(!value||value.consent!==true||!EVENTS.has(value.name)||!id(value.eventId)||!id(value.searchId))throw Error('invalid_feedback');
 const data={name:value.name,eventId:value.eventId,searchId:value.searchId};
 if(value.name==='search'){const term=query(value.query);if(!term)throw Error('invalid_feedback');data.query=term;data.total=Math.max(0,Math.min(40,Number(value.total)||0));data.latencyMs=Math.max(0,Math.min(90000,Number(value.latencyMs)||0));data.version=String(value.version||'').replace(/[^A-Za-z0-9._:-]/g,'').slice(0,100);data.items=(Array.isArray(value.items)?value.items:[]).filter(pid).map(String).slice(0,12);}
 if(['result_click','product_view','add_confirmed'].includes(value.name)){if(!pid(value.productId))throw Error('invalid_feedback');data.productId=String(value.productId);data.rank=Math.max(0,Math.min(40,Number(value.rank)||0));}
 if(value.name==='add_confirmed'){if(!Number.isInteger(value.quantity)||value.quantity<1||value.quantity>99)throw Error('invalid_feedback');data.quantity=value.quantity;}
 if(value.name==='ai_assist'){data.reason=['empty_results','weak_matches','manual','refine','not_helpful'].includes(value.reason)?value.reason:'manual';data.total=Math.max(0,Math.min(40,Number(value.total)||0));data.latencyMs=Math.max(0,Math.min(90000,Number(value.latencyMs)||0));data.version=String(value.version||'').replace(/[^A-Za-z0-9._:-]/g,'').slice(0,100);}
 if(value.name==='feedback'){if(typeof value.helpful!=='boolean')throw Error('invalid_feedback');data.helpful=value.helpful;}
 if(value.name.endsWith('_error'))data.reason=String(value.reason||'unavailable').replace(/[^a-z_]/g,'').slice(0,50);
 return data;
}
async function event(raw){
 const value=clean(raw),r=redis(),key='wl:pilot:journey:'+value.searchId;
 if(!r){if(process.env.VERCEL_ENV==='production')throw Error('private_service_unavailable');if(memory.events.has(value.eventId))return;memory.events.add(value.eventId);let row=memory.journeys.get(value.searchId)||{searchId:value.searchId,clicks:0,views:0,adds:0,errors:0};
 if(value.name==='search'){Object.assign(row,value);memory.recent=memory.recent.filter(x=>x!==value.searchId);memory.recent.unshift(value.searchId);memory.recent=memory.recent.slice(0,200);}if(value.name==='result_click'){row.clicks++;row.lastProductId=value.productId;}if(value.name==='product_view')row.views++;if(value.name==='add_confirmed'){row.adds+=value.quantity;row.lastAddedId=value.productId;}if(value.name.endsWith('_error'))row.errors++;if(value.name==='feedback'){row.helpful=value.helpful;row.feedbackRevision=(row.feedbackRevision||0)+1;}if(value.name==='ai_assist'){row.aiAssists=(row.aiAssists||0)+1;row.aiResults=value.total;row.aiLatencyMs=value.latencyMs;row.aiVersion=value.version;row.aiTrigger=value.reason;}memory.journeys.set(value.searchId,row);return;}
 if(!await r.set('wl:pilot:event:'+value.eventId,1,{nx:true,ex:TTL}))return;
 if(value.name==='search'){await r.hset(key,{searchId:value.searchId,query:value.query,total:value.total,version:value.version,latencyMs:value.latencyMs,items:JSON.stringify(value.items)});await r.lpush(RECENT,value.searchId);await r.ltrim(RECENT,0,199);await r.expire(RECENT,TTL);}
 if(value.name==='result_click'){await r.hincrby(key,'clicks',1);await r.hset(key,{lastProductId:value.productId});}
 if(value.name==='product_view')await r.hincrby(key,'views',1);
 if(value.name==='add_confirmed'){await r.hincrby(key,'adds',value.quantity);await r.hset(key,{lastAddedId:value.productId});}
 if(value.name.endsWith('_error')){await r.hincrby(key,'errors',1);await r.hset(key,{lastError:value.reason});}
 if(value.name==='feedback'){await r.hset(key,{helpful:value.helpful?'yes':'no'});await r.hincrby(key,'feedbackRevision',1);}
 if(value.name==='ai_assist'){await r.hincrby(key,'aiAssists',1);await r.hset(key,{aiResults:value.total,aiLatencyMs:value.latencyMs,aiVersion:value.version,aiTrigger:value.reason});}
 await r.expire(key,TTL);
}
async function summary(){
 const r=redis();let rows;if(r){const ids=[...new Set(await r.lrange(RECENT,0,99))];rows=[];for(let i=0;i<ids.length;i+=8)rows.push(...await Promise.all(ids.slice(i,i+8).map(id=>r.hgetall('wl:pilot:journey:'+id))));}
 else rows=memory.recent.map(id=>memory.journeys.get(id));
 rows=rows.filter(row=>row&&row.query).map(row=>({query:String(row.query).slice(0,200),total:Number(row.total)||0,clicks:Number(row.clicks)||0,adds:Number(row.adds)||0,errors:Number(row.errors)||0,helpful:row.helpful===true||row.helpful==='yes'?'yes':row.helpful===false||row.helpful==='no'?'no':'',latencyMs:Number(row.latencyMs)||0,aiAssists:Number(row.aiAssists)||0,aiResults:Number(row.aiResults)||0,aiLatencyMs:Number(row.aiLatencyMs)||0,aiVersion:String(row.aiVersion||''),aiTrigger:String(row.aiTrigger||'')}));
 return {searches:rows.length,zeroResults:rows.filter(x=>!x.total).length,aiRecoveries:rows.filter(x=>!x.total&&x.aiResults>0).length,withClicks:rows.filter(x=>x.clicks).length,withAdds:rows.filter(x=>x.adds).length,notHelpful:rows.filter(x=>x.helpful==='no').length,recent:rows.slice(0,30)};
}
module.exports={event,summary,clean};

// Only feedback on the same product request may inform later AI interpretation.
// It is evidence of intent, never proof of technical compatibility.
module.exports.hints=async function(term){
 const r=redis(),normalized=normalizeText(term),rows=[];
 if(r){const ids=(await r.lrange(RECENT,0,49)).slice(0,50);for(let i=0;i<ids.length;i+=10)rows.push(...await Promise.all(ids.slice(i,i+10).map(id=>r.hgetall('wl:pilot:journey:'+id))));}
 else rows.push(...memory.journeys.values());
 return rows.filter(row=>row&&normalizeText(row.query)===normalized&&(row.helpful===true||row.helpful==='yes')&&pid(row.lastAddedId||row.lastProductId)).slice(0,3).map(row=>({productId:String(row.lastAddedId||row.lastProductId),confirmedAdds:Number(row.adds)||0}));
};

module.exports.context=async function(term){
 const r=redis(),normalized=normalizeText(term),rows=[];
 if(r){const ids=(await r.lrange(RECENT,0,49)).slice(0,50);for(let i=0;i<ids.length;i+=10)rows.push(...await Promise.all(ids.slice(i,i+10).map(id=>r.hgetall('wl:pilot:journey:'+id))));}else rows.push(...memory.journeys.values());
 const same=rows.filter(row=>row&&normalizeText(row.query)===normalized),yes=row=>row.helpful===true||row.helpful==='yes',no=row=>row.helpful===false||row.helpful==='no';
 const product=row=>String(row.lastAddedId||row.lastProductId||'');
 return {revision:same.reduce((n,row)=>n+(Number(row.feedbackRevision)||0),0),helpful:[...new Set(same.filter(yes).map(product).filter(pid))].slice(0,3),unhelpful:[...new Set(same.filter(no).map(product).filter(pid))].slice(0,3),notHelpful:same.some(no)};
};
