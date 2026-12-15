'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto').webcrypto;
const api=require('../CustomerCartHelper');
function storage(){const data=new Map();return {get length(){return data.size;},key:i=>[...data.keys()][i]||null,getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)};}
function control(id,target){return {id,name:id.replace(/_/g,'$'),value:'',disabled:false,getAttribute:key=>key==='href'?"javascript:__doPostBack('"+target+"','')":null};}
function fixture(options={}) {
 const model={user:options.guest?'':'ckunkel2',account:'Native test account',branch:'3',price:'$7.69',unit:'ea',code:'1441328',items:[{pid:'9000',code:'UNCHANGED',quantity:4,unit:'ea'}],posts:0,reads:0,requests:[],tokens:new Map(),...options.model};
 const pages=new Map(),local=options.storage||storage();let serial=0;
 function signed(page){const query=page.querySelector;page.querySelector=s=>/SignOut/.test(s)?(model.user?{}:null):/a\[href\*="SignIn"\]/.test(s)?(!model.user?{}:null):query(s);return page;}
 function form(kind,pid,inputs){const token='fixture-'+(++serial);model.tokens.set(kind+pid,token);const state={name:'__VIEWSTATE',value:token};return {elements:[state,...inputs],getAttribute:()=>kind==='product'?'/ProductDetail.aspx?pid='+pid:'/ShoppingCart.aspx'};}
 function product(pid){const input={id:'ctl00_PageBody_productDetail_ctl00_qty_'+pid,name:'ctl00$PageBody$productDetail$ctl00$qty_'+pid,value:'1'};
  const state={id:input.id+'_ClientState',name:input.id+'_ClientState',value:'{"enabled":true}'};
  const add=control('ctl00_PageBody_productDetail_ctl00_AddProductButton','ctl00$PageBody$productDetail$ctl00$AddProductButton');
  const f=form('product',pid,[input,state]);const detail=model.products?.[pid] || {},price=detail.price || model.price,unit=detail.unit || model.unit,code=detail.code || model.code;
  return signed({querySelector:s=>s==='form'?f:s==='[id$="_AddProductButton"]'?add:s.includes('input[id$="_qty_')?input:s==='.productPerSegment'?{textContent:unit}:s==='.productPriceSegment'?{textContent:price}:s.includes('.productDescriptionOnThisPageFull')?{textContent:'Native grill brush'}:null,querySelectorAll:s=>s==='.formPageHeader'?[{textContent:'Product Code: '+code}]:[],getElementById:id=>id===state.id?state:null});
 }
 function cartPage(items=model.items){let controls=[];
  const rows=items.map((i,index)=>{
   const link={textContent:i.code||'SKU'+i.pid,getAttribute:()=>'/ProductDetail.aspx?pid='+i.pid,parentElement:{parentElement:{nextElementSibling:{textContent:i.name||'Native cart product'}}}};
   const input={id:'ctl00_PageBody_CartLineControl_L'+index+'_qty_'+i.pid,name:'ctl00$PageBody$CartLineControl_L'+index+'$qty_'+i.pid,value:String(i.quantity),closest:()=>null};
   const state={id:input.id+'_ClientState',name:input.id+'_ClientState',value:'{}'};controls.push(input,state);
   return {textContent:'Native cart line',getAttribute:k=>k==='data-wl-cart-unit'?i.unit:null,querySelectorAll:s=>s==='a[href]'?[link]:[],querySelector:s=>s.includes('input[id*="_qty_')?input:s.includes('data-title="Description"')?(options.rawCart?null:{textContent:i.code}):s.includes('_refQty_')?control('',options.badTarget?'ctl00$PageBody$CompleteCheckoutButton':'ctl00$PageBody$CartLineControl_L'+index+'$refQty_'+i.pid):s.includes('_del_')?control('','ctl00$PageBody$CartLineControl_L'+index+'$del_'+i.pid):null,_state:state};
  });const f=form('cart','',controls);
  return signed({querySelector:s=>s==='form'?f:s==='.mainContents,#MainLayoutRow,main'?{textContent:rows.length?'Shopping Cart':'Your cart is currently empty.'}:null,querySelectorAll:s=>s==='.shopping-cart-item'?rows:[],getElementById:id=>rows.map(r=>r._state).find(s=>s.id===id)||null});
 }
 function settings(){return {querySelector:s=>/SignOut/.test(s)&&model.user?{}:null,querySelectorAll:()=>model.user?[{textContent:"Change password for user '"+model.user+"'"}]:[],getElementById:()=>({value:model.branch})};}
 const win={location:{origin:'https://webtrack.woodsonlumber.com',pathname:'/Products.aspx'},document:{getElementById:()=>null},localStorage:local,sessionStorage:storage(),crypto,TextEncoder,AbortController,setTimeout,clearTimeout,DOMParser:class{parseFromString(key){return pages.get(key);}},navigator:{locks:{async request(name,opts,fn){model.lockNames=(model.lockNames||[]).concat(name);return fn(options.noLock?null:{});}}},async fetch(url,opts={}){
  model.requests.push({url,options:opts});if(options.pause)await options.pause(url,opts,model);
  if(/blocked-products\.json/.test(url))return {ok:!options.policyFail,async json(){return {blockedProductIds:options.blocked||[]};}};
  const u=new URL(url),pid=u.searchParams.get('pid')||'';let page;
  if(opts.method==='POST') {
   model.posts++;const body=new URLSearchParams(opts.body),target=body.get('__EVENTTARGET');
   const kind=u.pathname==='/ProductDetail.aspx'?'product':'cart';assert.equal(body.get('__VIEWSTATE'),model.tokens.get(kind+pid));
   assert.equal(opts.credentials,'same-origin');assert.match(opts.headers['Content-Type'],/application\/x-www-form-urlencoded/);
   if(/\$AddProductButton$/.test(target)){const n=Number(body.get('ctl00$PageBody$productDetail$ctl00$qty_'+pid));const state=JSON.parse(body.get('ctl00_PageBody_productDetail_ctl00_qty_'+pid+'_ClientState'));assert.equal(state.valueAsString,String(n));let line=model.items.find(i=>i.pid===pid);if(line)line.quantity+=n;else model.items.push({pid,quantity:n,unit:model.products?.[pid]?.unit || model.unit,code:model.products?.[pid]?.code || model.code});}
   else if(/\$refQty_\d+$/.test(target)){const p=target.match(/refQty_(\d+)/)[1],key=[...body.keys()].find(k=>k.endsWith('$qty_'+p));model.items.find(i=>i.pid===p).quantity=Number(body.get(key));const stateKey=[...body.keys()].find(k=>k.endsWith('_qty_'+p+'_ClientState'));assert.equal(JSON.parse(body.get(stateKey)).valueAsString,body.get(key));}
   else if(/\$del_\d+$/.test(target)){const p=target.match(/del_(\d+)/)[1];model.items=model.items.filter(i=>i.pid!==p);}
   else throw Error('Unexpected mutation target');
   if(options.changeOther)model.items.find(i=>i.pid==='9000').quantity++;
   if(options.timeoutAfterPost===true || options.timeoutAfterPost===model.posts)throw Error('Network interrupted after send');
  }
  if(u.pathname==='/ShoppingCart.aspx'){model.reads++;page=cartPage();}
  else if(u.pathname==='/ProductDetail.aspx')page=product(pid);
  else if(u.pathname==='/AccountSettings.aspx')page=settings();
  else if(u.pathname==='/AccountInfo_R.aspx')page=signed({querySelector:s=>s.includes('.panelAccountInfo')?{textContent:model.account}:null});
  else throw Error('Unexpected destination');
  const key='page-'+(++serial);pages.set(key,page);return {ok:true,url:options.redirect?'https://webtrack.woodsonlumber.com/SignIn.aspx':url,async text(){return key;}};
 }};
 return {model,win,api:api.createAdapter(win),cartPage,local};
}
test('parses explicit edit and checkout requests without interpreting product-use questions as cart edits',()=>{
 assert.equal(api.parseIntent('Change quantity of SKU 1441328 to 5').quantity,5);
 for(const ending of ['.','!','?',' ea.'])assert.equal(api.parseIntent('Change quantity of SKU 1441328 to 5'+ending).quantity,5,ending);
 assert.equal(api.parseIntent('Remove SKU 1441328 from my cart').action,'remove');
 assert.equal(api.parseIntent('Please submit the order').action,'guide');
 for(const s of ["Don't remove SKU 1441328",'How do I remove scratches from wood?','Change my store to Bryan','Never set the quantity to 3'])assert.equal(api.parseIntent(s),null,s);
 for(const s of ['Remove all items from my cart','Remove 2 of these items','Set item quantity to 0','Change qty to 1001','Change qty to 5.1234','Change qty to 5e3','Remove SKU A1 and SKU B2'])assert.equal(api.parseIntent(s).action,'manual',s);
});
test('resolves exact cart codes or native PID links and leaves ambiguous pronouns for explicit line choice',()=>{
 const items=[{pid:'3890',code:'1441328'},{pid:'12',code:'ABC-2'}];
 for(const s of ['Remove SKU 1441328','Change product SKU 1441328 to 5','Remove 1441328 from cart','Remove https://webtrack.woodsonlumber.com/ProductDetail.aspx?pid=3890 from cart'])assert.equal(api.resolveLine(items,{text:s})[0].pid,'3890',s);
 assert.equal(api.resolveLine(items,{text:'Remove it from my cart'}).length,0);assert.equal(api.resolveLine(items,{text:'Remove SKU 999'}).length,0);
});
test('quantity validation preserves requested values instead of silently clamping or rounding',()=>{
 assert.equal(api.quantity(1000,'ea'),1000);assert.equal(api.quantity(2.125,'lf'),2.125);
 for(const pair of [[1.5,'ea'],[1001,'ea'],[0,'box'],[-1,'ft'],[2,'unknown'],['2.1234','lf']])assert.equal(api.quantity(...pair),null);
});
test('unconfirmed or zero native selling price stops before any cart POST and gives a useful fallback',async()=>{
 for(const price of ['$0.00','Price unavailable']){
  const f=fixture({model:{price}});await assert.rejects(f.api.review('add','3890',2),/price_unavailable/);assert.equal(f.model.posts,0);
 }
 assert.match(api.errorText({code:'price_unavailable'}),/confirmed selling price/);
 assert.match(api.errorText({code:'price_unavailable'}),/Woodson staff/);
});
test('native five-column cart header is ignored while unreadable product-like rows still stop verification',()=>{
 const f=fixture(),page=f.cartPage(),original=page.querySelectorAll;
 const header={getAttribute:()=>null,querySelector:()=>null,querySelectorAll:s=>s==='h5'?['Product','Stock','Price','Quantity','Total'].map(textContent=>({textContent})):[]};
 page.querySelectorAll=s=>s==='.shopping-cart-item'?[header,...original(s)]:original(s);
 assert.equal(api.cart(page).items.length,1);
 header.querySelectorAll=s=>s==='h5'?[{textContent:'Product'}]:[];
 assert.throws(()=>api.cart(page),/unsupported_cart/);
});
test('raw native cart description supplies a human-readable line name without changing its exact code',()=>{
 const f=fixture({rawCart:true,model:{items:[{pid:'3890',code:'1441328',name:'Omaha Grill Brush, 18 inch Hardwood Handle',quantity:2,unit:'ea'}]}});
 const line=api.cart(f.cartPage()).items[0];assert.equal(line.name,'Omaha Grill Brush, 18 inch Hardwood Handle');assert.equal(line.code,'1441328');
});
test('customer confirmation adds once with current native form state and preserves the entire existing basket',async()=>{
 const f=fixture();const plan=await f.api.review('add','3890',2);assert.equal(f.model.posts,0);assert.equal(plan.product.price,769);
 assert.equal((await f.api.confirm(plan.id)).confirmed,true);assert.equal(f.model.posts,1);
 assert.deepEqual(f.model.items,[{pid:'9000',code:'UNCHANGED',quantity:4,unit:'ea'},{pid:'3890',quantity:2,unit:'ea',code:'1441328'}]);
 assert.ok(f.model.lockNames.some(s=>/^wl_buy_now_pilot_v1:lock:[a-f0-9]{64}$/.test(s)));
});
test('guest cart confirmation uses native guest session and exact cumulative quantities',async()=>{
 const f=fixture({guest:true,model:{items:[{pid:'3890',code:'1441328',quantity:2,unit:'ea'}]}});
 const p=await f.api.review('add','3890',3);assert.equal(p.oldQuantity,2);await f.api.confirm(p.id);assert.equal(f.model.items[0].quantity,5);
 assert.ok(f.model.lockNames.includes('wl_buy_now_pilot_v1:lock:guest'));
});
test('quantity update and removal post only the native target line, preserving another product',async()=>{
 const f=fixture({model:{items:[{pid:'9000',code:'UNCHANGED',quantity:4,unit:'ea'},{pid:'3890',code:'1441328',quantity:2,unit:'ea'}]}});
 let p=await f.api.review('set_quantity','3890',5);await f.api.confirm(p.id);assert.equal(f.model.items[1].quantity,5);assert.equal(f.model.items[0].quantity,4);
 p=await f.api.review('remove','3890',0);await f.api.confirm(p.id);assert.deepEqual(f.model.items,[{pid:'9000',code:'UNCHANGED',quantity:4,unit:'ea'}]);assert.equal(f.model.posts,2);
});
test('changed account, branch, basket, native price or unit stops before any POST',async()=>{
 for(const [field,value] of [['user','another-test-login'],['account','Another test customer'],['branch','5'],['price','$8.00'],['unit','box']]){
  const f=fixture(),p=await f.api.review('add','3890',1);f.model[field]=value;await assert.rejects(f.api.confirm(p.id));assert.equal(f.model.posts,0,field);
 }
 const f=fixture(),p=await f.api.review('add','3890',1);f.model.items[0].quantity++;await assert.rejects(f.api.confirm(p.id),/cart_changed/);assert.equal(f.model.posts,0);
});
test('uncertain response reconciles exact expected basket without resending the mutation',async()=>{
 const f=fixture({timeoutAfterPost:true}),p=await f.api.review('add','3890',2);await assert.rejects(f.api.confirm(p.id));assert.ok(f.local.getItem('wl_customer_cart_pending_v1'));
 assert.equal((await f.api.confirm(p.id)).confirmed,true);assert.equal(f.model.posts,1);assert.equal(f.local.getItem('wl_customer_cart_pending_v1'),null);
});
test('unexpected change to any other line keeps the uncertainty barrier and prevents a second mutation',async()=>{
 const f=fixture({changeOther:true}),p=await f.api.review('add','3890',2);await assert.rejects(f.api.confirm(p.id),/previous_change_unconfirmed/);
 await assert.rejects(f.api.confirm(p.id),/previous_change_unconfirmed/);assert.equal(f.model.posts,1);assert.ok(f.local.getItem('wl_customer_cart_pending_v1'));
});
test('blocked purchase policy, missing browser lock, redirects and storage failure cannot silently fall through',async()=>{
 for(const options of [{blocked:['3890']},{policyFail:true},{redirect:true}]){const f=fixture(options);await assert.rejects(f.api.review('add','3890',1));assert.equal(f.model.posts,0);}
 const f=fixture({noLock:true}),p=await f.api.review('add','3890',1);await assert.rejects(f.api.confirm(p.id),/another_cart_change/);assert.equal(f.model.posts,0);
 const broken=storage();broken.setItem=()=>{throw Error('blocked');};const b=fixture({storage:broken}),q=await b.api.review('add','3890',1);await assert.rejects(b.api.confirm(q.id),/storage_unavailable/);assert.equal(b.model.posts,0);
});
test('a hostile cart target cannot become an order submission and no public request receives cart or account data',async()=>{
 const f=fixture({badTarget:true,model:{items:[{pid:'3890',code:'1441328',quantity:2,unit:'ea'}]}}),p=await f.api.review('set_quantity','3890',3);
 await assert.rejects(f.api.confirm(p.id),/native_action_invalid/);assert.equal(f.model.posts,0);
 for(const request of f.model.requests.filter(r=>!r.url.startsWith('https://webtrack.woodsonlumber.com/'))){assert.match(request.url,/blocked-products\.json$/);assert.equal(request.options.body,undefined);assert.equal(request.options.credentials,'omit');}
});
test('checkout detection reads only native control presence and cannot change payment or final-order fields',()=>{
 for(const [id,want] of [['ctl00_PageBody_SaleTypeSelector_rbCollectLater','details'],['ctl00_PageBody_btnContinue_DeliveryAndPromotionCodesView','shipping'],['ctl00_PageBody_btnContinue_CardOnFileView','payment'],['ctl00_PageBody_CompleteCheckoutButton','review']])assert.equal(api.stage({getElementById:key=>key===id?{}:null}),want);
 const f=fixture();f.win.location.pathname='/ShoppingCart.aspx';f.win.document={getElementById:()=>({})};return assert.rejects(f.api.review('add','3890',1),/checkout_active/);
});
test('public boot refuses frames, other origins and account-only pages',()=>{
 for(const mode of ['frame','origin','account']){const win={location:{origin:mode==='origin'?'https://example.invalid':'https://webtrack.woodsonlumber.com',pathname:mode==='account'?'/AccountInfo_R.aspx':'/ShoppingCart.aspx'}};win.top=mode==='frame'?{}:win;assert.equal(api.boot(win),null);}
});
test('manual uncertainty recovery requires a fresh explicit review and never resends the old request',async()=>{
 const f=fixture({changeOther:true}),p=await f.api.review('add','3890',2);await assert.rejects(f.api.confirm(p.id));
 const recovery=await f.api.reviewRecovery();assert.equal(recovery.items.find(i=>i.code==='1441328').quantity,2);
 await f.api.acknowledgeRecovery(recovery.id);assert.equal(f.local.getItem('wl_customer_cart_pending_v1'),null);assert.equal(f.model.posts,1);
 await assert.rejects(f.api.confirm(p.id),/review_expired/);assert.equal(f.model.posts,1);
});
test('manual acknowledgment cannot clear an uncertainty record after the basket changes again',async()=>{
 const f=fixture({changeOther:true}),p=await f.api.review('add','3890',1);await assert.rejects(f.api.confirm(p.id));const recovery=await f.api.reviewRecovery();
 f.model.items[0].quantity++;await assert.rejects(f.api.acknowledgeRecovery(recovery.id),/cart_changed/);assert.ok(f.local.getItem('wl_customer_cart_pending_v1'));assert.equal(f.model.posts,1);
});
test('expired reviews, configured cuts, pallet baskets and concurrent clicks cannot mutate',async()=>{
 const f=fixture(),p=await f.api.review('add','3890',1),now=Date.now;try{Date.now=()=>now()+120001;await assert.rejects(f.api.confirm(p.id),/review_expired/);}finally{Date.now=now;}assert.equal(f.model.posts,0);
 const cuts=fixture();cuts.win.sessionStorage.setItem('wl_cut_to_ship_v1',JSON.stringify({x:{productId:'3890'}}));await assert.rejects(cuts.api.review('add','3890',1),/product_needs_native_page/);
 const pallet=fixture({model:{items:[{pid:'23297',code:'EPALLETS',quantity:1,unit:'ea'}]}});await assert.rejects(pallet.api.review('add','3890',1),/unsupported_cart/);
 const c=fixture(),q=await c.api.review('add','3890',1),first=c.api.confirm(q.id);await assert.rejects(c.api.confirm(q.id),/helper_busy/);await first;assert.equal(c.model.posts,1);
});
test('chat integration opens native review once for an explicit code and cancels on a negated request',async()=>{
 const chat=require('../wl-cart-chat');const values=storage(),reviews=[];let open=false,publicCalls=0;
 const helper={handleMessage:s=>api.parseIntent(s)!==null,isOpen:()=>open,close(){open=false;},async reviewAdd(product,n,code){reviews.push({product,n,code});open=true;return true;}};
 const doc={title:'Products',getElementById:()=>null,querySelector:()=>null,body:null};
 const win={location:{origin:'https://webtrack.woodsonlumber.com',pathname:'/Products.aspx',href:'https://webtrack.woodsonlumber.com/Products.aspx'},sessionStorage:values,WLCustomerCartHelper:{client:helper},Tawk_API:{},setTimeout,clearTimeout,async fetch(url,opts){publicCalls++;assert.equal(JSON.parse(opts.body).query,'1441328');return {ok:true,json:async()=>({results:[{productCode:'1441328',productUrl:'https://webtrack.woodsonlumber.com/ProductDetail.aspx?pid=3890'}]})};}};win.top=win;
 chat.init(win,doc);await win.Tawk_API.onChatMessageVisitor('Add 2 of product 1441328 to my cart');assert.equal(publicCalls,1);assert.equal(reviews.length,1);assert.equal(reviews[0].n,2);assert.equal(reviews[0].code,'1441328');
 await win.Tawk_API.onChatMessageAgent('Product https://webtrack.woodsonlumber.com/ProductDetail.aspx?pid=3890');assert.equal(reviews.length,1);
 await win.Tawk_API.onChatMessageVisitor("Don't add it");assert.equal(open,false);
 for(const s of ['Add -2 items','Add 1001 items','Add 1/2 items','Add 1e3 items'])assert.equal(chat.extractQuantity(s),0,s);
 assert.equal(chat.extractQuantity('Add 2.125 items'),2.125);
});
test('missing helper never falls through to the old automatic cart POST',async()=>{
 const chat=require('../wl-cart-chat');let requests=0;const win={location:{origin:'https://webtrack.woodsonlumber.com',pathname:'/Products.aspx'},__WLCustomerCartLoading:Promise.resolve(null),fetch:async()=>{requests++;throw Error('unexpected');}};
 assert.equal(await chat.performProductAction(win,{body:null},{action:'add_to_cart',quantity:1},{pid:'3890',url:'https://webtrack.woodsonlumber.com/ProductDetail.aspx?pid=3890'}),false);assert.equal(requests,0);
});
test('ordinary header and cached entry names share one canonical runtime without duplicate loads',()=>{
 const fs=require('node:fs'),vm=require('node:vm'),source=fs.readFileSync(require.resolve('../headermodern.js'),'utf8');
 const block=source.slice(source.indexOf('  function loadTawkCommerceAssist()'),source.indexOf('  function loadAddressManager()'));
 const url=source.match(/var TAWK_COMMERCE_ASSIST_URL = "([^"]+)"/)[1];
 for(const search of ['', '?wlCartHelper=1','?wlCartHelper=0']){const scripts=[],win={location:{search}},doc={querySelector:()=>null,createElement:()=>({setAttribute(){}}),head:{appendChild:s=>scripts.push(s)}};
  const context=vm.createContext({window:win,document:doc,TAWK_COMMERCE_ASSIST_URL:url});vm.runInContext(block,context);context.loadTawkCommerceAssist();
  assert.equal(scripts.length,1);assert.match(scripts[0].src,/wl-cart-chat\.js\?v=20261215-cart-helper-13$/);
 }
 const scripts=[],win={},doc={querySelector:()=>scripts.length>0,createElement:()=>({setAttribute(){}}),head:{appendChild:s=>scripts.push(s)}};
 const context=vm.createContext({window:win,document:doc});
 for(const file of ['wl-chat.js','tawk-commerce-assist.js'])vm.runInContext(fs.readFileSync(require.resolve('../'+file),'utf8'),context);
 assert.equal(scripts.length,1);assert.equal(scripts[0].src,url);
 assert.equal(require('../wl-chat'),require('../wl-cart-chat'));assert.equal(require('../tawk-commerce-assist'),require('../wl-cart-chat'));
});
module.exports={fixture};

test('caulk selection preserves the trailing I need 5 quantity instead of silently defaulting to one',async()=>{
 const chat=require('../wl-cart-chat'),message='can you add the second one to my cart? I need 5';
 for(const value of [message,'Can you add that? I need five','Add the 10.1oz caulk. I need 5 tubes','Add 2 of these. Actually I need 5'])assert.equal(chat.extractQuantity(value),5,value);
 for(const value of ['Add it. I need 0','Add it. I need -5','Add it. I need 1001','Add it. I need 1e3','Add it. I need 1/2'])assert.equal(chat.extractQuantity(value),0,value);
 assert.equal(chat.canUseRememberedProduct(message),false);assert.equal(chat.canUseRememberedProduct('Can you add it? I need 5'),true);
 const reviews=[],helper={handleMessage:()=>false,isOpen:()=>false,async reviewAdd(p,n){reviews.push({p,n});return true;}};
 const win={location:{origin:'https://webtrack.woodsonlumber.com',pathname:'/Products.aspx',href:'https://webtrack.woodsonlumber.com/Products.aspx'},sessionStorage:storage(),localStorage:storage(),WLCustomerCartHelper:{client:helper},Tawk_API:{},setTimeout,clearTimeout};win.top=win;
 chat.init(win,{title:'Products',body:null,querySelector:()=>null,getElementById:()=>null});
 await win.Tawk_API.onChatMessageAgent('First https://webtrack.woodsonlumber.com/ProductDetail.aspx?pid=205457 Second https://webtrack.woodsonlumber.com/ProductDetail.aspx?pid=18037 Third https://webtrack.woodsonlumber.com/ProductDetail.aspx?pid=147856');
 await win.Tawk_API.onChatMessageVisitor(message);assert.equal(reviews.length,0);
 await win.Tawk_API.onChatMessageAgent('DAP Silicone White 6875504 https://webtrack.woodsonlumber.com/ProductDetail.aspx?pid=18037');
 assert.equal(reviews.length,1);assert.equal(reviews[0].p.pid,'18037');assert.equal(reviews[0].n,5);
});

test('M18 confirmation wording survives product-page navigation and does not wait for a linkless agent reply',async()=>{
 const chat=require('../wl-cart-chat'),shared=storage(),first={sessionStorage:storage(),localStorage:shared};
 const drill={pid:'221283',url:'https://webtrack.woodsonlumber.com/ProductDetail.aspx?pid=221283'};chat.rememberProduct(first,drill);
 const reviews=[],helper={handleMessage:()=>false,isOpen:()=>false,async reviewAdd(p,n){reviews.push({p,n});return true;}};
 const win={location:{origin:'https://webtrack.woodsonlumber.com',pathname:'/ProductDetail.aspx',href:drill.url},sessionStorage:storage(),localStorage:shared,WLCustomerCartHelper:{client:helper},Tawk_API:{},setTimeout,clearTimeout};win.top=win;
 const doc={title:'Products',body:null,querySelector:()=>null,getElementById:()=>null};chat.init(win,doc);
 await win.Tawk_API.onChatMessageVisitor('Yep that’s the one can you add it to my cart');
 assert.equal(reviews.length,1);assert.equal(reviews[0].p.pid,'221283');assert.equal(reviews[0].n,1);
 await win.Tawk_API.onChatMessageAgent('Review the item, quantity and price in the cart helper, then choose Confirm add.');assert.equal(reviews.length,1);
 for(const message of ["Yep that's the one can you add it to my cart",'Yes, please add it to my cart','Okay, can you add that to my cart?'])assert.equal(chat.canUseRememberedProduct(message),true,message);
 for(const message of ['Yep add the red drill to my cart','Yes add Milwaukee 2904-22 to cart'])assert.equal(chat.canUseRememberedProduct(message),false,message);
});
test('cross-tab recommendation fallback never selects a different page, listing, ambiguous result or expired recommendation',async()=>{
 const chat=require('../wl-cart-chat'),shared=storage(),first={sessionStorage:storage(),localStorage:shared};chat.rememberProduct(first,{pid:'221283',url:'https://webtrack.woodsonlumber.com/ProductDetail.aspx?pid=221283'});
 for(const href of ['https://webtrack.woodsonlumber.com/Products.aspx','https://webtrack.woodsonlumber.com/ProductDetail.aspx?pid=3890'])assert.equal(chat.readFreshProduct({location:{href},sessionStorage:storage(),localStorage:shared}),null);
 const second={location:{href:'https://webtrack.woodsonlumber.com/ProductDetail.aspx?pid=221283'},sessionStorage:storage(),localStorage:shared};
 const original=Date.now;try{Date.now=()=>original()+900001;assert.equal(chat.readFreshProduct(second),null);}finally{Date.now=original;}
 const win={...second,location:{...second.location,origin:'https://webtrack.woodsonlumber.com',pathname:'/ProductDetail.aspx'},WLCustomerCartHelper:{client:{handleMessage:()=>false,isOpen:()=>false}},Tawk_API:{},setTimeout,clearTimeout};win.top=win;
 chat.init(win,{title:'Product',body:null,querySelector:()=>null,getElementById:()=>null});
 await win.Tawk_API.onChatMessageAgent('Two options https://webtrack.woodsonlumber.com/ProductDetail.aspx?pid=221283 https://webtrack.woodsonlumber.com/ProductDetail.aspx?pid=3890');assert.equal(chat.readFreshProduct(win),null);
});
test('a linked agent reply cannot cover a collapsed pending review with a product-preview card',async()=>{
 const chat=require('../wl-cart-chat');let publicCalls=0,previewRemoved=false;
 const win={location:{origin:'https://webtrack.woodsonlumber.com',pathname:'/ProductDetail.aspx',href:'https://webtrack.woodsonlumber.com/ProductDetail.aspx?pid=221283'},sessionStorage:storage(),WLCustomerCartHelper:{client:{isOpen:()=>false,hasPendingReview:()=>true}},Tawk_API:{},setTimeout,clearTimeout,async fetch(){publicCalls++;throw Error('unexpected preview lookup');}};win.top=win;
 const doc={title:'Product',body:null,querySelector:()=>null,getElementById:id=>id==='wl-tawk-product-preview'?{parentNode:{removeChild(){previewRemoved=true;}}}:null};
 chat.init(win,doc);await win.Tawk_API.onChatMessageAgent('Review and confirm. https://webtrack.woodsonlumber.com/ProductDetail.aspx?pid=221283');
 assert.equal(publicCalls,0);assert.equal(previewRemoved,true);
});
test('a product preview already loading cannot appear over a later pending cart review',async()=>{
 const chat=require('../wl-cart-chat');let pending=false,settle,appended=false;
 const win={location:{origin:'https://webtrack.woodsonlumber.com',pathname:'/Products.aspx',href:'https://webtrack.woodsonlumber.com/Products.aspx'},sessionStorage:storage(),WLCustomerCartHelper:{client:{isOpen:()=>false,hasPendingReview:()=>pending}},Tawk_API:{},setTimeout,clearTimeout,fetch:()=>new Promise(resolve=>{settle=resolve;})};win.top=win;
 const doc={title:'Products',body:{appendChild(){appended=true;}},querySelector:()=>null,getElementById:()=>null,createElement:()=>({style:{},setAttribute(){},appendChild(){},addEventListener(){}})};
 chat.init(win,doc);await win.Tawk_API.onChatMessageAgent('Drill https://webtrack.woodsonlumber.com/ProductDetail.aspx?pid=221283');assert.equal(typeof settle,'function');
 pending=true;settle({ok:true,json:async()=>({results:[{productUrl:'https://webtrack.woodsonlumber.com/ProductDetail.aspx?pid=221283',title:'Drill',productCode:'2904-22',price:'$329.99',imageUrl:'https://images-woodsonlumber.sirv.com/test.jpg'}]})});
 await new Promise(resolve=>setImmediate(resolve));assert.equal(appended,false);
});
test('phone chat keeps the product recommendation context without an overlaying preview card or lookup',async()=>{
 const chat=require('../wl-cart-chat');let fetches=0;
 const win={location:{origin:'https://webtrack.woodsonlumber.com',pathname:'/Products.aspx',href:'https://webtrack.woodsonlumber.com/Products.aspx'},sessionStorage:storage(),localStorage:storage(),matchMedia:()=>({matches:true}),WLCustomerCartHelper:{client:{isOpen:()=>false}},Tawk_API:{},setTimeout,clearTimeout,async fetch(){fetches++;throw Error('unexpected');}};win.top=win;
 chat.init(win,{title:'Products',body:null,querySelector:()=>null,getElementById:()=>null});await win.Tawk_API.onChatMessageAgent('Drill https://webtrack.woodsonlumber.com/ProductDetail.aspx?pid=221283');
 assert.equal(fetches,0);assert.equal(chat.readFreshProduct(win).pid,'221283');
});
function reviewSurface() {
 class Node {constructor(tag){this.tagName=tag;this.children=[];this.dataset={};this.attributes={};this.listeners={};this.textContent='';}appendChild(n){n.parentElement=this;this.children.push(n);return n;}remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(n=>n!==this);}setAttribute(k,v){this.attributes[k]=v;}addEventListener(k,v){this.listeners[k]=v;}focus(){}async click(){return this.listeners.click?.({});}}
 const doc={body:new Node('body'),head:new Node('head'),createElement:tag=>new Node(tag)};
 function all(node){return [node,...node.children.flatMap(all)];}doc.getElementById=id=>[...all(doc.body),...all(doc.head)].find(n=>n.id===id)||null;
 const calls={reviews:[],posts:0,price:769,maximizedHooks:0,publicReads:0,quoteReads:0};let chatOpened=false;
 const win={document:doc,location:{pathname:'/Products.aspx'},sessionStorage:storage(),AbortController,setTimeout,clearTimeout,async fetch(url,opts){calls.publicReads++;const pid=JSON.parse(opts.body).query;return {ok:true,json:async()=>({results:[{productUrl:'https://webtrack.woodsonlumber.com/ProductDetail.aspx?pid='+pid,productCode:'1441328',title:'Native test item',imageUrl:'https://images-woodsonlumber.sirv.com/test.jpg',description:'Verified hardwood handle',features:['Steel bristles'],specifications:[{name:'Handle material',value:'Wood'}],price:'$99.99',cost:88.88}]})};},Tawk_API:{isChatMaximized:()=>chatOpened,onChatMaximized(){calls.maximizedHooks++;},minimize(){chatOpened=false;this.onChatMinimized?.();},maximize(){chatOpened=true;this.onChatMaximized?.();}}};
 const adapter={async addQuoted(id,amount){if(calls.waitDirect)await calls.waitDirect;calls.posts++;calls.directAdds=(calls.directAdds||[]).concat({id,amount});return {confirmed:true};},async quoteProducts(refs){calls.quoteReads++;if(calls.waitQuote)await calls.waitQuote();if(calls.quoteError)throw Error('native_unavailable');return refs.map(r=>({pid:r.pid,quoteId:'quoted-'+r.pid,product:{pid:r.pid,code:'1441328',name:'Native test item',price:calls.price,unit:'ea',priceLabel:'Your signed-in website price'}}));},async review(action,pid,quantity){calls.reviews.push({action,pid,quantity});return {id:'review'+calls.reviews.length,product:{pid,code:'1441328',name:'Native test item',price:calls.price,unit:'ea'},quantity,oldQuantity:0};},async confirm(){calls.posts++;return {confirmed:true};},async inspect(){return [];}};
 const client=api.createClient(win,doc,adapter);return {client,win,doc,calls,button:label=>all(doc.body).find(n=>n.tagName==='button'&&n.textContent===label),texts:()=>all(doc.body).map(n=>n.textContent).join(' ')};
}
test('Back to chat preserves a reopenable request, refreshes its native price and never submits until a new confirmation',async()=>{
 const f=reviewSurface();await f.client.reviewAdd({pid:'3890'},2,'1441328');const oldConfirm=f.button('Confirm add');assert.equal(f.calls.posts,0);
 await f.button('Back to chat').click();assert.equal(f.client.isOpen(),false);assert.equal(f.button('Review cart change').hidden,true);f.win.Tawk_API.minimize();assert.equal(f.button('Review cart change').hidden,false);
 f.calls.price=800;await f.button('Review cart change').click();assert.equal(f.calls.reviews.length,2);assert.match(f.texts(),/\$8.00/);assert.equal(f.calls.posts,0);
 await oldConfirm.click();assert.equal(f.calls.posts,0);await f.button('Confirm add').click();assert.equal(f.calls.posts,1);
 await f.button('Back to chat').click();assert.ok(f.button('Cart review'));await f.client.resume();assert.equal(f.calls.reviews.length,2);assert.equal(f.calls.posts,1);
});
test('Where is that and the in-chat Open cart review action reopen read-only review; Cancel discards it',async()=>{
 const f=reviewSurface();await f.client.reviewAdd({pid:'3890'},1,'1441328');await f.button('Back to chat').click();
 assert.equal(f.client.handleMessage('Where is that'),true);await new Promise(resolve=>setImmediate(resolve));assert.equal(f.calls.reviews.length,2);assert.equal(f.calls.posts,0);
 await f.button('Back to chat').click();assert.equal(f.client.handleMessage('Open cart review'),true);await new Promise(resolve=>setImmediate(resolve));assert.equal(f.calls.reviews.length,3);assert.equal(f.calls.posts,0);
 await f.button('Cancel').click();await f.client.resume();assert.equal(f.calls.reviews.length,3);assert.equal(f.calls.posts,0);assert.match(f.texts(),/Your cart is empty/);
});
test('the page review control stays out of the chat composer and existing chat hooks still run',()=>{
 const f=reviewSurface(),launcher=f.button('Cart review');assert.equal(launcher.hidden,false);
 f.win.Tawk_API.maximize();assert.equal(launcher.hidden,true);assert.equal(f.calls.maximizedHooks,1);
 f.win.Tawk_API.minimize();assert.equal(launcher.hidden,false);
});

test('pasted list separates quantities from product dimensions and preserves missing or invalid amounts for review',()=>{
 const parsed=api.parseList('Can you add these to my cart?\n5 x SKU 6875504\n1 x 9 inch caulk gun\n2x4x8 lumber qty 12\nSKU 1441328 x 2');
 assert.equal(parsed.rows.length,4);assert.deepEqual(parsed.rows.map(r=>r.quantity),['5','1','12','2']);assert.equal(parsed.rows[0].code,'6875504');assert.equal(parsed.rows[2].query,'2x4x8 lumber');
 assert.equal(api.parseList('Can you add these to cart?\n10.1oz caulk\n2 inch screws').rows[1].quantity,'');
 assert.equal(api.parseList('Can you add these to cart?\nSKU 6875504\n-5 x caulk').rows[0].quantity,'');
 assert.equal(api.parseList('Can you add these to cart?\nSKU 6875504\n-5 x caulk').rows[1].quantity,'-5');
 assert.equal(api.parseList('Do not add these to cart\n5 x caulk\n1 x gun'),null);
 assert.ok(api.parseList(Array.from({length:11},(_,i)=>'1 x SKU '+i).join('\n'),true).error);
 assert.equal(api.parseList('5 x silicone\n1 x gun').rows.length,2);
 assert.equal(api.parseList('A general question\nabout products'),null);
});
test('batch review uses native signed-in prices, reads only, then one confirmation adds ten distinct items and preserves the basket',async()=>{
 const products=Object.fromEntries(Array.from({length:10},(_,i)=>[String(100+i),{code:'TEST'+i,price:'$'+(i+1)+'.25'}]));
 const f=fixture({model:{products}}),refs=Object.keys(products).map(pid=>({pid,code:products[pid].code,quantity:2}));
 const plan=await f.api.reviewBatch(refs);assert.equal(f.model.posts,0);assert.equal(plan.entries.length,10);assert.equal(plan.entries[0].product.price,125);assert.match(plan.entries[0].product.priceLabel,/signed-in/);
 const progress=[],result=await f.api.confirmBatch(plan.id,p=>progress.push(p));assert.equal(result.confirmed,true);assert.equal(f.model.posts,10);assert.equal(f.model.items.length,11);assert.equal(f.model.items[0].quantity,4);
 assert.equal(progress.filter(p=>p.phase==='adding').length,10);assert.ok(f.model.items.slice(1).every(i=>i.quantity===2));
 await assert.rejects(f.api.confirmBatch(plan.id),/review_expired/);assert.equal(f.model.posts,10);
});
test('batch preflights every approved price before the first POST and never replaces a zero price with a catalog price',async()=>{
 for(const next of ['$9.00','$0.00']){
  const products={'100':{code:'FIRST',price:'$2.00'},'101':{code:'SECOND',price:'$3.00'}};const f=fixture({model:{products}});
  const plan=await f.api.reviewBatch([{pid:'100',quantity:1},{pid:'101',quantity:5}]);products['101'].price=next;
  await assert.rejects(f.api.confirmBatch(plan.id),/price_changed|price_unavailable/);assert.equal(f.model.posts,0);
 }
});
test('a partly applied batch stops on uncertainty and cannot replay confirmed lines or continue past the unconfirmed send',async()=>{
 const f=fixture({timeoutAfterPost:2,model:{products:{'100':{code:'FIRST'},'101':{code:'SECOND'},'102':{code:'THIRD'}}}});
 const plan=await f.api.reviewBatch(['100','101','102'].map(pid=>({pid,quantity:1})));
 let failure;try{await f.api.confirmBatch(plan.id);}catch(e){failure=e;}assert.equal(failure.confirmedItems.length,1);assert.equal(f.model.posts,2);assert.ok(f.local.getItem('wl_customer_cart_pending_v1'));assert.equal(f.model.items.some(i=>i.pid==='102'),false);
 await assert.rejects(f.api.confirmBatch(plan.id),/review_expired/);assert.equal(f.model.posts,2);
});
test('batch refuses stale baskets, changed account or store, duplicate targets and invalid selling quantities without POST',async()=>{
 for(const change of [f=>f.model.items[0].quantity++,f=>f.model.user='other-test-user',f=>f.model.branch='4']){
  const f=fixture(),plan=await f.api.reviewBatch([{pid:'3890',quantity:2}]);change(f);await assert.rejects(f.api.confirmBatch(plan.id),/cart_changed|session_changed/);assert.equal(f.model.posts,0);
 }
 const f=fixture();await assert.rejects(f.api.reviewBatch([{pid:'3890',quantity:1},{pid:'3890',quantity:2}]),/list_invalid/);
 for(const n of [0,-2,1001,1.2])await assert.rejects(f.api.reviewBatch([{pid:'3890',quantity:n}]),/quantity_invalid/);assert.equal(f.model.posts,0);
});
test('read-only visual product quotes use the website price and do not emit account or basket data to an external service',async()=>{
 const f=fixture({model:{price:'$6.43'}}),rows=await f.api.quoteProducts([{pid:'3890',code:'1441328'}]);assert.equal(rows[0].product.price,643);assert.match(rows[0].product.priceLabel,/signed-in/);assert.equal(f.model.posts,0);
 assert.ok(f.model.requests.every(r=>new URL(r.url).hostname==='webtrack.woodsonlumber.com' || /blocked-products.json$/.test(r.url)));
 const guest=fixture({guest:true});const result=await guest.api.quoteProducts([{pid:'3890'}]);assert.equal(result[0].product.priceLabel,'Website price');
});

test('informational visual card shows the native price, photo and published facts without an add or cart POST',async()=>{
 const f=reviewSurface();f.client.rememberProducts([{pid:'3890'}]);await f.client.showProducts({automatic:true});
 assert.match(f.texts(),/Verified hardwood handle/);assert.match(f.texts(),/Steel bristles/);assert.match(f.texts(),/Specifications for SKU 1441328/);assert.match(f.texts(),/Handle material/);assert.match(f.texts(),/\$7.69/);assert.doesNotMatch(f.texts(),/99\.99|88\.88/);assert.equal(f.calls.reviews.length,0);assert.equal(f.calls.posts,0);assert.ok(f.button('Back to chat'));
 await f.button('Add to cart').click();assert.equal(f.calls.reviews.length,0);assert.equal(f.calls.posts,1);assert.equal(f.button('Confirm add'),undefined);assert.match(f.texts(),/Added 1 ea/);
});
test('generic picture and price follow-ups use fresh remembered public products and never select a new named product',async()=>{
 for(const s of ['Yes that’s it can you show me a picture','How much are they','Yep that’s it how much are they?','Can you show me a picture?','What is my price?'])assert.equal(api.browseFollowup(s),true,s);
 for(const s of ['Show me a Milwaukee drill picture','How much is SKU 1234567','What is your unit cost?','Add 10 of them','Show my invoice'])assert.equal(api.browseFollowup(s),false,s);
 const f=reviewSurface();f.client.rememberProducts([{pid:'3890'}]);await f.client.showProducts();await f.button('Back to chat').click();const reads=f.calls.publicReads;
 assert.equal(f.client.handleMessage('How much are they'),true);await new Promise(r=>setImmediate(r));assert.equal(f.calls.publicReads,reads);assert.equal(f.calls.posts,0);assert.equal(f.calls.quoteReads,2);
 await f.button('Back to chat').click();const now=Date.now;try{Date.now=()=>now()+900001;assert.equal(f.client.handleMessage('How much are they'),false);}finally{Date.now=now;}
});
test('returning to chat cancels a late visual render and an automatic product reply never replaces pending cart review',async()=>{
 const f=reviewSurface();f.client.rememberProducts([{pid:'3890'}]);let finish;f.calls.waitQuote=()=>new Promise(r=>{finish=r;});const loading=f.client.showProducts({automatic:true});await new Promise(r=>setImmediate(r));await f.button('Back to chat').click();finish();await loading;assert.equal(f.client.isOpen(),false);assert.equal(f.calls.posts,0);
 f.calls.waitQuote=null;await f.client.reviewAdd({pid:'3890'},5,'1441328');assert.equal(await f.client.showProducts({automatic:true}),false);assert.ok(f.button('Confirm add'));assert.equal(f.calls.reviews[0].quantity,5);assert.equal(f.calls.posts,0);
});
test('unavailable native price still shows public product information without inventing a price or enabling add',async()=>{
 const f=reviewSurface();f.calls.quoteError=true;f.client.rememberProducts([{pid:'3890'}]);await f.client.showProducts();assert.match(f.texts(),/Verified hardwood handle/);assert.match(f.texts(),/website price could not be verified/);assert.doesNotMatch(f.texts(),/99\.99|88\.88/);assert.equal(f.button('Add to cart'),undefined);assert.equal(f.calls.posts,0);
});
test('grounded agent product answers open automatic visual review once and preserve displayed choice order',async()=>{
 const chat=require('../wl-cart-chat'),views=[],remembered=[];let open=false;
 const helper={handleMessage:()=>false,isOpen:()=>open,hasPendingReview:()=>false,rememberProducts:p=>remembered.push(p),async showProducts(options){views.push(options);open=true;}};
 const win={location:{origin:'https://webtrack.woodsonlumber.com',pathname:'/Products.aspx',href:'https://webtrack.woodsonlumber.com/Products.aspx'},sessionStorage:storage(),localStorage:storage(),WLCustomerCartHelper:{client:helper},Tawk_API:{},setTimeout,clearTimeout};win.top=win;
 chat.init(win,{title:'Products',body:null,querySelector:()=>null,getElementById:()=>null});await win.Tawk_API.onChatMessageVisitor('Find a treated post');const reply='Choices https://webtrack.woodsonlumber.com/ProductDetail.aspx?pid=11285 https://webtrack.woodsonlumber.com/ProductDetail.aspx?pid=6718';await win.Tawk_API.onChatMessageAgent(reply);assert.equal(views.length,1);assert.equal(views[0].automatic,true);assert.deepEqual(remembered[0].map(p=>p.pid),['11285','6718']);
 open=false;await win.Tawk_API.onChatMessageAgent(reply);assert.equal(views.length,1);await win.Tawk_API.onChatMessageVisitor('A new product please');assert.equal(views[0].isCurrent(),false);
});


test('a locally handled message cannot be reopened by its delayed agent reply after Back to chat',async()=>{
 const chat=require('../wl-cart-chat');
 let open=false,views=0,localViews=0;
 const helper={handleMessage:s=>{if(s==='How much are they?'){open=true;localViews++;return true;}return false;},isOpen:()=>open,hasPendingReview:()=>false,rememberProducts(){},async showProducts(){views++;open=true;}};
 const win={location:{origin:'https://webtrack.woodsonlumber.com',pathname:'/Products.aspx'},sessionStorage:storage(),localStorage:storage(),WLCustomerCartHelper:{client:helper},Tawk_API:{}};win.top=win;
 chat.init(win,{title:'Products',body:null,querySelector:()=>null,getElementById:()=>null});
 const reply='Product https://webtrack.woodsonlumber.com/ProductDetail.aspx?pid=6718';
 await win.Tawk_API.onChatMessageVisitor('Find treated lumber');await win.Tawk_API.onChatMessageAgent(reply);assert.equal(views,1);
 open=false;await win.Tawk_API.onChatMessageVisitor('How much are they?');assert.equal(localViews,1);open=false;
 await win.Tawk_API.onChatMessageAgent(reply);assert.equal(views,1);assert.equal(open,false);
 await win.Tawk_API.onChatMessageVisitor('Find an M18 drill');await win.Tawk_API.onChatMessageAgent('https://webtrack.woodsonlumber.com/ProductDetail.aspx?pid=221283');assert.equal(views,2);assert.equal(open,true);
});


test('the displayed product card adds the chosen quantity with one deliberate click and consumes its quote once',async()=>{
 const f=fixture();const rows=await f.api.quoteProducts([{pid:'3890',code:'1441328'}]);assert.equal(f.model.posts,0);assert.ok(rows[0].quoteId);
 const result=await f.api.addQuoted(rows[0].quoteId,5);assert.equal(result.confirmed,true);assert.equal(result.cartLineCount,2);assert.equal(f.model.posts,1);assert.equal(f.model.items.find(i=>i.pid==='3890').quantity,5);assert.equal(f.model.items[0].quantity,4);
 await assert.rejects(f.api.addQuoted(rows[0].quoteId,5),/quote_expired/);assert.equal(f.model.posts,1);
});
test('direct add refuses changed displayed price, account, store, expired views and invalid units before any POST',async()=>{
 for(const change of [f=>f.model.price='$8.00',f=>f.model.user='other-test',f=>f.model.branch='4',f=>f.model.code='DIFFERENT',f=>f.model.unit='ft']){
  const f=fixture(),q=(await f.api.quoteProducts([{pid:'3890'}]))[0];change(f);await assert.rejects(f.api.addQuoted(q.quoteId,5),/price_changed|session_changed/);assert.equal(f.model.posts,0);
 }
 const f=fixture(),q=(await f.api.quoteProducts([{pid:'3890'}]))[0];for(const n of [0,-1,1.5,1001])await assert.rejects(f.api.addQuoted(q.quoteId,n),/quantity_invalid/);assert.equal(f.model.posts,0);
 const now=Date.now;try{Date.now=()=>now()+120001;await assert.rejects(f.api.addQuoted(q.quoteId,1),/quote_expired/);}finally{Date.now=now;}assert.equal(f.model.posts,0);
});
test('a direct add that loses its response stops without replaying the add',async()=>{
 const f=fixture({timeoutAfterPost:true}),q=(await f.api.quoteProducts([{pid:'3890'}]))[0];await assert.rejects(f.api.addQuoted(q.quoteId,5));assert.equal(f.model.posts,1);await assert.rejects(f.api.addQuoted(q.quoteId,5),/quote_expired/);assert.equal(f.model.posts,1);assert.ok(f.local.getItem('wl_customer_cart_pending_v1'));
});

test('one verified product group opens automatically once while ambiguous groups and pending cart reviews remain in chat',async()=>{
 const chat=require('../wl-cart-chat'),moves=[],remembered=[];let pending=false;
 const helper={handleMessage:()=>false,isOpen:()=>false,hasPendingReview:()=>pending,rememberProducts:r=>remembered.push(r)};
 const win={location:{origin:'https://webtrack.woodsonlumber.com',pathname:'/Products.aspx',href:'https://webtrack.woodsonlumber.com/Products.aspx',assign:u=>moves.push(u)},sessionStorage:storage(),localStorage:storage(),WLCustomerCartHelper:{client:helper},Tawk_API:{}};win.top=win;
 chat.init(win,{title:'Products',body:null,querySelector:()=>null,getElementById:()=>null});
 const group='https://webtrack.woodsonlumber.com/Products.aspx?pl1=24&pg=24&sort=StockClassSort&direction=asc';
 await win.Tawk_API.onChatMessageVisitor('Show me plumbing product groups');await win.Tawk_API.onChatMessageAgent(group);assert.deepEqual(moves,[group]);assert.deepEqual(remembered.at(-1),[]);assert.equal(JSON.parse(win.sessionStorage.getItem('wl_tawk_group_browse_v1')).url,group);
 await win.Tawk_API.onChatMessageAgent(group);assert.equal(moves.length,1);
 await win.Tawk_API.onChatMessageVisitor('Show categories');await win.Tawk_API.onChatMessageAgent(group+' https://webtrack.woodsonlumber.com/Products.aspx?pl1=26&pg=26');assert.equal(moves.length,1);
 pending=true;await win.Tawk_API.onChatMessageVisitor('Find plumbing');await win.Tawk_API.onChatMessageAgent(group);assert.equal(moves.length,1);
});
test('category browsing restores a Return to chat control across navigation and hides it when chat is open',()=>{
 const chat=require('../wl-cart-chat');class Node{constructor(){this.children=[];this.attrs={};this.listeners={};}appendChild(e){this.children.push(e);}setAttribute(k,v){this.attrs[k]=v;}removeAttribute(k){delete this.attrs[k];}addEventListener(k,f){this.listeners[k]=f;}}
 const doc={body:new Node(),head:new Node(),createElement:()=>new Node()},session=storage();let opened=false;
 const tawk={isChatMaximized:()=>opened,maximize(){opened=true;this.onChatMaximized?.();},minimize(){opened=false;this.onChatMinimized?.();}};
 const win={sessionStorage:session,location:{pathname:'/Products.aspx',href:'https://webtrack.woodsonlumber.com/Products.aspx?pl1=24&pg=24&sort=StockClassSort&direction=asc',assign(){throw Error('Already at group; do not reload');}}};
 session.setItem('wl_tawk_group_browse_v1',JSON.stringify({url:win.location.href,at:Date.now()}));const group=chat.groupBrowseReturn(win,doc,tawk);assert.equal(doc.body.children.length,1);const dock=doc.body.children[0];assert.equal(dock.hidden,false);assert.equal(dock.children[1].textContent,'Return to chat');dock.children[1].listeners.click();assert.equal(opened,true);assert.equal(dock.hidden,true);tawk.minimize();assert.equal(dock.hidden,false);assert.equal(group.open(chat.safeGroupUrl(win.location.href),0),true);
});
test('double-clicking the product Add to cart button cannot send a second mutation',async()=>{
 const f=reviewSurface();let finish;f.calls.waitDirect=new Promise(r=>{finish=r;});f.client.rememberProducts([{pid:'3890'}]);await f.client.showProducts();const add=f.button('Add to cart');const first=add.click();await add.click();finish();await first;assert.equal(f.calls.posts,1);assert.equal(f.button('Confirm add'),undefined);
});

test('a Wix list handoff retains quantities and candidate choice without any native add',async()=>{
 const f=reviewSurface();await f.client.importList([{quantity:'5',exactCode:'1441328',refs:[{pid:'3890'}]},{quantity:'2',exactCode:'',refs:[{pid:'3891'}]},{quantity:'',exactCode:'',refs:[]}]);assert.match(f.texts(),/1 of 3 lines selected/);assert.ok(f.button('Choose SKU 1441328'));assert.ok(f.button('Review selected items & prices'));assert.equal(f.calls.posts,0);assert.equal(f.calls.reviews.length,0);
});
