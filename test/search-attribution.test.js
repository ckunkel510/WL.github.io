'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm');
const source = fs.readFileSync(require.resolve('../wl-site.js'), 'utf8').replace('version: VERSION,',
  'version: VERSION, _test: {queueAddToCart, emitQueuedAddToCart, prepareSearchCartBaseline, nativeSearchCartQuantity},');
const KEY = 'wl_search_product_context_v1';
function storage() { const data = new Map(); return {getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)}; }
function cart(quantity, options={}) {
  const link={getAttribute:()=>'/ProductDetail.aspx?pid=85'};
  const input={id:'ctl00_PageBody_CartLineControl_123_qty_85',value:String(quantity)};
  return {getElementById:()=> options.missing ? null : {querySelectorAll:selector=>
    quantity===0?[]:selector.startsWith('a[')?[link]:[input]},
    querySelector:()=>({textContent:quantity===0?'Your cart is currently empty':''})};
}
function setup(options={}) {
  const session=options.session||storage(), events=[], requests=[], timers=[];
  let reply=options.reply===undefined?cart(0):options.reply;
  const doc={readyState:'loading',body:null,head:{appendChild(){}},addEventListener(){},
    querySelector(){return null;},getElementById(){return {textContent:'Added to Cart!'};},createElement(){return {setAttribute(){}};}};
  const win={dataLayer:events,localStorage:storage(),sessionStorage:session,
    location:{pathname:'/ProductDetail.aspx',search:'?pid=85',origin:'https://webtrack.woodsonlumber.com',href:'https://webtrack.woodsonlumber.com/ProductDetail.aspx?pid=85'},
    setTimeout(fn,ms){timers.push({fn,ms});},dispatchEvent(){},
    fetch:async(url,config)=>{requests.push({url,config});return {ok:!!reply,url:'https://webtrack.woodsonlumber.com/ShoppingCart.aspx',text:async()=>reply};},
    DOMParser:class{parseFromString(value){return value;}}};
  vm.runInNewContext(source,{window:win,document:doc,URL,URLSearchParams,CustomEvent:class{constructor(name,init){this.detail=init.detail;}}});
  const api=win.WLAnalytics;
  return {api,session,events,requests,win,doc,timers,setReply:value=>reply=value,
    track(name,pid='85',extra={}) {return api.track(name,{...extra,ecommerce:{items:[{item_id:pid,quantity:1,price:2}]}});}};
}
const hits=(f,name)=>f.events.filter(e=>e.event_name===name);
const select=(f,term,pid='85',kind='native')=>f.track('select_item',pid,{search_term:term,search_result_source:kind});
const tick=()=>new Promise(resolve=>setImmediate(resolve));

test('the clicked product carries its query through a new document into GA4 view and cart hits',()=>{
  const f=setup();select(f,'pvc pipe');const next=setup({session:f.session});
  next.track('view_item');next.track('add_to_cart');
  for(const name of ['view_item','add_to_cart']) {
    const event=hits(next,name)[0];assert.equal(event.search_term,'pvc pipe');assert.equal(event.product_id,'85');assert.equal(event.search_result_source,'native');
    const ga=next.events.find(e=>e[0]==='event'&&e[1]===name);assert.equal(ga[2].search_term,'pvc pipe');
  }
  assert.equal(hits(next,'select_item').length,0);
});
test('different products retain their own query; the latest selection wins only for the same product',()=>{
  const f=setup();select(f,'pvc pipe');select(f,'drywall','97');
  f.track('view_item');assert.equal(hits(f,'view_item').at(-1).search_term,'pvc pipe');
  f.track('add_to_cart','97');assert.equal(hits(f,'add_to_cart').at(-1).search_term,'drywall');
  f.track('add_to_cart','100');assert.equal(hits(f,'add_to_cart').at(-1).search_term,undefined);
  select(f,'plumbing');f.track('view_item');assert.equal(hits(f,'view_item').at(-1).search_term,'plumbing');
});
test('a non-search selection replaces old attribution; cart quantity changes cannot count as search success',()=>{
  const f=setup();select(f,'pvc pipe');f.track('add_to_cart','85',{cart_action:'quantity'});
  assert.equal(hits(f,'add_to_cart').at(-1).search_term,undefined);
  f.track('select_item','85',{item_list_name:'Related products'});f.track('view_item');
  assert.equal(hits(f,'view_item').at(-1).search_term,undefined);
});
test('expiry, future timestamps, corrupt state and personal-data-shaped queries fail closed',()=>{
  for(const value of ['broken',JSON.stringify([{product_id:'85',search_term:'pvc',search_result_source:'native',at:Date.now()-1800001}]),JSON.stringify([{product_id:'85',search_term:'pvc',search_result_source:'native',at:Date.now()+60000}])]) {
    const f=setup();f.session.setItem(KEY,value);f.track('view_item');assert.equal(hits(f,'view_item')[0].search_term,undefined);
  }
  for(const term of ['person@example.invalid','979-555-1234']) {const f=setup();select(f,term);f.track('view_item');assert.equal(hits(f,'view_item')[0].search_term,undefined);assert.ok(!f.session.getItem(KEY).includes(term));}
});
test('bounded storage keeps at most twelve product selections and excludes prices and customer fields',()=>{
  const f=setup();for(let i=1;i<=18;i++)select(f,'product '+i,String(i));
  const records=JSON.parse(f.session.getItem(KEY));assert.equal(records.length,12);assert.equal(records[0].product_id,'7');
  assert.deepEqual(Object.keys(records[0]).sort(),['at','product_id','search_result_source','search_term']);
});
test('single-match direct opens have query context without a fabricated product click',()=>{
  const f=setup();assert.equal(f.api.recordSearchDestination('2408TL','/ProductDetail.aspx?pid=85'),true);
  f.track('view_item');assert.equal(hits(f,'view_item')[0].search_result_source,'direct');assert.equal(hits(f,'select_item').length,0);
  for(const url of ['https://other.example/ProductDetail.aspx?pid=85','/ShoppingCart.aspx?pid=85','/ProductDetail.aspx?pid=invalid'])assert.equal(f.api.recordSearchDestination('bad',url),false);
});
test('native add clicks remain intent until the next document proves the exact quantity increase',async()=>{
  const f=setup({reply:cart(3)});select(f,'pvc pipe');f.api._test.prepareSearchCartBaseline({item_id:'85'});await tick();
  f.api._test.queueAddToCart({item_id:'85',quantity:2,price:2});
  assert.equal(hits(f,'search_add_to_cart_click').length,1);f.api._test.emitQueuedAddToCart();await tick();
  assert.equal(hits(f,'add_to_cart').length,0);assert.equal(f.requests.length,1);
  const next=setup({session:f.session,reply:cart(5)});next.api._test.emitQueuedAddToCart();next.api._test.emitQueuedAddToCart();await tick();
  assert.equal(next.requests.length,1);assert.equal(hits(next,'add_to_cart').length,1);
  const event=hits(next,'add_to_cart')[0];assert.equal(event.search_term,'pvc pipe');assert.equal(event.search_cart_confirmation,'native_quantity');assert.equal(event.ecommerce.items[0].quantity,2);assert.equal(event.ecommerce.value,4);
  next.api._test.emitQueuedAddToCart();await tick();assert.equal(hits(next,'add_to_cart').length,1);
  assert.equal(next.requests[0].config.method,'GET');assert.equal(next.requests[0].config.credentials,'same-origin');
});
test('wrong native quantity, unavailable cart and missing baseline never become successful search adds',async()=>{
  for(const reply of [cart(3),cart(7),null]) {
    const f=setup({reply:cart(3)});select(f,'pvc');f.api._test.prepareSearchCartBaseline({item_id:'85'});await tick();f.api._test.queueAddToCart({item_id:'85',quantity:2});
    const next=setup({session:f.session,reply});next.api._test.emitQueuedAddToCart();await tick();assert.equal(hits(next,'add_to_cart').length,0);assert.equal(hits(next,'search_cart_unconfirmed').length,1);
  }
  const f=setup();select(f,'pvc');f.api._test.queueAddToCart({item_id:'85',quantity:1});const next=setup({session:f.session});next.api._test.emitQueuedAddToCart();
  assert.equal(hits(next,'search_cart_unconfirmed')[0].error_code,'native_baseline_unavailable');assert.equal(next.requests.length,0);
});
test('a pending add keeps its original term despite a later selection for the same product',async()=>{
  const f=setup({reply:cart(0)});select(f,'original');f.api._test.prepareSearchCartBaseline({item_id:'85'});await tick();f.api._test.queueAddToCart({item_id:'85',quantity:1});
  select(f,'later');const next=setup({session:f.session,reply:cart(1)});next.api._test.emitQueuedAddToCart();await tick();assert.equal(hits(next,'add_to_cart')[0].search_term,'original');
});
test('a pending action for another product cannot prevent a new product baseline',async()=>{
  const f=setup({reply:cart(0)});select(f,'pvc');
  f.session.setItem('wl_analytics_pending_add_v1',JSON.stringify({item:{item_id:'97'},created_at:Date.now()}));
  f.api._test.prepareSearchCartBaseline({item_id:'85'});await tick();
  f.api._test.queueAddToCart({item_id:'85',quantity:1});
  assert.equal(JSON.parse(f.session.getItem('wl_analytics_pending_add_v1')).before,0);
});
test('a confirmed add updates the baseline for a second add of the same product',async()=>{
  const f=setup({reply:cart(0)});select(f,'pvc');f.api._test.prepareSearchCartBaseline({item_id:'85'});await tick();f.api._test.queueAddToCart({item_id:'85',quantity:1});
  const next=setup({session:f.session,reply:cart(1)});next.api._test.emitQueuedAddToCart();await tick();
  next.api._test.queueAddToCart({item_id:'85',quantity:2});
  assert.equal(JSON.parse(next.session.getItem('wl_analytics_pending_add_v1')).before,1);
});
test('native cart proof rejects missing and duplicate inputs rather than assuming an empty basket',()=>{
  const f=setup();assert.equal(f.api._test.nativeSearchCartQuantity(cart(0),'85'),0);
  assert.equal(f.api._test.nativeSearchCartQuantity(cart(1),'85'),1);
  assert.equal(f.api._test.nativeSearchCartQuantity(cart(1,{missing:true}),'85'),null);
  const duplicate=cart(1),panel=duplicate.getElementById();
  duplicate.getElementById=()=>({querySelectorAll:selector=>selector.startsWith('a[')?panel.querySelectorAll(selector):[{value:'1'},{value:'1'}]});
  assert.equal(f.api._test.nativeSearchCartQuantity(duplicate,'85'),null);
});
test('server quantity inputs work without styled product rows; a product link alone cannot confirm an add',()=>{
  const f=setup(), page=cart(1),panel=page.getElementById();
  assert.equal(f.api._test.nativeSearchCartQuantity(page,'85'),1);
  page.getElementById=()=>({querySelectorAll:selector=>selector.startsWith('a[')?panel.querySelectorAll(selector):[]});
  assert.equal(f.api._test.nativeSearchCartQuantity(page,'85'),null);
});
