'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {merchantPackagePlans}=require('../api/merchant-package-plans');
const {cartonizeCandidates}=require('../api/cartonizer');
const product={productId:'123',productCode:'TEST',weight:.36,length:25,width:20,height:1,averageCost:2,price:4,notes:'private'};
test('Merchant dimensions use the actual carton candidates and never expose finances',()=>{
  const env={},p=merchantPackagePlans([product],env)[0],plans=cartonizeCandidates([{...product,quantity:1}],{env});
  assert.equal(p.eligible,true);assert(plans.some(plan=>['weight','length','width','height'].every(k=>plan.packages[0][k]===p[k])));
  assert(p.weight>product.weight);assert(p.height>product.height);
  assert.deepEqual(Object.keys(p),['productId','eligible','weight','length','width','height']);
});
test('invalid and manual-review packages do not invent estimates',()=>{
  assert.equal(merchantPackagePlans([{...product,weight:0}])[0].eligible,false);
  assert.equal(merchantPackagePlans([{...product,productCode:'HOGRBP636'}])[0].eligible,false);
  assert.throws(()=>merchantPackagePlans([product,product]));assert.throws(()=>merchantPackagePlans([]));
});
test('production packing configuration is shared rather than copied into the feed',()=>{
  const normal=merchantPackagePlans([product],{})[0];
  const padded=merchantPackagePlans([product],{SHIPPING_CUSTOM_CARTON_PADDING_IN:'2',SHIPPING_CARTON_TARE_WEIGHT_LB:'1'})[0];
  assert(padded.weight>normal.weight);assert(padded.length*padded.width*padded.height>=normal.length*normal.width*normal.height);
});
test('the existing sync authentication also protects Merchant projections',async()=>{
  const handler=require('../api/shipping-catalog-sync');
  const before=process.env.SHIPPING_CATALOG_SYNC_TOKEN;process.env.SHIPPING_CATALOG_SYNC_TOKEN='merchant-test-only';
  const response=()=>({headers:{},setHeader(k,v){this.headers[k]=v;},end(value){this.body=JSON.parse(value);}});
  try{
    const denied=response();await handler({method:'POST',headers:{},body:{action:'merchant-packages',products:[product]}},denied);assert.equal(denied.statusCode,401);
    const allowed=response();await handler({method:'POST',headers:{authorization:'Bearer merchant-test-only'},body:{action:'merchant-packages',products:[product]}},allowed);
    assert.equal(allowed.statusCode,200);assert.equal(allowed.body.result[0].eligible,true);assert.equal(allowed.body.result[0].averageCost,undefined);
  }finally{if(before===undefined)delete process.env.SHIPPING_CATALOG_SYNC_TOKEN;else process.env.SHIPPING_CATALOG_SYNC_TOKEN=before;}
});
