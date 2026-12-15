/* Customer-directed cart changes. Native WebTrack is the only cart authority.
   No checkout POST, payment access, cross-origin messages, or AI cart upload. */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else if (root) { root.WLCustomerCartHelper = api; api.client = api.boot(root); }
})(typeof window === 'object' ? window : null, function () {
  'use strict';
  var VERSION = '20261214-cart-helper-8';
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
    return {pid:pid, code:code, name:text(page.querySelector('.productDescriptionOnThisPageFull,#wl-product-title,h1,[id$="ProductName"]')?.textContent).slice(0,180) || 'Product '+pid, unit:unit, price:cents};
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
  function createAdapter(win) {
    var busy = false, plans = new Map(), recoveryPlan=null, reviewSequence=0;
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
      var result={confirmed:true,action:pending.action,pid:pending.pid,quantity:pending.quantity,id:pending.id};
      var receipts=read(RECEIPTS,[]).filter(function (r) { return Date.now()-r.at<1800000; });
      receipts.push({id:pending.id,scope:pending.scope,at:Date.now(),result:result}); write(RECEIPTS,receipts.slice(-30));
      win.localStorage.removeItem(PENDING); return result;
    }
    async function review(action,pid,amount) {
      var sequence=++reviewSequence;
      if (!['add','set_quantity','remove'].includes(action) || !/^[1-9]\d{0,11}$/.test(pid || '')) fail('unsupported_action');
      var state=await snapshot(); await recover(state); otherCheckout(state.identity.scope);allowedState(state,pid,action);await checkPolicy(pid,action);
      var p=product(await nativePage('/ProductDetail.aspx?pid='+pid),pid);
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
    async function confirm(id) {
      if (busy) fail('helper_busy');
      var plan=plans.get(id); if(!plan || Date.now()-plan.at>MAX_AGE)fail('review_expired');
      if (!win.navigator.locks) fail('browser_lock_unavailable');
      busy=true;
      try {
        return await win.navigator.locks.request('wl_customer_cart_mutation_v1',{ifAvailable:true},async function (globalLock) {
          if(!globalLock)fail('another_cart_change');
          return win.navigator.locks.request('wl_buy_now_pilot_v1:lock:'+plan.identity.scope,{ifAvailable:true},async function (lock) {
            if(!lock)fail('other_checkout_active');
            var state=await snapshot(), resolved=await recover(state);
            var receipt=read(RECEIPTS,[]).find(function (r) { return r.id===id && r.scope===state.identity.scope; });
            if(receipt)return receipt.result;
            if(resolved?.id===id)return resolved;
            otherCheckout(state.identity.scope);allowedState(state,plan.pid,plan.action);await checkPolicy(plan.pid,plan.action);
            if(!sameIdentity(plan.identity,state.identity))fail('session_changed');
            if(plan.before!==state.hash)fail('cart_changed');
            if(/^\/ShoppingCart\.aspx$/i.test(win.location.pathname) && stage(win.document)==='cart') {
              if(signature(cart(win.document).items)!==signature(state.items))fail('unsaved_cart_changes');
            }
            var page=await nativePage('/ProductDetail.aspx?pid='+plan.pid), fresh=product(page,plan.pid);
            if(fresh.price!==plan.product.price || fresh.unit!==plan.product.unit || fresh.code!==plan.product.code)fail('price_changed');
            // Re-read the full basket and native identity immediately before POST.
            var latest=await snapshot();
            if(!sameIdentity(plan.identity,latest.identity) || latest.hash!==plan.before)fail('cart_changed');
            allowedState(latest,plan.pid,plan.action);
            var wanted=expected(latest.items,plan.action,fresh,plan.quantity);
            var post=postData(plan.action==='add'?page:latest.page,plan.action,fresh,plan.quantity);
            write(PENDING,{id:id,scope:plan.identity.scope,branch:plan.identity.branch,action:plan.action,pid:plan.pid,quantity:plan.quantity,expected:await digest(signature(wanted)),at:Date.now()});
            await nativePage(post.url,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded; charset=UTF-8'},body:post.body});
            var result=await recover(await snapshot()); plans.delete(id); return result;
          });
        });
      } finally { busy=false; }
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
    return {review:review,confirm:confirm,inspect:inspect,reviewRecovery:reviewRecovery,acknowledgeRecovery:acknowledgeRecovery};
  }
  var ERRORS={cart_changed:'Your cart changed while you were reviewing. Review the current cart before trying again.',unsaved_cart_changes:'Your visible cart has unsaved changes. Update or refresh the cart, then review again.',session_changed:'Your sign-in, account or store changed. Open your cart and review again.',price_changed:'The native price or selling unit changed. Review the item again before confirming.',review_expired:'This review expired. Review the current item again.',previous_change_unconfirmed:'A previous cart change could not be confirmed. Check your native cart before doing anything else.',product_needs_native_page:'This product needs its native options. Open the product page to choose them.',unsupported_cart:'This cart includes a line the helper cannot safely change. Use the native cart controls.',quantity_invalid:'Enter a supported quantity from 0.001 to 1,000 using the product’s selling unit. Whole units require whole quantities.',other_checkout_active:'Finish or cancel the other shopping or checkout action first.',native_identity_unavailable:'Your current WebTrack session could not be verified. Use the native cart or sign in again.'};
  ERRORS.price_unavailable='WebTrack did not supply a confirmed selling price for this item. Open the product page or ask Woodson staff to verify it.';
  ERRORS.checkout_active='Return to the native cart before changing items. The helper cannot change a cart while checkout is open.';
  function errorText(e) { return ERRORS[e?.code || e?.message] || 'The helper could not confirm this change. Check your native cart before trying again.'; }
  function boot(win) {
    if (!win || win.top!==win || win.location.origin!==ORIGIN || !/^\/(?:Default|Products|ProductDetail|ShoppingCart|SignIn)\.aspx$/i.test(win.location.pathname)) return null;
    if(win.__WLCustomerCartClient)return win.__WLCustomerCartClient;
    return win.__WLCustomerCartClient=createClient(win,win.document,createAdapter(win));
  }
  function createClient(win,doc,adapter) {
    var panel=null, activePlan=null, generation=0, locked=false, lastFocus=null, observer=null, lastRequest=null, launcher=null, chatOpen=false;
    function element(tag,content) { var e=doc.createElement(tag); if(content)e.textContent=content; return e; }
    function button(label,work) { var b=element('button',label); b.type='button'; b.addEventListener('click',work); return b; }
    function updateLauncher() { if(launcher){launcher.hidden=!!panel || chatOpen;launcher.textContent=lastRequest?'Review cart change':'Cart review';} }
    function collapse() { if(locked)return false; generation++;activePlan=null;panel?.remove();panel=null;updateLauncher();lastFocus?.focus?.();return true; }
    function close() { if(locked)return;lastRequest=null;collapse(); }
    function resume() {
      if(locked)return;
      if(lastRequest && Date.now()-lastRequest.at>=0 && Date.now()-lastRequest.at<900000) return showReview(lastRequest.action,lastRequest.pid,lastRequest.amount,lastRequest.code);
      lastRequest=null;return cartView();
    }
    function surface(title) {
      panel?.remove(); activePlan=null; lastFocus=doc.activeElement;
      if(!doc.getElementById('wl-customer-cart-style')) {
        var style=element('style'); style.id='wl-customer-cart-style'; style.textContent='#wl-customer-cart-helper{position:fixed;left:16px;bottom:18px;z-index:2147483647;width:min(420px,calc(100vw - 32px));max-height:75vh;overflow:auto;background:#fff;color:#241e20;border:1px solid #cfb8bd;border-radius:16px;box-shadow:0 12px 42px #0004;padding:18px;font:15px/1.45 system-ui,sans-serif;box-sizing:border-box}#wl-customer-cart-helper *{box-sizing:border-box}#wl-customer-cart-helper h2{font-size:20px;line-height:1.2;margin:0 35px 12px 0;color:#65051d}#wl-customer-cart-helper button,#wl-customer-cart-helper a{min-height:44px;display:inline-flex;align-items:center;justify-content:center;gap:5px;padding:9px 12px;margin:5px 6px 0 0;border:1px solid #cbbfc2;border-radius:8px;background:#fff;color:#65051d;font:600 14px system-ui;text-decoration:none;cursor:pointer}#wl-customer-cart-helper button:disabled{opacity:.55;cursor:wait}#wl-customer-cart-helper button[data-primary]{background:#65051d;color:#fff;border-color:#65051d}#wl-customer-cart-helper button:focus-visible,#wl-customer-cart-helper a:focus-visible{outline:3px solid #337cb1;outline-offset:2px}#wl-customer-cart-helper [data-close]{position:absolute;top:8px;right:7px;min-width:40px;margin:0;padding:5px;border:0;font-size:21px}#wl-customer-cart-helper p{margin:8px 0}#wl-customer-cart-helper li{margin:7px 0}#wl-customer-cart-helper [data-status]{padding:8px 0}#wl-customer-cart-helper [data-muted]{color:#655b5e;font-size:13px}'; doc.head.appendChild(style);
      }
      panel=element('section'); panel.id='wl-customer-cart-helper'; panel.setAttribute('role','region'); panel.setAttribute('aria-label','Woodson cart helper');
      var heading=element('h2',title); heading.tabIndex=-1; panel.appendChild(heading);
      var x=button('×',collapse); x.setAttribute('aria-label','Hide cart helper'); x.dataset.close=''; panel.appendChild(x);
      panel.addEventListener('keydown',function(e){if(e.key==='Escape')collapse();}); doc.body.appendChild(panel);updateLauncher();heading.focus();
      try{win.Tawk_API?.minimize?.();}catch(_){}
      return panel;
    }
    function link(label,path) { var a=element('a',label); a.href=path; panel.appendChild(a); return a; }
    function status(value,error) { var p=element('p',value); p.dataset.status='';p.setAttribute('role',error?'alert':'status');panel.appendChild(p);return p; }
    function backToChat() { panel.appendChild(button('Back to chat',function(){if(!collapse())return;try{win.Tawk_API?.maximize?.();}catch(_){}})); }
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
      lastRequest={action:action,pid:pid,amount:amount,code:requestedCode || '',at:Date.now()};
      var seq=++generation; surface('Review cart change'); status('Checking your current WebTrack cart and price…');
      try {
        var plan=await adapter.review(action,pid,amount); if(seq!==generation)return false;
        if(requestedCode && plan.product.code.toLowerCase()!==requestedCode.toLowerCase())fail('product_needs_native_page');
        activePlan=plan; surface(action==='remove'?'Remove this item?':action==='set_quantity'?'Change this quantity?':'Add this item?'); activePlan=plan;
        panel.appendChild(element('p',plan.product.name+' · '+plan.product.code));
        panel.appendChild(element('p','$'+(plan.product.price/100).toFixed(2)+' / '+plan.product.unit));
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
      var message=text(typeof value==='string'?value:value?.message || value?.msg || value?.text);
      if(/^(?:please\s+)?(?:open|show|resume|reopen)(?:\s+the)?\s+cart\s+(?:review|helper)[.!?]*$/i.test(message) || (lastRequest && /^(?:where\s+(?:is|s)\s+(?:it|that|the (?:cart )?(?:helper|review))|i\s+(?:cannot|can't|can’t|don't|dont)\s+(?:see|find)\s+(?:it|that|the (?:cart )?(?:helper|review)))[.!?]*$/i.test(message))) {resume();return true;}
      var intent=parseIntent(value);if(!intent)return false;
      if(intent.action==='guide')guide();else if(intent.action==='view_cart')cartView();else if(intent.action==='manual'){generation++;surface('Review the change in your cart');status('Use an exact item and target quantity, or choose one item to remove. Bulk removal and partial-removal guesses are not applied.');link('Open native cart','/ShoppingCart.aspx');backToChat();}else cartView(intent);return true;
    }
    var launcherStyle=element('style');launcherStyle.textContent='#wl-cart-review-launcher{position:fixed;left:16px;bottom:max(18px,env(safe-area-inset-bottom));z-index:2147483647;min-height:44px;max-width:calc(100vw - 32px);padding:10px 16px;border:1px solid #65051d;border-radius:24px;background:#65051d;color:#fff;font:600 14px system-ui;box-shadow:0 4px 16px #0003;cursor:pointer}#wl-cart-review-launcher[hidden]{display:none}#wl-cart-review-launcher:focus-visible{outline:3px solid #337cb1;outline-offset:3px}#wl-tawk-product-preview{bottom:78px!important}';doc.head.appendChild(launcherStyle);
    launcher=button('Cart review',resume);launcher.id='wl-cart-review-launcher';launcher.setAttribute('aria-label','Open cart review');doc.body.appendChild(launcher);
    var chat=win.Tawk_API=win.Tawk_API || {};
    function chatEvent(name,work) {var previous=chat[name];chat[name]=function(){try{if(typeof previous==='function')previous.apply(this,arguments);}finally{work();}};}
    chatEvent('onChatMaximized',function(){chatOpen=true;updateLauncher();});
    chatEvent('onChatMinimized',function(){chatOpen=false;updateLauncher();});
    function syncChat() {try{chatOpen=typeof chat.isChatMaximized==='function' && chat.isChatMaximized();}catch(_){chatOpen=false;}updateLauncher();}
    chatEvent('onLoad',syncChat);syncChat();
    try{var flash=Number(win.sessionStorage.getItem(FLASH));win.sessionStorage.removeItem(FLASH);
      if(flash && Date.now()-flash<30000){surface('Cart updated');status('WebTrack confirmed the exact change. Your current cart is shown on this page.');panel.appendChild(button('Guide checkout',guide));backToChat();}
      else {var started=Number(win.sessionStorage.getItem(GUIDE));if(started && Date.now()-started<1800000 && /^\/ShoppingCart\.aspx$/i.test(win.location.pathname))guide();}
    }catch(_){}
    return {handleMessage:handleMessage,reviewAdd:reviewAdd,guide:guide,resume:resume,isOpen:function(){return !!panel;},hasPendingReview:function(){return !!lastRequest;},close:close};
  }
  return {version:VERSION,boot:boot,createClient:createClient,createAdapter:createAdapter,parseIntent:parseIntent,resolveLine:resolveLine,cart:cart,product:product,postData:postData,signature:signature,expected:expected,quantity:quantity,pidOf:pidOf,stage:stage,errorText:errorText};
});
