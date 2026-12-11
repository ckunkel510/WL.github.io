"use strict";
module.exports=function storefrontClient(){
  'use strict';
  var WT='https://webtrack.woodsonlumber.com',BUILD='20261211-pilot-3';
  var params=new URLSearchParams(location.search),productSurface=params.get('surface')==='product',authorized=false;
  var channel=random(),popup=null,peer=null,connected=false,canAdd=false,inflight=null,helloTimer=null,quote=null,selected=null,queryText='',page=1,searchNumber=0,searchAbort=null,pendingInspect=false,cards=[],fulfillment='pickup',pendingPrices=false,pendingAssist=null;
  var $=function(id){return document.getElementById(id);},pageSize=innerWidth<600?6:12;
  var wix={'1584':'https://www.woodsonlumber.com/products/0356683---kwikset-juno---smartkey-entry-door-knob%2C-satin-nickel-(cp)','253894':'https://www.woodsonlumber.com/products/9010497---kwikset-polo---single-cylinder-dead-bolt-entry-combo%2C-venetian-bronze-(cp)'};
  function random(){return Array.from(crypto.getRandomValues(new Uint8Array(16))).map(function(n){return n.toString(16).padStart(2,'0');}).join('');}
  function node(tag,text,cls){var e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e;}
  function money(cents){return Number.isSafeInteger(cents)&&cents>0?new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(cents/100):'';}
  function image(product,cls){var wrap=node('div','',cls),src=String(product.imageUrl||'');if(/^https:\/\/(?:images-woodsonlumber\.sirv\.com|webtrack\.woodsonlumber\.com)\//.test(src)){var img=node('img');img.src=src;img.alt=product.title||'';img.loading='lazy';img.decoding='async';img.onerror=function(){img.remove();wrap.classList.add('no-image');};wrap.append(img);}else wrap.classList.add('no-image');return wrap;}
  function say(text,error){$('notice').textContent=text;$('notice').classList.toggle('error',!!error);}
  function clearQuotes(){pendingAssist=null;quote=null;cards.forEach(function(c){c.quote=null;c.accountPrice=null;c.price.textContent=connected?'Checking account price…':'Connect for account price';c.stock.textContent='Account price not verified';});}
  function fresh(item){return item&&item.canAdd&&item.expiresAt>Date.now();}
  function fulfillmentState(){
    var rows=quote&&Array.isArray(quote.stock)?quote.stock:null,local=rows&&rows.find(function(row){return row.store===quote.store;}),total=rows?rows.reduce(function(n,row){return n+Math.max(0,Number(row.available)||0);},0):null,amount=Number($('quantity').value),count=fulfillment==='pickup'?(local?local.available:null):total;
    $('pickup-choice').setAttribute('aria-pressed',String(fulfillment==='pickup'));$('delivery-choice').setAttribute('aria-pressed',String(fulfillment==='delivery'));
    $('company-stock').textContent=total===null?'':total+' across Woodson stores';
    var text=!quote?'Connect for live store availability':count===null?'Availability unconfirmed. Check the native product options.':fulfillment==='pickup'?(count>=amount?'Pickup at '+quote.store+' · '+count+' available':'Not available for this pickup quantity at '+quote.store+'. Check another store or delivery options.'):'Choose delivery or shipping at checkout. Availability depends on the item and destination.';
    $('fulfillment-status').textContent=text;$('fulfillment-status').classList.toggle('unavailable',!!quote&&(count===null||count<amount));
    return {canOrder:count!==null&&Number.isInteger(amount)&&amount>=1&&amount<=99&&count>=amount};
  }
  function loadProductContent(product){
    if(productSurface)return;
    fetch('/api/product-content?pid='+encodeURIComponent(product.productId)).then(function(r){if(!r.ok)throw Error('content_unavailable');return r.json();}).then(function(content){
      if(selected!==product||String(content.productId)!==String(product.productId))return;
      var paragraphs=Array.isArray(content.descriptionParagraphs)?content.descriptionParagraphs:[],features=Array.isArray(content.features)?content.features:[],specs=Array.isArray(content.specifications)?content.specifications:[];
      if(!paragraphs.length&&!features.length&&!specs.length)return;var box=$('detail-description');box.replaceChildren();paragraphs.slice(0,8).forEach(function(t){box.append(node('p',String(t).slice(0,5000)));});
      if(features.length||specs.length){var details=node('details'),summary=node('summary','Features & specifications'),list=node('ul');features.slice(0,30).forEach(function(t){list.append(node('li',String(t).slice(0,1000)));});specs.slice(0,40).forEach(function(t){list.append(node('li',String(t.name||'Detail')+': '+String(t.value||'')));});details.append(summary,list);box.append(details);}
    }).catch(function(){});
  }
  function available(){
    $('browse').hidden=productSurface||!authorized||!connected||!!selected;$('product').hidden=!(authorized&&connected&&selected);
    var fulfillmentReady=fulfillmentState();$('add').disabled=!(connected&&canAdd&&fresh(quote)&&fulfillmentReady.canOrder)||!!inflight;
    $('refresh-price').disabled=!connected||!!inflight;$('connect').disabled=!!inflight;
    $('private-tools').hidden=productSurface||!authorized||!connected;$('assist').disabled=!aiReady||aiBusy||!!inflight||!authorized||!queryText;
    $('add').textContent=inflight&&inflight.action==='add'?'Adding…':'Add to cart';
    cards.forEach(function(c){var active=inflight&&inflight.context&&inflight.context.card===c;
      c.amount.disabled=!!inflight;c.button.disabled=!!inflight;
      c.button.textContent=active?(inflight.action==='add'?'Adding…':'Checking…'):fresh(c.quote)?'Add · '+money(c.quote.unitPriceCents):c.quote&&!c.quote.canAdd?'View options':'Add to cart';
    });
  }
  var analyticsAllowed=false,feedbackReady=false,aiReady=false,aiBusy=false,hasSearched=false,searchId=/^[a-f0-9]{32}$/.test(params.get('search')||'')?params.get('search'):'',feedbackChain=Promise.resolve(),viewKey='',assistedResults=null,servicesChecking=false,automaticAttempt=0;
  function parentOrigin(){try{var origin=new URL(document.referrer).origin;return origin==='https://www.woodsonlumber.com'||origin==='https://woodsonlumber.com'||origin.endsWith('.editor.wix.com')?origin:'';}catch(_){return '';}}
  function parentMessage(value){var origin=parentOrigin();if(origin&&window.parent!==window)window.parent.postMessage(value,origin);}
  function consentRequest(){parentMessage({source:'woodson_storefront_pilot',schema_version:'1',event_name:'request_consent'});}
  function track(name,fields){
    if(!authorized||!connected||!analyticsAllowed||!feedbackReady||!searchId||!window.WLPrivateDevice)return;
    var payload=Object.assign({consent:true,name:name,eventId:random(),searchId:searchId},fields||{});
    feedbackChain=feedbackChain.then(function(){if(!analyticsAllowed||!authorized||!connected)return null;return window.WLPrivateDevice.request('/api/storefront-feedback',payload);}).then(function(result){if(!result||!analyticsAllowed||!authorized||!connected)return;
      $('private-service-status').textContent='Private feedback active';
      var params={surface:productSurface?'product':'search',pilot_mode:'private',item_id:payload.productId,quantity:payload.quantity,result_count:payload.total,response_ms:payload.latencyMs,search_term:name==='search'?payload.query:undefined,helpful:payload.helpful,reason:payload.reason};
      parentMessage({source:'woodson_storefront_pilot',schema_version:'1',module_version:'20261211-private-4',event_name:'pilot_'+name,params:params});
    }).catch(function(){ $('private-service-status').textContent='Feedback delivery unavailable'; });
  }
  function trackView(){if(!selected||!authorized||!searchId||!analyticsAllowed||!feedbackReady)return;var key=searchId+'|'+selected.productId;if(viewKey===key)return;viewKey=key;track('product_view',{productId:String(selected.productId),rank:Number(selected.rank)||0});}
  async function checkServices(){
    if(!authorized||!window.WLPrivateDevice||servicesChecking)return;servicesChecking=true;
    try{var status=await window.WLPrivateDevice.request('/api/storefront-feedback',{action:'status'});if(!authorized||!connected)return;feedbackReady=status.ok===true;aiReady=status.aiConfigured===true;$('private-service-status').textContent='Private services connected';trackView();}
    catch(_){feedbackReady=false;aiReady=false;pendingAssist=null;$('private-service-status').textContent='Private setup pending';$('ai-message').textContent='Search assistance is unavailable. Try a size, brand or product detail.';}finally{servicesChecking=false;}available();continueAssist();if(!pendingAssist)hydratePrices();
  }
  async function runAssist(intent){
    if(!intent||intent.number!==searchNumber||selected||!authorized||!connected||!aiReady||!queryText||aiBusy||!window.WLPrivateDevice)return;
    var number=searchNumber,original=queryText,aiStarted=Date.now();aiBusy=true;$('ai-message').textContent='Finding related products…';available();
    try{var data=await window.WLPrivateDevice.request('/api/storefront-assist',{query:original});if(number!==searchNumber||selected||!authorized||!connected)return;
      $('ai-service-status').textContent='AI response verified'+(data.qualityChecked?' · catalog match checked':'')+(data.feedbackInformed?' · private feedback used':'')+(data.cached?' · cached':'')+(['empty_results','weak_matches'].includes(intent.reason)?' · automatic: '+intent.reason:'');var items=Array.isArray(data.results)?data.results:[];if(items.length||!cards.length){assistedResults=items;assistedPage(1);}$('ai-message').textContent=data.question||(items.length?'Related products from the Woodson catalog':'Add a size, brand or product detail to narrow the search.');$('ai-refine').hidden=!(data.question||!items.length);track('ai_assist',{total:Number(data.total)||0,latencyMs:Date.now()-aiStarted,version:String(data.assistVersion||'')+':'+String(data.model||''),reason:intent.reason});
    }catch(error){if(number===searchNumber){$('ai-service-status').textContent='AI status: '+String(error.code||'unavailable')+(error.detail?' · '+error.detail:'');track('search_error',{reason:'ai_unavailable'});$('ai-message').textContent=error.code==='ai_credit_required'?'AI assist needs its service connection completed. Product search still works.':'AI assist is unavailable. Product search still works.';}}
    finally{aiBusy=false;available();continueAssist();if(!pendingAssist)hydratePrices();}
  }
  function assistedPage(number){page=number;var offset=(page-1)*pageSize,items=assistedResults.slice(offset,offset+pageSize);render(items);$('results-summary').textContent=assistedResults.length?(offset+1)+'–'+(offset+items.length)+' of '+assistedResults.length+' related matches':'No matching products yet';$('previous').disabled=page<=1;$('next').disabled=offset+items.length>=assistedResults.length;$('pager').hidden=assistedResults.length<=pageSize;$('page-number').textContent='Page '+page;}
  function askAssist(reason,number){
    number=number===undefined?searchNumber:number;reason=typeof reason==='string'?reason:'manual';
    if(productSurface||number!==searchNumber||selected||!authorized||!connected||!window.WLPrivateDevice)return;
    if(['empty_results','weak_matches'].includes(reason)){if(automaticAttempt===number)return;automaticAttempt=number;}
    pendingAssist={number:number,reason:reason};$('ai-message').textContent='Looking for matching products…';continueAssist();
  }
  function continueAssist(){
    if(!pendingAssist)return;if(pendingAssist.number!==searchNumber||selected||!authorized||!connected){pendingAssist=null;return;}
    if(inflight||aiBusy||servicesChecking)return;
    if(!aiReady){if(!feedbackReady){checkServices();return;}pendingAssist=null;$('ai-message').textContent='Try a size, brand or product detail to refine your search.';hydratePrices();return;}
    var intent=pendingAssist;pendingAssist=null;request('status',{}, {assist:intent});
  }
  window.addEventListener('message',function(event){
    if(event.source!==window.parent||event.origin!==parentOrigin())return;var data=event.data;
    if(!data||data.type!=='woodson:pilot:consent'||data.version!==1)return;analyticsAllowed=data.analytics===true;$('feedback-consent-status').textContent=analyticsAllowed?'Site analytics consent is on':'Feedback is off in site analytics consent';if(analyticsAllowed)trackView();else viewKey='';
  });

  function hello(target){target.postMessage({type:'wl:storefront:hello',version:1,channel:channel},WT);}
  function connect(){if(inflight)return;connected=false;authorized=false;canAdd=false;clearQuotes();available();$('connection').textContent='Connecting…';say('');if(!popup||popup.closed)popup=window.open(WT+'/Products.aspx?itemsPerPage=1&wlStorefrontPilot=1#channel='+channel,'woodson_storefront_bridge_'+channel,'popup,width=1050,height=740');if(!popup){$('connection').textContent='Allow connection window';say('Allow the WebTrack window, then connect again.',true);return;}peer=popup;clearInterval(helloTimer);var attempts=0;helloTimer=setInterval(function(){if(popup.closed||attempts++>40){clearInterval(helloTimer);if(!connected){$('connection').textContent='Sign-in needed';say('Sign in to WebTrack as ckunkel2, then reconnect.',true);}return;}hello(popup);},500);}
  function request(action,fields,context){
    if(!connected||!peer||inflight)return false;
    if(peer.closed){connected=false;authorized=false;canAdd=false;clearQuotes();$('connection').textContent='Connection closed';say('Reconnect WebTrack to continue.');available();return false;}
    var message=Object.assign({type:'wl:storefront:request',version:1,id:random(),channel:channel,action:action},fields||{});
    inflight={id:message.id,action:action,pid:fields&&fields.pid,context:context};available();peer.postMessage(message,WT);
    inflight.timer=setTimeout(function(){inflight=null;connected=false;authorized=false;canAdd=false;clearQuotes();available();$('connection').textContent='Connection unavailable';say(action==='add'?'Add not confirmed. Check your WebTrack cart before trying again.':'Live details unavailable. Reconnect to try again.',true);},90000);return true;
  }
  function inspect(){if(!selected||!connected)return;pendingInspect=true;if(inflight)return;pendingInspect=false;quote=null;$('stock-summary').textContent='Checking store stock…';$('price-source').textContent='Checking live price…';request('inspect',{pid:String(selected.productId)},{product:selected});}
  function liveDetails(item){if(!selected||String(selected.productId)!==item.pid)return;quote=item;$('detail-price').textContent=money(item.unitPriceCents)||'Price unavailable';$('price-source').textContent=item.unitPriceCents?'Live WebTrack price'+(item.unit?' / '+item.unit:''):'Use the native product page for pricing';var rows=Array.isArray(item.stock)?item.stock:[],local=rows.find(function(row){return row.store===item.store;});$('stock-summary').textContent=local?local.available+' available at '+item.store:'Store availability unconfirmed';$('store-stock').replaceChildren();rows.forEach(function(row){var line=node('div','',row.store===item.store?'stock-row selected-store':'stock-row');line.append(node('span',row.store),node('strong',String(row.available)));$('store-stock').append(line);});$('stock-disclosure').hidden=!rows.length;$('native-options').hidden=!!item.canAdd&&Array.isArray(item.stock);$('checked').textContent='Checked just now · final pricing and fulfillment at checkout';available();}
  function errorResult(data,active){
    var code=String(data.code||'unconfirmed'),action=active.action,card=active.context&&active.context.card;
    if(card){card.quote=null;card.stock.textContent=action==='inspect'?'Live details unavailable':'Review price before adding again';}
    if(action==='status'){say('Sign in to WebTrack as ckunkel2, then reconnect.',true);}
    else if(action==='prices'){(active.context&&active.context.cards||[]).forEach(function(c){if(cards.includes(c)){c.accountPrice=null;c.price.textContent='Check account price';c.stock.textContent='Live price unavailable';}});say('Couldn’t load account prices. Reconnect to try again.',true);}
    else if(action==='inspect'){quote=null;if(!card){$('price-source').textContent='Live price unavailable';$('stock-summary').textContent='Store availability unconfirmed';}say('Couldn’t load live details. Try again.',true);}
    else if(code==='quote_expired'||code==='price_changed'){quote=null;say(code==='price_changed'?'The price changed. Check and review it before adding.':'Check the price before adding.');}
    else say('Add not confirmed. Check your WebTrack cart before trying again.',true);
    if(action==='add')track('cart_error',{reason:code});if(action==='status')authorized=false;
    if(['pilot_not_allowed','native_account_changed','native_branch_changed','previous_add_unconfirmed','native_result_unconfirmed'].includes(code)){connected=false;authorized=false;canAdd=false;clearQuotes();$('connection').textContent=code==='pilot_not_allowed'?'Sign in as ckunkel2':'Reconnect WebTrack';}available();
  }
  window.addEventListener('message',function(event){
    if(event.origin!==WT||event.source!==popup&&!(window.parent!==window&&event.source===window.parent))return;
    var data=event.data;if(!data||data.type!=='wl:storefront:response'||data.version!==1||data.channel!==channel)return;
    if(data.action==='ready'){clearInterval(helloTimer);if(data.build!==BUILD){connected=false;authorized=false;canAdd=false;clearQuotes();available();$('connection').textContent='Refresh WebTrack';say('Refresh the connection window to load the latest pilot, then reconnect.',true);return;}if(inflight)return;peer=event.source;connected=true;$('connection').textContent='Checking connection…';request('status');return;}
    if(!inflight||data.id!==inflight.id)return;
    var active=inflight,action=active.action;clearTimeout(active.timer);inflight=null;
    if(!data.ok){errorResult(data,active);if(pendingInspect&&connected)inspect();else if(pendingAssist&&authorized)continueAssist();else hydratePrices();return;}
    if(action==='status'){authorized=data.pilotAllowed===true&&data.signedIn===true;canAdd=data.canAdd===true;if(productSurface&&!authorized){connected=false;canAdd=false;clearQuotes();available();say('This test is available only to ckunkel2.',true);return;}$('connection').textContent=data.store||'WebTrack connected';$('cart-count').textContent=String(Number(data.cartCount)||0);if(selected)pendingInspect=true;else if(!productSurface){if(cards.length)pendingPrices=true;else if(!hasSearched)$('results-summary').textContent='Search the Woodson catalog';}checkServices();if(active.context&&active.context.assist)runAssist(active.context.assist);}
    else if(action==='prices'){
      (active.context&&active.context.cards||[]).forEach(function(c){if(!cards.includes(c))return;var item=Array.isArray(data.prices)&&data.prices.find(function(p){return p.pid===c.pid;});c.accountPrice=item&&money(item.unitPriceCents)?{cents:item.unitPriceCents,unit:item.unit,expiresAt:data.expiresAt}:null;c.price.textContent=c.accountPrice?money(c.accountPrice.cents)+(c.accountPrice.unit?' / '+c.accountPrice.unit:''):'Check account price';c.stock.textContent=c.accountPrice?'Your WebTrack account price':'Live price unavailable';if(!c.accountPrice)track('search_error',{reason:'account_price_unavailable'});});
    }else if(action==='inspect'){
      var item=data.product||{},card=active.context&&active.context.card;
      if(item.pid!==active.pid||item.quoteId!==active.id){errorResult({code:'unconfirmed'},active);return;}
      if(card&&cards.includes(card)){card.quote=item;card.price.textContent=money(item.unitPriceCents)?money(item.unitPriceCents)+(item.unit?' / '+item.unit:''):'Price unavailable';var local=Array.isArray(item.stock)&&item.stock.find(function(row){return row.store===item.store;});card.stock.textContent=(local?local.available+' at '+item.store:'Stock unconfirmed')+(item.canAdd?' · confirm below':' · options required');say(item.canAdd?'Live price checked. Confirm Add on the card.':'This item needs native options.');}
      else if(!card&&active.context&&selected===active.context.product)liveDetails(item);
    }else if(action==='add'){
      if(!data.confirmed){errorResult({code:'native_result_unconfirmed'},active);return;}
      $('cart-count').textContent=String(Number(data.cartCount)||0);say('Added '+data.quantity+' to your cart.');track('add_confirmed',{productId:active.pid,quantity:Number(data.quantity)});
      var added=active.context&&active.context.card;if(added&&cards.includes(added))added.stock.textContent='Added '+data.quantity+' to cart';
      $('cart').classList.add('cart-updated');setTimeout(function(){$('cart').classList.remove('cart-updated');},2000);
    }available();if(pendingInspect)inspect();else if(pendingAssist)continueAssist();else hydratePrices();
  });
  function hydratePrices(){
    if(!pendingPrices||selected||!authorized||!connected||inflight||aiBusy||pendingAssist||!cards.length)return;pendingPrices=false;var wanted=cards.filter(function(c){return !c.accountPrice||c.accountPrice.expiresAt<=Date.now();});if(wanted.length)request('prices',{pids:wanted.map(function(c){return c.pid;})},{cards:wanted});
  }
  function cardAdd(c){
    if(inflight)return;var amount=Number(c.amount.value);
    if(!Number.isInteger(amount)||amount<1||amount>99){say('Choose a quantity from 1 to 99.',true);return;}
    if(!connected||!canAdd){connect();say('Connect WebTrack, then use Add on your item.');return;}
    if(c.quote&&!c.quote.canAdd){openProduct(c.product);return;}
    if(!fresh(c.quote)){c.quote=null;c.stock.textContent='Checking live price and stock…';say('');request('inspect',{pid:c.pid},{card:c});return;}
    say('Adding to your WebTrack cart…');request('add',{pid:c.pid,quantity:amount,quoteId:c.quote.quoteId},{card:c});
  }
  function render(items,deferPrices){
    cards=[];$('results').replaceChildren();items.forEach(function(product){
      var pid=String(product.productId||'');if(!/^[1-9]\d{0,19}$/.test(pid))return;
      var card=node('article','','product-card'),picture=image(product,'product-image'),title=node('button',product.title||'Product '+pid,'product-title'),sku=node('span',product.brand||product.productCode||'','product-meta'),price=node('strong',connected?'Checking account price…':'Connect for account price','card-price'),open=node('button','Details','view-item'),controls=node('div','','card-controls'),amount=node('input'),add=node('button','Add to cart','card-add'),stock=node('span','Account price not verified','card-stock');
      title.type=open.type=add.type='button';card.dataset.pid=pid;picture.setAttribute('aria-hidden','true');title.onclick=open.onclick=function(){openProduct(product);};
      amount.type='number';amount.min='1';amount.max='99';amount.step='1';amount.value='1';amount.inputMode='numeric';amount.setAttribute('aria-label','Quantity for '+product.title);add.setAttribute('aria-label','Add to cart for '+product.title);
      var state={product:product,pid:pid,amount:amount,button:add,price:price,stock:stock,quote:null,accountPrice:null};cards.push(state);add.onclick=function(){cardAdd(state);};controls.append(amount,add);card.append(picture,sku,title,price,stock,controls,open);$('results').append(card);
    });pendingPrices=true;available();if(!deferPrices)hydratePrices();
  }
  function openProduct(product){pendingAssist=null;if(!productSurface)track('result_click',{productId:String(product.productId),rank:Number(product.rank)||0});selected=product;trackView();fulfillment='pickup';quote=null;pendingInspect=false;$('browse').hidden=true;$('product').hidden=false;$('detail-image').replaceChildren(image(product,'detail-picture'));$('detail-title').textContent=product.title||'';$('detail-code').textContent=[product.brand,product.productCode?'Item '+product.productCode:''].filter(Boolean).join(' · ');$('detail-description').textContent=String(product.description||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();$('detail-price').textContent=connected?'Checking account price…':'Connect for account price';$('price-source').textContent='';$('quantity').value='1';$('store-stock').replaceChildren();$('stock-disclosure').hidden=true;$('stock-summary').textContent='Connect for live price and store stock';$('checked').textContent='Final pricing and fulfillment are confirmed at checkout.';$('native-options').href=WT+'/ProductDetail.aspx?pid='+encodeURIComponent(product.productId);$('native-options').hidden=true;var full=product.wixUrl||wix[String(product.productId)]||'';if(full){var fullUrl=new URL(full);fullUrl.searchParams.set('wlStorefrontPilot','1');if(searchId)fullUrl.searchParams.set('wlSearchId',searchId);full=fullUrl.href;}$('wix-page').href=full||'#';$('wix-page').hidden=!full;$('detail-title').focus();say('');available();loadProductContent(product);if(connected)inspect();}
  function back(){selected=null;quote=null;pendingInspect=false;$('product').hidden=true;$('browse').hidden=false;say('');$('query').focus();pendingPrices=true;available();hydratePrices();}
  async function search(query,selectedPage,assistReason){if(!authorized||!connected){say('Connect WebTrack to search this private test.');return;}hasSearched=true;pendingAssist=null;assistedResults=null;if(selectedPage===1){pendingAssist=null;searchId=random();viewKey='';$('feedback-message').textContent='';$('ai-detail').value='';$('ai-message').textContent='';$('ai-refine').hidden=true;}var number=++searchNumber;if(selectedPage===1)pageSize=document.documentElement.clientWidth<600?6:12;if(searchAbort)searchAbort.abort();searchAbort=new AbortController();queryText=query;page=selectedPage;selected=null;quote=null;pendingInspect=false;$('product').hidden=true;$('browse').hidden=false;$('search-button').disabled=true;$('results-summary').textContent='Searching…';cards=[];$('results').replaceChildren();$('pager').hidden=true;$('previous').disabled=$('next').disabled=true;say('');var start=performance.now();try{var response=await fetch('/api/storefront-search',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query:query,page:page,pageSize:pageSize}),signal:searchAbort.signal});var data=await response.json();if(number!==searchNumber)return;if(!response.ok||!data.success)throw Error('search_unavailable');var reason=selectedPage===1&&(assistReason||data.matchQuality&&data.matchQuality.autoAssist&&data.matchQuality.reason),auto=!!reason&&!productSurface&&!!window.WLPrivateDevice;render(Array.isArray(data.results)?data.results:[],auto);var from=(page-1)*pageSize+1,to=(page-1)*pageSize+data.results.length,summary=$('results-summary');summary.textContent=data.total?from+'–'+to+' of '+data.total+(data.capped?' top matches':''):'No matches. Try a size, material, brand or item number.';summary.dataset.clientMs=String(Math.round(performance.now()-start));summary.dataset.serverMs=String(data.timing&&data.timing.totalMs||0);summary.dataset.catalogMs=String(data.timing&&data.timing.catalogMs||0);summary.dataset.searchMs=String(data.timing&&data.timing.searchMs||0);summary.dataset.resultCount=String(data.results.length);summary.dataset.total=String(data.total);summary.dataset.query=query;summary.dataset.assistReason=data.matchQuality&&data.matchQuality.reason||'';if(selectedPage===1)track('search',{query:query,total:Number(data.total)||0,version:data.indexVersion||'',items:data.results.map(function(p){return String(p.productId);}),latencyMs:Math.round(performance.now()-start)});$('previous').disabled=page<=1;$('next').disabled=!data.hasMore;$('pager').hidden=data.total<=pageSize;$('page-number').textContent='Page '+page;if(auto)askAssist(reason,number);}catch(error){if(error.name==='AbortError'||number!==searchNumber)return;$('results-summary').textContent='Search is temporarily unavailable. Please try again.';track('search',{query:query,total:0,items:[],latencyMs:Math.round(performance.now()-start)});track('search_error',{reason:'search_unavailable'});}finally{if(number===searchNumber)$('search-button').disabled=false;}}
  $('assist').onclick=askAssist;
  $('feedback-yes').onclick=function(){track('feedback',{helpful:true});$('feedback-message').textContent='Thanks for the feedback.';};
  $('feedback-no').onclick=function(){var number=searchNumber;track('feedback',{helpful:false});$('feedback-message').textContent='Thanks. Looking for a better match…';feedbackChain.then(function(){if(number===searchNumber)askAssist('not_helpful',number);});};
  $('ai-refine').addEventListener('submit',async function(event){event.preventDefault();var detail=$('ai-detail').value.replace(/\s+/g,' ').trim(),next=queryText+' '+detail;if(!detail)return;if(next.length>200){say('Use a shorter product request.');return;}$('query').value=next;await search(next,1,'refine');});
  $('show-setup-key').onclick=async function(){if(!authorized||!window.WLPrivateDevice)return;try{$('public-setup-key').textContent=await window.WLPrivateDevice.publicKey();}catch(_){$('private-service-status').textContent='This browser could not create the private test key.';}};
  $('show-search-health').onclick=async function(){if(!authorized||!analyticsAllowed||!window.WLPrivateDevice)return;try{var data=await window.WLPrivateDevice.request('/api/storefront-feedback',{action:'summary'}),box=$('search-health');box.replaceChildren();box.append(node('p',data.searches+' searches · '+data.zeroResults+' with no initial results · '+(data.aiRecoveries||0)+' recovered by AI · '+data.withClicks+' with clicks · '+data.withAdds+' with confirmed cart adds'));(data.recent||[]).forEach(function(row){box.append(node('p',row.query+' · '+row.total+' initial results'+(row.aiAssists?' · '+row.aiResults+' AI matches'+(row.aiTrigger?' ('+row.aiTrigger.replace(/_/g,' ')+')':''):'')+' · '+row.clicks+' clicks · '+row.adds+' added'+(row.helpful?' · '+row.helpful:'')));});}catch(_){$('search-health').textContent='Search feedback is not connected yet.';}};
  consentRequest();var consentAttempts=0;var consentTimer=setInterval(function(){if(analyticsAllowed||consentAttempts++>10){clearInterval(consentTimer);return;}consentRequest();},1000);
  $('pickup-choice').onclick=function(){fulfillment='pickup';available();};$('delivery-choice').onclick=function(){fulfillment='delivery';available();};$('quantity').addEventListener('input',available);
  $('connect').onclick=connect;$('refresh-price').onclick=inspect;$('back').onclick=back;
  $('add').onclick=function(){var amount=Number($('quantity').value);if(!Number.isInteger(amount)||amount<1||amount>99){say('Choose a quantity from 1 to 99.',true);return;}if(!selected||!quote||!quote.canAdd||!fulfillmentState().canOrder)return;if(quote.expiresAt<=Date.now()){quote=null;available();say('Refresh the price before adding.');return;}say('Adding to your WebTrack cart…');request('add',{pid:String(selected.productId),quantity:amount,quoteId:quote.quoteId},{product:selected});};
  $('previous').onclick=function(){if(page>1){if(assistedResults)assistedPage(page-1);else search(queryText,page-1);}};$('next').onclick=function(){if(assistedResults)assistedPage(page+1);else search(queryText,page+1);};
  $('search').addEventListener('submit',function(event){event.preventDefault();var query=$('query').value.replace(/\s+/g,' ').trim();if(!query)return;if(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(query)||/(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}/.test(query)){say('Use a product or project description without personal contact details.',true);return;}search(query,1);});
  document.querySelectorAll('[data-query]').forEach(function(button){button.onclick=function(){$('query').value=button.dataset.query;search(button.dataset.query,1);};});
  setInterval(function(){if(connected&&peer&&peer.closed&&!inflight){connected=false;authorized=false;canAdd=false;clearQuotes();$('connection').textContent='Reconnect WebTrack';available();}if(productSurface&&quote&&quote.expiresAt<=Date.now())$('checked').textContent='Price check expired · refresh before adding';cards.forEach(function(c){if(c.accountPrice&&c.accountPrice.expiresAt<=Date.now()){c.accountPrice=null;c.price.textContent='Refresh account price';}});if(quote&&quote.expiresAt<=Date.now()||cards.some(function(c){return c.quote&&c.quote.expiresAt<=Date.now();}))available();},1000);
  available();
  var productParam=new URLSearchParams(location.search).get('product');
  if(/^[1-9]\d{0,19}$/.test(productParam||'')){document.documentElement.classList.add('product-mode');if(productSurface)document.documentElement.classList.add('product-surface');$('results-summary').textContent='Loading item…';fetch('/api/storefront-search',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({productId:productParam})}).then(function(r){if(!r.ok)throw Error('product_unavailable');return r.json();}).then(function(data){if(!data.success)throw Error('product_unavailable');var product=(data.results||[]).find(function(p){return String(p.productId)===productParam;});if(product)openProduct(product);else say('This item is unavailable. Search the catalog instead.',true);}).catch(function(){say('Live catalog lookup is unavailable. Please reload to try again.',true);});}
  else if(!productSurface)say('Connect WebTrack to shop with your account prices.');
  if(window.parent!==window){hello(window.parent);var attempts=0,parentHello=setInterval(function(){if(connected||attempts++>12){clearInterval(parentHello);return;}hello(window.parent);},500);}
};
