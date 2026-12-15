/* Customer-directed cart changes. Native WebTrack is the only cart authority.
   No checkout POST, payment access, cross-origin messages, or AI cart upload. */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else if (root) { root.WLCustomerCartHelper = api; api.client = api.boot(root); }
})(typeof window === 'object' ? window : null, function () {
  'use strict';
  var VERSION = '20261215-cart-helper-13';
  var ORIGIN = 'https://webtrack.woodsonlumber.com';
  var PENDING = 'wl_customer_cart_pending_v1';
  var RECEIPTS = 'wl_customer_cart_receipts_v1';
  var GUIDE = 'wl_customer_checkout_guide_v1';
  var FLASH = 'wl_customer_cart_confirmed_v1';
  var MAX_AGE = 120000;
  // Same conservative exclusions as the existing native Quick Buy adapter.
  var PALLET_PRODUCTS = new Set('23297,22444,23379,24896,25273,25274,26446,26481,94106,12383,24315,24319,122893,25102,4741,12101,21194,23008,23049,20366,20368,21126,12100,2996,3003,21193,26060,133832,25415,2999,4743,21475,4742,25076,25094,23825,23826,23827,113992,113994,23828'.split(','));
  var INTEGER_UNITS = /^(?:ea|each|pc|pcs|bag|box|pack|pk|pair|roll|set|board|sheet|bundle|case|tube|bottle|can)$/;
  var DECIMAL_UNITS = /^(?:ft|lf|sf|sqft|gal|lb)$/;
  function text(value) { return String(value == null ? '' : value).replace(/\s+/g, ' ').trim(); }
  function fail(code) { var e = new Error(code); e.code = code; throw e; }
  function pidOf(value) {
    try { var u = new URL(value, ORIGIN); return u.origin === ORIGIN && /^\/ProductDetail\.aspx$/i.test(u.pathname) && /^[1-9]\d{0,11}$/.test(u.searchParams.get('pid') || '') ? u.searchParams.get('pid') : ''; } catch (_) { return ''; }
  }
  function quantity(value, unit) {
    var raw = String(value), n = Number(value);
    if (!/^\d+(?:\.\d{1,3})?$/.test(raw) || !Number.isFinite(n) || n <= 0 || n > 1000) return null;
    if (!INTEGER_UNITS.test(unit) && !DECIMAL_UNITS.test(unit)) return null;
    return INTEGER_UNITS.test(unit) && !Number.isInteger(n) ? null : n;
  }
  function money(value) {
    var m = text(value).match(/^\$\s*((?:\d{1,3}(?:,\d{3})+|\d+)\.\d{2})$/);
    var n = m ? Math.round(Number(m[1].replace(/,/g, '')) * 100) : null;
    return Number.isSafeInteger(n) && n > 0 && n < 100000000 ? n : null;
  }
  function targetOf(value) {
    var m = String(value || '').match(/(?:WebForm_PostBackOptions|__doPostBack)\(\s*["']([^"']+)["']/);
    return m ? m[1] : '';
  }
  function signedIn(page) { return !!page.querySelector('a[href*="SignOut=1"],a[href*="signout=1"]'); }
  function login(page) {
    if (!signedIn(page)) return '';
    var names = Array.from(page.querySelectorAll('.formPageHeader')).map(function (e) {
      return text(e.textContent).match(/^Change (?:password|details) for user\s+["']([^"']+)["']$/i)?.[1].toLowerCase() || '';
    }).filter(Boolean);
    return names.length && new Set(names).size === 1 ? names[0] : '';
  }
  function nativeUnit(row, input) {
    var explicit = row.querySelector('[data-title="Per"],[data-title="UOM"],.productPer,.unit-of-measure,.wl-qty-unit');
    var wrap = input?.closest('.float-right');
    return text(row.getAttribute('data-wl-cart-unit') || explicit?.textContent || (wrap && Array.from(wrap.childNodes).filter(function (n) { return n.nodeType === 3; }).map(function (n) { return n.textContent; }).join(' '))).toLowerCase();
  }
  function cart(page) {
    var rows = Array.from(page.querySelectorAll('.shopping-cart-item')).filter(function(row){
      // WebTrack uses the same class for its five-column table heading.
      // Ignore only that exact noninteractive header, never an unreadable line.
      return !!row.querySelector('input,a[href]') || Array.from(row.querySelectorAll('h5')).map(function(e){return text(e.textContent).toLowerCase();}).join('|')!=='product|stock|price|quantity|total';
    }), seen = new Set();
    if (rows.length > 60) fail('unsupported_cart');
    if (!rows.length && !/your (?:shopping )?cart (?:is (?:currently )?)?empty/i.test(text(page.querySelector('.mainContents,#MainLayoutRow,main')?.textContent))) fail('unreadable_cart');
    var items = rows.map(function (row) {
      var links = Array.from(row.querySelectorAll('a[href]')).filter(function (e) { return pidOf(e.getAttribute('href')); });
      var link = links.find(function (e) { return text(e.textContent); }) || links[0];
      var input = row.querySelector('input[id*="_qty_"]:not([id$="_ClientState"])');
      var pid = link && pidOf(link.getAttribute('href')), unit = nativeUnit(row, input), n = input && Number(input.value);
      if (!pid || !input || !/CartLineControl_[^_]+_qty_\d+$/.test(input.id || '') || input.id.match(/_qty_(\d+)$/)?.[1] !== pid || seen.has(pid) || !Number.isFinite(n) || n <= 0 || n > 1000000 || !unit) fail('unsupported_cart');
      if (Array.from(row.querySelectorAll('input[id$="_txtSpecialProductCode"],input[id$="_txtSpecialProductDescription"]')).some(function (e) { return text(e.value); }) || /customized special order|cut to ship|configured product/i.test(row.textContent)) fail('unsupported_cart');
      seen.add(pid);
      return {pid:pid, code:text(link.textContent).replace(/^SKU\s*/i, ''), name:text(row.querySelector('[data-title="Description"],.description,.ProductDescription,.cart-item-card p.small,.cart-item-card p.text-secondary')?.textContent || link.parentElement?.parentElement?.nextElementSibling?.textContent || link.parentElement?.nextElementSibling?.textContent || link.textContent).slice(0,180), quantity:n, unit:unit, row:row, input:input};
    });
    return {page:page, items:items};
  }
  function signature(items) { return JSON.stringify(items.map(function (i) { return [i.pid, text(i.code).toUpperCase(), i.quantity, i.unit]; }).sort(function (a,b) { return a[0].localeCompare(b[0]); })); }
  function expected(items, action, product, amount) {
    var result = items.map(function (i) { return {pid:i.pid, code:i.code, quantity:i.quantity, unit:i.unit}; });
    var found = result.find(function (i) { return i.pid === product.pid; });
    if (action === 'add') {
      if (found && found.unit !== product.unit) fail('unit_changed');
      if (found) found.quantity = Math.round((found.quantity + amount) * 1000) / 1000;
      else result.push({pid:product.pid, code:product.code, quantity:amount, unit:product.unit});
    } else if (!found) fail('line_missing');
    else if (action === 'set_quantity') found.quantity = amount;
    else if (action === 'remove') result = result.filter(function (i) { return i.pid !== product.pid; });
    else fail('unsupported_action');
    return result;
  }
  function serialize(page) {
    var form = page.querySelector('form'), data = new URLSearchParams();
    if (!form) fail('native_form_missing');
    Array.from(form.elements).forEach(function (el) {
      var kind = String(el.type || '').toLowerCase();
      if (!el.name || el.disabled || ['submit','button','image','reset','file'].includes(kind) || (['checkbox','radio'].includes(kind) && !el.checked)) return;
      if (el.tagName === 'SELECT' && el.multiple) Array.from(el.selectedOptions).forEach(function (o) { data.append(el.name,o.value); });
      else data.append(el.name,el.value || '');
    });
    return {form:form,data:data};
  }
  function postData(page, action, product, amount) {
    var bits = serialize(page), control, input;
    if (action === 'add') { control = page.querySelector('[id$="_AddProductButton"]'); input = page.querySelector('input[id$="_qty_'+product.pid+'"]'); }
    else {
      var line = cart(page).items.find(function (i) { return i.pid === product.pid; });
      if (!line) fail('line_missing');
      input = line.input;
      control = line.row.querySelector('[id$="_'+(action === 'remove' ? 'del' : 'refQty')+'_'+product.pid+'"]');
    }
    if (!control || control.disabled || control.getAttribute('aria-disabled') === 'true' || !input?.name) fail('native_action_missing');
    var target = targetOf(control.getAttribute('href') || control.getAttribute('onclick'));
    var allowed = action === 'add' ? /\$AddProductButton$/ : new RegExp('\\$CartLineControl_[^$]+\\$'+(action === 'remove' ? 'del' : 'refQty')+'_'+product.pid+'$');
    if (!allowed.test(target)) fail('native_action_invalid');
    var path = action === 'add' ? '/ProductDetail.aspx?pid='+product.pid : '/ShoppingCart.aspx';
    var url = new URL(bits.form.getAttribute('action') || path, ORIGIN+path);
    if (url.origin !== ORIGIN || url.pathname.toLowerCase() !== path.split('?')[0].toLowerCase() || (action === 'add' && url.searchParams.get('pid') && url.searchParams.get('pid') !== product.pid)) fail('native_action_invalid');
    bits.data.set('__EVENTTARGET',target); bits.data.set('__EVENTARGUMENT','');
    if (action !== 'remove') {
      bits.data.set(input.name,String(amount));
      var stateInput = page.getElementById(input.id+'_ClientState');
      if (stateInput?.name) {
        var state; try { state = JSON.parse(stateInput.value || '{}'); } catch (_) { fail('native_quantity_invalid'); }
        state.validationText = state.valueAsString = state.lastSetTextBoxValue = String(amount);
        bits.data.set(stateInput.name,JSON.stringify(state));
      }
    }
    return {url:url.href,body:bits.data.toString()};
  }
  function product(page, pid) {
    var input = page.querySelector('input[id$="_qty_'+pid+'"]'), add = page.querySelector('[id$="_AddProductButton"]');
    var unit = text(page.querySelector('.productPerSegment')?.textContent).toLowerCase();
    if (!input || !add || add.disabled || page.querySelector('[id$="_btnSpecialOrder"]') || Array.from(page.querySelectorAll('input[id$="_txtSpecialProductCode"],input[id$="_txtSpecialProductDescription"]')).some(function (e) { return text(e.value); })) fail('product_needs_native_page');
    if (!INTEGER_UNITS.test(unit) && !DECIMAL_UNITS.test(unit)) fail('product_needs_native_page');
    var codeLine = Array.from(page.querySelectorAll('.formPageHeader')).map(function (e) { return text(e.textContent); }).find(function (s) { return /^Product Code:/i.test(s); });
    var code=text(codeLine).replace(/^Product Code:\s*/i,'');
    if (!code || /epallet|e-pallet|wdoor/i.test(code) || PALLET_PRODUCTS.has(pid)) fail('product_needs_native_page');
    var cents = money(page.querySelector('.productPriceSegment')?.textContent);
    if (cents === null) fail('price_unavailable');
    return {image:safeImage(page.getElementById('ctl00_PageBody_productDetail_ProductImage')?.getAttribute('src')),pid:pid, code:code, name:text(page.querySelector('.productDescriptionOnThisPageFull,#wl-product-title,h1,[id$="ProductName"]')?.textContent).slice(0,180) || 'Product '+pid, unit:unit, price:cents};
  }
  function parseIntent(value) {
    var s = text(typeof value === 'string' ? value : value?.message || value?.msg || value?.text).slice(0,1000);
    if (!s || /\b(?:do not|don't|dont|never|not yet|cancel)\b/i.test(s)) return null;
    if (/\b(?:how (?:do|can|would)|what happens|if I|if you)\b/i.test(s) && !/\b(?:cart|basket|checkout)\b/i.test(s)) return null;
    if ((s.match(/\b(?:sku|product code|item number)\b/gi) || []).length>1) return {action:'manual'};
    if (/\b(?:checkout|check out|place.{0,15}order|submit.{0,15}order|complete.{0,15}order|card details|payment help)\b/i.test(s)) return {action:'guide'};
    if (/\b(?:show|view|review|open|what(?:'s| is) in)\b.{0,25}\b(?:my |the )?(?:cart|basket)\b/i.test(s)) return {action:'view_cart'};
    var action = /\b(?:remove|delete)\b/i.test(s) && /\b(?:cart|basket|sku|products?|items?|it|that|this|those|them)\b/i.test(s) ? 'remove' : /\b(?:change|set|update|make)\b/i.test(s) && /\b(?:quantity|qty|to \d)\b/i.test(s) ? 'set_quantity' : '';
    if (!action) return null;
    if (/\b(?:empty|clear|all items|everything|all products)\b/i.test(s) || /\b(?:remove|delete)\s+\d+\s+(?:of|from)\b/i.test(s)) return {action:'manual'};
    var q = s.match(/\b(?:to|quantity|qty)\s*(?:of|is|:|=)?\s*(\d+(?:\.\d{1,3})?)(?![\da-z]|\.\d)/i);
    if (action === 'set_quantity' && (!q || Number(q[1]) <= 0 || Number(q[1]) > 1000)) return {action:'manual'};
    return {action:action, quantity:q ? Number(q[1]) : null, text:s};
  }
  function resolveLine(items, intent) {
    var pid = pidOf((intent.text.match(/https?:\/\/[^\s<>"']+/i) || [])[0]);
    if (pid) return items.filter(function (i) { return i.pid === pid; });
    var explicit = intent.text.match(/\b(?:sku|product code|item number|product(?:\s+sku)?|item)\s*#?\s*([a-z0-9][a-z0-9_-]{1,79})\b/i)?.[1];
    if (explicit) return items.filter(function (i) { return i.code.toLowerCase() === explicit.toLowerCase(); });
    return items.filter(function (i) { return i.code && new RegExp('(?:^|[^a-z0-9_-])'+i.code.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?:$|[^a-z0-9_-])','i').test(intent.text); });
  }
  function stage(page) {
    if (page.getElementById('ctl00_PageBody_CompleteCheckoutButton')) return 'review';
    if (page.getElementById('ctl00_PageBody_btnContinue_CardOnFileView') || page.getElementById('ctl00_PageBody_ddlCardsOnFile') || page.getElementById('ctl00_PageBody_rbStoredCard')) return 'payment';
    if (page.getElementById('ctl00_PageBody_btnContinue_DeliveryAndPromotionCodesView')) return 'shipping';
    if (page.getElementById('ctl00_PageBody_SaleTypeSelector_rbCollectLater') || page.getElementById('ctl00_PageBody_DeliveryAddress_Postcode')) return 'details';
    return 'cart';
  }
  function parseList(value,force) {
    var raw=String(typeof value==='string'?value:value?.message || value?.msg || value?.text || '').replace(/\r/g,'');
    var lines=raw.split(/\n|;/).map(function(s){return s.trim().replace(/^[•*–-]\s+/,'').replace(/^\d+[.)]\s+/,'');}).filter(Boolean);
    var request=/\b(?:add|put|build|make|create|fill)\b[\s\S]{0,180}\b(?:cart|basket|list|these|following)\b/i.test(raw) || /\b(?:shopping|materials?|order) list\b/i.test(raw);
    var quantityLines=lines.length>=2 && lines.every(function(line){return /^\d+(?:\.\d{1,3})?\s+[x×]\s+\S/i.test(line) || /\b(?:qty|quantity)\s*[:=]?\s*\d+(?:\.\d{1,3})?\s*$/i.test(line);});
    if(!force && ((!request && !quantityLines) || lines.length<2 || /\b(?:do not|don't|cancel|not yet)\b/i.test(raw)))return null;
    lines=lines.filter(function(s){return !/^(?:(?:please|can you|could you|hey)[ ,]*)?(?:(?:add|put|build|make|create|fill)[^\d]{0,130}(?:cart|basket|list|these|following)[^\d]{0,60}|(?:shopping|materials?|order) list)[:.!?]*$/i.test(s);});
    if(!lines.length || lines.length>10 || raw.length>6000)return {error:'Paste up to 10 items, one per line, with a quantity for each.'};
    var rows=lines.map(function(line,index){
      var query=line,n='',m=line.match(/\b(?:qty|quantity)\s*(?:of|is|:|=)?\s*([+-]?\d[\w./-]*)\s*$/i) || line.match(/\s+[x×]\s*([+-]?\d[\w./-]*)\s*$/i);
      if(m){n=m[1];query=line.slice(0,m.index).trim();}
      else {m=line.match(/^([+-]?\d[\w./-]*)\s+(?:[x×]\s+)?(.+)$/i);if(m && !/^(?:in(?:ch(?:es)?)?|ft|feet|foot|mm|cm|oz|ounces?|lb|gal)\b/i.test(m[2])){n=m[1];query=m[2];}}
      query=query.replace(/^(?:of\s+)/i,'').trim();
      var explicit=query.match(/\b(?:sku|product code|item number)\s*#?\s*([a-z0-9][a-z0-9_-]{1,79})\b/i)?.[1] || (query.match(/^#?([a-z0-9][a-z0-9_-]{1,79})$/i)?.[1] || '');
      return {index:index,original:line,query:query,quantity:n,code:explicit,candidates:[],selected:null,status:'waiting'};
    });
    return {rows:rows};
  }
  function safeImage(value){try{var url=new URL(value);return url.protocol==='https:' && url.hostname==='images-woodsonlumber.sirv.com'?url.href:'';}catch(_){return '';}}
  function browseFollowup(value) {
    var s=text(typeof value==='string'?value:value?.message || value?.msg || value?.text).toLowerCase().replace(/[’']/g,'').replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
    s=s.replace(/^(?:yes|yep|yeah|ok|okay)\s+/,'').replace(/^(?:thats|that is)\s+(?:it|the one)\s+/,'').replace(/^(?:can|could|would)\s+you\s+/,'').replace(/\s+please$/,'');
    return /^(?:show(?: me)? (?:a |the |its |their )?(?:picture|photo|image)s?(?: of (?:it|them|this|that|those))?|how much (?:is|are) (?:it|they|this|that|those|these)(?: each)?|how much does (?:it|this|that) cost|(?:whats|what is) (?:the |my |its |their )?price|show(?: me)? (?:the |my |its |their )?price)$/.test(s);
  }
  function createAdapter(win) {
    var busy = false, plans = new Map(), quotes = new Map(), recoveryPlan=null, reviewSequence=0;
    async function digest(s) { var bytes = await win.crypto.subtle.digest('SHA-256',new win.TextEncoder().encode(s)); return Array.from(new Uint8Array(bytes)).map(function (n) { return n.toString(16).padStart(2,'0'); }).join(''); }
    function read(key,fallback) { try { var raw=win.localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; } catch (_) { fail('storage_unavailable'); } }
    function write(key,value) { try { win.localStorage.setItem(key,JSON.stringify(value)); } catch (_) { fail('storage_unavailable'); } }
    async function nativePage(path, options) {
      var url = new URL(path,ORIGIN), method = options?.method || 'GET';
      if (url.origin !== ORIGIN || !/^\/(?:ShoppingCart|ProductDetail|AccountSettings|AccountInfo_R)\.aspx$/i.test(url.pathname) || (method !== 'GET' && !(method === 'POST' && /^\/(?:ShoppingCart|ProductDetail)\.aspx$/i.test(url.pathname)))) fail('native_destination_invalid');
      var controller=new win.AbortController(), timer=win.setTimeout(function () { controller.abort(); },20000);
      try {
        var r=await win.fetch(url.href,Object.assign({credentials:'same-origin',cache:'no-store',signal:controller.signal},options || {}));
        var final=new URL(r.url || url.href);
        if (!r.ok || final.origin !== ORIGIN || final.pathname.toLowerCase() !== url.pathname.toLowerCase()) fail('native_response_unavailable');
        return new win.DOMParser().parseFromString(await r.text(),'text/html');
      } finally { win.clearTimeout(timer); }
    }
    async function identity(page) {
      if (!signedIn(page)) {
        if (!page.querySelector('a[href*="SignIn"],a[href*="Signin"],a[href*="signin"]')) fail('native_identity_unavailable');
        return {scope:'guest',branch:''};
      }
      var docs=await Promise.all([nativePage('/AccountSettings.aspx'),nativePage('/AccountInfo_R.aspx')]);
      var user=login(docs[0]), header=docs[1].querySelector('.panelAccountInfo .listPageHeader,.accountInfoHeader');
      var branch=text(docs[0].getElementById('ctl00_PageBody_ChangeUserDetailsControl_ddBranch')?.value);
      if (!user || !signedIn(docs[1]) || !text(header?.textContent) || !branch) fail('native_identity_unavailable');
      return {scope:await digest(user+'|'+text(header.textContent)),branch:branch};
    }
    async function snapshot() { var state=cart(await nativePage('/ShoppingCart.aspx')); state.identity=await identity(state.page); state.hash=await digest(signature(state.items)); return state; }
    function allowedState(state,pid,action) {
      if (/^\/ShoppingCart\.aspx$/i.test(win.location.pathname) && stage(win.document)!=='cart')fail('checkout_active');
      if(state.items.some(function(i){return PALLET_PRODUCTS.has(i.pid) || /epallet|e-pallet|wdoor/i.test(i.code);}))fail('unsupported_cart');
      var cuts;try{cuts=JSON.parse(win.sessionStorage.getItem('wl_cut_to_ship_v1') || '{}');}catch(_){fail('unsupported_cart');}
      if(Object.values(cuts).some(function(c){return c && (String(c.productId)===pid || state.items.some(function(i){return String(c.productId)===i.pid || text(c.productCode).toLowerCase()===i.code.toLowerCase();}));}))fail('product_needs_native_page');
      if(action==='add' && win.document.getElementById('wl-buy-now'))fail('other_checkout_active');
    }
    async function checkPolicy(pid,action) {
      if(action==='remove')return;
      var controller=new win.AbortController(),timer=win.setTimeout(function(){controller.abort();},15000);
      try {
        var response=await win.fetch('https://ckunkel510.github.io/WL.github.io/blocked-products.json',{credentials:'omit',cache:'no-store',signal:controller.signal});
        if(!response.ok)fail('policy_unavailable');
        var policy=await response.json();
        if(!Array.isArray(policy.blockedProductIds) || policy.blockedProductIds.some(function(id){return !/^\d+$/.test(String(id));}))fail('policy_unavailable');
        if(policy.blockedProductIds.map(String).includes(pid))fail('product_needs_native_page');
      } finally {win.clearTimeout(timer);}
    }
    function sameIdentity(a,b) { return a.scope===b.scope && a.branch===b.branch; }
    function otherCheckout(scope) {
      try {
        if (win.sessionStorage.getItem('wl_storefront_pilot_pending_v1') || win.sessionStorage.getItem('wl_guest_cart_handoff_v1')) fail('other_checkout_active');
        for (var i=0;i<win.localStorage.length;i++) { var k=win.localStorage.key(i); if (k==='wl_buy_now_pilot_v1:'+scope || k==='wl_buy_now_pilot_v1:cart-draft:'+scope || k==='wl_buy_now_pilot_v1:cart-order:'+scope) fail('other_checkout_active'); }
      } catch (e) { if(e.code)throw e; fail('storage_unavailable'); }
    }
    async function recover(state) {
      var pending=read(PENDING,null);
      if (!pending) return null;
      if (!sameIdentity(pending,state.identity) || pending.expected !== state.hash) fail('previous_change_unconfirmed');
      var result={confirmed:true,action:pending.action,pid:pending.pid,quantity:pending.quantity,id:pending.id,cartLineCount:state.items.length};
      var receipts=read(RECEIPTS,[]).filter(function (r) { return Date.now()-r.at<1800000; });
      receipts.push({id:pending.id,scope:pending.scope,at:Date.now(),result:result}); write(RECEIPTS,receipts.slice(-30));
      win.localStorage.removeItem(PENDING); return result;
    }
    async function review(action,pid,amount) {
      if(busy)fail('helper_busy');
      var sequence=++reviewSequence;
      if (!['add','set_quantity','remove'].includes(action) || !/^[1-9]\d{0,11}$/.test(pid || '')) fail('unsupported_action');
      var state=await snapshot(); await recover(state); otherCheckout(state.identity.scope);allowedState(state,pid,action);await checkPolicy(pid,action);
      var page=await nativePage('/ProductDetail.aspx?pid='+pid),p=product(page,pid);
      if(signedIn(page)!==(state.identity.scope!=='guest'))fail('session_changed');
      p.priceLabel=state.identity.scope==='guest'?'Website price':'Your signed-in website price';
      var verified=await snapshot();
      if(!sameIdentity(state.identity,verified.identity) || state.hash!==verified.hash)fail('cart_changed');
      var line=state.items.find(function (i) { return i.pid===pid; });
      if (action!=='add' && !line) fail('line_missing');
      if (line && line.unit!==p.unit) fail('unit_changed');
      if (action!=='remove' && quantity(amount,p.unit)===null) fail('quantity_invalid');
      var id=win.crypto.randomUUID(), plan={id:id,action:action,pid:pid,quantity:action==='remove'?0:Number(amount),product:p,identity:state.identity,before:state.hash,oldQuantity:line?.quantity || 0,at:Date.now()};
      if(sequence!==reviewSequence)fail('review_expired');
      plans.clear(); plans.set(id,plan);
      return {id:id,action:action,quantity:plan.quantity,oldQuantity:plan.oldQuantity,product:Object.assign({},p)};
    }
    async function mutationLock(identity,work) {
      if (!win.navigator.locks) fail('browser_lock_unavailable');
      return win.navigator.locks.request('wl_customer_cart_mutation_v1',{ifAvailable:true},async function(globalLock){
        if(!globalLock)fail('another_cart_change');
        return win.navigator.locks.request('wl_buy_now_pilot_v1:lock:'+identity.scope,{ifAvailable:true},async function(lock){
          if(!lock)fail('other_checkout_active');return work();
        });
      });
    }
    async function applyPlan(plan,ignoreVisible) {
      var state=await snapshot(),resolved=await recover(state);
      var receipt=read(RECEIPTS,[]).find(function(r){return r.id===plan.id && r.scope===state.identity.scope;});
      if(receipt)return receipt.result;if(resolved?.id===plan.id)return resolved;
      otherCheckout(state.identity.scope);allowedState(state,plan.pid,plan.action);await checkPolicy(plan.pid,plan.action);
      if(!sameIdentity(plan.identity,state.identity))fail('session_changed');
      if(plan.before!==state.hash)fail('cart_changed');
      if(!ignoreVisible && /^\/ShoppingCart\.aspx$/i.test(win.location.pathname) && stage(win.document)==='cart' && signature(cart(win.document).items)!==signature(state.items))fail('unsaved_cart_changes');
      var page=await nativePage('/ProductDetail.aspx?pid='+plan.pid),fresh=product(page,plan.pid);
      if(signedIn(page)!==(plan.identity.scope!=='guest'))fail('session_changed');
      if(fresh.price!==plan.product.price || fresh.unit!==plan.product.unit || fresh.code!==plan.product.code)fail('price_changed');
      var latest=await snapshot();
      if(!sameIdentity(plan.identity,latest.identity) || latest.hash!==plan.before)fail('cart_changed');
      allowedState(latest,plan.pid,plan.action);
      var wanted=expected(latest.items,plan.action,fresh,plan.quantity);
      var post=postData(plan.action==='add'?page:latest.page,plan.action,fresh,plan.quantity);
      write(PENDING,{id:plan.id,scope:plan.identity.scope,branch:plan.identity.branch,action:plan.action,pid:plan.pid,quantity:plan.quantity,expected:await digest(signature(wanted)),at:Date.now()});
      await nativePage(post.url,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded; charset=UTF-8'},body:post.body});
      return recover(await snapshot());
    }
    async function confirm(id) {
      if(busy)fail('helper_busy');var plan=plans.get(id);
      if(!plan || plan.entries || Date.now()-plan.at>MAX_AGE)fail('review_expired');
      busy=true;try{return await mutationLock(plan.identity,async function(){var result=await applyPlan(plan,false);plans.delete(id);return result;});}finally{busy=false;}
    }
    function progress(callback,value){try{callback?.(value);}catch(_){}}
    async function quoteProducts(refs) {
      if(busy)fail('helper_busy');
      if(!Array.isArray(refs) || !refs.length || refs.length>10)fail('list_invalid');
      var state=await snapshot();await recover(state);otherCheckout(state.identity.scope);
      var output=[];
      for(var ref of refs){
        if(!/^[1-9]\d{0,11}$/.test(ref.pid || ''))fail('unsupported_action');
        try{allowedState(state,ref.pid,'add');await checkPolicy(ref.pid,'add');
          var page=await nativePage('/ProductDetail.aspx?pid='+ref.pid),p=product(page,ref.pid);
          if(signedIn(page)!==(state.identity.scope!=='guest'))fail('session_changed');
          if(ref.code && ref.code.toLowerCase()!==p.code.toLowerCase())fail('product_needs_native_page');
          p.priceLabel=state.identity.scope==='guest'?'Website price':'Your signed-in website price';output.push({pid:ref.pid,product:p});
        }catch(e){if((e.code || e.message)==='session_changed')throw e;output.push({pid:ref.pid,error:errorText(e)});}
      }
      var latest=await snapshot();if(!sameIdentity(state.identity,latest.identity) || state.hash!==latest.hash)fail('cart_changed');
      quotes.clear();
      output.forEach(function(q){if(!q.product)return;var id=win.crypto.randomUUID();quotes.set(id,{product:Object.assign({},q.product),identity:state.identity,at:Date.now()});q.quoteId=id;});
      return output;
    }
    async function addQuoted(id,amount) {
      if(busy)fail('helper_busy');
      var quote=quotes.get(id);
      if(!quote || Date.now()-quote.at<0 || Date.now()-quote.at>MAX_AGE)fail('quote_expired');
      if(quantity(amount,quote.product.unit)===null)fail('quantity_invalid');
      quotes.delete(id);
      var plan=await review('add',quote.product.pid,amount),stored=plans.get(plan.id),p=plan.product;
      if(!stored || !sameIdentity(quote.identity,stored.identity)){plans.delete(plan.id);fail('session_changed');}
      if(p.price!==quote.product.price || p.unit!==quote.product.unit || p.code!==quote.product.code){plans.delete(plan.id);fail('price_changed');}
      return confirm(plan.id);
    }
    async function reviewBatch(refs,callback) {
      if(busy)fail('helper_busy');
      var sequence=++reviewSequence;
      if(!Array.isArray(refs) || !refs.length || refs.length>10 || new Set(refs.map(function(r){return r.pid;})).size!==refs.length)fail('list_invalid');
      var state=await snapshot();await recover(state);otherCheckout(state.identity.scope);var entries=[];
      for(var ref of refs){
        if(!/^[1-9]\d{0,11}$/.test(ref.pid || ''))fail('unsupported_action');
        allowedState(state,ref.pid,'add');await checkPolicy(ref.pid,'add');
        var page=await nativePage('/ProductDetail.aspx?pid='+ref.pid),p=product(page,ref.pid);
        if(signedIn(page)!==(state.identity.scope!=='guest'))fail('session_changed');
        if(ref.code && p.code.toLowerCase()!==ref.code.toLowerCase())fail('product_needs_native_page');
        if(quantity(ref.quantity,p.unit)===null)fail('quantity_invalid');
        var line=state.items.find(function(i){return i.pid===ref.pid;});if(line && line.unit!==p.unit)fail('unit_changed');
        p.priceLabel=state.identity.scope==='guest'?'Website price':'Your signed-in website price';
        entries.push({pid:ref.pid,quantity:Number(ref.quantity),product:p,oldQuantity:line?.quantity || 0});
        progress(callback,{phase:'review',complete:entries.length,total:refs.length});
      }
      var latest=await snapshot();if(!sameIdentity(state.identity,latest.identity) || state.hash!==latest.hash)fail('cart_changed');
      if(sequence!==reviewSequence)fail('review_expired');
      var plan={id:win.crypto.randomUUID(),entries:entries,identity:state.identity,before:state.hash,at:Date.now()};
      plans.clear();plans.set(plan.id,plan);
      return {id:plan.id,entries:entries.map(function(e){return {pid:e.pid,quantity:e.quantity,oldQuantity:e.oldQuantity,product:Object.assign({},e.product)};})};
    }
    async function confirmBatch(id,callback) {
      if(busy)fail('helper_busy');var plan=plans.get(id),done=[];
      if(!plan?.entries || Date.now()-plan.at>MAX_AGE)fail('review_expired');
      busy=true;
      try{return await mutationLock(plan.identity,async function(){
        var state=await snapshot();await recover(state);otherCheckout(state.identity.scope);
        if(!sameIdentity(plan.identity,state.identity))fail('session_changed');if(state.hash!==plan.before)fail('cart_changed');
        var visible=/^\/ShoppingCart\.aspx$/i.test(win.location.pathname)?signature(cart(win.document).items):null;
        if(visible!==null && visible!==signature(state.items))fail('unsaved_cart_changes');
        // Validate every approved price before the first mutation; each line is checked again immediately before its own POST.
        for(var e of plan.entries){
          allowedState(state,e.pid,'add');await checkPolicy(e.pid,'add');var page=await nativePage('/ProductDetail.aspx?pid='+e.pid),p=product(page,e.pid);
          if(signedIn(page)!==(plan.identity.scope!=='guest'))fail('session_changed');
          if(p.price!==e.product.price || p.unit!==e.product.unit || p.code!==e.product.code)fail('price_changed');
          progress(callback,{phase:'checking',complete:plan.entries.indexOf(e)+1,total:plan.entries.length});
        }
        var before=plan.before,expectedItems=state.items;
        for(var e of plan.entries){
          if(visible!==null && visible!==signature(cart(win.document).items))fail('unsaved_cart_changes');
          var linePlan={id:win.crypto.randomUUID(),identity:plan.identity,before:before,pid:e.pid,product:e.product,quantity:e.quantity,action:'add'};
          var wanted=expected(expectedItems,'add',e.product,e.quantity);
          var expectedHash=await digest(signature(wanted));
          var result=await applyPlan(linePlan,done.length>0);if(!result?.confirmed)fail('previous_change_unconfirmed');
          done.push({pid:e.pid,quantity:e.quantity});
          var current=await snapshot();if(!sameIdentity(plan.identity,current.identity))fail('session_changed');if(current.hash!==expectedHash)fail('cart_changed');before=expectedHash;expectedItems=wanted;
          progress(callback,{phase:'adding',complete:done.length,total:plan.entries.length});
        }
        return {confirmed:true,items:done};
      });}catch(e){e.confirmedItems=done.slice();throw e;}finally{plans.delete(id);busy=false;}
    }
    async function inspect() { var state=await snapshot(); await recover(state); return state.items.map(function (i) { return {pid:i.pid,code:i.code,name:i.name,quantity:i.quantity,unit:i.unit}; }); }
    async function reviewRecovery() {
      var state=await snapshot(),pending=read(PENDING,null);
      if(!pending || !sameIdentity(pending,state.identity))fail('session_changed');
      recoveryPlan={id:win.crypto.randomUUID(),pendingId:pending.id,hash:state.hash,identity:state.identity,at:Date.now()};
      return {id:recoveryPlan.id,items:state.items.map(function(i){return {code:i.code,name:i.name,quantity:i.quantity,unit:i.unit};})};
    }
    async function acknowledgeRecovery(id) {
      var plan=recoveryPlan;if(!plan || plan.id!==id || Date.now()-plan.at>MAX_AGE)fail('review_expired');
      if(!win.navigator.locks)fail('browser_lock_unavailable');
      return win.navigator.locks.request('wl_customer_cart_mutation_v1',{ifAvailable:true},async function(lock){
        if(!lock)fail('another_cart_change');
        var state=await snapshot(),pending=read(PENDING,null);
        if(!pending || pending.id!==plan.pendingId || !sameIdentity(state.identity,plan.identity) || state.hash!==plan.hash)fail('cart_changed');
        var receipts=read(RECEIPTS,[]);receipts.push({id:pending.id,scope:pending.scope,at:Date.now(),result:{id:pending.id,confirmed:false,manualReview:true}});
        write(RECEIPTS,receipts.slice(-30));win.localStorage.removeItem(PENDING);plans.clear();recoveryPlan=null;return true;
      });
    }
    return {review:review,confirm:confirm,quoteProducts:quoteProducts,addQuoted:addQuoted,reviewBatch:reviewBatch,confirmBatch:confirmBatch,inspect:inspect,reviewRecovery:reviewRecovery,acknowledgeRecovery:acknowledgeRecovery};
  }
  var ERRORS={cart_changed:'Your cart changed while you were reviewing. Review the current cart before trying again.',unsaved_cart_changes:'Your visible cart has unsaved changes. Update or refresh the cart, then review again.',session_changed:'Your sign-in, account or store changed. Open your cart and review again.',price_changed:'The native price or selling unit changed. Review the item again before confirming.',review_expired:'This review expired. Review the current item again.',previous_change_unconfirmed:'A previous cart change could not be confirmed. Check your native cart before doing anything else.',product_needs_native_page:'This product needs its native options. Open the product page to choose them.',unsupported_cart:'This cart includes a line the helper cannot safely change. Use the native cart controls.',quantity_invalid:'Enter a supported quantity from 0.001 to 1,000 using the product’s selling unit. Whole units require whole quantities.',other_checkout_active:'Finish or cancel the other shopping or checkout action first.',native_identity_unavailable:'Your current WebTrack session could not be verified. Use the native cart or sign in again.'};
  ERRORS.list_invalid='Use up to 10 different products in one list. Review repeated products and quantities before continuing.';
  ERRORS.price_unavailable='WebTrack did not supply a confirmed selling price for this item. Open the product page or ask Woodson staff to verify it.';
  ERRORS.quote_expired='This product price view expired. Refresh the product details before adding it.';
  ERRORS.checkout_active='Return to the native cart before changing items. The helper cannot change a cart while checkout is open.';
  function errorText(e) { return ERRORS[e?.code || e?.message] || 'The helper could not confirm this change. Check your native cart before trying again.'; }
  function boot(win) {
    if (!win || win.top!==win || win.location.origin!==ORIGIN || !/^\/(?:Default|Products|ProductDetail|ShoppingCart|SignIn)\.aspx$/i.test(win.location.pathname)) return null;
    if(win.__WLCustomerCartClient)return win.__WLCustomerCartClient;
    return win.__WLCustomerCartClient=createClient(win,win.document,createAdapter(win));
  }
  function createClient(win,doc,adapter) {
    var panel=null, activePlan=null, generation=0, locked=false, lastFocus=null, observer=null, lastRequest=null, launcher=null, chatOpen=false, shopping=null, catalogRefs=[], catalogAt=0, listPanel=null, publicImages=Object.create(null), publicLookups=Object.create(null), publicProducts=Object.create(null);
    function element(tag,content) { var e=doc.createElement(tag); if(content)e.textContent=content; return e; }
    function button(label,work) { var b=element('button',label); b.type='button'; b.addEventListener('click',work); return b; }
    function updateLauncher() { if(launcher){launcher.hidden=!!panel || chatOpen;launcher.textContent=lastRequest?'Review cart change':'Cart review';} }
    function collapse() { if(locked)return false; generation++;activePlan=null;panel?.remove();panel=null;updateLauncher();lastFocus?.focus?.();return true; }
    function close() { if(locked)return;lastRequest=null;if(shopping)shopping.cancelled=true;shopping=null;collapse(); }
    function resume() {
      if(locked)return;
      if(shopping)return drawList();
      if(lastRequest && Date.now()-lastRequest.at>=0 && Date.now()-lastRequest.at<900000) return showReview(lastRequest.action,lastRequest.pid,lastRequest.amount,lastRequest.code);
      lastRequest=null;return cartView();
    }
    function surface(title) {
      panel?.remove(); activePlan=null; lastFocus=doc.activeElement;
      if(!doc.getElementById('wl-customer-cart-style')) {
        var style=element('style'); style.id='wl-customer-cart-style'; style.textContent='#wl-customer-cart-helper{position:fixed;left:16px;bottom:18px;z-index:2147483647;width:min(420px,calc(100vw - 32px));max-height:75vh;overflow:auto;background:#fff;color:#241e20;border:1px solid #cfb8bd;border-radius:16px;box-shadow:0 12px 42px #0004;padding:18px;font:15px/1.45 system-ui,sans-serif;box-sizing:border-box}#wl-customer-cart-helper *{box-sizing:border-box}#wl-customer-cart-helper h2{font-size:20px;line-height:1.2;margin:0 35px 12px 0;color:#65051d}#wl-customer-cart-helper button,#wl-customer-cart-helper a{min-height:44px;display:inline-flex;align-items:center;justify-content:center;gap:5px;padding:9px 12px;margin:5px 6px 0 0;border:1px solid #cbbfc2;border-radius:8px;background:#fff;color:#65051d;font:600 14px system-ui;text-decoration:none;cursor:pointer}#wl-customer-cart-helper button:disabled{opacity:.55;cursor:wait}#wl-customer-cart-helper button[data-primary]{background:#65051d;color:#fff;border-color:#65051d}#wl-customer-cart-helper button:focus-visible,#wl-customer-cart-helper a:focus-visible{outline:3px solid #337cb1;outline-offset:2px}#wl-customer-cart-helper [data-close]{position:absolute;top:8px;right:7px;min-width:40px;margin:0;padding:5px;border:0;font-size:21px}#wl-customer-cart-helper p{margin:8px 0}#wl-customer-cart-helper li{margin:7px 0}#wl-customer-cart-helper [data-status]{padding:8px 0}#wl-customer-cart-helper [data-muted]{color:#655b5e;font-size:13px}'; style.textContent+='#wl-customer-cart-helper[data-wide]{width:min(650px,calc(100vw - 32px));max-height:85vh}#wl-customer-cart-helper .wl-helper-product{display:flex;align-items:center;gap:16px;background:#f8f6f2;border:1px solid #e7e0dc;border-radius:12px;padding:12px;margin:12px 0}#wl-customer-cart-helper .wl-helper-product img{width:82px;height:82px;object-fit:contain;border-radius:8px;background:#fff;flex:none}#wl-customer-cart-helper .wl-helper-product p{margin:4px 0}#wl-customer-cart-helper .wl-helper-product strong{display:block}#wl-customer-cart-helper .wl-helper-product small{display:block;color:#655b5e}#wl-customer-cart-helper .wl-helper-price{font-size:21px;font-weight:750;color:#65051d}#wl-customer-cart-helper .wl-helper-list-row{border-top:1px solid #e4dadc;padding:14px 0}#wl-customer-cart-helper h3{font-size:15px;margin:0 0 9px}#wl-customer-cart-helper textarea{width:100%;padding:12px;margin:7px 0;border:1px solid #b7a9ab;border-radius:10px;font:15px/1.5 system-ui;resize:vertical}#wl-customer-cart-helper input{min-height:44px;border:1px solid #b7a9ab;border-radius:8px;padding:8px;font:15px system-ui;max-width:100%}#wl-customer-cart-helper input[type=number]{width:95px;margin-left:8px}@media(max-width:600px){#wl-customer-cart-helper,#wl-customer-cart-helper[data-wide]{left:8px;bottom:max(8px,env(safe-area-inset-bottom));width:calc(100vw - 16px);max-height:88dvh;border-radius:18px;padding:16px}#wl-customer-cart-helper .wl-helper-product img{width:68px;height:68px}}'; style.textContent+='#wl-customer-cart-helper .wl-helper-browse-product{border-top:1px solid #e7e0dc;padding:8px 0 16px}#wl-customer-cart-helper .wl-helper-browse-product:first-of-type{border-top:0}#wl-customer-cart-helper .wl-helper-browse-product .wl-helper-product img{width:104px;height:104px}#wl-customer-cart-helper details{margin:12px 0;padding:10px 12px;border:1px solid #e7e0dc;border-radius:10px;background:#faf8f5}#wl-customer-cart-helper summary{min-height:32px;cursor:pointer;font-weight:650;color:#65051d}#wl-customer-cart-helper dt{font-weight:650;margin-top:8px}#wl-customer-cart-helper dd{margin-left:0}#wl-customer-cart-helper[data-browsing]{display:flex;flex-direction:column;overflow:hidden}#wl-customer-cart-helper[data-browsing] h2{flex-shrink:0}#wl-customer-cart-helper .wl-helper-browse-body{min-height:0;overflow:auto;overscroll-behavior:contain;flex:1 1 auto;padding-right:2px}#wl-customer-cart-helper[data-browsing] [data-back-chat]{flex-shrink:0;width:100%;margin:12px 0 0;background:#65051d;color:#fff;border-color:#65051d}'; doc.head.appendChild(style);
      }
      panel=element('section'); panel.id='wl-customer-cart-helper'; panel.setAttribute('role','region'); panel.setAttribute('aria-label','Woodson cart helper');
      var heading=element('h2',title); heading.tabIndex=-1; panel.appendChild(heading);
      var x=button('×',collapse); x.setAttribute('aria-label','Hide cart helper'); x.dataset.close=''; panel.appendChild(x);
      panel.addEventListener('keydown',function(e){if(e.key==='Escape')collapse();}); doc.body.appendChild(panel);updateLauncher();heading.focus();
      try{win.Tawk_API?.minimize?.();}catch(_){}
      return panel;
    }
    function card(p,host) {
      var article=element('article');article.className='wl-helper-product';
      var image=safeImage(p.image || p.imageUrl || publicImages[p.pid]);if(image){var img=element('img');img.src=image;img.alt=p.name || p.title || 'Product';img.loading='lazy';img.referrerPolicy='no-referrer';img.addEventListener('error',function(){img.remove();});article.appendChild(img);}
      var body=element('div');body.appendChild(element('strong',p.name || p.title || 'Product'));body.appendChild(element('p','SKU '+(p.code || p.productCode)));
      if(p.price!==undefined){var price=element('p','$'+(p.price/100).toFixed(2)+' / '+p.unit);price.className='wl-helper-price';body.appendChild(price);body.appendChild(element('small',p.priceLabel || 'Website price checked in your current session'));}
      article.appendChild(body);(host || panel).appendChild(article);return article;
    }
    function quantityInput(value,label,work) {
      var wrap=element('label','Quantity '),input=element('input');input.type='number';input.min='0.001';input.max='1000';input.step='0.001';input.value=String(value || '');input.setAttribute('aria-label',label);input.addEventListener('input',function(){work(input.value);});wrap.appendChild(input);return wrap;
    }
    function listEditor(initial) {
      if(locked)return;generation++;lastRequest=null;surface('Paste your shopping list');panel.dataset.wide='';
      panel.appendChild(element('p','Up to 10 items, one per line. Include quantities; use item numbers when you have them.'));
      var label=element('label','Items and quantities'),input=element('textarea');input.rows=8;input.maxLength=6000;input.value=initial || '';input.placeholder='5 x SKU 6875504\n1 x 9 inch caulk gun\n2 x SKU 1441328';input.setAttribute('aria-label','Shopping list');label.appendChild(input);panel.appendChild(label);
      var start=button('Find my items',function(){var parsed=parseList(input.value,true);if(parsed.error){status(parsed.error,true);return;}startList(parsed);});start.dataset.primary='';panel.appendChild(start);panel.appendChild(button('Cancel',close));backToChat();
    }
    function pickedRows(){return shopping?.rows.filter(function(r){return r.selected && !r.omitted;}) || [];}
    function drawList() {
      if(!shopping)return listEditor();surface('Your shopping list');panel.dataset.wide='';listPanel=panel;
      var current=shopping;current.progress=status(current.working?'Matching your list… '+current.complete+' of '+current.rows.length+' checked.':'Choose matches, then check the selected items and your current website prices.');
      current.progress.setAttribute('aria-live','polite');
      var count=element('p',pickedRows().length+' of '+current.rows.length+' lines selected');count.dataset.muted='';panel.appendChild(count);
      current.rows.forEach(function(row){
        var section=element('div');section.className='wl-helper-list-row';panel.appendChild(section);section.appendChild(element('h3',(row.index+1)+'. '+row.original));
        if(current.working){section.appendChild(element('p',row.status==='done'?'Match search complete':row.status==='searching'?'Searching…':'Waiting to search'));return;}
        section.appendChild(quantityInput(row.quantity,'Quantity for list item '+(row.index+1),function(v){row.quantity=v;}));
        if(row.omitted){section.appendChild(element('p','Skipped'));section.appendChild(button('Include this item',function(){row.omitted=false;drawList();}));return;}
        if(row.selected){card(row.selected,section);section.appendChild(element('p','Selected — your website price is checked at review.'));section.appendChild(button('Change match',function(){row.selected=null;drawList();}));}
        else {
          if(!row.candidates.length)section.appendChild(element('p',row.error || 'No verified product match. Try an item number or a more specific description.'));
          row.candidates.forEach(function(p){var c=card(p,section);c.appendChild(button('Choose SKU '+p.productCode,function(){row.selected=p;drawList();}));});
          var input=element('input');input.type='text';input.maxLength=240;input.value=row.query;input.setAttribute('aria-label','Search for list item '+(row.index+1));section.appendChild(input);section.appendChild(button('Search again',function(){row.query=input.value.trim();row.code='';row.status='waiting';resolveList(current);}));
        }
        section.appendChild(button('Skip item '+(row.index+1),function(){row.omitted=true;row.selected=null;drawList();}));
      });
      if(!current.working){var review=button('Review selected items & prices',reviewList);review.dataset.primary='';review.disabled=!pickedRows().length;panel.appendChild(review);panel.appendChild(button('Edit pasted list',function(){listEditor(current.rows.map(function(r){return r.quantity+' x '+r.query;}).join('\n'));}));}
      panel.appendChild(button('Cancel list',close));backToChat();
    }
    async function findRow(row,current) {
      if(!row.query || row.query.length>240){row.error='Use a product description or SKU up to 240 characters.';row.status='done';return;}
      row.status='searching';var controller=new win.AbortController(),timer=win.setTimeout(function(){controller.abort();},20000);
      try {
        var response=await win.fetch('https://wl-upsrates.vercel.app/api/ai-product-search',{method:'POST',credentials:'omit',cache:'no-store',signal:controller.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({query:row.code || row.query})});
        if(!response.ok)throw Error('search_unavailable');var data=await response.json();
        row.candidates=(Array.isArray(data.results)?data.results:[]).slice(0,3).map(function(p){var pid=pidOf(p.productUrl);return pid && p.productCode?{pid:pid,productCode:text(p.productCode).slice(0,80),title:text(p.title).slice(0,180),imageUrl:safeImage(p.imageUrl),description:text(p.description).slice(0,1800),features:(Array.isArray(p.features)?p.features:[]).map(function(v){return text(v).slice(0,300);}).filter(Boolean).slice(0,8),specifications:(Array.isArray(p.specifications)?p.specifications:[]).map(function(r){return {name:text(r?.name).slice(0,100),value:text(r?.value).slice(0,400)};}).filter(function(r){return r.name && r.value;}).slice(0,12),detailsStatus:text(p.detailsStatus)}:null;}).filter(Boolean);
        var exact=row.code && row.candidates.filter(function(p){return p.productCode.toLowerCase()===row.code.toLowerCase();});if(exact?.length===1)row.selected=exact[0];
        row.error=data.sensitiveRequest?'Only customer-facing products can be matched. Internal purchasing information is unavailable.':'';
      }catch(_){row.error='Search did not finish. Try this line again or ask Woodson for help.';row.candidates=[];}finally{win.clearTimeout(timer);row.status='done';}
    }
    async function resolveList(current) {
      if(locked || current!==shopping)return;current.working=true;current.complete=current.rows.filter(function(r){return r.status==='done';}).length;drawList();
      var queue=current.rows.filter(function(r){return r.status!=='done';});
      async function worker(){while(queue.length && current===shopping && !current.cancelled){var row=queue.shift();await findRow(row,current);current.complete++;if(listPanel===panel && current.progress)current.progress.textContent='Working on your list… '+current.complete+' of '+current.rows.length+' checked. Nothing has been added yet.';}}
      await Promise.all([worker(),worker()]);current.working=false;if(current===shopping && listPanel===panel)drawList();
    }
    function startList(parsed){if(locked)return;generation++;lastRequest=null;if(shopping)shopping.cancelled=true;shopping={rows:parsed.rows,working:false,complete:0};resolveList(shopping);return true;}
    async function reviewList() {
      if(locked || !shopping || shopping.working)return;var rows=pickedRows(),current=shopping;
      if(!rows.length)return;
      var refs=rows.map(function(r){return {pid:r.selected.pid,code:r.selected.productCode,quantity:r.quantity};});
      if(refs.some(function(r){return !/^\d+(?:\.\d{1,3})?$/.test(r.quantity) || Number(r.quantity)<=0 || Number(r.quantity)>1000;})){status('Enter an explicit quantity from 0.001 to 1,000 for each selected item. Nothing has been added.',true);return;}
      var seq=++generation;surface('Checking your website prices');panel.dataset.wide='';var note=status('Working on '+refs.length+' selected items. Checking your current WebTrack prices and quantities…');
      try {
        var plan=await adapter.reviewBatch(refs,function(p){if(seq===generation)note.textContent='Checking your website prices… '+p.complete+' of '+p.total+'. Nothing has been added yet.';});if(seq!==generation || shopping!==current)return;
        surface('Review '+plan.entries.length+' selected products');panel.dataset.wide='';activePlan=plan;
        panel.appendChild(element('p',rows.length+' of '+current.rows.length+' list lines selected. Only the products below will be added.'));
        var total=0;
        plan.entries.forEach(function(e){var chosen=rows.find(function(r){return r.selected.pid===e.pid;});var p=Object.assign({},e.product,{image:e.product.image || chosen?.selected.imageUrl});card(p);panel.appendChild(element('p','Add '+e.quantity+' '+p.unit+' · Cart quantity '+(Math.round((e.oldQuantity+e.quantity)*1000)/1000)));total+=Math.round(e.product.price*e.quantity);});
        panel.appendChild(element('strong','Items subtotal $'+(total/100).toFixed(2)));panel.appendChild(element('p','Tax and fulfillment charges are confirmed at checkout.'));
        var confirm=button('Confirm add selected items',async function(){
          if(locked || activePlan!==plan)return;locked=true;confirm.disabled=true;panel.querySelectorAll('button').forEach(function(b){b.disabled=true;});var progressNote=status('Checking all approved prices before adding anything…');
          try{var result=await adapter.confirmBatch(plan.id,function(p){progressNote.textContent=p.phase==='adding'?'Added and verified '+p.complete+' of '+p.total+' products…':'Rechecking prices '+p.complete+' of '+p.total+'…';});if(!result?.confirmed)fail('previous_change_unconfirmed');shopping=null;activePlan=null;surface('Selected items added');status('WebTrack confirmed '+result.items.length+' products. Existing cart items and quantities were preserved.');link('View current cart','/ShoppingCart.aspx');panel.appendChild(button('Guide checkout',guide));backToChat();
            if(/^\/ShoppingCart\.aspx$/i.test(win.location.pathname) && stage(doc)==='cart'){try{win.sessionStorage.setItem(FLASH,String(Date.now()));win.location.reload();}catch(_){}}
          }catch(e){shopping=null;activePlan=null;surface('List stopped — check your cart');status((e.confirmedItems?.length || 0)+' products confirmed before the stop. '+errorText(e)+' The rest of this list was not retried.',true);link('Open native cart','/ShoppingCart.aspx');recoveryButton(e);backToChat();}finally{locked=false;}
        });confirm.dataset.primary='';panel.appendChild(confirm);panel.appendChild(button('Back to list',drawList));panel.appendChild(button('Cancel list',close));backToChat();
      }catch(e){if(seq===generation){drawList();status(errorText(e)+' Nothing was added.',true);}}
    }
    function rememberProducts(refs){
      catalogRefs=refs.filter(function(p){return p && /^[1-9]\d{0,11}$/.test(p.pid || '');}).slice(0,3);
      catalogAt=Date.now();
      catalogRefs.forEach(function(ref){if(publicLookups[ref.pid])return;var row={query:ref.pid,code:'',candidates:[]};
        publicLookups[ref.pid]=findRow(row).then(function(){var exact=row.candidates.filter(function(p){return p.pid===ref.pid;});if(exact.length===1){publicImages[ref.pid]=exact[0].imageUrl;publicProducts[ref.pid]=exact[0];}else delete publicLookups[ref.pid];});
      });
    }
    async function importList(entries){
      if(locked || !Array.isArray(entries) || !entries.length || entries.length>10)return false;
      if(shopping)shopping.cancelled=true;lastRequest=null;generation++;
      var current=shopping={rows:entries.map(function(row,i){return {index:i,original:'Item '+(i+1),query:'',quantity:String(row.quantity || ''),code:String(row.exactCode || ''),candidates:[],selected:null,status:'waiting'};}),working:true,complete:0,cancelled:false};drawList();
      for(var i=0;i<entries.length;i++){
        var row=current.rows[i],found=await Promise.all(entries[i].refs.map(async function(ref){var lookup={query:ref.pid,code:'',candidates:[]};try{await findRow(lookup);return lookup.candidates.find(p=>p.pid===ref.pid) || null;}catch(_){return null;}}));
        if(shopping!==current || current.cancelled)return false;
        row.candidates=found.filter(Boolean);row.status='done';if(row.code){var exact=row.candidates.filter(p=>p.productCode.toLowerCase()===row.code.toLowerCase());if(exact.length===1)row.selected=exact[0];}
        if(row.selected)row.original=row.selected.productCode+' · '+row.selected.title;
        current.complete++;drawList();
      }
      current.working=false;drawList();return true;
    }
    function freshCatalog(){return catalogRefs.length && Date.now()-catalogAt>=0 && Date.now()-catalogAt<900000;}
    function publishedFacts(meta,host){
      if(!meta)return;if(meta.description)host.appendChild(element('p',meta.description));
      if(meta.features.length){var features=element('ul');meta.features.slice(0,5).forEach(function(value){features.appendChild(element('li',value));});host.appendChild(features);}
      if(meta.specifications.length){var details=element('details'),summary=element('summary','Specifications for SKU '+meta.productCode);details.appendChild(summary);var dl=element('dl');meta.specifications.forEach(function(row){dl.appendChild(element('dt',row.name));dl.appendChild(element('dd',row.value));});details.appendChild(dl);host.appendChild(details);}
      if(meta.detailsStatus==='temporarily_unavailable'){var note=element('p','Additional published details did not load. The full product page may have more information.');note.dataset.muted='';host.appendChild(note);}
    }
    async function showProducts(options) {
      options=options || {};
      if(locked || (options.automatic && (panel || lastRequest || shopping)))return false;
      if(!freshCatalog()){if(options.automatic)return false;surface('Product review');status('Ask the chat for the product you want to view.');backToChat();return false;}
      var seq=++generation,refs=catalogRefs.slice();surface('Product details');panel.dataset.wide='';panel.dataset.browsing='';status('Loading photos, published details and your current website price…');backToChat();
      var quoted=await Promise.all([Promise.resolve().then(function(){return adapter.quoteProducts(refs);}).catch(function(){return refs.map(function(r){return {pid:r.pid,error:'Your current website price could not be verified here. Open the product page to check it.'};});}),Promise.all(refs.map(function(r){return publicLookups[r.pid];}))]);
      if(seq!==generation)return false;
      if(options.isCurrent && !options.isCurrent()){collapse();return false;}
      surface(refs.length===1?'Product details':'Compare products');panel.dataset.wide='';panel.dataset.browsing='';
      var content=element('div');content.className='wl-helper-browse-body';panel.appendChild(content);
      quoted[0].forEach(function(q){
        var meta=publicProducts[q.pid],p=q.product || (meta && {pid:q.pid,name:meta.title,code:meta.productCode,image:meta.imageUrl});
        if(!p){var error=element('p',q.error || 'The product details could not be verified.');content.appendChild(error);var page=element('a','Open product page');page.href='/ProductDetail.aspx?pid='+q.pid;content.appendChild(page);return;}
        var section=element('div');section.className='wl-helper-browse-product';content.appendChild(section);card(p,section);publishedFacts(meta,section);
        if(q.error){var error=element('p',q.error);error.dataset.muted='';section.appendChild(error);}
        else if(q.quoteId && adapter.addQuoted){var amount='1';section.appendChild(quantityInput(amount,'Quantity for SKU '+p.code,function(v){amount=v;}));var add=button('Add to cart',function(){return addFromCard(q,amount);});add.setAttribute('aria-label','Add SKU '+p.code+' to cart');add.dataset.primary='';section.appendChild(add);}
        var page=element('a','Full product page');page.href='/ProductDetail.aspx?pid='+q.pid;section.appendChild(page);
      });
      content.appendChild(button('Paste a shopping list',function(){listEditor();}));backToChat();return true;
    }
    async function addFromCard(quote,amount) {
      if(locked)return false;
      if(quantity(amount,quote.product.unit)===null){status(errorText({code:'quantity_invalid'}),true);return false;}
      locked=true;generation++;lastRequest=null;var p=quote.product;
      surface('Adding to your cart');card(p);status('Adding '+amount+' '+p.unit+' and checking your cart…');
      try{
        var result=await adapter.addQuoted(quote.quoteId,amount);if(!result?.confirmed)fail('previous_change_unconfirmed');
        if(Number.isInteger(result.cartLineCount))doc.querySelectorAll('.sticky-header a[href*="ShoppingCart.aspx"] .link-badge').forEach(function(b){b.textContent=String(result.cartLineCount);});
        surface('Added to your cart');card(p);status('Added '+amount+' '+p.unit+'. WebTrack verified the change.');
        link('View cart','/ShoppingCart.aspx');panel.appendChild(button('Continue shopping',function(){showProducts();}));backToChat();
        if(/^\/ShoppingCart\.aspx$/i.test(win.location.pathname) && stage(doc)==='cart'){try{win.sessionStorage.setItem(FLASH,String(Date.now()));win.location.reload();}catch(_){}}
        return true;
      }catch(e){surface('Check your cart');status(errorText(e),true);link('Open native cart','/ShoppingCart.aspx');panel.appendChild(button('Refresh product details',function(){showProducts();}));recoveryButton(e);backToChat();return false;}
      finally{locked=false;}
    }
    function link(label,path) { var a=element('a',label); a.href=path; panel.appendChild(a); return a; }
    function status(value,error) { var p=element('p',value); p.dataset.status='';p.setAttribute('role',error?'alert':'status');panel.appendChild(p);return p; }
    function backToChat() { var b=button('Back to chat',function(){if(!collapse())return;try{win.Tawk_API?.maximize?.();}catch(_){}});b.dataset.backChat='';panel.appendChild(b); }
    function recoveryButton(error) {
      if((error?.code || error?.message)!=='previous_change_unconfirmed')return;
      panel.appendChild(button('Review the current cart',async function(){
        var seq=++generation;surface('Check your current cart');status('Reading the current quantities…');
        try{var review=await adapter.reviewRecovery();if(seq!==generation)return;surface('Check your current cart');
          panel.appendChild(element('p','The earlier request will not be sent again. Check these quantities in your native cart before discarding that request.'));
          review.items.forEach(function(i){panel.appendChild(element('p',i.code+' · '+i.name+' — '+i.quantity+' '+i.unit));});
          link('Open native cart','/ShoppingCart.aspx');
          panel.appendChild(button('I checked these quantities; discard old request',async function(){if(locked)return;locked=true;
            try{await adapter.acknowledgeRecovery(review.id);surface('Old request discarded');status('No cart change was sent. Start a new request if you need another change.');backToChat();}catch(e){status(errorText(e),true);}finally{locked=false;}
          }));
        }catch(e){if(seq===generation)status(errorText(e),true);}
      }));
    }
    async function reviewAdd(productRef,amount,requestedCode) { return showReview('add',productRef.pid,amount,requestedCode); }
    async function showReview(action,pid,amount,requestedCode) {
      if(locked)return false;
      if(shopping)shopping.cancelled=true;shopping=null;
      lastRequest={action:action,pid:pid,amount:amount,code:requestedCode || '',at:Date.now()};
      var seq=++generation; surface('Review cart change'); status('Checking your current WebTrack cart and price…');
      try {
        var plan=await adapter.review(action,pid,amount); if(seq!==generation)return false;
        if(requestedCode && plan.product.code.toLowerCase()!==requestedCode.toLowerCase())fail('product_needs_native_page');
        activePlan=plan; surface(action==='remove'?'Remove this item?':action==='set_quantity'?'Change this quantity?':'Add this item?'); activePlan=plan;
        card(plan.product);
        var statement=action==='add'?'Add '+plan.quantity+' '+plan.product.unit+' (cart quantity '+(Math.round((plan.oldQuantity+plan.quantity)*1000)/1000)+').':action==='remove'?'Remove all '+plan.oldQuantity+' '+plan.product.unit+' of this item.':'Change '+plan.oldQuantity+' to '+plan.quantity+' '+plan.product.unit+'.';
        panel.appendChild(element('p',statement));
        var confirm=button(action==='remove'?'Confirm removal':action==='set_quantity'?'Confirm quantity':'Confirm add',async function(){
          if(locked || activePlan!==plan)return; locked=true; confirm.disabled=true; var pending=status('Applying and verifying only this cart change…');
          try { var result=await adapter.confirm(plan.id); if(seq!==generation)return;if(!result?.confirmed)fail('previous_change_unconfirmed');
            activePlan=null;lastRequest=null;pending.textContent='WebTrack confirmed the exact change. Other cart items and quantities were preserved.';
            confirm.remove(); link('View current cart','/ShoppingCart.aspx'); panel.appendChild(button('Guide checkout',guide));
            if(/^\/ShoppingCart\.aspx$/i.test(win.location.pathname) && stage(doc)==='cart') {try{win.sessionStorage.setItem(FLASH,String(Date.now()));win.location.reload();}catch(_){} }
          } catch(e) { lastRequest=null;pending.textContent=errorText(e); pending.setAttribute('role','alert');confirm.remove();link('Open native cart','/ShoppingCart.aspx');recoveryButton(e); }
          finally{locked=false;}
        }); confirm.dataset.primary='';panel.appendChild(confirm);panel.appendChild(button('Cancel',close));backToChat();return true;
      } catch(e) { if(seq!==generation)return false; surface('Cart help');status(errorText(e),true);link('Open native cart','/ShoppingCart.aspx');if(pid)link('Open product','/ProductDetail.aspx?pid='+pid);recoveryButton(e);backToChat();return false; }
    }
    async function cartView(intent) {
      if(locked)return;var seq=++generation;surface('Your cart');status('Reading your current WebTrack cart…');
      try { var items=await adapter.inspect();if(seq!==generation)return;surface(intent?.action==='remove'?'Choose the item to remove':intent?.action==='set_quantity'?'Choose the item to change':'Your current cart');
        var matches=intent?resolveLine(items,intent):[];
        if(matches.length===1)return showReview(intent.action,matches[0].pid,intent.quantity);
        if(intent)panel.appendChild(element('p','Choose the exact cart line below. Nothing changes until you confirm.'));
        if(!items.length)panel.appendChild(element('p','Your cart is empty.'));
        items.forEach(function(i){var p=element('p',i.code+' · '+i.name+' — '+i.quantity+' '+i.unit);panel.appendChild(p);if(intent)p.appendChild(button('Choose '+i.code,function(){showReview(intent.action,i.pid,intent.quantity);}));});
        panel.appendChild(button('Paste a shopping list',function(){listEditor();}));if(catalogRefs.length)panel.appendChild(button('View products and my prices',showProducts));
        link('Open native cart','/ShoppingCart.aspx');if(!intent)panel.appendChild(button('Guide checkout',guide));backToChat();
      } catch(e){if(seq===generation){surface('Cart help');status(errorText(e),true);link('Open native cart','/ShoppingCart.aspx');recoveryButton(e);backToChat();}}
    }
    function guide() {
      if(locked)return;lastRequest=null;generation++;try{win.sessionStorage.setItem(GUIDE,String(Date.now()));}catch(_){}
      var which=stage(doc);surface('Checkout guide');
      var messages={cart:'Review product options, selling units and quantities in your native cart. Choose Sign in or Checkout as Guest if needed, then use the native Proceed to checkout control.',details:'Choose pickup, delivery or shipping. Complete the contact, address and any requested pickup date and time in the website fields. Follow native availability and required-field messages, then use Continue.',shipping:'Review the available delivery or shipping service and its current charge. Select your preferred option in WebTrack and continue.',payment:'Choose your payment method and enter card details yourself in WebTrack’s secure payment form. Keep card numbers, bank details and passwords out of chat.',review:'Review the final items, fulfillment, tax and total. You must accept any required terms and submit the final order yourself.'};
      panel.appendChild(element('p',messages[which]));
      var note=element('p','Card entry and final order submission stay with you.');note.dataset.muted='';panel.appendChild(note);
      if(!/^\/ShoppingCart\.aspx$/i.test(win.location.pathname))link('Open cart and checkout','/ShoppingCart.aspx');
      panel.appendChild(button('Hide checkout guide',function(){try{win.sessionStorage.removeItem(GUIDE);}catch(_){}close();}));backToChat();
      if(!observer && typeof win.MutationObserver==='function') {
        var last=which;observer=new win.MutationObserver(function(){var current=stage(doc);if(current!==last){last=current;var active=false;try{active=Date.now()-Number(win.sessionStorage.getItem(GUIDE))<1800000;}catch(_){}if(active && panel && !locked)guide();}});observer.observe(doc.body,{childList:true,subtree:true});
      }
    }
    function handleMessage(value) {
      if(freshCatalog() && browseFollowup(value)){if(lastRequest || shopping)resume();else showProducts();return true;}
      if(/^(?:paste|build|start|add)(?: a| my| the)? (?:shopping |materials? )?list[.!?]*$/i.test(text(typeof value==='string'?value:value?.message || value?.msg || value?.text))){listEditor();return true;}
      if(/^(?:view|show|check)(?: the| my)? products?(?: details| (?:and|&) (?:my |website )?prices?)?[.!?]*$/i.test(text(typeof value==='string'?value:value?.message || value?.msg || value?.text))){showProducts();return true;}
      var list=parseList(value);if(list){if(list.error){listEditor();status(list.error,true);}else startList(list);return true;}
      var message=text(typeof value==='string'?value:value?.message || value?.msg || value?.text);
      if(/^(?:please\s+)?(?:open|show|resume|reopen)(?:\s+the)?\s+cart\s+(?:review|helper)[.!?]*$/i.test(message) || (lastRequest && /^(?:where\s+(?:is|s)\s+(?:it|that|the (?:cart )?(?:helper|review))|i\s+(?:cannot|can't|can’t|don't|dont)\s+(?:see|find)\s+(?:it|that|the (?:cart )?(?:helper|review)))[.!?]*$/i.test(message))) {resume();return true;}
      var intent=parseIntent(value);if(!intent)return false;
      if(intent.action==='guide')guide();else if(intent.action==='view_cart')cartView();else if(intent.action==='manual'){generation++;surface('Review the change in your cart');status('Use an exact item and target quantity, or choose one item to remove. Bulk removal and partial-removal guesses are not applied.');link('Open native cart','/ShoppingCart.aspx');backToChat();}else cartView(intent);return true;
    }
    var launcherStyle=element('style');launcherStyle.textContent='#wl-cart-review-launcher{position:fixed;left:16px;bottom:max(18px,env(safe-area-inset-bottom));z-index:2147483647;min-height:44px;max-width:calc(100vw - 32px);padding:10px 16px;border:1px solid #65051d;border-radius:24px;background:#65051d;color:#fff;font:600 14px system-ui;box-shadow:0 4px 16px #0003;cursor:pointer}#wl-cart-review-launcher[hidden]{display:none}#wl-cart-review-launcher:focus-visible{outline:3px solid #337cb1;outline-offset:3px}#wl-tawk-product-preview{bottom:78px!important}';doc.head.appendChild(launcherStyle);
    launcher=button('Cart review',resume);launcher.id='wl-cart-review-launcher';launcher.setAttribute('aria-label','Open cart review');doc.body.appendChild(launcher);
    var chat=win.Tawk_API=win.Tawk_API || {};
    function chatEvent(name,work) {var previous=chat[name];chat[name]=function(){try{if(typeof previous==='function')previous.apply(this,arguments);}finally{work();}};}
    chatEvent('onChatMaximized',function(){chatOpen=true;if(panel?.dataset.browsing!==undefined && !locked)collapse();updateLauncher();});
    chatEvent('onChatMinimized',function(){chatOpen=false;updateLauncher();});
    function syncChat() {try{chatOpen=typeof chat.isChatMaximized==='function' && chat.isChatMaximized();}catch(_){chatOpen=false;}updateLauncher();}
    chatEvent('onLoad',syncChat);syncChat();
    try{var flash=Number(win.sessionStorage.getItem(FLASH));win.sessionStorage.removeItem(FLASH);
      if(flash && Date.now()-flash<30000){surface('Cart updated');status('WebTrack confirmed the exact change. Your current cart is shown on this page.');panel.appendChild(button('Guide checkout',guide));backToChat();}
      else {var started=Number(win.sessionStorage.getItem(GUIDE));if(started && Date.now()-started<1800000 && /^\/ShoppingCart\.aspx$/i.test(win.location.pathname))guide();}
    }catch(_){}
    return {handleMessage:handleMessage,reviewAdd:reviewAdd,rememberProducts:rememberProducts,showProducts:showProducts,importList:importList,listEditor:listEditor,guide:guide,resume:resume,isOpen:function(){return !!panel;},hasPendingReview:function(){return !!lastRequest || !!shopping;},close:close};
  }
  return {version:VERSION,boot:boot,createClient:createClient,createAdapter:createAdapter,parseIntent:parseIntent,resolveLine:resolveLine,cart:cart,product:product,postData:postData,signature:signature,expected:expected,quantity:quantity,pidOf:pidOf,stage:stage,parseList:parseList,safeImage:safeImage,browseFollowup:browseFollowup,errorText:errorText};
});
