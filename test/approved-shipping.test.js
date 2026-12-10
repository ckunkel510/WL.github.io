'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const owner=require('../api/approved-shipping');
const store=require('../api/shipping-approvals-store');
const {buildAutomaticShippingQuote}=require('../api/shipping-quote');
const {applyShippingMinimumToRates}=require('../api/shipping-policy');
const fulfillment=require('../api/fulfillment-quote')._test;
const sessions=require('../api/fulfillment-sessions');
const native=require('../api/rate')._test;

const destination={postalCode:'77002',state:'TX',city:'Houston',country:'US',addressLine:['1 Test Road']};
const line=(id,price=50)=>({productId:id,productCode:'P'+id,quantity:1,price,averageCost:40,weight:2,length:4,width:4,height:4});
const basket=[{productId:'1',quantity:1,netLineTotalCents:5000},{productId:'2',quantity:1,netLineTotalCents:5000}];
const policies=(approval='Approved',carrier='Automatic',fresh=true)=>({fresh,active:{id:'approval-test-20261208'},products:[{productId:'1',approval,carrier},null]});
async function quote(cart=basket,approval='Approved',extra={}){
  return buildAutomaticShippingQuote({shipFrom:{postalCode:'77836'},shipTo:destination,cart},{
    getCatalogProducts:async()=>({fresh:true,active:{id:'catalog-test'},products:cart.map(p=>line(p.productId))}),
    getShippingPolicies:async()=>policies(approval),
    policy:{enabled:false,minimumGroundAmount:9.95},
    requestRates:async b=>({rates:[{serviceCode:'03',serviceName:'UPS Ground',amount:b.packages.reduce((s,p)=>s+p.weight,0)>3?24:14,currency:'USD'},
      {serviceCode:'02',serviceName:'UPS 2nd Day Air',amount:50,currency:'USD'}]}),...extra});
}
test('Pending, not approved, missing and stale policies preserve regular rates',async()=>{
  const pending=await quote(basket,'Pending'),rejected=await quote(basket,'Not approved');
  const stale=await quote(basket,'Approved',{getShippingPolicies:async()=>policies('Approved','Automatic',false)});
  assert.equal(pending.result.rates[0].amount,rejected.result.rates[0].amount);assert.equal(stale.result.rates[0].amount,pending.result.rates[0].amount);assert(!pending.result.ownerApproval);
});
test('approved item alone is free; mixed cart pays only regular contribution, preserving full packing and upgrades',async()=>{
  const alone=await quote([basket[0]]),mixed=await quote();
  assert.equal(alone.result.rates[0].amount,0);assert.equal(mixed.result.rates[0].amount,14);
  assert.equal(mixed.claim.productWeight,4);assert.equal(mixed.claim.basis.productRefs.length,2);assert.equal(mixed.result.rates[1].amount,50);
  assert(owner.approvedRate(alone.result.rates[0]));assert.equal(applyShippingMinimumToRates(alone.result).rates[0].amount,0);
});
test('flat filter plus approved knobs stays consolidated on both sides of $75',async()=>{
  const products=[
    {...line('8215',11.68),weight:1.15,length:7.361,width:3.298,height:2.361},
    {...line('20322',2.11),weight:.36,length:25,width:20,height:1}
  ];
  for(const knobQuantity of [6,7]){
    const cart=[{productId:'8215',quantity:knobQuantity,netLineTotalCents:1168*knobQuantity},{productId:'20322',quantity:1,netLineTotalCents:211}];
    const q=await buildAutomaticShippingQuote({shipFrom:{postalCode:'77836'},shipTo:destination,cart},{
      getCatalogProducts:async()=>({fresh:true,active:{id:'mixed-cart-regression'},products}),
      getShippingPolicies:async()=>({fresh:true,active:{id:'mixed-approvals'},products:[
        {productId:'8215',approval:'Approved',carrier:'Automatic'},
        {productId:'20322',approval:'Free with $75 minimum',carrier:'Automatic'}
      ]}),
      policy:{enabled:false,minimumGroundAmount:9.95},
      requestRates:async body=>({rates:[
        {serviceCode:'03',serviceName:'UPS Ground',amount:body.packages.reduce((sum,p)=>sum+p.weight,0)>1?24:14,currency:'USD'},
        {serviceCode:'02',serviceName:'UPS 2nd Day Air',amount:50,currency:'USD'}
      ]})
    });
    assert.equal(q.result.rates[0].amount,knobQuantity===6?14:0);
    assert.equal(q.result.rates[1].amount,50);
    assert.equal(q.claim.packages.length,1);
    assert.equal(q.claim.basis.productRefs.length,2);
    assert.ok(Math.abs(q.claim.productWeight-(knobQuantity*1.15+.36))<1e-9);
  }
});
test('$75 boundary uses entire native net merchandise, capped to catalog and excluding shipping/tax/client subtotal',()=>{
  const lines=[line('1'),line('2')],p=policies('Free with $75 minimum');
  const c=n=>[{...basket[0],netLineTotalCents:2500},{...basket[1],netLineTotalCents:n}];
  assert.equal(owner.qualification(c(4999),lines,p,destination).approved[0],false);
  assert.equal(owner.qualification(c(5000),lines,p,destination).approved[0],true);
  assert.equal(owner.qualification([{...basket[0],netLineTotalCents:20000}],[line('1')],p,destination).approved[0],false);
  assert.equal(owner.qualification([{...basket[0],netLineTotalCents:null,subtotal:99999}],[line('1')],p,destination).approved[0],false);
});
test('free program is limited to 48 states; Woodson preference blocks parcels even while Pending or stale',async()=>{
  for(const state of ['AK','HI','DC','PR'])assert.equal(owner.qualification(basket,[line('1'),line('2')],policies(),{...destination,state,postalCode:''}).approved[0],false);
  for(const fresh of [true,false])await assert.rejects(()=>quote(basket,'Pending',{getShippingPolicies:async()=>policies('Pending','Woodson (local delivery only)',fresh)}),e=>e.shippingIssues[0].reason==='woodson-local-delivery-only');
});
test('custom processing is charged and malformed or expired zero claims are rejected',()=>{
  const qualified=owner.qualification(basket,[line('1'),line('2')],policies(),destination);
  const result=owner.apply({rates:[{serviceCode:'03',amount:22}]},qualified,0,5);
  assert.equal(result.rates[0].amount,5);assert(owner.approvedRate(result.rates[0]));
  assert(!owner.approvedRate({...result.rates[0],amount:0}));
  assert(!owner.approvedRate({...result.rates[0],ownerApproval:{...result.ownerApproval,expiresAt:'2020-01-01'}}));
});
test('snapshot normalization strips private fields, rejects invalid and incomplete snapshots; stale retains local restriction',async()=>{
  store.resetMemoryCatalog();
  await store.beginCatalogSnapshot({id:'approvals-test-01',expectedProducts:2});
  await store.writeCatalogChunk({id:'approvals-test-01',products:[{productId:'1',approval:'Approved',carrier:'Automatic',cost:123,notes:'private'}]});
  await assert.rejects(()=>store.activateCatalogSnapshot('approvals-test-01'));
  await store.writeCatalogChunk({id:'approvals-test-01',products:[{productId:'2',approval:'Pending',carrier:'Woodson (local delivery only)'}]});
  await store.activateCatalogSnapshot('approvals-test-01');
  const r=await store.getCatalogProducts([{productId:'1'},{productId:'2'}]);assert(r.fresh);assert.equal(r.products[0].cost,undefined);
  assert.deepEqual(owner.publicPolicy(r.products[1],false),{productId:'2',localOnly:true,freeStandard:false,minimumMerchandiseCents:null});
  assert.throws(()=>store.normalizeProduct({productId:'1',approval:'yes'}));store.resetMemoryCatalog();
});
test('owner rates never enter broad ZIP/weight session buckets',async()=>{
  sessions.resetMemoryClaims();const q=await quote([basket[0]]),rates=q.result.rates;
  const body={shipFrom:{postalCode:'77836'},shipTo:destination,totalWeight:2,rates,availableRates:{ship:rates},recommendation:{mode:'ship',amount:0}};
  assert.equal((await sessions.storeFulfillmentClaim({...body,shipTo:{postalCode:'77002'}})).ok,false);
  assert.equal((await sessions.storeFulfillmentClaim(body)).ok,true);
  assert.equal(await sessions.findFulfillmentClaim({...body,shipTo:{...destination,addressLine:['2 Test Road']}}),null);
  assert.equal(await sessions.findFulfillmentClaim({...body,totalWeight:3}),null);
  assert(await sessions.findFulfillmentClaim(body));sessions.resetMemoryClaims();
});
test('approved zero survives fulfillment normalization, exact-address storage, native XML and final shipping minimum',async()=>{
  sessions.resetMemoryClaims();const q=await quote([basket[0]]),rates=fulfillment.offeredRates(q);
  const body={shipFrom:{postalCode:'77836'},shipTo:destination,totalWeight:2,rates,availableRates:{ship:rates},recommendation:{mode:'ship',amount:0}};
  assert.equal((await sessions.storeFulfillmentClaim(body)).ok,true);
  const claim=await sessions.findFulfillmentClaim(body),result=native.safePositiveRates(applyShippingMinimumToRates(native.fulfillmentResult(claim)));
  assert.equal(result.rates[0].amount,0);assert.match(native.successXml(result,'test'),/<MonetaryValue>0.00<\/MonetaryValue>/);
  assert.equal(await sessions.findFulfillmentClaim({...body,shipTo:{...destination,addressLine:['Different']}}),null);
  sessions.resetMemoryClaims();
});
test('Quick buy accepts only verified owner zero and keeps upgrades payable',async()=>{
  const compact=require('../BuyNowPilot'),q=await quote([basket[0]]);
  const offered={options:{ups:{available:true,amount:0,rates:q.result.rates,ownerApproval:q.result.ownerApproval}}};
  assert.equal(compact.cheapestHomeMethod(offered),'ship');
  const option=compact.fulfillmentOptions(true,offered).ship;
  assert.equal(compact.quotedShipping('ship',option,{value:'03',label:'Standard shipping'},true),0);
  assert.equal(compact.quotedShipping('ship',option,{value:'02',label:'2nd Day Air'},false),5000);
  assert.throws(()=>compact.quotedShipping('ship',{...option,ownerApproval:null},{value:'03',label:'Standard shipping'},true));
});
test('public copy cannot claim parcel free on local-only items',()=>{
  const p=owner.publicPolicy({productId:'1',approval:'Approved',carrier:'Woodson (local delivery only)'},true);
  assert.equal(p.freeStandard,false);assert.equal(p.minimumMerchandiseCents,null);
  assert.equal(fulfillment.offeredRates({result:{rates:[{serviceCode:'03',amount:0}]}}).length,0);
});
