"use strict";
const test=require('node:test'),assert=require('node:assert/strict');
const index=require('../lib/storefront-index'),search=require('../api/ai-product-search')._test;
const products=[{productId:'6698',productCode:'24082YPL',title:'2 X 4 - 08 #2 Yellow Pine (Stud GR)',category:'Lumber > Yellow Pine',price:3.94,internalCost:1},{productId:'6061',title:'Valspar Barn & Fence Paint Red Oil, 1 Gallon',category:'Paint > Barn & Fence Paint',price:19},{productId:'7',title:'Exterior deck screws',category:'Hardware',description:'Coated wood screws for decking'},{productId:'8',title:'Gypsum joint tape',category:'Paint > Drywall tape'}];
const make=()=>index.materialize(index.compile(products),{id:'index-test',count:products.length,sourceUpdatedAt:new Date().toISOString()});
test('compiled index is public, price-free, exact by product ID, and preserves general retrieval ranking',()=>{
 const ready=make();assert.ok(!JSON.stringify(ready.products).includes('internalCost'));assert.ok(ready.products.every(p=>!('price' in p)));assert.equal(ready.byId.get('6698').productCode,'24082YPL');
 const prepared=search.prepareCatalog(ready.products);for(const q of ['deck screws','dek screws','24082ypl','red paint','joint tape']){const left=search.searchCatalog(ready.products,q,40,prepared),rows=index.candidates(ready,q),right=search.searchCatalog(rows,q,40,{...prepared,products:rows});assert.deepEqual(right.map(x=>[x.product.productId,x.score]),left.map(x=>[x.product.productId,x.score]));}
 assert.equal(index.ranked(ready,'exterior oil based paint')[0].product.productId,'6061');
});
test('prepared index storage is atomic and the shopping route skips full-catalog loads',async()=>{
 await index.publish(products,[],new Date().toISOString(),'2026-12-11T16:00:00Z');const ready=await index.active();let reads=0;
 const h=require('../api/storefront-search')._test.createHandler(async()=>{reads++;throw Error('must_not_load_catalog');},async()=>ready),res={setHeader(){},end(v){this.body=JSON.parse(v);}};
 await h({method:'POST',body:{query:'24082ypl'}},res);assert.equal(res.body.results[0].productId,'6698');assert.equal(res.body.results[0].price,'');assert.equal(res.body.engine,'compiled-1');assert.equal(reads,0);
 await assert.rejects(index.publish(products,[],new Date(Date.now()-49*3600000).toISOString(),''),/source_not_fresh/);assert.equal((await index.active()).meta.id,ready.meta.id);
});
test('only validated Wix catalog URLs can become private product destinations',()=>{
 assert.equal(index.wixUrl('https://evil.example/products/item'),'');assert.equal(index.wixUrl('https://www.woodsonlumber.com/products/item?secret=1'),'');assert.equal(index.wixUrl('https://www.woodsonlumber.com/products/item'),'https://www.woodsonlumber.com/products/item');
});

test('public result caching survives worker startup and is invalidated by the compiled catalog version',async()=>{
 await index.publish(products,[],new Date().toISOString(),'');const ready=await index.active();const request={query:'24082ypl'};await index.remember(ready,request,[index.present(ready.byId.get('6698'),1)]);const hit=await index.forRequest(request);assert.equal(hit.cached[0].productId,'6698');assert.equal(hit.cached[0].price,'');
 await index.publish([...products,{productId:'99',title:'New catalog item'}],[],new Date().toISOString(),'');const refreshed=await index.forRequest(request);assert.equal(refreshed.cached,undefined);assert.notEqual(refreshed.meta.id,ready.meta.id);
});
