"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),{webcrypto}=require("node:crypto");
const client=require("../lib/storefront-lab-client");
function fixture(options={}){
 const els=new Map(),events={},messages=[],timers=[],stock={};let now=Date.now(),opens=0;
 function el(tag){return {tag,children:[],dataset:{},value:"",textContent:"",disabled:false,hidden:false,attrs:{},classList:{add(){},remove(){},toggle(){}},setAttribute(k,v){this.attrs[k]=v;},append(...a){this.children.push(...a);},replaceChildren(...a){this.children=a;},focus(){},addEventListener(name,fn){this[name]=fn;}};}
 const products=[{productId:"1584",title:"Test door knob",price:"$33.69"},{productId:"6703",title:"2 X 4 - 08 Cedar",price:"$14.95"}];
 const parentMessages=[];
 const popup={closed:false,postMessage:m=>messages.push(m)},window={addEventListener:(n,f)=>events[n]=f,open:()=>{opens++;popup.closed=false;return popup;}};window.parent=options.product?{postMessage:(value,origin)=>parentMessages.push({value,origin})}:window;
 const doc={referrer:'https://www.woodsonlumber.com/products/test',documentElement:{clientWidth:980,classList:{add(){}}},getElementById:id=>{if(!els.has(id))els.set(id,el('div'));return els.get(id);},createElement:el,querySelectorAll:()=>[]};
 const context={window,document:doc,innerWidth:980,crypto:webcrypto,Uint8Array,Intl,URL,URLSearchParams,location:{search:options.product?'?surface=product&product=1584&token=abcdefghijklmnop':''},AbortController,Date:class extends Date{static now(){return now;}},performance:{now:()=>1},setInterval:f=>(timers.push(f),1),clearInterval(){},setTimeout:f=>(timers.push(f),timers.length),clearTimeout(){},fetch:async()=>({ok:true,json:async()=>({success:true,results:products,total:2,timing:{}})})};
 doc.getElementById('query');
 vm.runInNewContext('('+client.toString()+')()',context);
 const ready=()=>new Promise(r=>setImmediate(r));
 function reply(fields){const request=messages.at(-1);events.message({origin:'https://webtrack.woodsonlumber.com',source:popup,data:{type:'wl:storefront:response',version:1,channel:request.channel,id:request.id,ok:true,...fields}});}
 async function connect(){await ready();els.get('connect').onclick();timers.at(-1)();const hello=messages.at(-1);events.message({origin:'https://webtrack.woodsonlumber.com',source:popup,data:{type:'wl:storefront:response',version:1,channel:hello.channel,action:'ready',build:'20261211-pilot-3'}});reply({canAdd:true,store:'Caldwell',cartCount:3,pilotAllowed:options.authorized!==false,signedIn:true});await ready();if(messages.at(-1)?.action==='prices'&&options.autoPrices!==false)reply({prices:products.map(p=>({pid:p.productId,unitPriceCents:268,unit:'ea'})),store:'Caldwell',expiresAt:now+120000});}
 const cards=()=>els.get('results').children,control=i=>cards()[i].children.find(x=>x.tag==='div'&&x.className==='card-controls'),button=i=>control(i).children[1];
 function quote(pid='1584',stock=[{store:'Caldwell',available:10}]){const req=messages.at(-1);reply({product:{pid,quoteId:req.id,unitPriceCents:2757,unit:'ea',canAdd:true,store:'Caldwell',stock:stock,expiresAt:now+120000}});}
 return {els,events,messages,parentMessages,popup,ready,connect,cards,control,button,reply,quote,opens:()=>opens,expire:()=>now+=121000};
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
