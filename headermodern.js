Warning: truncated output (original token count: 35793)
Total output lines: 4002

(function () {
  "use strict";

  window.WL_HEADER_BUILD = "20261119-order-17633235-direct-stripe-1";

  var LOG = "[WL HeaderEnhancer]";
  var DEBUG = false; // Set to true only when actively troubleshooting.
  var MAIN_SITE = "https://www.woodsonlumber.com";
  var WEBTRACK = "https://webtrack.woodsonlumber.com";
  var LOCATIONS_URL = MAIN_SITE + "/stores";
  var STATE_BRIDGE_MODE = /(?:^|[?&])wlHeaderBridge=1(?:&|$)/i.test(window.location.search || "") && window.parent !== window;
  // Keep the hosted filename neutral. Common privacy filters block filenames
  // associated with analytics, tracking, events, or commerce before execution.
  var ANALYTICS_URL = "https://ckunkel510.github.io/WL.github.io/wl-site.js?v=20261211-search-attribution-4";
  var SMART_SEARCH_URL = "https://ckunkel510.github.io/WL.github.io/smart-search.js?v=20261211-search-attribution-1";
  // Discreet owner pilot only. The receiver independently verifies the native
  // ckunkel2 sign-in; URL flags or localStorage are never authorization.
  if (new URLSearchParams(window.location.search || "").get("wlStorefrontPilot") === "1" &&
      /^\/(?:Default|Products|ProductDetail|ShoppingCart)\.aspx$/i.test(window.location.pathname || "")) {
    var storefrontPilot = document.createElement("script");
    storefrontPilot.src = "https://ckunkel510.github.io/WL.github.io/StorefrontBridge.js?v=20261211-pilot-3";
    storefrontPilot.defer = true; document.head.appendChild(storefrontPilot);
  }
  var ACCESSIBILITY_URL = "https://ckunkel510.github.io/WL.github.io/Accessibility.js?v=20261112-2";
  var HOLIDAY_SHOP_URL = "https://ckunkel510.github.io/WL.github.io/HolidayShop.js?v=20261113-merry100-1";
  var ADDRESS_MANAGER_URL = "https://ckunkel510.github.io/WL.github.io/AddressManagement.js?v=20260707-2";
  var CONTACT_MANAGER_URL = "https://ckunkel510.github.io/WL.github.io/ContactManagement.js?v=20260707-3";
  var EMPLOYEE_CUSTOMER_URL = "https://ckunkel510.github.io/WL.github.io/EmployeeCustomerPanel.js?v=20261113-customer-drawer-1";
  var TAWK_COMMERCE_ASSIST_URL = "https://ckunkel510.github.io/WL.github.io/wl-chat.js?v=20260924-1";
  var QUAGGA_URL = "https://unpkg.com/quagga@0.12.1/dist/quagga.min.js";
  var DEPARTMENT_CACHE_KEY = "wl_header_departments_v1";
  var STORE_NAMES = ["Brenham", "Bryan", "Caldwell", "Lexington", "Groesbeck", "Mexia", "Buffalo"];
  var CENTRAL_TIME_ZONE = "America/Chicago";
  var mobileMenuNameRequest = null;
  var fallbackDepartmentRequest = null;

  var SHOP_LINKS = [
    { label: "On Sale", href: WEBTRACK + "/Products.aspx?pl1=4518&pg=4518&sort=StockClassSort&direction=asc", featured: true },
    { label: "Clearance", href: WEBTRACK + "/Products.aspx?pl1=4312&pg=4312&sort=StockClassSort&direction=asc", featured: true },
    { label: "All Products", href: WEBTRACK + "/Products.aspx" },
    { label: "Project Center", href: MAIN_SITE + "/project-center" },
    { label: "Faucets", href: WEBTRACK + "/Products.aspx?pl1=24&pg=549&sort=StockClassSort&direction=asc" },
    { label: "Building Materials", href: WEBTRACK + "/Products.aspx?pl1=4402&pg=4402&sort=StockClassSort&direction=asc" },
    { label: "Lighting & Electrical", href: WEBTRACK + "/Products.aspx?pl1=16&pg=16&sort=StockClassSort&direction=asc" },
    { label: "Outdoor Living", href: WEBTRACK + "/Products.aspx?pl1=2357&pg=2357&sort=StockClassSort&direction=asc" }
  ];

  var LOCATION_LINKS = [
    { label: "All Locations", href: MAIN_SITE + "/stores", featured: true },
    { label: "Brenham", href: MAIN_SITE + "/brenham" },
    { label: "Bryan", href: MAIN_SITE + "/bryan" },
    { label: "Buffalo", href: MAIN_SITE + "/buffalo" },
    { label: "Caldwell", href: MAIN_SITE + "/caldwell" },
    { label: "Groesbeck", href: MAIN_SITE + "/groesbeck" },
    { label: "Lexington", href: MAIN_SITE + "/lexington" },
    { label: "Mexia", href: MAIN_SITE + "/mexia" }
  ];

  var ABOUT_LINKS = [
    { label: "Our History", href: MAIN_SITE + "/history" },
    { label: "Services", href: MAIN_SITE + "/contractor-services" },
    { label: "Careers", href: MAIN_SITE + "/employment" },
    { label: "Community", href: MAIN_SITE + "/community" },
    { label: "News & Events", href: MAIN_SITE + "/news-events" },
    { label: "Brand", href: MAIN_SITE + "/brand" },
    { label: "Contact Us", href: MAIN_SITE + "/contact-us" }
  ];

  function debugLog() {
    if (!DEBUG || !window.console || typeof window.console.log !== "function") return;
    window.console.log.apply(window.console, [LOG].concat(Array.prototype.slice.call(arguments)));
  }

  function onReady(fn) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", fn, { once: true });
    } else {
      fn();
    }
  }

  function isBuyNowFrame() {
    try {
      return window.parent !== window && window.name === "woodson-buy-now-checkout" &&
        window.parent.location.origin === window.location.origin &&
        window.parent.document.querySelector("#wl-buy-now iframe.bn-frame")?.contentWindow === window;
    } catch (_) { return false; }
  }

  function isSmoothAccountExperience() {
    if (!/AccountInfo_R\.aspx/i.test(window.location.pathname || "")) return false;
    try {
      var userId = String(window.localStorage.getItem("wl_user_id") || "").trim();
      return userId === "b8f6961397f9c6a3b9cff27038c1d3ed309604ffe607b5dd0d365f5d53179ade" ||
        userId === "09ec3e2992ac186bf0789d3710e12743302d2d47b4c0410e9d580a32c818e97f";
    } catch (error) {
      return false;
    }
  }

  function installCheckoutSubmitRescue() {
    if (!/ShoppingCart\.aspx/i.test(location.pathname || "")) return;

    document.addEventListener("click", function (event) {
      var proxy = event.target && event.target.closest ? event.target.closest(".wl-proxy-continue") : null;
      if (!proxy) return;
      if (window.WL_CHECKOUT_BUILD) return;
      if (typeof window.WebForm_DoPostBackWithOptions === "function" && typeof window.WebForm_PostBackOptions === "function") return;

      var native = document.getElementById("ctl00_PageBody_ContinueButton2") ||
        document.getElementById("ctl00_PageBody_ContinueButton1");
      var form = native && (native.form || native.closest("form") || document.querySelector("form"));
      if (!native || !form) return;

      event.preventDefault();
      event.stopPropagation();
      if (typeof event.stopImmediatePropagation === "function") event.stopImmediatePropagation();

      try {
        if (window.WLCheckout && typeof window.WLCheckout.validateBeforeFinalSubmit === "function" && !window.WLCheckout.validateBeforeFinalSubmit()) {
          return;
        }
      } catch (_) {}

      try {
        var uniqueName = native.getAttribute("name");
        if (uniqueName) {
          var marker = document.createElement("input");
          marker.type = "hidden";
          marker.name = uniqueName;
          marker.value = native.value || "Continue";
          form.appendChild(marker);
        }
        if (typeof HTMLFormElement !== "undefined" && HTMLFormElement.prototype.submit) {
          HTMLFormElement.prototype.submit.call(form);
        } else {
          form.submit();
        }
      } catch (_) {}
    }, true);
  }

  installCheckoutSubmitRescue();
  // The parent panel supplies navigation; hidden checkout pages need only the
  // native submit rescue, not repeated menus, store/account lookups or chat.
  if (isBuyNowFrame()) { document.documentElement.dataset.wlBuyNowHeader = "parent"; return; }

  function loadGuestSignupRecovery() {
    if (window.parent!==window || /\/(?:ShoppingCart|Checkout[^/]*)\.aspx$/i.test(location.pathname)) return;
    try { if (!sessionStorage.getItem('wl_guest_signup_recovery_v1')) return; } catch (_) { return; }
    if (window.__WL_GUEST_CHECKOUT_LOADED__ || document.querySelector('script[data-wl-guest-recovery]')) return;
    var script=document.createElement('script');
    script.src='https://ckunkel510.github.io/WL.github.io/Guestcheckout.js?v=20261106-guest-manual-fields-5';
    script.async=true; script.setAttribute('data-wl-guest-recovery','true'); document.head.appendChild(script);
  }

  // Keep bearer payment links out of every analytics transport, including aliases.
  function paymentPageIsPrivate(location) {
    if (String(location.pathname || "").toLowerCase().endsWith("/payment.aspx")) return true;
    var search = String(location.search || "");
    for (var depth = 0; depth < 3; depth += 1) {
      if (/paymentfororderid|minpaymentamount/i.test(search)) return true;
      try { search = decodeURIComponent(search); } catch (_) { break; }
    }
    return false;
  }

  function loadAnalytics() {
    if (paymentPageIsPrivate(window.location)) return;
    if (window.WLAnalytics || document.querySelector("script[data-wl-analytics]")) return;

    var script = document.createElement("script");
    script.src = ANALYTICS_URL;
    script.async = true;
    script.setAttribute("data-wl-analytics", "true");
    document.head.appendChild(script);
  }

  function stripeSandboxPaymentLink(location) {
    try {
      var source = new URL(location.href);
      if (source.origin !== WEBTRACK || !/^\/Payment\.aspx$/i.test(source.pathname)) return "";
      var target = new URL(WEBTRACK + "/Payment.aspx");
      var keys = ["PaymentForOrderID", "MinPaymentAmount", "AdditionalInfo", "deliveryzip", "ts"];
      for (var i = 0; i < keys.length; i++) {
        var values = source.searchParams.getAll(keys[i]);
        if (values.length > 1) return "";
        if (values.length) target.searchParams.set(keys[i], values[0]);
      }
      if (!target.searchParams.get(keys[0]) || !target.searchParams.get(keys[1])) return "";
      return target.href;
    } catch (_) { return ""; }
  }

  function startStripeSandboxHandoff() {
    var link = stripeSandboxPaymentLink(window.location);
    if (!link || window.top !== window || window.__WL_STRIPE_SANDBOX_CHECKED__) return;
    var panel = document.getElementById('ctl00_PageBody_PaymentTypePanel');
    var amount = document.getElementById('ctl00_PageBody_PaymentAmountInputBox');
    var order = panel && String(panel.textContent || '').match(/\bOrder\s*#\s*(\d+)\b/i);
    // This exact order was explicitly approved for the sandbox test. Native
    // payment links clear WebTrack sign-in, so account UI is not a usable gate.
    // Customer checkout uses the server-verified bearer link. The manager
    // register continues to require its separate ckunkel2 sign-in.
    if (!order || order[1] !== '17633235' || !amount || !amount.readOnly) return;
    if (document.activeElement && /^(?:IFRAME|INPUT|TEXTAREA|SELECT|BUTTON)$/.test(document.activeElement.tagName)) return;
    var billing = document.getElementById('ctl00_PageBody_CreBillingAddress');
    var postal = document.getElementById('ctl00_PageBody_CrePostalCode');
    if ((billing && billing.value) || (postal && postal.value)) return;
    window.__WL_STRIPE_SANDBOX_CHECKED__ = true;
    var referrer = document.querySelector('meta[name="referrer"]');
    if (!referrer) { referrer = document.createElement('meta'); referrer.name = 'referrer'; document.head.appendChild(referrer); }
    referrer.content = 'no-referrer';
    var card = document.createElement('section');
    card.id = 'wl-stripe-order-receipt';
    card.className = 'container narrow-panel my-4 p-4 border rounded bg-white';
    card.setAttribute('aria-live', 'polite');
    var title = document.createElement('h2');
    var message = document.createElement('p');
    var detail = document.createElement('p');
    var notice = document.createElement('p');
    var retry = document.createElement('button');
    title.textContent = 'Order 17633235 · Sandbox test';
    message.textContent = 'Checking Stripe for an existing test payment…';
    notice.textContent = 'Test mode only. No real funds or BisTrack payment entry. The live receipt wording would confirm payment and tell you the store will be in contact.';
    notice.className = 'small text-muted';
    retry.type = 'button'; retry.className = 'btn btn-outline-primary';
    retry.textContent = 'Check status again'; retry.hidden = true;
    [title, message, detail, notice, retry].forEach(function (node) { card.appendChild(node); });
    panel.parentNode.insertBefore(card, panel);
    panel.style.display = 'none';
    var providers = document.getElementById('ctl00_PageBody_PaymentProvidersPanel');
    if (providers) providers.style.display = 'none';

    function lookup(startCheckout) {
      var createCheckout = startCheckout !== false;
      retry.hidden = true;
      title.textContent = 'Order 17633235 · Sandbox test';
      detail.textContent = '';
      message.textContent = 'Checking Stripe for an existing test payment…';
      var controller = new window.AbortController();
      var departed = false;
      var leaving = function () { departed = true; controller.abort(); };
      window.addEventListener('pagehide', leaving, { once: true });
      var timer = window.setTimeout(function () { controller.abort(); }, 20000);
      return window.fetch('https://woodson-stripe-sandbox.vercel.app/api/' + (createCheckout ? 'customer-checkout' : 'payment-status'), {
        method: 'POST', credentials: 'omit', cache: 'no-store', signal: controller.signal,
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: link })
      }).then(function (response) {
        if (!response.ok) throw new Error('Status unavailable');
        return response.json();
      }).then(function (status) {
        if (departed || controller.signal.aborted || stripeSandboxPaymentLink(window.location) !== link) return;
        if (status.order !== '17633235' || status.sandbox !== true || status.currency !== 'usd' ||
            !Number.isSafeInteger(status.cents) || !Number.isSafeInteger(status.received) || status.cents < 50 || status.received < 0 ||
            typeof status.paid !== 'boolean' || typeof status.pending !== 'boolean' || typeof status.review !== 'boolean' ||
            (status.paid && (status.received !== status.cents || status.review))) throw new Error('Unverified receipt');
        detail.textContent = 'Order total: $' + (status.cents / 100).toFixed(2) + ' USD · Test funds captured: $' + (status.received / 100).toFixed(2) + ' USD';
        if (status.paid === true && status.received === status.cents && !status.review) {
          title.textContent = 'Test payment received in full';
          message.textContent = 'Your Stripe sandbox payment for order 17633235 is already recorded. Another checkout will not be opened.';
          retry.hidden = false;
        } else if (status.review || status.pending || status.received > 0) {
          title.textContent = status.review ? 'Test payment needs review' : 'Test payment is being verified';
          message.textContent = 'Please do not submit another payment. Check the status again or contact the store.';
          retry.hidden = false;
        } else {
          if (!createCheckout) {
            message.textContent = 'Stripe checkout was canceled. No new checkout has been opened.';
            retry.textContent = 'Continue to Stripe sandbox';
            retry.hidden = false;
            return;
          }
          var destination = new URL(status.url);
          if (destination.origin !== 'https://checkout.stripe.com' || destination.username || destination.password ||
              !/^\/(?:c|g)\/pay\/cs_test_[A-Za-z0-9]+$/.test(destination.pathname)) throw new Error('Unverified checkout');
          message.textContent = 'Opening secure Stripe sandbox checkout…';
          window.location.replace(destination.href);
        }
      }).catch(function () {
        if (departed) return;
        title.textContent = 'Test payment status could not be confirmed';
        message.textContent = 'No new checkout was opened. Please check again before attempting another payment.';
        retry.hidden = false;
      }).finally(function () {
        window.clearTimeout(timer);
        window.removeEventListener('pagehide', leaving);
      });
    }
    if (typeof window.fetch !== 'function' || typeof window.AbortController !== 'function') {
      message.textContent = 'This browser could not verify the test payment. Please contact the store.';
      return;
    }
    retry.addEventListener('click', function () { return lookup(true); });
    // Returning from Stripe's cancel/back link must not immediately reopen it.
    var canceled = new URL(window.location.href).searchParams.get('wl_stripe_canceled') === '1';
    return lookup(!canceled);
  }

  function loadAccessibility() {
    if (!/\/(?:Products|ProductDetail|ShoppingCart|SignIn|Default)\.aspx$/i.test(location.pathname) ||
        window.top !== window || window.location.origin !== WEBTRACK ||
        window.WLAccessibilityEnhancer || document.querySelector('script[data-wl-accessibility]')) return;
    // Independent of consent/analytics and never awaited by shopping/checkout.
    var script = document.createElement('script');
    script.src = ACCESSIBILITY_URL;
    script.async = true;
    script.setAttribute('data-wl-accessibility','true');
    document.head.appendChild(script);
  }

  function loadHolidayShop() {
    if (window.top !== window || window.location.origin !== WEBTRACK ||
        !/^\/(?:Products|ProductDetail)\.aspx$/i.test(window.location.pathname) ||
        Date.now() < Date.parse('2026-11-13T00:00:00-06:00') ||
        Date.now() >= Date.parse('2026-12-26T00:00:00-06:00') ||
        window.WLHolidayShop || document.querySelector('script[data-wl-holiday-shop]')) return;
    var script = document.createElement('script');
    script.src = HOLIDAY_SHOP_URL;
    script.async = true;
    script.setAttribute('data-wl-holiday-shop', 'true');
    document.head.appendChild(script);
  }

  function loadSmartSearch() {
    var resultsPage = /\/Products\.aspx$/i.test(window.location.pathname || "") &&
      (new URLSearchParams(window.location.search || "").get("searchText") || "").trim();
    var searchPage = window.top === window && window.location.origin === WEBTRACK;
    if (!resultsPage && !searchPage) return;
    if (window.WLSmartSearch || document.querySelector("script[data-wl-smart-search]")) return;

    var script = document.createElement("script");
    script.src = SMART_SEARCH_URL;
    script.async = true;
    script.setAttribute("data-wl-smart-search", "true");
    document.head.appendChild(script);
  }

  function loadContactManager() {
    if (!/\/(?:contacts_r|contactdetails_r)\.aspx$/i.test(window.location.pathname || "")) return;
    if (window.WLContactManager || document.querySelector("script[data-wl-contact-manager]")) return;

    var script = document.createElement("script");
    script.src = CONTACT_MANAGER_URL;
    script.async = true;
    script.setAttribute("data-wl-contact-manager", "true");
    document.head.appendChild(script);
  }

  function loadEmployeeCustomerPanel() {
    if (window.top !== window || window.location.origin !== WEBTRACK ||
        !document.getElementById('ctl00_EmployeeStatusBar_LogonBarPanel') ||
        window.WLStaffCustomerPanel || document.querySelector('script[data-wl-employee-customer]')) return;
    var script = document.createElement('script');
    script.src = EMPLOYEE_CUSTOMER_URL;
    script.async = true;
    script.setAttribute('data-wl-employee-customer', 'true');
    document.head.appendChild(script);
  }

  function deferCartCheckoutUntilPilotReady(script) {
    if (!/\/ShoppingCart\.aspx$/i.test(window.location.pathname) || !window.navigator.locks) return;
    var pending = null, previousBusy = null, settled = false;
    var timeout = window.setTimeout(finish, 12000);
    function finish() {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeout);
      window.removeEventListener('click', hold, true);
      window.removeEventListener('wl-buy-now-pilot-settled', finish);
      window.removeEventListener('pagehide', abandon);
      if (!document.documentElement.dataset.wlCompactCartCheckout) document.documentElement.dataset.wlCompactNativeOnly='1';
      if (!pending) return;
      if (previousBusy === null) pending.removeAttribute('aria-busy');
      else pending.setAttribute('aria-busy', previousBusy);
      // An existing Quick buy recovery panel must finish before native checkout.
      if (document.getElementById('wl-buy-now')) return;
      var control = document.getElementById('ctl00_PageBody_PlaceOrderButton');
      if (control && !control.disabled && control.getAttribute('aria-disabled') !== 'true') control.click();
    }
    function abandon() {
      // Do not replay a queued checkout click after the customer navigates Back.
      if (pending) {
        if (previousBusy === null) pending.removeAttribute('aria-busy');
        else pending.setAttribute('aria-busy',previousBusy);
      }
      pending=null; finish();
    }
    function hold(event) {
      var control = event.target?.closest?.('#ctl00_PageBody_PlaceOrderButton');
      if (settled || !control || control.disabled || control.getAttribute('aria-disabled') === 'true' ||
          document.documentElement.dataset.wlCompactCartCheckout || document.documentElement.dataset.wlCompactNativeOnly==='1' || !document.querySelector('.shopping-cart-item')) return;
      event.preventDefault(); event.stopImmediatePropagation();
      if (pending) return;
      pending = control;
      previousBusy = control.getAttribute('aria-busy');
      control.setAttribute('aria-busy', 'true');
    }
    // Installed before the async script request; a fast click is replayed once
    // after fresh account checks, through the pilot's own handler or native route.
    window.addEventListener('click', hold, true);
    window.addEventListener('wl-buy-now-pilot-settled', finish);
    window.addEventListener('pagehide', abandon);
    // A managed transport reports failure only after its bounded retry.
    script.addEventListener('error', function () { if (script.getAttribute?.('data-wl-managed-load')!=='1') finish(); }, { once: true });
    script.addEventListener('wl-asset-failed', finish, { once: true });
  }

  function loadCartRuntimeScript(selector,src,mark,prepare) {
    var existing=document.querySelector(selector);
    if (existing) return existing;
    var attempt=0,original=null,current=null,abandoned=false;
    window.addEventListener('pagehide',function () { abandoned=true; },{once:true});
    function request() {
      if (abandoned) return;
      if (current && document.querySelector(selector)!==current) return;
      var script=document.createElement('script');
      attempt++; script.src=src; script.async=true;
      script.setAttribute(mark,'true'); script.setAttribute('data-wl-managed-load','1');
      script.setAttribute('data-wl-load-state','loading'); script.setAttribute('data-wl-load-attempt',String(attempt));
      script.setAttribute('fetchpriority','high');
      script.addEventListener('load',function () { script.setAttribute('data-wl-load-state','loaded'); },{once:true});
      script.addEventListener('error',function () {
        if (abandoned || current!==script) return;
        script.setAttribute('data-wl-load-state',attempt<2?'retrying':'failed');
        if (attempt<2) window.setTimeout(request,350);
        else original.dispatchEvent(new window.Event('wl-asset-failed'));
      },{once:true});
      if (!original) { original=script; if (prepare) prepare(original); }
      if (current) current.remove();
      current=script; document.head.appendChild(script);
    }
    request(); return original;
  }

  function loadCartDesign() {
    if (window.top !== window || window.location.origin !== WEBTRACK || !/^\/ShoppingCart\.aspx$/i.test(window.location.pathname)) return;
    if (window.WLCartStudio || document.querySelector('script[data-wl-cart-studio]')) return;
    loadCartRuntimeScript('script[data-wl-cart-studio]','https://ckunkel510.github.io/WL.github.io/CartDesignPilot.js?v=20261106-cart-style-recovery-9','data-wl-cart-studio');
  }

  function loadProductDetailExperience() {
    if (window.top !== window || window.location.origin !== WEBTRACK || !/^\/ProductDetail\.aspx$/i.test(window.location.pathname)) return;
    if (window.WLPdpExperience || document.querySelector('script[data-wl-pdp-preview-loader]')) return;
    // Public presentation only; existing native controls keep their access rules.
    var script = document.createElement('script');
    script.src = 'https://ckunkel510.github.io/WL.github.io/ProductDetailPilot.js?v=20261116-pdp-light-price-1';
    script.async = true;
    script.setAttribute('data-wl-pdp-preview-loader', 'true');
    document.head.appendChild(script);
  }

  function loadCameraBatteryPairing() {
    if (window.top !== window || window.location.origin !== WEBTRACK || !/^\/ProductDetail\.aspx$/i.test(window.location.pathname)) return;
    var pid = new URLSearchParams(window.location.search).get('pid');
    if (!['246159', '174184', '174187', '246162', '225714', '277247', '174183', '185533'].includes(pid) || window.WLProductPairing || document.querySelector('script[data-wl-camera-batteries]')) return;
    var script = document.createElement('script');
    script.src = 'https://ckunkel510.github.io/WL.github.io/ProductPairing.js?v=20261118-camera-sd-1';
    script.async = true;
    script.setAttribute('data-wl-camera-batteries', 'true');
    document.head.appendChild(script);
  }

  function loadLightSaleDetails() {
    if (window.top !== window || window.location.origin !== WEBTRACK) return;
    var path = window.location.pathname, group = new URLSearchParams(window.location.search).get('pg');
    if (!/^\/ProductDetail\.aspx$/i.test(path) &&
        !(/^\/Products\.aspx$/i.test(path) && ['4651','4693','4694','4695','4696','4697','4698'].includes(group))) return;
    if (window.WLLightSaleDetails || document.querySelector('script[data-wl-light-sale-details]')) return;
    var script = document.createElement('script');
    script.src = 'https://ckunkel510.github.io/WL.github.io/LightSaleDetails.js?v=20261116-light-product-prices-2';
    script.async = true;
    script.setAttribute('data-wl-light-sale-details', 'true');
    document.head.appendChild(script);
  }

  function loadBuyNowPilot() {
    if (window.top !== window || window.location.origin !== WEBTRACK) return;
    if (!document.querySelector('a[href*="SignOut=1"],a[href*="signout=1"]')) return;
    if (document.querySelector('script[data-wl-buy-now-pilot]')) return;
    // Ordinary cart checkout is native. Keep the compact engine available only
    // for Quick Buy and verified recovery of an interrupted/guest basket.
    var recovery = false;
    try {
      recovery = Object.keys(localStorage).some(function (key) { return /^wl_buy_now_pilot_v1:[a-f0-9]{64}$/.test(key); }) ||
        !!window.sessionStorage.getItem('wl_guest_cart_handoff_v1');
    } catch (_) { recovery = true; } // An unreadable backup must not be bypassed.
    if (/\/ShoppingCart\.aspx$/i.test(window.location.pathname) && !recovery) {
      document.documentElement.dataset.wlCompactNativeOnly = '1';
      return;
    }
    if (!/\/(?:ProductDetail|Products)\.aspx$/i.test(window.location.pathname) && !recovery) return;
    // UI and account-scoped state require fresh native sign-in/account checks.
    loadCartRuntimeScript('script[data-wl-buy-now-pilot]','https://ckunkel510.github.io/WL.github.io/BuyNowPilot.js?v=20261208-approved-shipping-1','data-wl-buy-now-pilot',deferCartCheckoutUntilPilotReady);
  }

  function loadTawkCommerceAssist() {
    if (window.WLTawkCommerceAssist || document.querySelector("script[data-wl-tawk-commerce-assist]")) return;

    var script = document.createElement("script");
    script.src = TAWK_COMMERCE_ASSIST_URL;
    script.async = true;
    script.setAttribute("data-wl-tawk-commerce-assist", "true");
    document.head.appendChild(script);
  }

  function loadAddressManager() {
    if (!/\/(?:addresslist_r|addressdetails)\.aspx$/i.test(window.location.pathname || "")) return;
    if (window.WLAddressManager || document.querySelector("script[data-wl-address-manager]")) return;

    // WebTrack's older inline loader can already have this module in flight.
    // Reuse it while retaining one bounded recovery if that request fails.
    var existing=Array.from(document.querySelectorAll('script[src]')).find(function (script) {
      try { var url=new URL(script.src,window.location.href),wanted=new URL(ADDRESS_MANAGER_URL); return url.origin===wanted.origin && url.pathname===wanted.pathname; }
      catch (_) { return false; }
    });
    if (existing) {
      existing.setAttribute('data-wl-address-manager','existing');
      var abandoned=false,retried=false,timer;
      function retry() {
        if (retried || abandoned || window.WLAddressManager) return;
        retried=true; window.clearTimeout(timer); existing.remove(); loadAddressManager();
      }
      existing.addEventListener('error',retry,{once:true});
      existing.addEventListener('load',function () { window.clearTimeout(timer); if (!window.WLAddressManager) retry(); },{once:true});
      window.addEventListener('pagehide',function () { abandoned=true; window.clearTimeout(timer); },{once:true});
      timer=window.setTimeout(retry,8000);
      return;
    }

    var script = document.createElement("script");
    script.src = ADDRESS_MANAGER_URL;
    script.async = true;
    script.setAttribute("data-wl-address-manager", "true");
    document.head.appendChild(script);
  }

  function injectStyles() {
    if (document.getElementById("wl-header-enhancer-styles")) return false;

    var css = `
      #PageHeaderDiv {
        position: relative;
        z-index: 50;
        box-shadow: 0 2px 12px rgba(0,0,0,0.05);
      }

      #siteHeaderContent,
      #ctl00_PageHeader_branding,
      #brandingLogo {
        width: 100%;
        
      }

      #wlcheader {
        width: 100% !important;
        min-height: 88px !important;
        height: auto !important;
        display: flex !important;
        align-items: center !important;
        justify-content: flex-start !important;
        gap: 18px !important;
        padding: 10px 16px !important;
        box-sizing: border-box !important;
        border-top: none !important;
        border-radius: 0 !important;
      }

      #wlcheader > a {
        flex: 0 0 auto;
        display: inline-flex;
        align-items: center;
        text-decoration: none;
      }

      #wlcheader > a img {
        width: 160px !important;
        height: auto !important;
        padding: 8px !important;
        border-radius: 12px;
        background: #ffffff !important;
        box-shadow: 0 6px 18px rgba(0,0,0,0.12);
      }

      #wl-weather-closure-banner {
        display: none;
        max-width: 420px;
      }

      #wlcheadersect2,
      #wlcheadersect3,
      #wlcheadersect4,
      #wlcheadersect5 {
        float: none !important;
        display: none !important;
      }

      #wlcheaderpromolinks,
      #wlcheaderquicklinks {
        height: auto !important;
        min-height: 46px;
        display: flex !important;
        align-items: center !important;
        flex-wrap: wrap;
        gap: 8px;
        padding: 10px 16px !important;
        box-sizing: border-box !important;
        background: #ffffff !important;
      }

      #wlcheaderpromolinks {
        float: left !important;
        margin-left: 0 !important;
        border-right: none !important;
      }

      #wlcheaderquicklinks {
        float: right !important;
        text-align: right !important;
      }

      #wlcheaderpromolinks a,
      #wlcheaderquicklinks a {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-height: 34px;
        padding: 7px 12px !important;
        border-radius: 999px;
        font-size: 13px !important;
        font-weight: 700 !important;
        text-decoration: none !important;
        color: #3a3a3a !important;
        background: #f5f5f5;
        transition: all 0.18s ease;
      }

      #wlcheaderpromolinks a:hover,
      #wlcheaderquicklinks a:hover {
        background: #efe7e9;
        color: #6b0014 !important;
      }

      #ctl00_PageHeader_searchBarTableRow {
        display: flex !important;
        align-items: center !important;
        gap: 12px;
        padding: 10px 16px 14px 16px;
        background: #ffffff;
        border-top: 1px solid #f0f0f0;
      }

      #ctl00_PageHeader_searchBarTableRow > div:first-child {
        flex: 0 0 auto;
      }

      #ctl00_PageHeader_searchBarTableRow > .flex-grow-1 {
        flex: 1 1 auto;
        min-width: 0;
      }

      .prod-search-wrapper {
        width: 100%;
      }

      #Div_SearchControls {
        display: flex;
        align-items: center;
        gap: 10px;
        width: 100%;
      }

      #c50_1,
      #c50_2 {
        min-width: 0;
      }

      #c50_1 {
        width: 190px;
        flex: 0 0 190px;
      }

      #c50_2 {
        flex: 1 1 auto;
        display: flex;
        align-items: center;
        gap: 10px;
        min-width: 0;
      }

      #c50_2 > .RadSearchBox,
      #c50_2 > .RadSearchBox_MetroTouch,
      #c50_2 > div:first-child,
      #ctl00_PageHeader_GlobalSearchControl_SearchPanel {
        min-width: 0;
      }

      #ctl00_PageHeader_GlobalSearchControl_RadSearchBox1 {
        width: 100% !important;
      }

      #ctl00_PageHeader_GlobalSearchControl_RadSearchBox1 .rsbInner {
        display: flex !important;
        align-items: center;
        min-height: 46px;
      }

      #ctl00_PageHeader_GlobalSearchControl_RadSearchBox1_Input {
        width: 100% !important;
      }

      .RadComboBox_MetroTouch,
      .RadSearchBox_MetroTouch .rsbInner {
        border-radius: 14px !important;
        overflow: hidden;
      }

      #barcode-scanner-container {
        display: inline-flex !important;
        align-items: center;
        justify-content: center;
        flex: 0 0 auto;
      }

      #start-scanner {
        width: 46px !important;
        height: 46px !important;
        min-width: 46px !important;
        min-height: 46px !important;
        border-radius: 12px;
        background-color: #f4f4f4 !important;
        box-shadow: inset 0 0 0 1px rgba(0,0,0,0.08);
      }

      .wl-header-locations-desktop {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 9px;
        min-height: 42px;
        padding: 10px 14px;
        border-radius: 999px;
        background: #6b0014;
        color: #fff !important;
        text-decoration: none !important;
        font-size: 14px;
        font-weight: 800;
        white-space: nowrap;
        box-shadow: 0 8px 18px rgba(107,0,20,0.18);
        transition: all 0.18s ease;
      }

      .wl-header-locations-desktop:hover {
        background: #540010;
        color: #fff !important;
        transform: translateY(-1px);
      }

      .wl-pin-icon {
        display: inline-flex;
        width: 18px;
        height: 18px;
        flex: 0 0 18px;
      }

      .wl-pin-icon svg {
        width: 100%;
        height: 100%;
        fill: currentColor;
      }

      .wl-header-locations-mobile {
        display: none;
      }

      @media (max-width: 991px) {
        #wlcheader {
          min-height: 72px !important;
          justify-content: center !important;
          padding: 8px 12px !important;
        }

        #wlcheader > a {
       
          justify-content: center;
        }

        #wlcheader > a img {
          width: 136px !important;
        }

        #wl-weather-closure-banner {
          display: none !important;
        }

        #wlcheaderpromolinks,
        #wlcheaderquicklinks {
          display: none !important;
          float: none !important;
          width: 100% !important;
          justify-content: flex-start !important;
        }

        .wl-header-lo…17793 tokens truncated…Handler && quagga.offProcessed) quagga.offProcessed(processedHandler);
          if (ownsCamera) quagga.stop();
        } catch (error) { debugLog("scanner stop failed", error); }
      }
      activeHandler = null;
      processedHandler = null;
      ownsCamera = false;
      releaseVideo(ownedVideo);
    }
    function setState(state, message, detail) {
      overlay.setAttribute("data-scanner-state", state);
      status.textContent = message;
      if (detail) hint.textContent = detail;
    }
    function closeScanner(restoreFocus) {
      scannerSession++;
      stopCapture();
      window.clearTimeout(navigationTimer);
      reader.textContent = "";
      overlay.hidden = true;
      startButton.disabled = false;
      document.body.classList.remove("wl-barcode-open");
      if (restoreFocus !== false) startButton.focus();
    }
    function cameraError(session, message) {
      if (session !== scannerSession || overlay.hidden) return;
      scannerSession++;
      stopCapture();
      retryButton.hidden = false;
      setState("error", message, "Try the camera again, or enter the number printed under the barcode.");
    }
    function search(code, delay) {
      scannerSession++;
      stopCapture();
      foundCode.textContent = code;
      stage.hidden = false;
      found.hidden = false;
      manualForm.hidden = true;
      retryButton.hidden = true;
      manualButton.hidden = true;
      resultsLink.href = "/Products.aspx?pg=0&searchText=" + encodeURIComponent(code);
      resultsLink.hidden = false;
      setState("found", "Barcode found — searching products…", "Opening results for " + code);
      navigationTimer = window.setTimeout(function () { if (!overlay.hidden) window.location.href = resultsLink.href; }, delay);
    }
    function startScanner() {
      scannerSession++;
      stopCapture();
      window.clearTimeout(navigationTimer);
      var session = scannerSession;
      var lastCode = "", matches = 0, lastReadAt = 0, processed = false;
      reader.textContent = "";
      ownedVideo = element("video");
      var video = ownedVideo;
      video.autoplay = true;
      video.muted = true;
      video.playsInline = true;
      video.setAttribute("playsinline", "");
      video.addEventListener("loadedmetadata", function () { if (session !== scannerSession) releaseVideo(video); });
      reader.appendChild(video);
      overlay.hidden = false;
      stage.hidden = false;
      found.hidden = true;
      resultsLink.hidden = true;
      manualForm.hidden = true;
      manualButton.hidden = false;
      retryButton.textContent = "Try camera again";
      retryButton.hidden = true;
      startButton.disabled = true;
      document.body.classList.add("wl-barcode-open");
      setState("loading", "Loading scanner…", "Your camera is used only to read the barcode. Nothing is uploaded.");
      closeButton.focus();
      loadQuagga(function (loadError) {
        if (session !== scannerSession) return;
        if (loadError || !window.Quagga) { cameraError(session, "The scanner could not load."); return; }
        var quagga = window.Quagga;
        ownsCamera = true;
        setState("starting", "Starting camera…", "Allow camera access when your browser asks.");
        startupTimer = window.setTimeout(function () { cameraError(session, "The scanner took too long to start."); }, 12000);
        try {
          quagga.init({
            inputStream: { name: "Live", type: "LiveStream", target: reader, size: 1280, constraints: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } } },
            // Decode without worker bootstrap so a blocked worker cannot stall camera startup.
            numOfWorkers: 0,
            locator: { halfSample: true, patchSize: "small" },
            decoder: { readers: ["upc_reader", "ean_reader", "ean_8_reader", "code_128_reader"] },
            locate: true,
            frequency: 8
          }, function (initError) {
            if (session !== scannerSession) { releaseVideo(video); return; }
            window.clearTimeout(startupTimer);
            if (initError) { cameraError(session, "Camera access is unavailable."); return; }
            setState("scanning", "Scanning for a barcode", "Fit the whole barcode inside the frame. Hold it steady and avoid glare.");
            processedHandler = function () { processed = true; window.clearTimeout(frameTimer); };
            if (quagga.onProcessed) quagga.onProcessed(processedHandler);
            frameTimer = window.setTimeout(function () { if (!processed) cameraError(session, "The camera opened, but scanning did not start."); }, 6000);
            hintTimer = window.setTimeout(function () { if (session === scannerSession) hint.textContent = "Not reading? Move slightly farther away, reduce glare, or enter the number below."; }, 7000);
            activeHandler = function (result) {
              if (session !== scannerSession || overlay.hidden) return;
              var code = scannerSearchCode(result), now = Date.now();
              if (!code) return;
              matches = code === lastCode && now - lastReadAt < 1500 ? matches + 1 : 1;
              lastCode = code; lastReadAt = now;
              setState("confirming", "Barcode detected — hold steady", "Confirming the number before searching.");
              if (matches >= (/code_128/i.test(result.codeResult.format || "") ? 3 : 2)) search(code, 450);
            };
            quagga.onDetected(activeHandler);
            try { quagga.start(); } catch (_) { cameraError(session, "Scanning could not start."); }
          });
        } catch (_) { cameraError(session, "The camera could not start."); }
      });
    }
    startButton.addEventListener("click", startScanner);
    retryButton.addEventListener("click", startScanner);
    closeButton.addEventListener("click", function () { closeScanner(true); });
    manualButton.addEventListener("click", function () {
      scannerSession++;
      stopCapture();
      manualForm.hidden = false;
      stage.hidden = true;
      manualButton.hidden = true;
      retryButton.textContent = "Use camera";
      retryButton.hidden = false;
      setState("manual", "Enter the barcode number", "Use the numbers printed below the bars, including the first and last digits.");
      manualInput.focus();
    });
    manualForm.addEventListener("submit", function (event) {
      event.preventDefault();
      var value = manualInput.value.replace(/[\s-]/g, "");
      var code = scannerSearchCode({ codeResult: { code: value, format: "ean" } });
      if (!/^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(value) || !code) {
        setState("manual", "Check the barcode number", "Enter all 8, 12, 13 or 14 digits printed below the bars.");
        manualInput.setAttribute("aria-invalid", "true"); manualInput.focus(); return;
      }
      manualInput.removeAttribute("aria-invalid");
      search(code, 0);
    });
    document.addEventListener("keydown", function (event) {
      if (overlay.hidden) return;
      if (event.key === "Escape") { event.preventDefault(); closeScanner(true); return; }
      if (event.key !== "Tab") return;
      var controls = [closeButton];
      if (!retryButton.hidden) controls.push(retryButton);
      if (!manualButton.hidden) controls.push(manualButton);
      if (!manualForm.hidden) controls.push(manualInput, manualSubmit);
      if (!resultsLink.hidden) controls.push(resultsLink);
      var first = controls[0], last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
    window.addEventListener("pagehide", function () { closeScanner(false); });
    document.addEventListener("visibilitychange", function () {
      if (document.hidden && !overlay.hidden && manualForm.hidden && found.hidden) cameraError(scannerSession, "Camera paused while you were away.");
    });
    return true;
  }

  function normalizeHeaderContainers() {
    var elements = [
      document.getElementById("PageHeaderDiv"),
      document.getElementById("siteHeaderContent"),
      document.getElementById("ctl00_PageHeader_branding"),
      document.getElementById("brandingLogo"),
      document.querySelector("#brandingLogo > .UserContent")
    ];
    var changed = false;

    elements.forEach(function (element) {
      if (!element || element.getAttribute("data-wl-header-auto-height") === "true") return;
      element.style.setProperty("height", "auto", "important");
      element.style.setProperty("min-height", "0", "important");
      element.setAttribute("data-wl-header-auto-height", "true");
      changed = true;
    });

    return changed;
  }

  function installChatLauncher() {
    if (window.top !== window) return false;
    var nav = document.querySelector(".sticky-header .main-nav");
    if (!nav) return false;

    var button = document.getElementById("wl-chat-launcher");
    var changed = false;
    var api = window.Tawk_API = window.Tawk_API || {};
    if (!button) {
      button = document.createElement("button");
      button.id = "wl-chat-launcher";
      button.className = "wl-chat-launcher";
      button.type = "button";
      button.hidden = true; // Keep the native widget until its API is ready.
      button.setAttribute("aria-label", "Chat with Woodson");
      button.setAttribute("aria-expanded", "false");
      button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20 11.5a8 8 0 0 1-8 8H5l-3 2v-6a8 8 0 1 1 18-4Z"/></svg><span class="wl-chat-long" aria-hidden="true">Chat with Woodson</span><span class="wl-chat-short" aria-hidden="true">Chat</span>';
      button.addEventListener("click", function () {
        var current = window.Tawk_API;
        if (!current || typeof current.showWidget !== "function" || typeof current.maximize !== "function") return;
        current.showWidget();
        current.maximize();
      });
      nav.insertBefore(button, nav.firstChild);
      changed = true;
    }

    if (window.__WL_CHAT_LAYOUT_API__ === api) {
      if (typeof window.__WL_CHAT_LAYOUT_REFRESH__ === "function") window.__WL_CHAT_LAYOUT_REFRESH__();
      return changed;
    }
    window.__WL_CHAT_LAYOUT_API__ = api;
    var opened = false;

    function launcher() { return document.getElementById("wl-chat-launcher"); }
    function activate() {
      var control = launcher();
      if (!control || typeof api.hideWidget !== "function" || typeof api.showWidget !== "function" || typeof api.maximize !== "function") return;
      control.hidden = false;
      opened = typeof api.isChatMaximized === "function" && api.isChatMaximized();
      control.setAttribute("aria-expanded", opened ? "true" : "false");
      // hideWidget changes presentation only: it does not end or disconnect chat.
      if (!opened) api.hideWidget();
    }
    function chain(name, handler) {
      var previous = api[name];
      api[name] = function () {
        try { if (typeof previous === "function") previous.apply(this, arguments); }
        finally { handler(); }
      };
    }
    window.__WL_CHAT_LAYOUT_REFRESH__ = activate;
    chain("onLoad", activate);
    chain("onChatMaximized", function () {
      var control = launcher();
      if (!control || control.hidden) return;
      opened = true;
      control.setAttribute("aria-expanded", "true");
      // Existing page help links also call maximize directly.
      if (typeof api.showWidget === "function") api.showWidget();
    });
    chain("onChatMinimized", function () {
      var control = launcher();
      if (!control || control.hidden) return;
      var restoreFocus = opened;
      opened = false;
      control.setAttribute("aria-expanded", "false");
      if (typeof api.hideWidget === "function") api.hideWidget();
      if (restoreFocus) control.focus({ preventScroll: true });
    });
    chain("onChatHidden", function () {
      var control = launcher();
      if (control) control.setAttribute("aria-expanded", "false");
    });
    activate(); // The widget may have loaded before the header runtime.
    return changed;
  }

  function enhanceHeaderControls() {
    var changed = false;
    var search = document.getElementById("ctl00_PageHeader_GlobalSearchControl_RadSearchBox1_Input");
    var logo = document.querySelector("#wlcheader img");
    var accountNav = document.querySelector(".sticky-header .main-nav");
    var cart = document.querySelector(".sticky-header a[href*='ShoppingCart.aspx']");
    var saved = document.getElementById("ctl00_MainMenu_QuickList_QuickListsButton");
    var accountMenu = document.querySelector(".sticky-header .hamburger");

    if (search && search.getAttribute("data-wl-header-search") !== "true") {
      search.placeholder = "Search products, brands, or item numbers";
      search.setAttribute("aria-label", "Search products");
      search.setAttribute("data-wl-header-search", "true");
      changed = true;
    }

    if (logo && !cleanLabel(logo.alt)) {
      logo.alt = "Woodson Lumber";
      changed = true;
    }

    if (accountNav && !accountNav.getAttribute("aria-label")) {
      accountNav.setAttribute("aria-label", "Account and cart");
      changed = true;
    }

    [
      { element: cart, label: "Shopping cart" },
      { element: saved, label: "Saved items" },
      { element: accountMenu, label: "Account menu" }
    ].forEach(function (control) {
      if (!control.element || control.element.getAttribute("data-wl-header-label") === "true") return;
      control.element.setAttribute("aria-label", control.label);
      control.element.setAttribute("title", control.label);
      control.element.setAttribute("data-wl-header-label", "true");
      changed = true;
    });

    return changed;
  }

  function buildReturnToPageSignInUrl() {
    try {
      var current = new URL(window.location.href);
      var signIn = new URL("/SignIn.aspx", WEBTRACK);

      // Avoid creating a sign-in loop on the sign-in/sign-out screen itself.
      if (!/\/SignIn\.aspx$/i.test(current.pathname)) {
        signIn.searchParams.set("Redirect", current.toString());
      }

      return signIn.toString();
    } catch (error) {
      debugLog("sign-in return URL unavailable", error);
      return WEBTRACK + "/SignIn.aspx";
    }
  }

  function setAccountLinkLabel(link, label) {
    var mobileLabel = link.querySelector(".wl-mobile-menu-link-label");
    if (mobileLabel) {
      mobileLabel.textContent = label;
    } else {
      link.textContent = label;
    }
    link.setAttribute("title", label);
  }

  function upgradeAccountNavigation() {
    var changed = false;
    var signInUrl = buildReturnToPageSignInUrl();
    var accountUrl = WEBTRACK + "/AccountInfo_R.aspx";
    var links = document.querySelectorAll(
      ".sticky-header .main-nav .menu-t1 a, #wl-mobile-account-menu a"
    );

    links.forEach(function (link) {
      var label = cleanLabel(link.textContent);
      var href = link.getAttribute("href") || "";

      if (/^Sign In$/i.test(label) && /SignIn\.aspx/i.test(href)) {
        if (link.href !== signInUrl) {
          link.href = signInUrl;
          changed = true;
        }
        link.setAttribute("data-wl-account-link", "sign-in");
        return;
      }

      if (/^Account Information$/i.test(label) || /Default\.aspx\?portal=1/i.test(href)) {
        if (link.href !== accountUrl || label !== "My Account") {
          link.href = accountUrl;
          setAccountLinkLabel(link, "My Account");
          changed = true;
        }
        link.setAttribute("data-wl-account-link", "my-account");
      }
    });

    return changed;
  }

  function getMobileMenuIcon(label) {
    var normalized = cleanLabel(label).toLowerCase();
    var icons = {
      "home": "fa-home",
      "account information": "fa-user-circle",
      "my account": "fa-user-circle",
      "quicklists": "fa-heart",
      "quotes": "fa-file-alt",
      "orders": "fa-box",
      "invoices": "fa-file-invoice-dollar",
      "credit notes": "fa-receipt",
      "products purchased": "fa-shopping-bag",
      "statements": "fa-list-alt",
      "addresses": "fa-map-marker-alt",
      "contacts": "fa-address-book",
      "dashboards": "fa-chart-line",
      "settings": "fa-cog",
      "help": "fa-question-circle",
      "about us": "fa-info-circle",
      "change my store": "fa-store",
      "sign in": "fa-sign-in-alt",
      "sign out": "fa-sign-out-alt"
    };

    return icons[normalized] || "fa-chevron-circle-right";
  }

  function getAccountDisplayName(doc) {
    var heading = doc && doc.querySelector(".panel.panelAccountInfo .listPageHeader");
    var value = cleanLabel(heading && heading.textContent);

    if (!value) return "";

    return value
      .replace(/^Account Information for\s*/i, "")
      .replace(/\s*\([^)]*\)\s*$/, "")
      .trim();
  }

  function startHeaderStateBridge() {
    var state = {
      signedIn: false,
      accountName: "",
      cartCount: 0,
      savedCount: 0,
      storeName: ""
    };
    var tries = 0;
    var accountHydrationStarted = false;

    function readCount(root) {
      var value = cleanLabel(root && root.textContent);
      var match = value.match(/\d+/);
      return match ? Number(match[0]) || 0 : 0;
    }

    function postState(update) {
      Object.keys(update || {}).forEach(function (key) { state[key] = update[key]; });
      window.parent.postMessage({ type: "WL_HEADER_STATE", payload: state }, "*");
    }

    function readVisibleState() {
      var accountList = document.querySelector(".sticky-header .main-nav .menu-t1");
      var cart = document.querySelector(".sticky-header a[href*='ShoppingCart.aspx'] .link-badge, .sticky-header a[href*='ShoppingCart.aspx']");
      var saved = document.querySelector("#ctl00_MainMenu_QuickList_QuickListsButton .link-badge, #ctl00_MainMenu_QuickList_QuickListsButton");
      var signedIn = !!(accountList && accountList.querySelector("a[href*='SignOut=1']"));

      postState({
        signedIn: signedIn,
        cartCount: readCount(cart),
        savedCount: readCount(saved),
        storeName: detectStoreName() || state.storeName
      });
      return !!accountList;
    }

    function hydrateAccountName() {
      if (accountHydrationStarted || !state.signedIn || typeof window.fetch !== "function") return;
      accountHydrationStarted = true;

      var cachedName = "";
      try { cachedName = cleanLabel(window.sessionStorage.getItem("wlAccountDisplayName")); } catch (error) {}
      if (cachedName) postState({ accountName: cachedName });

      window.fetch("/AccountInfo_R.aspx", { credentials: "same-origin" })
        .then(function (response) { return response.ok ? response.text() : ""; })
        .then(function (html) {
          if (!html) return;
          var name = getAccountDisplayName(new DOMParser().parseFromString(html, "text/html"));
          if (!name) return;
          try { window.sessionStorage.setItem("wlAccountDisplayName", name); } catch (error) {}
          postState({ accountName: name });
        })
        .catch(function () {});
    }

    document.documentElement.setAttribute("data-wl-header-state-bridge", "true");
    if (readVisibleState()) hydrateAccountName();
    fetchSelectedStore(function (storeName) { postState({ storeName: storeName }); });

    var timer = window.setInterval(function () {
      tries++;
      if (readVisibleState() || tries >= 24) {
        window.clearInterval(timer);
        hydrateAccountName();
      }
    }, 250);
  }

  function updateMobileMenuGreeting(menu, signedIn, accountName) {
    if (!menu) return;

    var title = menu.querySelector("#wl-mobile-menu-title");
    var subtitle = menu.querySelector(".wl-mobile-menu-subtitle");
    if (!title || !subtitle) return;

    if (!signedIn) {
      title.textContent = "Howdy, welcome to Woodson";
      subtitle.textContent = "Sign in for account tools and saved items.";
      return;
    }

    title.textContent = accountName ? "Howdy, " + accountName : "Howdy, welcome back";
    subtitle.textContent = "Your Woodson account and shopping shortcuts.";
  }

  function hydrateMobileMenuGreeting(menu, signedIn) {
    var storageKey = "wlAccountDisplayName";
    var currentName = getAccountDisplayName(document);

    if (!signedIn) {
      try {
        window.sessionStorage.removeItem(storageKey);
      } catch (error) {
        debugLog("account name cache unavailable", error);
      }
      updateMobileMenuGreeting(menu, false, "");
      return;
    }

    if (currentName) {
      try {
        window.sessionStorage.setItem(storageKey, currentName);
      } catch (error) {
        debugLog("account name cache unavailable", error);
      }
      updateMobileMenuGreeting(menu, true, currentName);
      return;
    }

    try {
      currentName = cleanLabel(window.sessionStorage.getItem(storageKey));
    } catch (error) {
      debugLog("account name cache unavailable", error);
    }

    updateMobileMenuGreeting(menu, true, currentName);
    if (currentName || mobileMenuNameRequest || typeof window.fetch !== "function") return;

    mobileMenuNameRequest = window.fetch("/AccountInfo_R.aspx", { credentials: "same-origin" })
      .then(function (response) {
        if (!response.ok) throw new Error("Account information request failed");
        return response.text();
      })
      .then(function (html) {
        var parsed = new DOMParser().parseFromString(html, "text/html");
        var name = getAccountDisplayName(parsed);
        if (!name) return;

        try {
          window.sessionStorage.setItem(storageKey, name);
        } catch (error) {
          debugLog("account name cache unavailable", error);
        }
        updateMobileMenuGreeting(menu, true, name);
      })
      .catch(function (error) {
        debugLog("account name unavailable", error);
      });
  }

  function buildMobileMenuAction(source, label, iconClass) {
    if (!source) return null;

    var link = document.createElement("a");
    var badge = source.querySelector(".link-badge");
    var count = cleanLabel(badge && badge.textContent) || "0";

    link.className = "wl-mobile-menu-action";
    link.href = source.getAttribute("href") || "#";
    link.innerHTML =
      '<i class="fas ' + iconClass + '" aria-hidden="true"></i>' +
      '<span class="wl-mobile-menu-action-label"></span>' +
      '<span class="wl-mobile-menu-count" aria-label="' + count + ' items">' + count + "</span>";
    link.querySelector(".wl-mobile-menu-action-label").textContent = label;

    return link;
  }

  function buildMobileAccountMenu() {
    if (document.getElementById("wl-mobile-account-menu")) return false;

    var accountNav = document.querySelector(".sticky-header .main-nav");
    var accountMenu = accountNav && accountNav.querySelector(".hamburger");
    var nativeList = accountNav && accountNav.querySelector(".menu-t1");
    if (!accountNav || !accountMenu || !nativeList) return false;

    var menu = document.createElement("section");
    menu.id = "wl-mobile-account-menu";
    menu.hidden = true;
    menu.setAttribute("role", "dialog");
    menu.setAttribute("aria-modal", "true");
    menu.setAttribute("aria-labelledby", "wl-mobile-menu-title");
    menu.innerHTML =
      '<header class="wl-mobile-menu-head">' +
        '<div class="wl-mobile-menu-welcome">' +
          '<h2 id="wl-mobile-menu-title">Howdy, welcome to Woodson</h2>' +
          '<p class="wl-mobile-menu-subtitle">Your account and shopping shortcuts.</p>' +
        '</div>' +
        '<button type="button" class="wl-mobile-menu-close" aria-label="Close menu" title="Close menu">' +
          '<i class="fas fa-times" aria-hidden="true"></i>' +
        '</button>' +
      '</header>' +
      '<div class="wl-mobile-menu-scroll">' +
        '<div class="wl-mobile-menu-actions" aria-label="Shopping shortcuts"></div>' +
        '<nav aria-label="Account menu">' +
          '<h3 class="wl-mobile-menu-section-title">Menu</h3>' +
          '<div class="wl-mobile-menu-list"></div>' +
        '</nav>' +
      '</div>';

    var actions = menu.querySelector(".wl-mobile-menu-actions");
    var list = menu.querySelector(".wl-mobile-menu-list");
    var cart = accountNav.querySelector("a[href*='ShoppingCart.aspx']");
    var saved = accountNav.querySelector("#ctl00_MainMenu_QuickList_QuickListsButton");
    var cartAction = buildMobileMenuAction(cart, "Cart", "fa-shopping-cart");
    var savedAction = buildMobileMenuAction(saved, "Saved items", "fa-heart");

    [cartAction, savedAction].forEach(function (action) {
      if (action) actions.appendChild(action);
    });

    nativeList.querySelectorAll("a").forEach(function (source) {
      var label = cleanLabel(source.textContent);
      var href = source.getAttribute("href");
      if (!label || !href) return;

      var link = document.createElement("a");
      link.className = "wl-mobile-menu-link";
      if (/^sign out$/i.test(label)) link.classList.add("wl-mobile-menu-link--signout");
      link.href = href;
      link.innerHTML =
        '<i class="fas ' + getMobileMenuIcon(label) + '" aria-hidden="true"></i>' +
        '<span class="wl-mobile-menu-link-label"></span>' +
        '<i class="fas fa-chevron-right wl-mobile-menu-chevron" aria-hidden="true"></i>';
      link.querySelector(".wl-mobile-menu-link-label").textContent = label;
      list.appendChild(link);
    });

    var signedIn = !!nativeList.querySelector("a[href*='SignOut=1']");
    var closeButton = menu.querySelector(".wl-mobile-menu-close");

    function closeMenu(restoreFocus) {
      menu.hidden = true;
      document.body.classList.remove("wl-mobile-menu-open");
      accountMenu.classList.remove("is-active");
      accountMenu.setAttribute("aria-expanded", "false");
      if (restoreFocus !== false) accountMenu.focus();
    }

    function openMenu() {
      menu.hidden = false;
      document.body.classList.add("wl-mobile-menu-open");
      accountMenu.classList.add("is-active");
      accountMenu.setAttribute("aria-expanded", "true");
      hydrateMobileMenuGreeting(menu, signedIn);
      closeButton.focus();
    }

    accountMenu.removeAttribute("onclick");
    accountMenu.setAttribute("aria-controls", menu.id);
    accountMenu.setAttribute("aria-expanded", "false");
    accountMenu.addEventListener("click", function (event) {
      if (!window.matchMedia("(max-width: 991px)").matches) {
        if (typeof window.toggleMenu === "function") window.toggleMenu();
        return;
      }

      event.preventDefault();
      menu.hidden ? openMenu() : closeMenu();
    });

    closeButton.addEventListener("click", function () {
      closeMenu();
    });

    menu.addEventListener("click", function (event) {
      if (event.target.closest("a")) closeMenu(false);
    });

    menu.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeMenu();
        return;
      }

      if (event.key !== "Tab") return;
      var focusable = menu.querySelectorAll("a[href], button:not([disabled])");
      if (!focusable.length) return;
      var first = focusable[0];
      var last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });

    window.addEventListener("resize", function () {
      if (!menu.hidden && !window.matchMedia("(max-width: 991px)").matches) closeMenu(false);
    });

    document.body.appendChild(menu);
    hydrateMobileMenuGreeting(menu, signedIn);
    return true;
  }

  function removeUnusedHeaderSections() {
    var changed = false;
    ["wlcheadersect2", "wlcheadersect3", "wlcheadersect4", "wlcheadersect5"].forEach(function (id) {
      var el = document.getElementById(id);
      if (!el) return;
      if (el.getAttribute("data-wl-header-hidden") === "true") return;
      el.style.setProperty("display", "none", "important");
      el.setAttribute("data-wl-header-hidden", "true");
      changed = true;
    });
    return changed;
  }

  function buildDesktopPrimaryNav() {
    var target = document.getElementById("wlcheaderquicklinks");
    if (!target) return false;
    if (document.getElementById("wl-desktop-primary-nav")) return false;

    var nav = document.createElement("nav");
    nav.id = "wl-desktop-primary-nav";
    nav.setAttribute("aria-label", "Primary navigation");

    function closeMenus(except) {
      nav.querySelectorAll(".wl-primary-trigger").forEach(function (trigger) {
        if (trigger === except) return;
        trigger.setAttribute("aria-expanded", "false");
        var panel = document.getElementById(trigger.getAttribute("aria-controls"));
        if (panel) panel.hidden = true;
      });
    }

    function setMenuOpen(trigger, open) {
      var panel = document.getElementById(trigger.getAttribute("aria-controls"));
      if (!panel) return;
      closeMenus(open ? trigger : null);
      trigger.setAttribute("aria-expanded", open ? "true" : "false");
      panel.hidden = !open;
    }

    function buildMenu(id, label, links, extraClass) {
      var menu = document.createElement("div");
      menu.className = "wl-primary-menu" + (extraClass ? " " + extraClass : "");

      var trigger = document.createElement("button");
      trigger.className = "wl-primary-trigger";
      trigger.type = "button";
      trigger.setAttribute("aria-expanded", "false");
      trigger.setAttribute("aria-controls", id);
      trigger.innerHTML = "<span></span><i class=\"fas fa-chevron-down\" aria-hidden=\"true\"></i>";
      trigger.querySelector("span").textContent = label;

      var panel = document.createElement("div");
      panel.className = "wl-primary-panel";
      panel.id = id;
      panel.hidden = true;

      links.forEach(function (item) {
        var link = document.createElement("a");
        if (item.featured) link.className = "wl-primary-featured";
        link.href = item.href;
        link.textContent = item.label;
        panel.appendChild(link);
      });

      trigger.addEventListener("click", function () {
        setMenuOpen(trigger, trigger.getAttribute("aria-expanded") !== "true");
      });
      trigger.addEventListener("keydown", function (event) {
        if (event.key !== "ArrowDown") return;
        event.preventDefault();
        setMenuOpen(trigger, true);
        var firstLink = panel.querySelector("a");
        if (firstLink) firstLink.focus();
      });
      menu.addEventListener("focusout", function (event) {
        if (!event.relatedTarget || !menu.contains(event.relatedTarget)) setMenuOpen(trigger, false);
      });

      menu.appendChild(trigger);
      menu.appendChild(panel);
      return menu;
    }

    nav.appendChild(buildMenu("wl-primary-shop", "Shop", SHOP_LINKS));
    nav.appendChild(buildMenu("wl-primary-locations", "Locations", LOCATION_LINKS, "wl-primary-menu--locations"));
    nav.appendChild(buildMenu("wl-primary-about", "About Woodson", ABOUT_LINKS));

    var credit = document.createElement("a");
    credit.className = "wl-primary-direct-link";
    credit.href = MAIN_SITE + "/credit";
    credit.textContent = "Credit";
    nav.appendChild(credit);

    document.addEventListener("click", function (event) {
      if (!nav.contains(event.target)) closeMenus();
    });
    document.addEventListener("keydown", function (event) {
      if (event.key !== "Escape") return;
      closeMenus();
    });

    target.appendChild(nav);
    return true;
  }

  function addMobileLocationsButton() {
    var row = document.getElementById("ctl00_PageHeader_searchBarTableRow");
    if (!row) return false;
    if (row.querySelector(".wl-header-locations-mobile")) return false;

    var anchor = document.createElement("a");
    anchor.className = "wl-header-locations-mobile";
    anchor.href = LOCATIONS_URL;
    anchor.setAttribute("aria-label", "Store Locations");
    anchor.innerHTML = pinIconMarkup();

    row.insertBefore(anchor, row.lastElementChild);
    return true;
  }

  function upgradeTopLinksAccessibility() {
    var changed = false;
    var promo = document.getElementById("wlcheaderpromolinks");
    var quick = document.getElementById("wlcheaderquicklinks");

    [promo, quick].forEach(function (group) {
      if (!group) return;
      group.querySelectorAll("a").forEach(function (a) {
        var title = (a.textContent || "").trim();
        if (!title || a.getAttribute("title") === title) return;
        a.setAttribute("title", title);
        changed = true;
      });
    });

    return changed;
  }

  function isFullyEnhanced() {
    var quick = document.getElementById("wlcheaderquicklinks");
    var row = document.getElementById("ctl00_PageHeader_searchBarTableRow");

    return !!document.getElementById("wl-header-enhancer-styles") &&
      !!quick &&
      !!row &&
      !!document.getElementById("wl-department-nav") &&
      !!document.getElementById("barcode-scanner-container") &&
      !!document.getElementById("wl-store-hours") &&
      !!document.getElementById("wl-mobile-account-menu") &&
      !!document.getElementById("wl-desktop-primary-nav") &&
      !!row.querySelector(".wl-header-locations-mobile");
  }

  function run() {
    var changed = false;

    loadEmployeeCustomerPanel();
    changed = injectStyles() || changed;
    changed = normalizeHeaderContainers() || changed;
    changed = createFallbackCommerceRow() || changed;
    changed = buildDepartmentMenu() || changed;
    changed = enhanceHeaderControls() || changed;
    changed = installChatLauncher() || changed;
    changed = upgradeAccountNavigation() || changed;
    changed = buildMobileAccountMenu() || changed;
    changed = upgradeAccountNavigation() || changed;
    changed = removeUnusedHeaderSections() || changed;
    changed = upgradeTopLinksAccessibility() || changed;
    changed = addStoreHours() || changed;
    changed = startStoreHoursTracking() || changed;
    changed = buildDesktopPrimaryNav() || changed;
    changed = addMobileLocationsButton() || changed;
    changed = addBarcodeScanner() || changed;

    debugLog(changed ? "header enhanced" : "no header changes needed");

    return {
      changed: changed,
      complete: isFullyEnhanced()
    };
  }

  if (STATE_BRIDGE_MODE) {
    onReady(startHeaderStateBridge);
    return;
  }

  loadAccessibility();

  if (isSmoothAccountExperience()) {
    var loadNonCriticalAccountScripts = function () {
      loadAnalytics();
      loadTawkCommerceAssist();
    };
    if (typeof window.requestIdleCallback === "function") {
      window.requestIdleCallback(loadNonCriticalAccountScripts, { timeout: 2200 });
    } else {
      window.setTimeout(loadNonCriticalAccountScripts, 1600);
    }
  } else {
    loadAnalytics();
    loadTawkCommerceAssist();
  }
  loadSmartSearch();
  loadAddressManager();
  loadContactManager();

  onReady(function () {
    startStripeSandboxHandoff();
    loadGuestSignupRecovery();
    loadSmartSearch();
    loadCartDesign();
    loadBuyNowPilot();
    loadProductDetailExperience();
    loadCameraBatteryPairing();
    loadLightSaleDetails();
    // The existing identity script may finish after DOM ready on a new sign-in.
    window.setTimeout(loadBuyNowPilot, 1800);
    var firstRun = run();
    loadHolidayShop();
    if (firstRun.complete) return;

    // Header pieces can render a little late on WebTrack. Poll briefly, then stop
    // as soon as the desktop and mobile location buttons are in place.
    var tries = 0;
    var maxTries = 20;
    var iv = setInterval(function () {
      tries++;

      var result = run();
      if (result.complete || tries >= maxTries) {
        clearInterval(iv);
      }
    }, 250);
  });
})();


