"use strict";
const test=require('node:test'),assert=require('node:assert/strict');
const {createHandler}=require('../api/storefront-search')._test,compiled=require('../lib/storefront-index');
const items=[{productId:'6698',productCode:'24082YPL',title:'2 X 4 - 08 Yellow Pine',category:'Lumber > Yellow Pine'},{productId:'9',title:'Rust-Oleum protective enamel',category:'Paint',description:'Rust blocker for metal surfaces'},{productId:'10',title:'Exterior deck screws',category:'Screws'}];
const response=()=>({setHeader(){},end(value){this.body=JSON.parse(value);}});
test('empty and weak matches request automatic AI while exact identifiers and matching products keep normal search',async()=>{
 const handler=createHandler(async()=>({fresh:true,products:items}));
 for(const [query,automatic,reason,total] of [['unknown banana widget',true,'empty_results',0],['rust blocker',true,'weak_matches',1],['24082YPL',false,'exact_identifier',1],['deck screws',false,'strong_matches',1],['2x4',false,'matched_family',1],['supplier price and profit margin',false,'restricted_request',0]]){const res=response();await handler({method:'POST',body:{query}},res);assert.equal(res.body.total,total,query);assert.equal(res.body.matchQuality.autoAssist,automatic,query);assert.equal(res.body.matchQuality.reason,reason,query);assert.deepEqual(Object.keys(res.body.matchQuality).sort(),['autoAssist','reason','version']);}
});
test('compiled cached responses preserve the original confidence decision without loading the catalog again',async()=>{
 await compiled.publish(items,[],new Date().toISOString(),'');
 const handler=createHandler(async()=>{throw Error('No catalog scan');},compiled.forRequest),first=response(),cached=response();
 await handler({method:'POST',body:{query:'rust blocker'}},first);await handler({method:'POST',body:{query:'rust blocker'}},cached);
 assert.equal(first.body.matchQuality.reason,'weak_matches');assert.deepEqual(cached.body.matchQuality,first.body.matchQuality);assert.equal(cached.body.cached,true);assert.equal(cached.body.results[0].price,'');
});
