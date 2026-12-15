'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const bridge=require('../ChatStoreBridge'),chat=require('../wl-cart-chat'),pure=require('../CustomerCartHelper');
function storage(){const m=new Map();return {getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};}
function wix(late=false,events=false){
 const moves=[],requests=[];const doc={title:'Woodson',body:{appendChild(){}},querySelector:()=>null,createElement:()=>({style:{},setAttribute(){},remove(){}})};
 const win={location:{origin:'https://www.woodsonlumber.com',href:'https://www.woodsonlumber.com/?email=private',assign:u=>moves.push(u)},sessionStorage:storage(),localStorage:storage(),WLCustomerCartHelper:pure,Tawk_API:{setAttributes(){}},fetch:async(u,o)=>{requests.push({u,o});return {ok:true,json:async()=>({results:[{productCode:'2408TL',productUrl:'https://webtrack.woodsonlumber.com/ProductDetail.aspx?pid=6706'}]})};}};win.top=win;
 const listeners={};
 if(late)win.Tawk_API.getStatus=()=>"online";
 if(late||events){win.Tawk_API.onChatMessageVisitor=()=>{};win.addEventListener=(name,fn)=>listeners[name]=fn;}
 bridge.initWix(win,doc,chat);return {win,doc,moves,requests,listeners};
}
function native(data){
 const calls=[],win={location:{origin:'https://webtrack.woodsonlumber.com',pathname:'/Products.aspx',search:'',hash:bridge.url(data).split('#')[1]?('#'+bridge.url(data).split('#')[1]):''},sessionStorage:storage(),localStorage:storage(),history:{replaceState:(...a)=>calls.push(['clear',...a])},Tawk_API:{}};
 const helper={rememberProducts:r=>calls.push(['remember',r]),showProducts:async()=>calls.push(['products']),reviewAdd:async(...a)=>calls.push(['review',...a]),handleMessage:s=>calls.push(['message',s]),guide:()=>calls.push(['guide']),listEditor:()=>calls.push(['list_editor']),resume:async()=>calls.push(['cart']),importList:async r=>calls.push(['list',r])};
 const api={...chat,loadCartHelper:async()=>helper};return {win,calls,helper,api};
}
test('handoff strips unrecognized data and never carries prices, identity or chat text',()=>{
 const u=bridge.url({v:1,kind:'add',ref:{pid:'6706',code:'2408TL',price:123,account:'secret'},quantity:5,customer:'private',message:'secret',card:'secret'});assert.match(u,/^https:\/\/webtrack\.woodsonlumber\.com\/ProductDetail\.aspx\?pid=6706#wlChatShop=/);assert.doesNotMatch(decodeURIComponent(u),/price|account|customer|message|secret|card/);assert.equal(bridge.decode(new URL(u).hash).quantity,'5');
 for(const v of [{v:1,kind:'payment'},{v:1,kind:'add',ref:{pid:'6706'},quantity:-5},{v:1,kind:'add',ref:{pid:'6706'},quantity:'1e3'},{v:1,kind:'add',ref:{pid:'6706'},quantity:1001},{v:1,kind:'group',url:'https://evil.test/Products.aspx?pl1=24&pg=24'}])assert.equal(bridge.url(v),'');
 assert.equal(bridge.decode('#wlChatShop=%ZZ'),null);assert.equal(bridge.decode('#wlChatShop='+encodeURIComponent(JSON.stringify({v:1,kind:'products',refs:[{pid:'0'}]}))),null);
});
test('Wix Open cart review, checkout and cart edits route to native controls with no cross-origin cart POST',async()=>{
 for(const [text,action] of [['Open cart review','view_cart'],['Guide checkout','guide'],['Remove SKU 2408TL from my cart','remove'],['Set quantity of SKU 2408TL to 5','set_quantity'],['Paste a shopping list','list_editor']]){
  const f=wix();await f.win.Tawk_API.onChatMessageVisitor(text);assert.equal(f.moves.length,1,text);const payload=bridge.decode(new URL(f.moves[0]).hash);assert.equal(payload.action,action);assert.equal(f.requests.length,0);
 }
 const f=wix();await f.win.Tawk_API.onChatMessageVisitor('Do not add anything');assert.equal(f.moves.length,0);
});
test('Wix single product result opens native product details and multiple actual results keep a choice',()=>{
 for(const n of [1,3]){const f=wix();f.win.Tawk_API.onChatMessageAgent(Array.from({length:n},(_,i)=>'https://webtrack.woodsonlumber.com/ProductDetail.aspx?pid='+(6706+i)).join(' '));assert.equal(f.moves.length,1);assert.equal(bridge.decode(new URL(f.moves[0]).hash).refs.length,n);}
});
test('an explicit Wix SKU add carries five and never sends a native mutation',async()=>{
 const f=wix();await f.win.Tawk_API.onChatMessageVisitor('Add 5 of SKU 2408TL to my cart');const payload=bridge.decode(new URL(f.moves[0]).hash);assert.equal(payload.kind,'add');assert.equal(payload.ref.pid,'6706');assert.equal(payload.quantity,'5');assert.ok(f.requests.every(r=>r.u==='https://wl-upsrates.vercel.app/api/ai-product-search'&&r.o.credentials==='omit'));
});
test('destination consumes one-product context before add-five follow-up, with no automatic add',async()=>{
 const f=native({v:1,kind:'products',refs:[{pid:'6706'}]});await bridge.consume(f.win,{},f.api);assert.equal(f.calls[0][0],'clear');assert.equal(chat.readFreshProduct(f.win).pid,'6706');assert.ok(f.calls.some(c=>c[0]==='products'));assert.equal(f.calls.some(c=>c[0]==='review'),false);assert.equal(chat.canUseRememberedProduct('Add 5 of them to my cart'),true);assert.equal(chat.extractQuantity('Add 5 of them to my cart'),5);
});
test('ambiguous destination choices clear old single-product context and add handoff opens only a review',async()=>{
 const f=native({v:1,kind:'products',refs:[{pid:'6706'},{pid:'6698'}]});chat.rememberProduct(f.win,{pid:'100',url:'https://webtrack.woodsonlumber.com/ProductDetail.aspx?pid=100'});await bridge.consume(f.win,{},f.api);assert.equal(chat.readFreshProduct(f.win),null);
 const add=native({v:1,kind:'add',ref:{pid:'6706',code:'2408TL'},quantity:5});await bridge.consume(add.win,{},add.api);assert.deepEqual(add.calls.find(c=>c[0]==='review'),['review',{pid:'6706',code:'2408TL'},5,'2408TL']);assert.equal(add.calls.some(c=>c[0]==='confirm'),false);
});
test('Wix shopping list resolves public IDs and carries quantities without free-form input or private prices',async()=>{
 const f=wix();await f.win.Tawk_API.onChatMessageVisitor('5 x SKU 2408TL\n2 x SKU 2408TL');const payload=bridge.decode(new URL(f.moves[0]).hash);assert.equal(payload.kind,'list');assert.deepEqual(payload.rows.map(r=>r.quantity),['5','2']);assert.doesNotMatch(decodeURIComponent(f.moves[0]),/query|message|title|price/);
});
test('Wix header loads the bridge without changing unrelated Wix page code or enabling the private pilot',()=>{
 const header=fs.readFileSync(require.resolve('../woodson-unified-header.js'),'utf8');assert.match(header,/data-wl-chat-runtime/);assert.match(header,/wl-cart-chat\.js\?v=20261215-cart-helper-16/);const before=header.slice(0,header.indexOf('var scriptUrl'));assert.doesNotMatch(before,/StorefrontBridge|postMessage|fetch\(/);
 const calls=[];chat.syncTawkPageContext({setAttributes:v=>calls.push(v)},{location:{href:'https://www.woodsonlumber.com/?customer=private#anything'}},{title:'Woodson'});assert.equal(calls[0]['current-page-url'],'https://www.woodsonlumber.com/');assert.equal(calls[0]['current-product-id'],'');
});

test('Wix bridge loaded after widget startup uses its DOM events rather than ineffective late callbacks',async()=>{
 const f=wix(true),captured=f.win.Tawk_API.onChatMessageVisitor;
 assert.equal(typeof f.listeners.tawkChatMessageVisitor,'function');
 assert.equal(f.win.Tawk_API.onChatMessageVisitor,captured);
 await f.listeners.tawkChatMessageVisitor({detail:'Open cart review'});
 assert.equal(f.moves.length,1);assert.equal(bridge.decode(new URL(f.moves[0]).hash).action,'view_cart');assert.equal(f.requests.length,0);
 const product=wix(true);product.listeners.tawkChatMessageAgent({detail:'https://webtrack.woodsonlumber.com/ProductDetail.aspx?pid=6698'});
 assert.equal(product.moves.length,1);assert.equal(bridge.decode(new URL(product.moves[0]).hash).refs[0].pid,'6698');
});

test('Wix early DOM event transport survives API replacement and recognizes grounded system replies',async()=>{
 const f=wix(false,true);f.win.Tawk_API={};
 await f.listeners.tawkChatMessageVisitor({detail:'Show me SKU 24082YPL'});
 f.listeners.tawkChatMessageSystem({detail:{message:'https://webtrack.woodsonlumber.com/ProductDetail.aspx?pid=6698'}});
 assert.equal(f.moves.length,1);assert.equal(bridge.decode(new URL(f.moves[0]).hash).refs[0].pid,'6698');
 // A second transport / duplicate agent delivery must not open another destination.
 f.listeners.tawkChatMessageAgent({detail:{message:'https://webtrack.woodsonlumber.com/ProductDetail.aspx?pid=6698'}});
 assert.equal(f.moves.length,1);
});

test('product handoff enters a stable product detail page instead of the auto-normalized bare listing',()=>{
 for(const refs of [[{pid:'6698'}],[{pid:'6698'},{pid:'6706'},{pid:'6703'}]]){
  const target=new URL(bridge.url({v:1,kind:'products',refs}));assert.equal(target.pathname,'/ProductDetail.aspx');assert.equal(target.searchParams.get('pid'),'6698');assert.deepEqual(bridge.decode(target.hash).refs,refs);
 }
});
