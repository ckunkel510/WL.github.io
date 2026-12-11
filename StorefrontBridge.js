(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else api.mount(root);
})(typeof window === "object" ? window : null, function () {
  "use strict";
  var BUILD = "20261211-pilot-3";
  var WT = "https://webtrack.woodsonlumber.com";
  var LAB = "https://wl-upsrates.vercel.app";
  var PENDING = "wl_storefront_pilot_pending_v1";
  var RECEIPTS = "wl_storefront_pilot_receipts_v1";
  var STORES = ["Brenham", "Bryan", "Caldwell", "Lexington", "Groesbeck", "Mexia", "Buffalo"];
  var QUOTE_AGE = 120000;
  function text(value) { return String(value == null ? "" : value).replace(/\s+/g, " ").trim(); }
  function login(page) {
    if (!page.querySelector('a[href*="SignOut=1"],a[href*="signout=1"]')) return "";
    var values = Array.from(page.querySelectorAll(".formPageHeader")).map(function (el) {
      var match = text(el.textContent).match(/^Change (?:password|details) for user\s+['"]([^'"]+)['"]$/i);
      return match ? match[1].toLowerCase() : "";
    }).filter(Boolean);
    return values.length && new Set(values).size === 1 ? values[0] : "";
  }
  function quantity(value, maximum) { var n = Number(value); return Number.isInteger(n) && n >= 1 && n <= maximum ? n : null; }
  function request(value) {
    if (!value || value.type !== "wl:storefront:request" || value.version !== 1 || !/^[a-f0-9]{32}$/.test(value.id || "") || !/^[a-f0-9]{32}$/.test(value.channel || "")) return null;
    if (Object.keys(value).some(function (key) { return !["type", "version", "id", "channel", "action", "pid", "pids", "quantity", "quoteId"].includes(key); })) return null;
    if (value.action === "status") return {id:value.id, channel:value.channel, action:"status"};
    if (value.action === "prices") {
      if (!Array.isArray(value.pids) || !value.pids.length || value.pids.length > 12 || value.pids.some(function(pid){return !/^[1-9]\d{0,19}$/.test(pid);}) || new Set(value.pids.map(String)).size !== value.pids.length) return null;
      return {id:value.id, channel:value.channel, action:"prices", pids:value.pids.map(String)};
    }
    if (!/^[1-9]\d{0,19}$/.test(value.pid || "")) return null;
    if (value.action === "inspect") return {id:value.id, channel:value.channel, action:"inspect", pid:String(value.pid)};
    if (value.action !== "add" || !quantity(value.quantity, 99)) return null;
    return {id:value.id, channel:value.channel, action:"add", pid:String(value.pid), quantity:Number(value.quantity), quoteId:String(value.quoteId || "")};
  }
  function storeName(value) { return STORES.find(function (name) { return new RegExp("^" + name + "(?:\\s*(?:-|,)|$)", "i").test(text(value)); }) || ""; }
  function priceCents(value) {
    var match = text(value).match(/^\$((?:\d{1,3}(?:,\d{3})+|\d+)\.\d{2})$/);
    var amount = match ? Math.round(Number(match[1].replace(/,/g, "")) * 100) : null;
    return Number.isSafeInteger(amount) && amount > 0 && amount < 100000000 ? amount : null;
  }
  function stock(page) {
    var rows = {}, valid = true;
    Array.from(page.querySelectorAll("tr")).forEach(function (row) {
      var name = storeName(row.querySelector('td[data-title="Branch"]')?.textContent);
      if (!name) return;
      var raw = text(row.querySelector('td[data-title="Available"]')?.textContent).replace(/,/g, "");
      if (!/^-?\d+(?:\.\d+)?$/.test(raw) || Object.prototype.hasOwnProperty.call(rows, name)) { valid = false; return; }
      rows[name] = Math.max(0, Number(raw));
    });
    return valid && STORES.every(function (name) { return Number.isFinite(rows[name]); }) ? STORES.map(function (name) { return {store:name, available:rows[name]}; }) : null;
  }
  function signature(items) { return items.map(function (item) { return item.pid + ":" + item.quantity; }).sort().join("|"); }
  function expected(items, pid, amount) {
    var result = items.map(function (item) { return {pid:item.pid, quantity:item.quantity}; });
    var found = result.find(function (item) { return item.pid === pid; });
    if (found) found.quantity += amount; else result.push({pid:pid, quantity:amount});
    return result;
  }
  function cart(page) {
    var seen = new Set();
    var items = Array.from(page.querySelectorAll("input[id*='_qty_']")).filter(function (el) { return /CartLineControl_[^_]+_qty_\d+$/.test(el.id || ""); }).map(function (el) {
      var pid = el.id.match(/_qty_(\d+)$/)[1], n = Number(el.value);
      if (seen.has(pid) || !Number.isFinite(n) || n <= 0 || n > 1000000) throw Error("unreadable_cart");
      seen.add(pid); return {pid:pid, quantity:n};
    });
    if (items.length > 60) throw Error("unsupported_cart");
    if (!items.length && !/your cart (?:is (?:currently )?)?empty/i.test(text(page.querySelector(".mainContents")?.textContent))) throw Error("unreadable_cart");
    if (Array.from(page.querySelectorAll("input[id$='_txtSpecialProductCode'],input[id$='_txtSpecialProductDescription']")).some(function (el) { return text(el.value); })) throw Error("unsupported_cart");
    return items;
  }
  function product(page, pid) {
    var add = page.querySelector("[id$='_AddProductButton']"), input = page.querySelector("input[id$='_qty_" + pid + "']");
    var unit = text(page.querySelector(".productPerSegment")?.textContent).toLowerCase();
    if (!add || !input || add.disabled || page.querySelector("[id$='_btnSpecialOrder']") || !/^(ea|each|pc|pcs|bag|box|pack|pair|roll|set|gal|lb)$/.test(unit)) throw Error("product_needs_native_page");
    return {add:add, input:input, unit:unit};
  }
  function formBody(page, info, amount) {
    var form = page.querySelector("form"), data = new URLSearchParams();
    if (!form) throw Error("native_form_missing");
    Array.from(form.elements).forEach(function (el) {
      var kind = String(el.type || "").toLowerCase();
      if (!el.name || el.disabled || ["submit", "button", "image", "reset", "file"].includes(kind) || (["checkbox", "radio"].includes(kind) && !el.checked)) return;
      if (el.tagName === "SELECT" && el.multiple) Array.from(el.selectedOptions).forEach(function (option) { data.append(el.name, option.value); });
      else data.append(el.name, el.value || "");
    });
    var source = info.add.getAttribute("href") || info.add.getAttribute("onclick") || "";
    var match = source.match(/WebForm_PostBackOptions\(["']([^"']+)["']/) || source.match(/__doPostBack\(["']([^"']+)["']/);
    var target = match ? match[1] : "";
    if (!/_AddProductButton$|\$AddProductButton$/.test(target)) throw Error("native_action_missing");
    var action = new URL(form.getAttribute("action") || "/ProductDetail.aspx?pid=" + info.pid, WT + "/ProductDetail.aspx");
    if (action.origin !== WT || !/^\/ProductDetail\.aspx$/i.test(action.pathname) || (action.searchParams.get("pid") && action.searchParams.get("pid") !== String(info.pid))) throw Error("native_action_invalid");
    data.set("__EVENTTARGET", target); data.set("__EVENTARGUMENT", ""); data.set(info.input.name, String(amount));
    var clientState = page.getElementById(info.input.id + "_ClientState");
    if (clientState && clientState.name) {
      var state;
      try { state = JSON.parse(clientState.value || "{}"); } catch (_) { throw Error("native_quantity_invalid"); }
      state.validationText = state.valueAsString = state.lastSetTextBoxValue = String(amount);
      data.set(clientState.name, JSON.stringify(state));
    }
    return {url:action.href, body:data.toString()};
  }
  async function mount(win) {
    if (!win || win.WLStorefrontBridge || win.location.origin !== WT || new URLSearchParams(win.location.search).get("wlStorefrontPilot") !== "1" || !/^\/(?:Default|Products|ProductDetail|ShoppingCart)\.aspx$/i.test(win.location.pathname)) return;
    var doc = win.document;
    if (doc.readyState === "loading") await new Promise(function (resolve) { doc.addEventListener("DOMContentLoaded", resolve, {once:true}); });
    async function nativePage(path, options) {
      var url = new URL(path, WT), controller = new win.AbortController(), timeout = win.setTimeout(function () { controller.abort(); }, 20000);
      if (url.origin !== WT || !/^\/(?:(?:AccountSettings|AccountInfo_R|ShoppingCart|ProductDetail)|Catalog\/ShowStock)\.aspx$/i.test(url.pathname)) throw Error("native_destination_invalid");
      try {
        var response = await win.fetch(url.href, Object.assign({credentials:"same-origin", cache:"no-store", signal:controller.signal}, options || {}));
        var final = new URL(response.url || url.href);
        if (!response.ok || final.origin !== WT || final.pathname.toLowerCase() !== url.pathname.toLowerCase()) throw Error("native_response_unavailable");
        return new win.DOMParser().parseFromString(await response.text(), "text/html");
      } finally { win.clearTimeout(timeout); }
    }
    var branch = "", scope = "", selectedStore = "", quotes = new Map();
    async function verify() {
      var settings = await nativePage("/AccountSettings.aspx");
      if (login(settings) !== "ckunkel2") throw Error("pilot_not_allowed");
      var branchField = settings.getElementById("ctl00_PageBody_ChangeUserDetailsControl_ddBranch");
      var fresh = text(branchField?.value);
      if (!fresh || branch && branch !== fresh) throw Error("native_branch_changed");
      var account = await nativePage("/AccountInfo_R.aspx"), header = account.querySelector(".panelAccountInfo .listPageHeader,.accountInfoHeader");
      if (!header || !text(header.textContent)) throw Error("native_account_unavailable");
      var bytes = await win.crypto.subtle.digest("SHA-256", new win.TextEncoder().encode("ckunkel2|" + text(header.textContent)));
      var freshScope = Array.from(new Uint8Array(bytes)).map(function (n) { return n.toString(16).padStart(2, "0"); }).join("");
      if (scope && scope !== freshScope) throw Error("native_account_changed");
      scope = freshScope;
      branch = fresh;
      selectedStore = storeName(branchField?.selectedOptions?.[0]?.textContent);
    }
    try { await verify(); } catch (_) { doc.documentElement.dataset.wlStorefrontPilot = "unavailable"; return; }
    var panel = doc.createElement("section"), heading = doc.createElement("h2"), status = doc.createElement("p"), close = doc.createElement("button");
    panel.id = "wl-storefront-pilot";
    panel.style.cssText = "position:fixed;inset:12px;z-index:2147483000;background:#fff;border:2px solid #6b0016;border-radius:12px;padding:18px;box-shadow:0 8px 40px #0005;display:flex;flex-direction:column;gap:8px;overflow:auto";
    heading.textContent = "Private storefront bridge pilot"; heading.style.cssText = "font-size:23px;margin:0";
    status.textContent = "Connected to your native WebTrack session. Checkout and account details stay in WebTrack.";
    close.textContent = "Close pilot"; close.type = "button"; close.style.cssText = "align-self:flex-end;padding:8px 14px";
    panel.append(heading, status, close); doc.body.appendChild(panel);
    var active = true, peer = null, channel = "", frame = null, busy = false;
    var popupChannel = new URLSearchParams(win.location.hash.slice(1)).get("channel") || "";
    if (win.opener && /^[a-f0-9]{32}$/.test(popupChannel)) { peer = win.opener; channel = popupChannel; }
    else {
      frame = doc.createElement("iframe"); frame.title = "Private storefront workbench"; frame.src = LAB + "/api/storefront-lab";
      frame.style.cssText = "flex:1;min-height:420px;width:100%;border:0"; panel.appendChild(frame);
    }
    function send(target, data) { if (active && target) target.postMessage(Object.assign({type:"wl:storefront:response", version:1}, data), LAB); }
    function read(key, fallback) { return JSON.parse(win.sessionStorage.getItem(key) || "null") || fallback; }
    function write(key, value) { win.sessionStorage.setItem(key, JSON.stringify(value)); }
    async function settlePending() {
      var pending = read(PENDING, null);
      if (!pending) return null;
      await verify();
      var current = cart(await nativePage("/ShoppingCart.aspx"));
      if (pending.branch !== branch || pending.scope !== scope || signature(current) !== pending.expected) throw Error("previous_add_unconfirmed");
      var result = {ok:true, confirmed:true, pid:pending.pid, quantity:pending.quantity, cartCount:current.length};
      var receipts = read(RECEIPTS, []); receipts.push({id:pending.id, at:Date.now(), result:result}); write(RECEIPTS, receipts.slice(-30));
      win.sessionStorage.removeItem(PENDING); return result;
    }
    async function execute(message) {
      await verify();
      var receipts = read(RECEIPTS, []), known = receipts.find(function (receipt) { return receipt.id === message.id && Date.now() - receipt.at < 1800000; });
      if (known) {
        if (message.action !== "add" || known.result.pid !== message.pid || known.result.quantity !== message.quantity) throw Error("idempotency_conflict");
        return known.result;
      }
      var pending = read(PENDING, null);
      if (pending) {
        var resolved = await settlePending();
        if (pending.id === message.id) return resolved;
      }
      if (message.action === "status") {
        var current = cart(await nativePage("/ShoppingCart.aspx"));
        return {ok:true, pilotAllowed:true, signedIn:true, canAdd:!!win.navigator.locks, cartCount:current.length, store:selectedStore, build:BUILD};
      }
      if (message.action === "prices") {
        var prices = [];
        // Bound native work to three read-only product requests at a time.
        for (var offset=0;offset<message.pids.length;offset+=3) {
          var group=await Promise.all(message.pids.slice(offset,offset+3).map(async function(pid){
            try {var page=await nativePage('/ProductDetail.aspx?pid='+pid);return {pid:pid,unitPriceCents:priceCents(page.querySelector('.productPriceSegment')?.textContent),unit:text(page.querySelector('.productPerSegment')?.textContent).toLowerCase()};}
            catch (_) {return {pid:pid,unitPriceCents:null,unit:''};}
          }));
          prices.push.apply(prices,group);
        }
        await verify();
        return {ok:true,prices:prices,store:selectedStore,expiresAt:Date.now()+QUOTE_AGE};
      }
      if (message.action === "inspect") {
        var pages = await Promise.allSettled([
          nativePage("/ProductDetail.aspx?pid=" + message.pid),
          nativePage("/Catalog/ShowStock.aspx?productid=" + message.pid, {credentials:"omit"})
        ]);
        if (pages[0].status !== "fulfilled") throw Error("native_product_unavailable");
        await verify();
        var productPage = pages[0].value, cents = priceCents(productPage.querySelector(".productPriceSegment")?.textContent);
        var unit = text(productPage.querySelector(".productPerSegment")?.textContent).toLowerCase(), supported = true;
        try { product(productPage, message.pid); } catch (_) { supported = false; }
        var item = {pid:message.pid, unitPriceCents:cents, unit:unit, store:selectedStore, stock:pages[1].status === "fulfilled" ? stock(pages[1].value) : null, canAdd:supported && cents !== null && !!win.navigator.locks, quoteId:message.id, checkedAt:Date.now(), expiresAt:Date.now() + QUOTE_AGE};
        quotes.set(message.id, {pid:message.pid, price:cents, unit:unit, at:Date.now(), scope:scope, branch:branch});
        if (quotes.size > 30) quotes.delete(quotes.keys().next().value);
        return {ok:true, product:item};
      }
      if (!win.navigator.locks) throw Error("browser_lock_unavailable");
      return win.navigator.locks.request("wl_buy_now_pilot_v1:lock:" + scope, {ifAvailable:true}, async function (lock) {
        if (!lock) throw Error("another_bridge_add_running");
        var quoted = quotes.get(message.quoteId);
        if (!quoted || quoted.pid !== message.pid || quoted.scope !== scope || quoted.branch !== branch || Date.now() - quoted.at > QUOTE_AGE) throw Error("quote_expired");
        var before = cart(await nativePage("/ShoppingCart.aspx")), page = await nativePage("/ProductDetail.aspx?pid=" + message.pid), info = product(page, message.pid);
        info.pid = message.pid;
        if (!quoted.price || priceCents(page.querySelector(".productPriceSegment")?.textContent) !== quoted.price || info.unit !== quoted.unit) throw Error("price_changed");
        await verify();
        var post = formBody(page, info, message.quantity), wanted = expected(before, message.pid, message.quantity);
        write(PENDING, {version:1, id:message.id, pid:message.pid, quantity:message.quantity, branch:branch, scope:scope, before:signature(before), expected:signature(wanted), at:Date.now()});
        status.textContent = "Adding the selected product through WebTrack’s native form…";
        await nativePage(post.url, {method:"POST", headers:{"Content-Type":"application/x-www-form-urlencoded; charset=UTF-8"}, body:post.body});
        var result = await settlePending();
        status.textContent = "WebTrack confirmed the exact cart change. Existing cart quantities were preserved.";
        return result;
      });
    }
    async function onMessage(event) {
      if (!active || event.origin !== LAB || event.source !== (frame ? frame.contentWindow : peer)) return;
      var value = event.data;
      if (value && value.type === "wl:storefront:hello" && value.version === 1 && /^[a-f0-9]{32}$/.test(value.channel || "")) {
        if (peer && value.channel !== channel) return;
        peer = event.source; channel = value.channel;
        send(peer, {action:"ready", channel:channel, pilotAllowed:true, build:BUILD}); return;
      }
      var message = request(value);
      if (!message || !channel || message.channel !== channel) return;
      if (busy) { send(peer, {id:message.id, channel:channel, ok:false, code:"bridge_busy"}); return; }
      busy = true;
      try { send(peer, Object.assign({id:message.id, channel:channel}, await execute(message))); }
      catch (error) {
        var allowed = ["pilot_not_allowed","native_branch_changed","native_account_changed","native_account_unavailable","native_product_unavailable","quote_expired","price_changed","idempotency_conflict","previous_add_unconfirmed","browser_lock_unavailable","another_bridge_add_running","unreadable_cart","unsupported_cart","product_needs_native_page","native_form_missing","native_action_missing","native_action_invalid","native_quantity_invalid"];
        var code = allowed.includes(error.message) ? error.message : "native_result_unconfirmed";
        status.textContent = "The bridge could not confirm this action. Check the native cart before trying again.";
        send(peer, {id:message.id, channel:channel, ok:false, code:code});
      } finally { busy = false; }
    }
    close.onclick = function () { active = false; win.removeEventListener("message", onMessage); panel.remove(); };
    win.addEventListener("message", onMessage);
    win.WLStorefrontBridge = {build:BUILD, close:close.onclick}; doc.documentElement.dataset.wlStorefrontPilot = "ready";
    if (peer) send(peer, {action:"ready", channel:channel, pilotAllowed:true, build:BUILD});
  }
  return {mount:mount, login:login, request:request, cart:cart, product:product, formBody:formBody, signature:signature, expected:expected, stock:stock, priceCents:priceCents};
});
