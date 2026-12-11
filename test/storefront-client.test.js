"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),{webcrypto}=require("node:crypto");
const client=require("../lib/storefront-lab-client");
function fixture(options={}){
 const els=new Map(),events={},messages=[],timers=[],stock={};let now=Date.now(),opens=0;
 function el(tag){return {tag,children:[],dataset:{},value:"",textContent:"",disabled:false,hidden:false,attrs:{},classList:{add(){},remove(){},toggle(){}},setAttribute(k,v){this.attrs[k]=v;},append(...a){this.children.push(...a);},replaceChildren(...a){this.children=a;},focus(){},addEventListener(name,fn){this[name]=fn;}};}
 const products=[{productId:"1584",title:"Test door knob",price:"$33.69"},{productId:"6703",title:"2 X 4 - 08 Cedar",price:"$14.95"}];
 const parentMessages=[],privateCalls=[];
 const popup={closed:false,postMessage:m=>messages.push(m)},window={addEventListener:(n,f)=>{const previous=events[n];events[n]=previous?function(e){previous(e);f(e);}:f;},open:()=>{opens++;popup.closed=false;return popup;}};window.parent=options.product||options.embed?{postMessage:(value,origin)=>parentMessages.push({value,origin})}:window;
 if(options.device)window.WLPrivateDevice={request:async(path,payload)=>{privateCalls.push({path,payload});if(options.privateRequest)return options.privateRequest(path,payload);return {ok:true,aiConfigured:true};},publicKey:async()=>"public-key"};
 const doc={referrer:'https://www.woodsonlumber.com/products/test',documentElement:{clientWidth:980,classList:{add(){}}},getElementById:id=>{if(!els.has(id))els.set(id,el('div'));return els.get(id);},createElement:el,querySelectorAll:()=>[]};
 const context={window,document:doc,innerWidth:980,crypto:webcrypto,Uint8Array,Intl,URL,URLSearchParams,location:{search:options.product?'?surface=product&product=1584&token=abcdefghijklmnop':''},AbortController,Date:class extends Date{static now(){return now;}},performance:{now:()=>1},setInterval:f=>(timers.push(f),1),clearInterval(){},setTimeout:f=>(timers.push(f),timers.length),clearTimeout(){},fetch:async(path,request)=>({ok:true,json:async()=>options.searchResponse?options.searchResponse(JSON.parse(request.body)):({success:true,results:products,total:2,timing:{}})})};
 doc.getElementById('query');
 vm.runInNewContext('('+client.toString()+')()',context);
 const ready=()=>new Promise(r=>setImmediate(r));
 function reply(fields){const request=messages.at(-1);events.message({origin:'https://webtrack.woodsonlumber.com',source:popup,data:{type:'wl:storefront:response',version:1,channel:request.channel,id:request.id,ok:true,...fields}});}
 async function connect(){await ready();els.get('connect').onclick();timers.at(-1)();const hello=messages.at(-1);events.message({origin:'https://webtrack.woodsonlumber.com',source:popup,data:{type:'wl:storefront:response',version:1,channel:hello.channel,action:'ready',build:'20261211-pilot-3'}});reply({canAdd:true,store:'Caldwell',cartCount:3,pilotAllowed:options.authorized!==false,signedIn:true});await ready();if(!options.product&&!(els.get('results')?.children.length)){els.get('query').value='Kwikset';els.get('search').submit({preventDefault(){}});await ready();}if(messages.at(-1)?.action==='prices'&&options.autoPrices!==false)reply({prices:products.map(p=>({pid:p.productId,unitPriceCents:268,unit:'ea'})),store:'Caldwell',expiresAt:now+120000});}
 const cards=()=>els.get('results').children,control=i=>cards()[i].children.find(x=>x.tag==='div'&&x.className==='card-controls'),button=i=>control(i).children[1];
 function quote(pid='1584',stock=[{store:'Caldwell',available:10}]){const req=messages.at(-1);reply({product:{pid,quoteId:req.id,unitPriceCents:2757,unit:'ea',canAdd:true,store:'Caldwell',stock:stock,expiresAt:now+120000}});}
 return {els,events,messages,parentMessages,privateCalls,parent:window.parent,popup,ready,connect,cards,control,button,reply,quote,opens:()=>opens,expire:()=>now+=121000};
}
test('card Add checks live price, requires review, and sends the selected quantity once',async()=>{
 const f=fixture();await f.connect();assert.equal(f.cards().length,2);f.control(0).children[0].value='2';
 f.button(0).onclick();assert.equal(f.messages.at(-1).action,'inspect');assert.equal(f.messages.filter(m=>m.action==='add').length,0);assert.equal(f.button(1).disabled,true);
 f.quote();assert.match(f.button(0).textContent,/27\.57/);f.button(0).onclick();f.button(0).onclick();
 assert.equal(f.messages.filter(m=>m.action==='add').length,1);assert.equal(f.messages.at(-1).pid,'1584');assert.equal(f.messages.at(-1).quantity,2);
 f.reply({confirmed:true,quantity:2,cartCount:4});assert.equal(f.els.get('cart-count').textContent,'4');assert.match(f.els.get('notice').textContent,/Added 2/);
});
test('expired card price and mismatched product responses cannot trigger an add',async()=>{
 const f=fixture();await f.connect();f.button(0).onclick();f.quote('6703');assert.equal(f.messages.filter(m=>m.action==='add').length,0);assert.equal(f.button(0).textContent,'Add to cart');
 f.button(0).onclick();f.quote();f.expire();f.button(0).onclick();assert.equal(f.messages.at(-1).action,'inspect');assert.equal(f.messages.filter(m=>m.action==='add').length,0);
});
test('late quotes after a new search do not attach to replacement cards; auth loss clears prices',async()=>{
 const f=fixture();await f.connect();f.button(0).onclick();f.els.get('query').value='cedar';f.els.get('search').submit({preventDefault(){}});await f.ready();f.quote();assert.equal(f.button(0).textContent,'Add to cart');
 f.button(0).onclick();f.quote();f.button(0).onclick();f.reply({ok:false,code:'native_account_changed'});assert.equal(f.button(0).textContent,'Add to cart');assert.equal(f.cards()[0].children.find(x=>x.className==='card-price').textContent,'Connect for account price');
});

test('actual product-page panel stays hidden until native test-account verification',async()=>{
 const f=fixture({product:true});await f.ready();assert.equal(f.els.get('product').hidden,true);await f.connect();assert.equal(f.els.get('product').hidden,false);assert.equal(f.messages.at(-1).action,'inspect');f.quote();assert.equal(f.els.get('add').disabled,false);
 assert.equal(f.els.get('detail-price').textContent,'$27.57');
});
test('a non-pilot status cannot reveal live product-page controls',async()=>{
 const f=fixture({product:true,authorized:false});await f.connect();assert.equal(f.els.get('product').hidden,true);assert.equal(f.els.get('add').disabled,true);
});

test('pickup respects the selected store while delivery shows companywide inventory without promising shipping',async()=>{
 const f=fixture({product:true});await f.connect();f.quote('1584',[{store:'Caldwell',available:0},{store:'Bryan',available:4}]);assert.equal(f.els.get('add').disabled,true);assert.match(f.els.get('fulfillment-status').textContent,/Not available/);assert.match(f.els.get('company-stock').textContent,/4 across/);
 f.els.get('delivery-choice').onclick();assert.equal(f.els.get('add').disabled,false);assert.match(f.els.get('fulfillment-status').textContent,/checkout/);f.els.get('quantity').value='5';f.els.get('quantity').input();assert.equal(f.els.get('add').disabled,true);
});

test('reconnecting reuses the paired native document without a navigation that can discard its status reply',async()=>{
 const f=fixture({product:true});await f.connect();f.quote();await f.connect();assert.equal(f.opens(),1);assert.equal(f.messages.at(-1).action,'inspect');f.quote();assert.equal(f.els.get('add').disabled,false);
 f.popup.closed=true;await f.connect();assert.equal(f.opens(),2);f.quote();assert.equal(f.els.get('add').disabled,false);
});

test('all result cards replace feed prices with bounded native account pricing automatically',async()=>{
 const f=fixture({autoPrices:false});await f.connect();assert.equal(f.messages.at(-1).action,'prices');assert.deepEqual(Array.from(f.messages.at(-1).pids),['1584','6703']);assert.ok(f.cards().every(c=>c.children.find(x=>x.className==='card-price').textContent==='Checking account price…'));
 f.reply({prices:[{pid:'1584',unitPriceCents:268,unit:'ea'},{pid:'6703',unitPriceCents:null,unit:''}],expiresAt:Date.now()+120000});assert.equal(f.cards()[0].children.find(x=>x.className==='card-price').textContent,'$2.68 / ea');assert.equal(f.cards()[1].children.find(x=>x.className==='card-price').textContent,'Check account price');
});
test('private search does not fetch products before native pilot verification',async()=>{
 const f=fixture();await f.ready();assert.equal(f.els.get('results')?.children.length||0,0);assert.equal(f.els.get('browse').hidden,true);
});

test('consented private feedback covers any search, product selection and only confirmed cart additions',async()=>{
 const f=fixture({embed:true,device:true});await f.connect();await f.ready();assert.equal(f.privateCalls.filter(x=>x.payload.name).length,0);
 f.events.message({origin:'https://www.woodsonlumber.com',source:f.parent,data:{type:'woodson:pilot:consent',version:1,analytics:true}});
 f.els.get('query').value='replacement garden hose washer';f.els.get('search').submit({preventDefault(){}});await f.ready();
 f.reply({prices:[{pid:'1584',unitPriceCents:268,unit:'ea'},{pid:'6703',unitPriceCents:1100,unit:'ea'}],expiresAt:Date.now()+120000});f.cards()[0].children[2].onclick();f.quote();f.els.get('add').onclick();
 await f.ready();assert.equal(f.privateCalls.filter(x=>x.payload.name==='add_confirmed').length,0);f.reply({confirmed:true,quantity:1,cartCount:4});await f.ready();await f.ready();
 const events=f.privateCalls.filter(x=>x.payload.name).map(x=>x.payload);assert.ok(events.some(x=>x.name==='search'&&x.query==='replacement garden hose washer'));assert.ok(events.some(x=>x.name==='result_click'));assert.ok(events.some(x=>x.name==='product_view'));assert.equal(events.filter(x=>x.name==='add_confirmed').length,1);assert.ok(!JSON.stringify(events).includes('unitPrice'));assert.ok(f.parentMessages.some(x=>x.value.event_name==='pilot_add_confirmed'));
});

test('answering an AI clarification waits for pending pricing and verifies the native account before continuing',async()=>{
 const f=fixture({device:true,autoPrices:false});await f.connect();assert.equal(f.messages.at(-1).action,'prices');
 f.els.get('feedback-message').textContent='old answer';f.els.get('ai-detail').value='wall mounted';await f.els.get('ai-refine').submit({preventDefault(){}});assert.equal(f.messages.at(-1).action,'prices');assert.equal(f.els.get('feedback-message').textContent,'');
 f.reply({prices:[],expiresAt:Date.now()+120000});assert.equal(f.messages.at(-1).action,'status');assert.equal(f.privateCalls.filter(x=>x.path==='/api/storefront-assist').length,0);
 f.reply({canAdd:true,store:'Caldwell',cartCount:3,pilotAllowed:true,signedIn:true});await f.ready();const requests=f.privateCalls.filter(x=>x.path==='/api/storefront-assist');assert.equal(requests.length,1);assert.equal(requests[0].payload.query,'Kwikset wall mounted');
});

function autoSearchResponse(request){
 if(request.query==='Kwikset'||request.query==='24082YPL')return {success:true,results:[{productId:'6698',productCode:'24082YPL',title:'2 X 4 Yellow Pine'}],total:1,matchQuality:{autoAssist:false,reason:'exact_identifier'}};
 return {success:true,results:request.query==='weak search'?[{productId:'9',title:'Possible legacy match'}]:[],total:request.query==='weak search'?1:0,matchQuality:{autoAssist:true,reason:request.query==='weak search'?'weak_matches':'empty_results'}};
}
const aiData={ok:true,qualityChecked:true,results:[{productId:'903',title:'Hose washer'}],total:1,question:''};
test('an empty or weak search automatically verifies ckunkel2 and uses AI once, without pricing weak cards first',async()=>{
 for(const query of ['empty search','weak search']){
  const f=fixture({device:true,searchResponse:autoSearchResponse,privateRequest:async(path)=>path==='/api/storefront-assist'?aiData:{ok:true,aiConfigured:true}});await f.connect();
  f.els.get('query').value=query;f.els.get('search').submit({preventDefault(){}});await f.ready();assert.equal(f.messages.at(-1).action,'status');assert.equal(f.privateCalls.filter(x=>x.path==='/api/storefront-assist').length,0);
  f.reply({canAdd:true,store:'Caldwell',cartCount:3,pilotAllowed:true,signedIn:true});await f.ready();await f.ready();assert.equal(f.privateCalls.filter(x=>x.path==='/api/storefront-assist').length,1);assert.equal(f.cards()[0].children[2].textContent,'Hose washer');assert.equal(f.messages.at(-1).action,'prices');assert.match(f.els.get('ai-service-status').textContent,new RegExp('automatic: '+(query==='weak search'?'weak_matches':'empty_results')));
 }
});
test('automatic assistance does not run for strong results, pagination, another account or an unavailable AI service',async()=>{
 const f=fixture({device:true,searchResponse:autoSearchResponse});await f.connect();f.els.get('query').value='24082YPL';f.els.get('search').submit({preventDefault(){}});await f.ready();assert.equal(f.messages.at(-1).action,'prices');assert.equal(f.privateCalls.filter(x=>x.path==='/api/storefront-assist').length,0);f.reply({prices:[],expiresAt:Date.now()+120000});
 f.els.get('next').onclick();await f.ready();assert.equal(f.privateCalls.filter(x=>x.path==='/api/storefront-assist').length,0);
 const other=fixture({device:true,authorized:false,searchResponse:autoSearchResponse});await other.connect();other.els.get('query').value='empty search';other.els.get('search').submit({preventDefault(){}});await other.ready();assert.equal(other.privateCalls.length,0);
 const disabled=fixture({device:true,searchResponse:autoSearchResponse,privateRequest:async()=>({ok:true,aiConfigured:false})});await disabled.connect();disabled.els.get('query').value='weak search';disabled.els.get('search').submit({preventDefault(){}});await disabled.ready();assert.equal(disabled.messages.at(-1).action,'prices');assert.equal(disabled.privateCalls.filter(x=>x.path==='/api/storefront-assist').length,0);
});
test('automatic AI failure keeps original matches and has no retry loop',async()=>{
 const f=fixture({device:true,searchResponse:autoSearchResponse,privateRequest:async(path)=>{if(path==='/api/storefront-assist')throw Error('service down');return {ok:true,aiConfigured:true};}});await f.connect();f.els.get('query').value='weak search';f.els.get('search').submit({preventDefault(){}});await f.ready();f.reply({canAdd:true,store:'Caldwell',cartCount:3,pilotAllowed:true,signedIn:true});await f.ready();await f.ready();assert.equal(f.cards()[0].children[2].textContent,'Possible legacy match');assert.equal(f.privateCalls.filter(x=>x.path==='/api/storefront-assist').length,1);assert.equal(f.messages.at(-1).action,'prices');f.reply({prices:[],expiresAt:Date.now()+120000});await f.ready();assert.equal(f.privateCalls.filter(x=>x.path==='/api/storefront-assist').length,1);
});
test('a stale native preflight cannot start AI for a newer strong search',async()=>{
 const f=fixture({device:true,searchResponse:autoSearchResponse});await f.connect();f.els.get('query').value='empty search';f.els.get('search').submit({preventDefault(){}});await f.ready();assert.equal(f.messages.at(-1).action,'status');
 f.els.get('query').value='24082YPL';f.els.get('search').submit({preventDefault(){}});await f.ready();f.reply({canAdd:true,store:'Caldwell',cartCount:3,pilotAllowed:true,signedIn:true});await f.ready();assert.equal(f.privateCalls.filter(x=>x.path==='/api/storefront-assist').length,0);assert.equal(f.cards()[0].children[2].textContent,'2 X 4 Yellow Pine');
});
test('a late AI result cannot replace a newer search and the newer automatic request is not lost',async()=>{
 let resolveAi;const deferred=new Promise(r=>resolveAi=r);let calls=0;
 const f=fixture({device:true,searchResponse:autoSearchResponse,privateRequest:async(path)=>path==='/api/storefront-assist'?(++calls===1?deferred:aiData):{ok:true,aiConfigured:true}});await f.connect();f.els.get('query').value='empty search';f.els.get('search').submit({preventDefault(){}});await f.ready();f.reply({canAdd:true,store:'Caldwell',cartCount:3,pilotAllowed:true,signedIn:true});await f.ready();
 f.els.get('query').value='weak search';f.els.get('search').submit({preventDefault(){}});await f.ready();resolveAi({ok:true,results:[{productId:'777',title:'Stale result'}],total:1});await f.ready();assert.equal(f.cards()[0].children[2].textContent,'Possible legacy match');assert.equal(f.messages.at(-1).action,'status');
 f.reply({canAdd:true,store:'Caldwell',cartCount:3,pilotAllowed:true,signedIn:true});await f.ready();assert.equal(calls,2);assert.equal(f.cards()[0].children[2].textContent,'Hose washer');
});

test('AI returning no better matches preserves the original results and offers a refinement without retrying',async()=>{
 const f=fixture({device:true,searchResponse:autoSearchResponse,privateRequest:async(path)=>path==='/api/storefront-assist'?{ok:true,results:[],total:0,question:''}:{ok:true,aiConfigured:true}});await f.connect();f.els.get('query').value='weak search';f.els.get('search').submit({preventDefault(){}});await f.ready();f.reply({canAdd:true,store:'Caldwell',cartCount:3,pilotAllowed:true,signedIn:true});await f.ready();assert.equal(f.cards()[0].children[2].textContent,'Possible legacy match');assert.equal(f.els.get('ai-refine').hidden,false);assert.equal(f.privateCalls.filter(x=>x.path==='/api/storefront-assist').length,1);
});
test('Not yet requests another AI check only after negative feedback is delivered and the native account is rechecked',async()=>{
 const f=fixture({embed:true,device:true,searchResponse:autoSearchResponse,privateRequest:async(path)=>path==='/api/storefront-assist'?aiData:{ok:true,aiConfigured:true}});await f.connect();f.events.message({origin:'https://www.woodsonlumber.com',source:f.parent,data:{type:'woodson:pilot:consent',version:1,analytics:true}});f.els.get('query').value='24082YPL';f.els.get('search').submit({preventDefault(){}});await f.ready();f.reply({prices:[],expiresAt:Date.now()+120000});f.els.get('feedback-no').onclick();await f.ready();await f.ready();assert.ok(f.privateCalls.some(x=>x.payload.name==='feedback'&&x.payload.helpful===false));assert.equal(f.messages.at(-1).action,'status');assert.equal(f.privateCalls.filter(x=>x.path==='/api/storefront-assist').length,0);f.reply({canAdd:true,store:'Caldwell',cartCount:3,pilotAllowed:true,signedIn:true});await f.ready();await f.ready();assert.equal(f.privateCalls.filter(x=>x.path==='/api/storefront-assist').length,1);assert.ok(f.privateCalls.some(x=>x.payload.name==='ai_assist'&&x.payload.reason==='not_helpful'));
});
