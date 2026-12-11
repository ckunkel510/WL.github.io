"use strict";
const test=require('node:test'),assert=require('node:assert/strict');
const content=require('../lib/search-content-catalog'),{products}=require('../api/search-content-refresh')._test;
const {beginAiCatalogSnapshot,writeAiCatalogChunk,activateAiCatalogSnapshot,getAiCatalogProducts}=require('../api/ai-product-catalog');
const {createHandler}=require('../api/storefront-search')._test;
test('reviewed descriptive facts enrich search without replacing prices, inventory, identity or catalog freshness',async()=>{
 const original={productId:'265036',productCode:'7526080',title:'Valspar Barn & Fence Paint Black Oil, 5 Gallon',description:'Valspar Barn & Fence Paint Black Oil, 5 Gallon',category:'Paint > Barn & Fence',price:179.99,availability:'in_stock',mpn:'703'};
 const incoming={productId:'265036',description:'Exterior paint. Base Type: Oil. Vehicle Type: Alkyd resin.',mpn:'703',price:0,internalCost:9};
 const createdAt=new Date().toISOString();await beginAiCatalogSnapshot({id:'base-content-test',createdAt,expectedProducts:1});await writeAiCatalogChunk({id:'base-content-test',products:[original]});await activateAiCatalogSnapshot('base-content-test');
 const meta=await content.publish([incoming],createdAt),map=await content.read(['265036'],meta),merged=content.merge(original,map.get('265036'));
 assert.equal(merged.price,179.99);assert.equal(merged.availability,'in_stock');assert.ok(!JSON.stringify([...map.values()]).includes('internalCost'));assert.match(merged.description,/Exterior/);assert.strictEqual(content.merge(original,{...map.get('265036'),mpn:'WRONG'}),original);
 const catalog=await getAiCatalogProducts();assert.equal(catalog.active.createdAt,createdAt);assert.equal(catalog.products[0].description,original.description);
 const res={setHeader(){},end(value){this.body=JSON.parse(value);}};await createHandler(async()=>({fresh:true,products:[original]}))({method:'POST',body:{query:'exterior oil based paint'}},res);assert.equal(res.body.results[0].productId,'265036');assert.ok(!JSON.stringify(res.body).includes('searchText'));
});
test('expired descriptions and malformed or mismatched CSV records cannot replace active facts',async()=>{
 assert.equal(content.fresh({sourceUpdatedAt:new Date(Date.now()-49*3600000).toISOString()}),false);assert.equal(content.fresh({sourceUpdatedAt:'invalid'}),false);
 assert.throws(()=>products('bad,headers\n1,2'),/invalid_headers/);const parsed=products('item_id,description,gtin,mpn\n265036,"Exterior oil paint, 5 gal",,703');assert.equal(parsed[0].description,'Exterior oil paint, 5 gal');
 const before=await content.active();await assert.rejects(content.publish([{productId:'1',description:'One'},{productId:'1',description:'Duplicate'}],new Date().toISOString()),/invalid_source/);assert.equal((await content.active()).id,before.id);
});
test('use, formulation and product type constraints exclude conflicting chemistry and related supplies',()=>{
 const {intentFilter}=require('../lib/storefront-intent'),filter=intentFilter('exterior oil based paint');
 assert.equal(filter({title:'Barn Paint Oil',description:'Exterior. Base Type: Oil'}),true);assert.equal(filter({title:'Exterior Latex Paint',description:'Use over old oil based paint'}),false);assert.equal(filter({title:'Oil Base Exterior Primer',category:'Paint'}),false);assert.equal(filter({title:'Oil Paint Brush',description:'Exterior use'}),false);
});
test('reviewed family relationships recover exterior barn paints while preserving formulation and product constraints',async()=>{
 const titles=[['6061','** Valspar Barn & Fence Paint Red Oil, 1 Gallon'],['6074','Valspar Barn & Fence Paint Red Oil, 5 Gallon'],['8930','** Valspar Barn & Fence Paint White Oil, 1 Gallon'],['8935','Valspar Barn & Fence Paint White Oil, 5 Gallon'],['265036','Valspar Barn & Fence Paint Black Oil, 5 Gallon'],['265038','** Valspar Barn & Fence Paint Black Oil, 1 Gallon'],['311429','Valspar Barn & Fence Paint Black Latex, 1 Gallon'],['10374','HY-KO Letter M']];
 const items=titles.map(([productId,title])=>({productId,title,description:title,category:'All Clearance',price:10})),h=createHandler(async()=>({fresh:true,products:items}));
 const res={setHeader(){},end(value){this.body=JSON.parse(value);}};await h({method:'POST',body:{query:'exterior oil based paint'}},res);assert.deepEqual(res.body.results.map(p=>p.productId).sort(),['265036','265038','6061','6074','8930','8935']);
 assert.ok(!res.body.results.some(p=>p.productId==='311429'||p.productId==='10374'));assert.ok(res.body.results.every(p=>!p.searchText));
 const {prepareIntentProduct}=require('../lib/storefront-intent');assert.equal(prepareIntentProduct({title:'Other brand Barn Paint Oil'}).searchText,undefined);
});
