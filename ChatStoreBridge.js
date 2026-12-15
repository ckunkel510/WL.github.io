/* Public shopping handoff. Only product identifiers, quantities and a bounded
   action cross from Wix to WebTrack. Native prices/cart/session stay there. */
(function(root,factory){
  'use strict';var api=factory();
  if(typeof module==='object' && module.exports)module.exports=api;
  else if(root){root.WLChatStoreBridge=api;api.boot(root,root.document);}
})(typeof window==='object'?window:null,function(){
  'use strict';
  var STORE='https://webtrack.woodsonlumber.com',WIX=['https://www.woodsonlumber.com','https://woodsonlumber.com'];
  var PREFIX='#wlChatShop=',HELPER='https://ckunkel510.github.io/WL.github.io/CustomerCartHelper.js?v=20261215-cart-helper-13';
  function pid(s){return /^[1-9]\d{0,11}$/.test(String(s || ''))?String(s):'';}
  function code(s){return /^[a-z0-9][a-z0-9_-]{0,79}$/i.test(String(s || ''))?String(s):'';}
  function amount(s){return /^(?:\d+(?:\.\d{1,3})?)$/.test(String(s)) && Number(s)>0 && Number(s)<=1000?String(s):'';}
  function reference(r){var id=pid(r?.pid);return id?{pid:id,...(code(r.code)?{code:code(r.code)}:{})}:null;}
  function normalize(value){
    if(!value || value.v!==1)return null;
    var out={v:1,kind:value.kind};
    if(value.kind==='products'){
      if(!Array.isArray(value.refs) || !value.refs.length || value.refs.length>3)return null;
      out.refs=value.refs.map(reference);if(out.refs.some(r=>!r) || new Set(out.refs.map(r=>r.pid)).size!==out.refs.length)return null;
    }else if(value.kind==='add'){
      out.ref=reference(value.ref);out.quantity=amount(value.quantity);if(!out.ref || !out.quantity)return null;
    }else if(value.kind==='cart'){
      if(!['view_cart','set_quantity','remove','guide','manual','list_editor'].includes(value.action))return null;
      out.action=value.action;out.code=code(value.code);out.quantity=amount(value.quantity);
      if(out.action==='set_quantity' && !out.quantity)return null;
    }else if(value.kind==='group'){
      try{var u=new URL(value.url);if(u.origin!==STORE || u.pathname.toLowerCase()!=='/products.aspx' || u.username || u.password || u.hash)return null;
        if(['pl1','pg'].some(k=>u.searchParams.getAll(k).length!==1 || !/^(?:[1-9]\d{0,8}|-999999)$/.test(u.searchParams.get(k))))return null;
        if(Array.from(u.searchParams.keys()).some(k=>!['pl1','pg','sort','direction'].includes(k)))return null;
        out.url=STORE+'/Products.aspx?pl1='+u.searchParams.get('pl1')+'&pg='+u.searchParams.get('pg')+'&sort=StockClassSort&direction=asc';
      }catch(_){return null;}
    }else if(value.kind==='list'){
      if(!Array.isArray(value.rows) || !value.rows.length || value.rows.length>10)return null;
      out.rows=[];for(var row of value.rows){if(!Array.isArray(row.refs) || row.refs.length>3)return null;var refs=row.refs.map(reference);if(refs.some(r=>!r))return null;out.rows.push({quantity:amount(row.quantity),exactCode:code(row.exactCode),refs:refs});}
    }else return null;
    return out;
  }
  function url(value){
    var v=normalize(value);if(!v)return '';
    var path=v.kind==='group'?v.url:v.kind==='cart' || v.kind==='list'?STORE+'/ShoppingCart.aspx':v.kind==='add'?STORE+'/ProductDetail.aspx?pid='+v.ref.pid:STORE+'/ProductDetail.aspx?pid='+v.refs[0].pid;
    var fragment=encodeURIComponent(JSON.stringify(v));return fragment.length<=6500?path+PREFIX+fragment:'';
  }
  function decode(hash){try{if(!String(hash).startsWith(PREFIX) || hash.length>6520)return null;return normalize(JSON.parse(decodeURIComponent(hash.slice(PREFIX.length))));}catch(_){return null;}}
  function chain(tawk,key,work){var before=tawk[key];tawk[key]=function(){try{if(typeof before==='function')before.apply(this,arguments);}catch(_){}return work.apply(this,arguments);};}
  function subscribe(win,tawk,key,event,work){
    // Tawk snapshots API callbacks at startup. Wix can load this shared header
    // afterward; its current widget also dispatches these DOM CustomEvents.
    // DOM events also survive Wix replacing a not-yet-started API object.
    // Select one transport, so a callback and its event cannot both run.
    if(typeof win.addEventListener==='function')win.addEventListener(event,function(e){return work(e.detail);});
    else chain(tawk,key,work);
  }
  function library(win,doc){
    if(win.WLCustomerCartHelper)return Promise.resolve(win.WLCustomerCartHelper);
    if(win.__WLChatParserLoading)return win.__WLChatParserLoading;
    return win.__WLChatParserLoading=new Promise(function(resolve){var script=doc.createElement('script'),settled=false;var timer=win.setTimeout(done,12000);function done(){if(settled)return;settled=true;win.clearTimeout(timer);resolve(win.WLCustomerCartHelper || null);}script.src=HELPER;script.async=true;script.onload=done;script.onerror=done;doc.head.appendChild(script);});
  }
  async function consume(win,doc,chat){
    var hash=win.__WLChatShoppingHandoff || win.location.hash;delete win.__WLChatShoppingHandoff;
    if(!String(hash).startsWith(PREFIX))return false;
    try{win.history.replaceState(null,'',win.location.pathname+win.location.search);}catch(_){return false;}
    var data=decode(hash);if(!data)return false;
    var helper=await chat.loadCartHelper(win,doc);if(!helper)return false;
    function clearProduct(){win.sessionStorage.removeItem('wl_tawk_last_product_v1');try{win.localStorage.removeItem('wl_tawk_public_product_v1');}catch(_){}}
    if(data.kind==='products'){if(data.refs.length===1)chat.rememberProduct(win,{pid:data.refs[0].pid,url:STORE+'/ProductDetail.aspx?pid='+data.refs[0].pid});else clearProduct();helper.rememberProducts(data.refs);await helper.showProducts();}
    else if(data.kind==='add'){chat.rememberProduct(win,{pid:data.ref.pid,url:STORE+'/ProductDetail.aspx?pid='+data.ref.pid});helper.rememberProducts([data.ref]);await helper.reviewAdd(data.ref,Number(data.quantity),data.ref.code || '');}
    else if(data.kind==='group'){clearProduct();win.sessionStorage.setItem('wl_tawk_group_browse_v1',JSON.stringify({url:data.url,at:Date.now()}));win.__WLChatGroupBrowse?.sync();}
    else if(data.kind==='list')await helper.importList(data.rows);
    else if(data.action==='guide')helper.guide();
    else if(data.action==='list_editor')helper.listEditor();
    else if(data.action==='view_cart')await helper.resume();
    else if(data.action==='remove')helper.handleMessage('Remove '+(data.code?'SKU '+data.code:'an item')+' from my cart');
    else if(data.action==='set_quantity')helper.handleMessage('Change quantity '+(data.code?'of SKU '+data.code:'of an item')+' to '+data.quantity);
    else helper.handleMessage('Remove all items from my cart');
    return true;
  }
  function initWix(win,doc,chat){
    if(!WIX.includes(win.location.origin) || win.top!==win || win.__WLWixChatShopping)return false;
    win.__WLWixChatShopping=true;
    doc.documentElement?.setAttribute('data-wl-shopping-bridge','20261215-4');
    doc.documentElement?.setAttribute('data-wl-shopping-transport',typeof win.addEventListener==='function'?'events':'callbacks');
    var tawk=win.Tawk_API=win.Tawk_API || {},seq=0,pending=null,refs=[],notice=null,moving=false;
    function sync(){chat.syncTawkPageContext(tawk,win,doc);}
    function say(text){
      if(!doc.body)return;notice?.remove();notice=doc.createElement('aside');notice.setAttribute('role','status');notice.setAttribute('aria-label','Woodson shopping');notice.textContent=text;
      notice.style.cssText='position:fixed;left:16px;bottom:16px;z-index:2147483647;max-width:calc(100vw - 32px);padding:16px;border:1px solid #cfb8bd;border-radius:14px;background:white;color:#65051d;font:15px/1.4 system-ui;box-shadow:0 8px 30px #0003';doc.body.appendChild(notice);
    }
    function go(data){var target=url(data);if(!target || moving)return false;moving=true;pending=null;say('Opening your online store request…');win.location.assign(target);return true;}
    function chosen(){return refs.length===1?refs[0]:null;}
    async function search(query){var controller=win.AbortController?new win.AbortController():null,timer=controller?win.setTimeout(()=>controller.abort(),20000):null;try{var r=await win.fetch('https://wl-upsrates.vercel.app/api/ai-product-search',{method:'POST',credentials:'omit',cache:'no-store',signal:controller?.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({query:query})});if(!r.ok)throw Error('search_unavailable');return r.json();}finally{if(timer)win.clearTimeout(timer);}}
    function resultRefs(data){return (data.results || []).map(function(p){var purl=chat.safeProductUrl(p.productUrl);return purl?reference({pid:purl.pid,code:p.productCode}):null;}).filter(Boolean).slice(0,3);}
    subscribe(win,tawk,'onLoad','tawkLoad',sync);subscribe(win,tawk,'onChatStarted','tawkChatStarted',sync);sync();
    subscribe(win,tawk,'onChatMessageVisitor','tawkChatMessageVisitor',async function(payload){
      var current=++seq,text=chat.messageText(payload);pending=null;
      if(/\b(?:do not|don't|dont|never|not yet|cancel)\b/i.test(text))return;
      var pure=await library(win,doc);if(current!==seq)return;
      if(/^(?:open|show|resume|reopen)(?: the)? cart (?:review|helper)[.!?]*$/i.test(text))return go({v:1,kind:'cart',action:'view_cart'});
      if(/^(?:paste|build|start|add)(?: a| my| the)? (?:shopping |material )?list[.!?]*$/i.test(text))return go({v:1,kind:'cart',action:'list_editor'});
      if(/^(?:view|show|check)(?: the| my)? product(?:s| details|s and my prices)[.!?]*$/i.test(text) && refs.length)return go({v:1,kind:'products',refs:refs});
      if(pure?.browseFollowup(text) && refs.length)return go({v:1,kind:'products',refs:refs});
      var list=pure?.parseList(text);
      if(list){
        if(list.error){say(list.error);return;}say('Matching your list… 0 of '+list.rows.length+' checked.');var rows=new Array(list.rows.length),next=0,done=0;
        async function worker(){while(next<list.rows.length){var i=next++,row=list.rows[i];try{var data=await search(row.code || row.query);rows[i]={quantity:row.quantity,exactCode:row.code,refs:resultRefs(data)};}catch(_){rows[i]={quantity:row.quantity,exactCode:row.code,refs:[]};}if(current!==seq)return;say('Matching your list… '+(++done)+' of '+list.rows.length+' checked.');}}
        await Promise.all([worker(),worker()]);if(current===seq)return go({v:1,kind:'list',rows:rows});return;
      }
      var edit=pure?.parseIntent(text),requestedCode=code(text.match(/\b(?:sku|product code|item number|product(?:\s+sku)?)\s*#?\s*([a-z0-9][a-z0-9_-]{1,79})\b/i)?.[1]);
      if(edit)return go({v:1,kind:'cart',action:edit.action,code:requestedCode,quantity:edit.quantity});
      var intent=chat.detectIntent(text);if(!intent)return;
      if(intent.action==='view_cart')return go({v:1,kind:'cart',action:'guide'});
      var old=chat.canUseRememberedProduct(text)?chosen():null;
      if(old && intent.action==='add_to_cart')return go({v:1,kind:'add',ref:old,quantity:intent.quantity});
      if(old && intent.action==='view_product')return go({v:1,kind:'products',refs:[old]});
      pending={intent:intent,sequence:current};
      if(requestedCode && intent.action==='add_to_cart'){
        try{var data=await search(requestedCode);if(current!==seq)return;var exact=resultRefs(data).filter(r=>r.code?.toLowerCase()===requestedCode.toLowerCase());if(exact.length===1)return go({v:1,kind:'add',ref:exact[0],quantity:intent.quantity});}catch(_){}
      }
      if(!chat.canUseRememberedProduct(text))refs=[];
    });
    function onReply(payload){
      if(moving)return;var products=chat.productLinksFromMessage(payload),groups=chat.groupLinksFromMessage(payload);
      if(products.length){refs=products.slice(0,3);if(pending?.sequence===seq && pending.intent.action==='add_to_cart'){if(refs.length===1)go({v:1,kind:'add',ref:refs[0],quantity:pending.intent.quantity});return;}go({v:1,kind:'products',refs:refs});}
      else if(groups.length===1)go({v:1,kind:'group',url:groups[0].url});
    }
    subscribe(win,tawk,'onChatMessageAgent','tawkChatMessageAgent',onReply);
    subscribe(win,tawk,'onChatMessageSystem','tawkChatMessageSystem',onReply);
    return true;
  }
  function boot(win,doc){
    var chat=win.WLTawkCommerceAssist;if(!chat)return false;
    if(WIX.includes(win.location.origin))return initWix(win,doc,chat);
    if(win.location.origin===STORE)return consume(win,doc,chat);
    return false;
  }
  return {normalize:normalize,url:url,decode:decode,consume:consume,initWix:initWix,boot:boot};
});
