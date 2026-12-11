"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const {webcrypto}=require("node:crypto"),api=require("../StorefrontBridge");
const WT="https://webtrack.woodsonlumber.com",LAB="https://wl-upsrates.vercel.app",channel="a".repeat(32);
function storage(){const data=new Map();return {getItem:key=>data.get(key)||null,setItem:(key,value)=>data.set(key,String(value)),removeItem:key=>data.delete(key)};}
function settings(user="ckunkel2",branch="3",signed=true){return {querySelector:()=>signed?{}:null,querySelectorAll:()=>[{textContent:"Change password for user '"+user+"'"},{textContent:"Change details for user '"+user+"'"}],getElementById:()=>({value:branch,selectedOptions:[{textContent:"Caldwell"}]})};}
function cartPage(items){return {querySelector:selector=>selector===".mainContents"?{textContent:items.length?"":"Your cart is currently empty."}:null,querySelectorAll:selector=>selector==="input[id*='_qty_']"?items.map(item=>({id:"ctl00_PageBody_CartLineControl_123_qty_"+item.pid,value:String(item.quantity)})):[]};}
function productPage(pid,price="$27.57"){
 const input={id:"ctl00_PageBody_productDetail_ctl00_qty_"+pid,name:"ctl00$PageBody$productDetail$ctl00$qty_"+pid,value:"1",tagName:"INPUT",type:"text"};
 const state={id:input.id+"_ClientState",name:input.name+"_ClientState",value:JSON.stringify({valueAsString:"1",enabled:true}),tagName:"INPUT",type:"hidden"};
 const form={getAttribute:()=>"ProductDetail.aspx?pid="+pid,elements:[{name:"__VIEWSTATE",value:"fresh-viewstate",tagName:"INPUT",type:"hidden"},{name:"__EVENTVALIDATION",value:"fresh-validation",tagName:"INPUT",type:"hidden"},input,state]};
 const add={getAttribute:name=>name==="href"?'javascript:WebForm_DoPostBackWithOptions(new WebForm_PostBackOptions("ctl00$PageBody$productDetail$ctl00$AddProductButton", "", true, "", "", false, true))':null};
 return {querySelector(selector){if(selector==="form")return form;if(selector==="[id$='_AddProductButton']")return add;if(selector.includes("input[id$='_qty_"))return input;if(selector===".productPriceSegment")return {textContent:price};if(selector===".productPerSegment")return {textContent:"ea"};return null;},getElementById:id=>id===state.id?state:null};
}
function element(tag){return {tagName:tag.toUpperCase(),style:{},children:[],textContent:"",contentWindow:tag==="iframe"?{}:undefined,append(...children){this.children.push(...children);},appendChild(child){this.children.push(child);},remove(){this.removed=true;}};}
async function fixture(options={}){
 const listeners={},messages=[],requests=[],session=options.session||storage(),model={user:options.user||"ckunkel2",branch:"3",account:"Native test customer",price:"$27.57",pdpReads:0,items:options.items||[{pid:"9999",quantity:3}],postCount:0};
 const doc={readyState:"complete",documentElement:{dataset:{}},body:element("body"),createElement:element,addEventListener(){}};
 const win={document:doc,location:{origin:WT,pathname:"/Products.aspx",search:"?wlStorefrontPilot=1",hash:""},sessionStorage:session,crypto:webcrypto,TextEncoder,AbortController,setTimeout,clearTimeout,navigator:{locks:{request:async(name,config,work)=>{model.lockName=name;return work({});}}},
  addEventListener:(name,work)=>listeners[name]=work,removeEventListener:name=>delete listeners[name],
  DOMParser:class{parseFromString(value){return value;}},
  fetch:async(url,config)=>{const parsed=new URL(url);requests.push({path:parsed.pathname,method:config.method||"GET"});let page;
   if(parsed.pathname==="/AccountSettings.aspx")page=settings(model.user,model.branch);
   else if(parsed.pathname==="/AccountInfo_R.aspx")page={querySelector:()=>({textContent:model.account})};
   else if(parsed.pathname==="/ShoppingCart.aspx")page=cartPage(model.items);
   else if(parsed.pathname==="/ProductDetail.aspx"){
    const pid=parsed.searchParams.get("pid");page=productPage(pid,model.price);if(config.method!=="POST"){model.pdpReads++;if(model.onPdpRead)model.onPdpRead();}
    if(config.method==="POST"){
     model.postCount++;const body=new URLSearchParams(config.body);
     assert.equal(body.get("__VIEWSTATE"),"fresh-viewstate");assert.equal(body.get("__EVENTVALIDATION"),"fresh-validation");
     assert.equal(body.get("__EVENTTARGET"),"ctl00$PageBody$productDetail$ctl00$AddProductButton");
     const amount=Number(body.get("ctl00$PageBody$productDetail$ctl00$qty_"+pid));
     assert.equal(JSON.parse(body.get("ctl00$PageBody$productDetail$ctl00$qty_"+pid+"_ClientState")).valueAsString,String(amount));
     if(options.timeoutAfterPost)throw Error("network timeout");
     model.items=api.expected(model.items,pid,amount);
     if(options.changeOtherLine)model.items.find(item=>item.pid==="9999").quantity++;
    }
   }else throw Error("unexpected native URL");
   return {ok:true,url,text:async()=>page};
  }};
 await api.mount(win);
 const frame=doc.body.children[0]?.children.find(child=>child.tagName==="IFRAME");
 if(frame)frame.contentWindow.postMessage=(message,origin)=>messages.push({message,origin});
 function hello(origin=LAB,source=frame?.contentWindow){return listeners.message?.({origin,source,data:{type:"wl:storefront:hello",version:1,channel}});}
 let quoteNumber=0;
 async function send(action="status",extra={},id="b".repeat(32),origin=LAB,source=frame?.contentWindow){if(action==="add"&&!Object.prototype.hasOwnProperty.call(extra,"quoteId")){const quoteId="c".repeat(24)+String(++quoteNumber).padStart(8,"0");await send("inspect",{pid:extra.pid},quoteId,origin,source);extra={...extra,quoteId};}await listeners.message?.({origin,source,data:{type:"wl:storefront:request",version:1,channel,id,action,...extra}});return messages.at(-1)?.message;}
 return {win,doc,model,messages,requests,session,frame,hello,send};
}
test("pilot authorization uses consistent native headings and the signed-in control",()=>{
 assert.equal(api.login(settings()),"ckunkel2");assert.equal(api.login(settings("CKUNKEL2")),"ckunkel2");
 assert.equal(api.login(settings("ckunkel3")),"ckunkel3");assert.equal(api.login(settings("ckunkel2","3",false)),"");
 const conflicting=settings();conflicting.querySelectorAll=()=>[{textContent:"Change details for user 'ckunkel2'"},{textContent:"Change password for user 'other'"}];assert.equal(api.login(conflicting),"");
});
test("only the requested ckunkel2 pilot mounts; another signed-in user has no bridge listener",async()=>{
 const f=await fixture({user:"ckunkel3"});assert.equal(f.win.WLStorefrontBridge,undefined);assert.equal(f.doc.documentElement.dataset.wlStorefrontPilot,"unavailable");assert.equal(f.doc.body.children.length,0);
});
test("schema admits only bounded add and status requests",()=>{
 const good={type:"wl:storefront:request",version:1,id:"b".repeat(32),channel,action:"add",pid:"1584",quantity:2};assert.equal(api.request(good).quantity,2);
 for(const patch of [{action:"checkout"},{action:"remove"},{action:"clear"},{quantity:0},{quantity:100},{quantity:1.5},{pid:"https://evil.example"},{channel:"wrong"},{destination:"/ShoppingCart.aspx"}])assert.equal(api.request({...good,...patch}),null);
});
test("foreign origins and different window sources cannot establish a capability or read status",async()=>{
 const f=await fixture();assert.ok(f.win.WLStorefrontBridge,JSON.stringify(f.requests));await f.hello("https://wl-upsrates.vercel.app.evil.example");await f.hello(LAB,{});assert.equal(f.messages.length,0);
 await f.hello();const count=f.requests.length;await f.send("status",{},"b".repeat(32),"https://www.evil.example");await f.send("status",{},"b".repeat(32),LAB,{});assert.equal(f.requests.length,count);
 const status=await f.send();assert.equal(status.pilotAllowed,true);assert.equal(status.cartCount,1);assert.ok(!JSON.stringify(f.messages).includes("Native test customer"));assert.ok(f.messages.every(entry=>entry.origin===LAB));
});
test("cross-window add uses fresh native state and proves the exact basket without changing other lines",async()=>{
 const f=await fixture();await f.hello();const result=await f.send("add",{pid:"1584",quantity:2});
 assert.equal(result.confirmed,true);assert.equal(result.pid,"1584");assert.equal(result.quantity,2);assert.equal(f.model.postCount,1);
 assert.deepEqual(f.model.items,[{pid:"9999",quantity:3},{pid:"1584",quantity:2}]);assert.match(f.model.lockName,/^wl_buy_now_pilot_v1:lock:[a-f0-9]{64}$/);
 assert.equal(f.session.getItem("wl_storefront_pilot_pending_v1"),null);
 assert.ok(!JSON.stringify(f.messages).includes("fresh-viewstate"));assert.ok(!JSON.stringify(f.messages).includes("fresh-validation"));
});
test("replayed requests never add twice and the same ID cannot name a different product",async()=>{
 const f=await fixture();await f.hello();await f.send("add",{pid:"1584",quantity:2});
 assert.equal((await f.send("add",{pid:"1584",quantity:2})).confirmed,true);assert.equal(f.model.postCount,1);
 assert.equal((await f.send("add",{pid:"253894",quantity:2})).code,"idempotency_conflict");assert.equal(f.model.postCount,1);
});
test("unconfirmed native changes keep a pending barrier and do not retry a POST",async()=>{
 for(const options of [{timeoutAfterPost:true},{changeOtherLine:true}]){const f=await fixture(options);await f.hello();const first=await f.send("add",{pid:"1584",quantity:1});assert.equal(first.ok,false);assert.ok(f.session.getItem("wl_storefront_pilot_pending_v1"));
 const again=await f.send("add",{pid:"1584",quantity:1});assert.equal(again.ok,false);assert.equal(f.model.postCount,1);assert.equal(f.model.items.find(item=>item.pid==="9999").quantity,options.changeOtherLine?4:3);}
});
test("sign-in, branch and customer-account changes stop mutation before the native postback",async()=>{
 for(const [field,value,code] of [["user","ckunkel3","pilot_not_allowed"],["branch","5","native_branch_changed"],["account","Another native customer","native_account_changed"]]){
  const f=await fixture();await f.hello();f.model[field]=value;assert.equal((await f.send("add",{pid:"1584",quantity:1})).code,code);assert.equal(f.model.postCount,0);
 }
});
test("blocked or corrupt storage cannot allow an unrecorded native add",async()=>{
 for(const mode of ["blocked","corrupt"]){const f=await fixture();await f.hello();if(mode==="blocked")f.session.setItem=()=>{throw Error("blocked");};else f.session.setItem("wl_storefront_pilot_pending_v1","bad json");
 assert.equal((await f.send("add",{pid:"1584",quantity:1})).ok,false);assert.equal(f.model.postCount,0);}
});
test("the native form cannot redirect an action to checkout or another origin",()=>{
 const page=productPage("1584"),info=api.product(page,"1584");info.pid="1584";
 const original=page.querySelector;page.querySelector=selector=>selector==="form"?{elements:[],getAttribute:()=>"https://evil.example/ProductDetail.aspx"}:original(selector);
 assert.throws(()=>api.formBody(page,info,1),/native_action_invalid/);
 page.querySelector=selector=>selector==="form"?{elements:[],getAttribute:()=>"/ShoppingCart.aspx"}:original(selector);
 assert.throws(()=>api.formBody(page,info,1),/native_action_invalid/);
});
test("native cart parsing ignores saved-list quantities and rejects duplicate native lines",()=>{
 const page=cartPage([{pid:"1584",quantity:1}]),original=page.querySelectorAll;
 page.querySelectorAll=selector=>selector==="input[id*='_qty_']"?[...original(selector),{id:"saved_qty_1584",value:"99"}]:[];
 assert.deepEqual(api.cart(page),[{pid:"1584",quantity:1}]);page.querySelectorAll=()=>[{id:"CartLineControl_123_qty_1584",value:"1"},{id:"CartLineControl_456_qty_1584",value:"2"}];assert.throws(()=>api.cart(page),/unreadable_cart/);
});
test("the unlisted lab ships a nonce-scoped script and no-index headers",()=>{
 const handler=require("../api/storefront-lab"),headers={};let body="";const res={setHeader:(k,v)=>headers[k]=v,end:v=>body=v};handler({method:"GET"},res);
 assert.equal(res.statusCode,200);assert.match(headers["X-Robots-Tag"],/noindex/);assert.match(headers["Cache-Control"],/no-store/);
 const nonce=body.match(/<script nonce="([^"]+)"/)[1];assert.ok(headers["Content-Security-Policy"].includes("'nonce-"+nonce+"'"));
 new vm.Script(body.match(/<script nonce="[^"]+">([\s\S]*?)<\/script>/)[1]);
 handler({method:"POST"},res);assert.equal(res.statusCode,405);
});
test("ordinary visitors do not load the pilot module or make identity requests",()=>{
 const source=fs.readFileSync(require.resolve("../headermodern.js"),"utf8"),start=source.indexOf('  if (new URLSearchParams(window.location.search');
 const end=source.indexOf('  var ACCESSIBILITY_URL',start),probe=source.slice(start,end),scripts=[];
 const document={createElement:()=>({}),head:{appendChild:el=>scripts.push(el)}};
 for(const search of ["","?searchText=ckunkel2","?wlStorefrontPilot=0"]){vm.runInNewContext(probe,{window:{location:{pathname:"/Products.aspx",search}},document,URLSearchParams});}assert.equal(scripts.length,0);
 vm.runInNewContext(probe,{window:{location:{pathname:"/Products.aspx",search:"?wlStorefrontPilot=1"}},document,URLSearchParams});assert.equal(scripts.length,1);assert.match(scripts[0].src,/StorefrontBridge/);
});
test("native selling prices parse strictly, without silently choosing among multiple prices",()=>{
 for(const [raw,wanted] of [["$33.69",3369],["$1,234.50",123450],["$0.00",null],["Call for price",null],["$39.99 $33.69",null],["33.69",null]])assert.equal(api.priceCents(raw),wanted);
});
function stockPage(values={}){return {querySelectorAll:()=>["Brenham","Bryan","Caldwell","Lexington","Groesbeck","Mexia","Buffalo"].map(name=>({querySelector:selector=>({textContent:selector.includes("Branch")?name:Object.prototype.hasOwnProperty.call(values,name)?String(values[name]):"10"})}))};}
test("stock requires seven readable store rows and preserves unknown as unknown",()=>{
 assert.equal(api.stock(stockPage({Caldwell:0})).find(row=>row.store==="Caldwell").available,0);
 assert.equal(api.stock(stockPage({Caldwell:"1,234"})).find(row=>row.store==="Caldwell").available,1234);
 assert.equal(api.stock(stockPage({Caldwell:"Call"})),null);
 const missing=stockPage(),read=missing.querySelectorAll;missing.querySelectorAll=()=>read().slice(1);assert.equal(api.stock(missing),null);
});
test("a product inspection exposes only current native selling-price fields and has no cart side effect",async()=>{
 const f=await fixture();await f.hello();const result=await f.send("inspect",{pid:"1584"},"e".repeat(32));
 assert.equal(result.product.unitPriceCents,2757);assert.equal(result.product.store,"Caldwell");assert.equal(result.product.canAdd,true);assert.equal(result.product.stock,null);assert.equal(f.model.postCount,0);
 assert.ok(result.product.expiresAt>result.product.checkedAt);assert.ok(!JSON.stringify(result).includes("Native test customer"));
});
test("adds require a fresh quote and stop before POST when the native price changes",async()=>{
 const f=await fixture();await f.hello();
 assert.equal((await f.send("add",{pid:"1584",quantity:2,quoteId:""})).code,"quote_expired");
 const id="e".repeat(32);await f.send("inspect",{pid:"1584"},id);f.model.price="$28.00";
 assert.equal((await f.send("add",{pid:"1584",quantity:2,quoteId:id})).code,"price_changed");assert.equal(f.model.postCount,0);
});
test("expired quotes cannot mutate the cart",async()=>{
 const f=await fixture();await f.hello();const id="e".repeat(32);await f.send("inspect",{pid:"1584"},id);const real=Date.now;
 try{Date.now=()=>real()+121000;assert.equal((await f.send("add",{pid:"1584",quantity:2,quoteId:id})).code,"quote_expired");assert.equal(f.model.postCount,0);}finally{Date.now=real;}
});
test("an account switch while native product details are loading blocks price disclosure and the add",async()=>{
 const f=await fixture();await f.hello();f.model.onPdpRead=()=>{f.model.account="Changed customer";};
 const response=await f.send("inspect",{pid:"1584"});assert.equal(response.code,"native_account_changed");assert.ok(!response.product);assert.equal(f.model.postCount,0);
});
test("two deliberate adds accumulate quantity while preserving every baseline line",async()=>{
 const f=await fixture();await f.hello();await f.send("add",{pid:"1584",quantity:2},"d".repeat(32));await f.send("add",{pid:"1584",quantity:3},"e".repeat(32));
 assert.deepEqual(f.model.items,[{pid:"9999",quantity:3},{pid:"1584",quantity:5}]);assert.equal(f.model.postCount,2);
});

test('batch account prices are bounded, read-only and revalidated before disclosure',async()=>{
 const f=await fixture();await f.hello();f.model.price='$2.68';const r=await f.send('prices',{pids:['6698','6703']});assert.equal(r.ok,true);assert.deepEqual(r.prices.map(x=>x.unitPriceCents),[268,268]);assert.equal(f.model.postCount,0);
 const bad={type:'wl:storefront:request',version:1,id:'b'.repeat(32),channel,action:'prices'};for(const pids of [[],['6698','6698'],Array.from({length:13},(_,i)=>String(i+1)),['https://evil.example']])assert.equal(api.request({...bad,pids}),null);
 f.model.onPdpRead=()=>f.model.user='another';const denied=await f.send('prices',{pids:['6698']});assert.equal(denied.ok,false);assert.equal(denied.code,'pilot_not_allowed');assert.ok(!denied.prices);
});
