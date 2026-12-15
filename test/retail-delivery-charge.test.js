'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const native=require('../NativeCheckout'),pricing=require('../CartPricing');
const compact=require('../BuyNowPilot');
const claims=require('../api/fulfillment-sessions');
const {quoteWoodsonDelivery}=require('../api/woodson-delivery');
const rules=require('../data/woodson-delivery-rules.json');
const now=Date.now();
const confirmation={mode:'delivery',amount:50,merchandiseSubtotalCents:10000,ts:now};
const totals={subtotal:10000,shipping:5000,tax:1238,total:16238};
test('Bryan origin aliases consume the same paid claim without rewriting any customer ZIP',async()=>{
  for(const postalCode of ['77801','77802','77803','77807','77840','77841','77843','77845','77881']){
    claims.resetMemoryClaims();
    const route={shipFrom:{postalCode:'77803'},shipTo:{postalCode},totalWeight:100};
    const rates=[{serviceCode:'03',serviceName:'Woodson Local Delivery',amount:50}];
    await claims.storeFulfillmentClaim({...route,recommendation:{mode:'delivery',amount:50},rates,availableRates:{delivery:rates}});
    assert.equal((await claims.selectFulfillmentClaim({...route,mode:'delivery'})).ok,true);
    const found=await claims.findFulfillmentClaim({...route,shipFrom:{postalCode:'77801'}});
    assert.equal(found.rates[0].amount,50);assert.equal(found.route.shipToPostalCode,postalCode);
    assert.equal(claims.normalizeRoute({...route,shipFrom:{postalCode:'77801'}}).shipToPostalCode,postalCode);
    assert.equal(await claims.findFulfillmentClaim({...route,shipFrom:{postalCode:'77836'}}),null);
    assert.equal(await claims.findFulfillmentClaim({...route,totalWeight:1000}),null);
  }
});
test('Bryan and College Station destinations use their geocoded area rather than a destination ZIP whitelist',async()=>{
  const area=rules.areas.find(a=>a.branchCode==='02' && a.areaCode.endsWith('000-10'));
  const coordinates=[-96.37369,30.66183];
  for(const postalCode of ['77801','77802','77803','77807','77840','77841','77843','77845']){
    const quote=await quoteWoodsonDelivery({shipFrom:{name:'Bryan',postalCode:'77801'},shipTo:{state:'TX',postalCode},totalWeight:100},{geocodeAddress:async address=>{assert.equal(address.postalCode,postalCode);return {coordinates,source:'fixture'};}});
    assert.equal(quote.available,true);assert.equal(quote.area.areaCode,area.areaCode);assert.ok(quote.amount>0);
  }
});
test('paid delivery reconciles the native amount due with merchandise, tax and the exact quote',()=>{
  assert.equal(native.deliveryChargeCheck(totals,confirmation,null,now).ok,true);
  for(const changed of [
    {...totals,shipping:0,total:11238},
    {...totals,total:11238}, // +50 delivery offset by a separate -50 credit
    {...totals,subtotal:5000,total:11238}, // offset inserted into order lines
    {...totals,shipping:2500,total:13738},
    {...totals,shipping:null},
    null
  ])assert.equal(native.deliveryChargeCheck(changed,confirmation,null,now).ok,false);
  assert.equal(native.deliveryChargeCheck(totals,{...confirmation,amount:0},null,now).ok,false);
  assert.equal(native.deliveryChargeCheck(totals,{...confirmation,ts:now-900001},null,now).ok,false);
});
test('compact final review also rejects a delivery charge canceled after its earlier payment check',()=>{
  const actual={subtotal:'$100.00',shipping:'$50.00',tax:'$8.25',total:'$158.25'};
  assert.doesNotThrow(()=>compact.assertCollectedTotal(actual,5000));
  assert.throws(()=>compact.assertCollectedTotal({...actual,total:'$108.25'},5000),/order total/);
  assert.throws(()=>compact.assertCollectedTotal({...actual,shipping:'$0.00'},5000),/delivery total/);
});
test('only a current explicit merchandise receipt can explain a merchandise credit; delivery stays paid',()=>{
  const receipt={token:'fixture',mode:'delivery',expiresAt:now+60000,pricing:{nativeSubtotalCents:10000,deltaCents:-5000},rates:[{amount:50}]};
  const discounted={subtotal:10000,shipping:0,tax:825,total:10825};
  assert.equal(native.deliveryChargeCheck(discounted,confirmation,receipt,now).ok,true);
  assert.equal(native.deliveryChargeCheck(discounted,confirmation,null,now).ok,false);
  assert.equal(native.deliveryChargeCheck(discounted,confirmation,{...receipt,expiresAt:now-1},now).ok,false);
  assert.equal(native.deliveryChargeCheck({...discounted,total:5825},confirmation,receipt,now).ok,false);
});
test('the native cart baseline requires the exact quoted lines and fresh native monetary values',()=>{
  const offer={cartSignature:'123:TEST:2:'};
  const items=[{productId:'123',productCode:'TEST',quantity:2,netLineTotalCents:10000}];
  assert.equal(pricing.deliveryCartSubtotal(offer,items),10000);
  assert.throws(()=>pricing.deliveryCartSubtotal(offer,[{...items[0],quantity:3}]),/fresh delivery quote/);
  assert.throws(()=>pricing.deliveryCartSubtotal(offer,[{...items[0],netLineTotalCents:null}]),/fresh delivery quote/);
});
test('signed delivery credits cannot be misread as positive charges',()=>{
  for(const value of ['-$50.00','$-50.00','−$50.00','($50.00)'])assert.equal(native.deliveryCents(value),-5000);
  assert.equal(native.deliveryCents('$50.00'),5000);
  assert.equal(native.deliveryCents('$50.00 -$50.00'),null);
});
function table(rows){return {querySelectorAll:()=>rows.map(([label,value])=>({children:[{textContent:label}],querySelector:()=>({textContent:value})}))};}
test('native summary reads include hidden delivery credits and reject conflicting summaries',()=>{
  const original=table([['Subtotal','$100.00'],['Delivery','$50.00'],['Delivery credit','-$50.00'],['Tax','$8.25'],['Total','$108.25']]);
  const snapshot=native.nativeDeliveryTotals({querySelectorAll:()=>[original]});
  assert.equal(snapshot.shipping,0);assert.equal(native.deliveryChargeCheck(snapshot,confirmation,null,now).ok,false);
  assert.equal(native.nativeDeliveryTotals({querySelectorAll:()=>[original,table([['Subtotal','$100.00'],['Shipping','$50.00'],['Tax','$8.25'],['Total','$158.25']])]}),null);
});
test('a stale positive delivery cell with an offsetting credit is blocked at every financial action',()=>{
  const events={},store=new Map([['wl_fulfillment_method','delivery'],['wl_confirmed_fulfillment_v1',JSON.stringify(confirmation)]]);
  const nativeTable=table([['Subtotal','$100.00'],['Delivery','$50.00'],['Tax','$8.25'],['Total','$108.25']]);
  const box={focus(){},setAttribute(){},style:{},remove(){}};
  const doc={documentElement:{dataset:{}},querySelectorAll:()=>[nativeTable],getElementById:id=>id==='wl-delivery-charge-error'?box:null,addEventListener:(name,fn)=>events[name]=fn};
  const win={document:doc,sessionStorage:{getItem:key=>store.get(key)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}};
  native.installDeliveryGuard(win);
  for(const control of ['shipping','payment','final-desktop','final-mobile']){
    let prevented=0,stopped=0;
    events.click({target:{closest:()=>({control})},preventDefault(){prevented++;},stopImmediatePropagation(){stopped++;}});
    assert.equal(prevented,1,control);assert.equal(stopped,1,control);
  }
  store.set('wl_fulfillment_method','pickup');
  assert.equal(native.allowDeliveryContinue(win,false),true);
  store.set('wl_fulfillment_method','ship');
  assert.equal(native.allowDeliveryContinue(win,false),true);
  store.clear();
  doc.querySelectorAll=selector=>selector.includes('.font-weight-bold')?[{textContent:'Shipping Method',parentElement:{querySelector:()=>({textContent:'Standard Delivery'})}}]:[nativeTable];
  assert.equal(native.allowDeliveryContinue(win,false),false,'native local delivery cannot escape the guard when per-tab state is missing');
});
test('a delayed native guard cannot leave delivery click or submit actions open',()=>{
  const loader=require('../CartNativeViews'),events={},scripts=[];
  const win={location:{origin:'https://webtrack.woodsonlumber.com',pathname:'/ShoppingCart.aspx',href:'https://webtrack.woodsonlumber.com/ShoppingCart.aspx'},sessionStorage:{getItem:()=> 'delivery'},addEventListener(){},setTimeout(){},alert(){}};win.top=win;
  win.document={readyState:'complete',scripts,addEventListener:(name,fn)=>events[name]=fn,querySelector:()=>({}),createElement:()=>({setAttribute(){}}),head:{appendChild:s=>scripts.push(s)}};
  loader.boot(win);
  for(const type of ['click','submit']){
    let stopped=0;
    const button={closest:()=>({})};
    events[type]({type,target:button,submitter:button,preventDefault(){stopped++;},stopImmediatePropagation(){}});
    assert.equal(stopped,1,type);
  }
});
