(function () {
  "use strict";

  window.WL_HEADER_BUILD = "20261119-order-17633235-direct-stripe-1";

  var LOG = "[WL HeaderEnhancer]";
  var DEBUG = false; // Set to true only when actively troubleshooting.
  var MAIN_SITE = "https://www.woodsonlumber.com";
  var WEBTRACK = "https://webtrack.woodsonlumber.com";
  // Temporary. Switch off and republish when charge-account payments resume.
  var CHARGE_ACCOUNT_OUTAGE = false;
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
  var TAWK_COMMERCE_ASSIST_URL = "https://ckunkel510.github.io/WL.github.io/wl-cart-chat.js?v=20261215-cart-helper-17";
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

  function showChargeAccountOutage() {
    if (!CHARGE_ACCOUNT_OUTAGE || window.top !== window || window.location.origin !== WEBTRACK) return;
    var path = window.location.pathname.toLowerCase();
    if (!/^\/(accountinfo_r|statements_r|invoices_r|accountpayment_r)\.aspx$/.test(path)) return;

    // Use the current page only. Cash reloads share the payment URL, and a
    // stored account type can belong to a previous customer on this browser.
    if (document.querySelector('#ctl00_PageBody_btnLoadCashAccountBalance, #wl-top-pay[href*="ReloadBalance"]')) return;
    if (path === "/accountinfo_r.aspx") {
      if (!document.querySelector('#GetInterimStatementLink, #ctl00_PageBody_AgingTable_AgingGrid, #wl-top-pay[href*="MakePayment"]')) return;
    } else if (path === "/statements_r.aspx") {
      if (!document.querySelector('#ctl00_PageBody_StatementsDataGrid [data-act="pay"]')) return;
    } else if (path === "/invoices_r.aspx") {
      if (!document.querySelector('#ctl00_PageBody_InvoicesGrid tr:is([data-status="open"],[data-status="partial"])')) return;
    } else if (!document.getElementById("wl-charge-outage-notice")) {
      if (document.querySelector("table.paymentDataTable, body.wl-payment-success, body.wl-payment-cash")) return;
      var headings = document.querySelectorAll(".bodyFlexItem.listPageHeader, h1, h2, .pageHeader, .panelHeader");
      if (Array.from(headings).some(function (el) { return /load cash account balance/i.test(cleanLabel(el.textContent)); })) return;
      if (!document.querySelector("#ctl00_PageBody_RemittanceAdviceTextBox, #ctl00_PageBody_accountsTransactionsPanel")) return;
      var amount = document.getElementById("ctl00_PageBody_PaymentAmountTextBox");
      var payment = amount && amount.closest(".bodyFlexContainer, .mainContents, #MainLayoutRow");
      if (!payment) return;

      // Replace just the payment UI, leaving the surrounding WebForms form,
      // header, search and account navigation intact. Never forward URL data.
      var notice = document.createElement("section");
      notice.id = "wl-charge-outage-notice";
      notice.setAttribute("aria-labelledby", "wl-charge-outage-title");
      notice.style.cssText = "box-sizing:border-box;width:100%;max-width:620px;margin:32px auto;padding:clamp(18px,4vw,32px);background:#fff;border:1px solid #dfd9d7;border-top:4px solid #720018;border-radius:8px;color:#272527;font:16px/1.55 Arial,sans-serif";
      // The legacy wizard can append these shortcuts outside the payment
      // container after DOM ready. Scope their removal to this notice's lifetime.
      notice.innerHTML =
        '<style>#wlQuickWidget, #wlTopBar { display:none !important }</style>' +
        '<h1 id="wl-charge-outage-title" style="margin:0;color:#540012;font:bold clamp(22px,4vw,28px)/1.2 Arial,sans-serif">Please check back soon</h1>' +
        '<p style="margin:14px 0 22px">Our payment processor is experiencing an outage. You can still view your charge account, but you can’t make a payment online right now.</p>' +
        '<a href="/AccountInfo_R.aspx" style="display:inline-block;padding:12px 18px;background:#720018;color:#fff;border-radius:5px;font-weight:bold;text-decoration:underline">Back to My Account</a>';
      payment.replaceChildren(notice);
    }

    var header = document.getElementById("PageHeaderDiv") || document.getElementById("siteHeaderContent");
    if (!header || document.getElementById("wl-charge-outage-banner")) return;
    var banner = document.createElement("div");
    banner.id = "wl-charge-outage-banner";
    banner.setAttribute("role", "status");
    banner.style.cssText = "box-sizing:border-box;width:100%;padding:10px 16px;background:#fff3d6;color:#502d0b;border-bottom:1px solid #dfbb76;font:15px/1.45 Arial,sans-serif;text-align:center;white-space:normal";
    banner.innerHTML = "<strong>Online charge account payments are temporarily unavailable.</strong> Our payment processor is experiencing an outage.";
    header.appendChild(banner);
  }

  function watchChargePaymentEntries() {
    // Invoice status and statement actions may arrive after the header is complete.
    if (!CHARGE_ACCOUNT_OUTAGE || window.top !== window || window.location.origin !== WEBTRACK ||
        !/^\/(invoices_r|statements_r)\.aspx$/i.test(window.location.pathname)) return;
    var grid = document.querySelector("#ctl00_PageBody_InvoicesGrid, #ctl00_PageBody_StatementsDataGrid");
    if (!grid || document.getElementById("wl-charge-outage-banner")) return;
    var observer = new MutationObserver(function () {
      showChargeAccountOutage();
      if (document.getElementById("wl-charge-outage-banner")) observer.disconnect();
    });
    observer.observe(grid, { subtree: true, childList: true, attributeFilter: ["data-status"] });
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

        .wl-header-locations-desktop {
          display: none !important;
        }

        .wl-header-locations-mobile {
          display: inline-flex !important;
          align-items: center;
          justify-content: center;
          width: 44px;
          height: 44px;
          min-width: 44px;
          min-height: 44px;
          border-radius: 999px;
          background: #6b0014;
          color: #fff !important;
          text-decoration: none !important;
          box-shadow: 0 8px 18px rgba(107,0,20,0.18);
          flex: 0 0 auto;
          order: 2;
        }

        .wl-header-locations-mobile:hover {
          color: #fff !important;
          background: #540010;
        }

        #ctl00_PageHeader_searchBarTableRow {
          flex-wrap: wrap;
          align-items: stretch !important;
          gap: 10px;
        }

        #ctl00_PageHeader_searchBarTableRow > div:first-child {
          order: 1;
          flex: 0 0 auto;
        }

        #ctl00_PageHeader_searchBarTableRow > .flex-grow-1 {
          order: 3;
          flex: 1 1 100%;
          width: 100%;
        }

        #Div_SearchControls {
          gap: 8px;
        }

        #c50_1 {
          width: 130px;
          flex: 0 0 130px;
        }
      }

      @media (max-width: 767px) {
        #wlcheaderpromolinks,
        #wlcheaderquicklinks,
        #ctl00_PageHeader_searchBarTableRow {
          padding-left: 12px !important;
          padding-right: 12px !important;
        }

        #Div_SearchControls {
          flex-wrap: wrap;
          align-items: stretch;
        }

        #c50_1 {
          width: 100%;
          flex: 1 1 100%;
          order: 1;
        }

        #c50_2 {
          width: 100%;
          flex: 1 1 100%;
          order: 2;
        }

        #c50_2 > div:first-child,
        #c50_2 > .RadSearchBox,
        #c50_2 > .RadSearchBox_MetroTouch,
        #ctl00_PageHeader_GlobalSearchControl_SearchPanel {
          flex: 1 1 auto;
          width: auto !important;
        }

        #barcode-scanner-container {
          flex: 0 0 auto;
          align-self: stretch;
        }

        #start-scanner {
          width: 44px !important;
          height: 44px !important;
          min-width: 44px !important;
          min-height: 44px !important;
        }
      }

      @media (max-width: 575px) {
        #wlcheader {
          min-height: 64px !important;
          gap: 8px !important;
          padding: 6px 10px !important;
        }

        #wlcheader > a img {
          width: 110px !important;
          padding: 5px !important;
          border-radius: 10px;
          box-shadow: 0 4px 12px rgba(0,0,0,0.12);
        }

        #ctl00_PageHeader_searchBarTableRow {
          gap: 8px;
          padding-top: 10px;
        }

        #c50_1 {
          display: none;
        }

        #c50_2 {
          flex-wrap: nowrap;
        }

        #c50_2 > div:first-child,
        #c50_2 > .RadSearchBox,
        #c50_2 > .RadSearchBox_MetroTouch,
        #ctl00_PageHeader_GlobalSearchControl_SearchPanel {
          flex: 1 1 auto;
          min-width: 0;
        }
      }

      /* Header v2: compact hierarchy, persistent search, and responsive departments. */
      .sticky-header {
        min-height: 38px !important;
        background: #6b0016 !important;
        border-bottom: 1px solid #d6d9dc;
        box-shadow: none !important;
      }

      .sticky-header .main-nav {
        box-sizing: border-box;
        width: min(1180px, calc(100% - 32px));
        min-height: 38px;
        margin: 0 auto;
        justify-content: flex-end;
      }

      /* The native menu and device CSS previously painted a second pink bar. */
      .sticky-header .main-nav .menu-t1,
      .sticky-header .main-nav .header-link,
      .sticky-header .main-nav .nav-link {
        background-color: transparent !important;
      }

      .sticky-header .main-nav .menu-t1 {
        margin: 0 !important;
        align-items: center;
      }

      .sticky-header .main-nav .nav-link,
      .sticky-header .main-nav .header-link {
        border-radius: 5px;
        transition: background-color 120ms ease;
      }

      .sticky-header .main-nav .nav-link:hover,
      .sticky-header .main-nav .nav-link:focus-visible,
      .sticky-header .main-nav .header-link:hover,
      .sticky-header .main-nav .header-link:focus-visible {
        background-color: rgba(255,255,255,.12) !important;
      }

      .sticky-header .wl-chat-launcher {
        flex: 0 0 auto;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 7px;
        min-height: 38px;
        margin-right: auto;
        padding: 6px 10px;
        border: 2px solid #f4c400;
        border-radius: 6px;
        background: #fff;
        color: #65051d;
        font: 700 12px/1.2 Arial, Helvetica, sans-serif;
        white-space: nowrap;
        cursor: pointer;
      }

      .sticky-header .wl-chat-launcher[hidden] { display: none !important; }
      .sticky-header .wl-chat-launcher svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 1.8; }
      .sticky-header .wl-chat-launcher:hover { background: #fff7ce; }
      .sticky-header .wl-chat-launcher:focus-visible { outline: 2px solid #fff; outline-offset: -3px; }
      .sticky-header .wl-chat-launcher .wl-chat-short { display: none; }

      @media (max-width: 575px) {
        .sticky-header .wl-chat-launcher { min-height: 42px; font-size: 13px; }
        .sticky-header .wl-chat-launcher .wl-chat-long { display: none; }
        .sticky-header .wl-chat-launcher .wl-chat-short { display: inline; }
      }

      @media (prefers-reduced-motion: reduce) {
        .sticky-header .main-nav .nav-link,
        .sticky-header .main-nav .header-link { transition: none; }
      }

      .sticky-header .nav-link,
      .sticky-header .header-link,
      .sticky-header .hamburger {
        color: #fff !important;
      }

      body #aspnetForm .site-content > #PageHeaderDiv {
        width: 100% !important;
        max-width: none !important;
        height: auto !important;
        min-height: 0 !important;
        margin: 0 !important;
        background: #fff;
        border-bottom: 1px solid #dfe2e5;
        box-shadow: 0 5px 18px rgba(23, 27, 31, 0.08);
      }

      body #aspnetForm .site-content > #PageHeaderDiv > #siteHeaderContent {
        display: block !important;
        box-sizing: border-box;
        width: min(1180px, calc(100% - 32px)) !important;
        height: auto !important;
        min-height: 0 !important;
        margin: 0 auto;
      }

      body #aspnetForm #ctl00_PageHeader_branding,
      body #aspnetForm #brandingLogo {
        width: 100% !important;
        height: auto !important;
        min-height: 0 !important;
        float: none !important;
        margin: 0 !important;
        box-shadow: none !important;
      }

      #brandingLogo > .UserContent {
        display: grid !important;
        grid-template-columns: 170px minmax(0, 1fr);
        align-items: center;
        gap: 18px;
        min-height: 72px;
      }

      #brandingLogo > .UserContent > span:last-child {
        display: none !important;
      }

      #wlcheader {
        width: auto !important;
        min-height: 72px !important;
        height: 72px !important;
        gap: 0 !important;
        padding: 0 !important;
        overflow: visible !important;
        float: none !important;
        margin: 0 !important;
      }

      /* Reset the old tablet #wlcheader a offsets even if that sheet loads late
         or remains installed after a resize. Both links belong in normal flow. */
      #PageHeaderDiv #brandingLogo #wlcheader > a {
        position: static !important;
        inset: auto !important;
        float: none !important;
        transform: none !important;
        background: transparent !important;
      }

      #wlcheader > a img {
        display: block;
        width: 158px !important;
        max-height: 60px;
        padding: 0 !important;
        object-fit: contain;
        background: transparent !important;
        border-radius: 0 !important;
        box-shadow: none !important;
      }

      #wlcheader.wl-has-store-hours {
        min-height: 82px !important;
        height: 82px !important;
        flex-direction: column;
        justify-content: center !important;
      }

      #wlcheader.wl-has-store-hours > a:first-child img {
        width: 136px !important;
        max-height: 45px;
      }

      #wl-store-hours {
        display: none !important;
        align-items: center;
        justify-content: center;
        box-sizing: border-box;
        width: 160px !important;
        min-width: 160px !important;
        height: auto !important;
        min-height: 25px !important;
        gap: 6px;
        max-width: 170px;
        flex: 0 0 auto !important;
        margin-top: 1px;
        color: #202327 !important;
        font-family: Arial, Helvetica, sans-serif;
        line-height: 1.15;
        text-align: left;
        text-decoration: none !important;
      }

      #wl-store-hours[data-ready="true"] {
        display: inline-flex !important;
      }

      .wl-store-hours-dot {
        width: 7px;
        height: 7px;
        flex: 0 0 7px;
        background: #6f767c;
        border-radius: 50%;
      }

      #wl-store-hours[data-state="open"] .wl-store-hours-dot {
        background: #218739;
      }

      #wl-store-hours[data-state="opening"] .wl-store-hours-dot,
      #wl-store-hours[data-state="closing"] .wl-store-hours-dot {
        background: #b16a00;
      }

      .wl-store-hours-copy {
        display: flex !important;
        flex-direction: column;
        width: 147px !important;
        min-width: 147px !important;
        max-width: 147px !important;
        flex: 0 0 147px !important;
        visibility: visible !important;
        opacity: 1 !important;
      }

      .wl-store-hours-name {
        display: block !important;
        width: 147px !important;
        overflow: hidden;
        color: #6b0016 !important;
        font-size: 11px;
        font-weight: 800;
        line-height: 1.15 !important;
        text-overflow: ellipsis;
        visibility: visible !important;
        opacity: 1 !important;
        white-space: nowrap;
      }

      .wl-store-hours-status {
        display: block !important;
        width: 147px !important;
        overflow: hidden;
        color: #202327 !important;
        font-size: 11px;
        font-weight: 400;
        line-height: 1.15 !important;
        text-overflow: ellipsis;
        visibility: visible !important;
        opacity: 1 !important;
        white-space: nowrap;
      }

      #wlcheaderpromolinks,
      #wlcheaderquicklinks {
        width: auto !important;
        min-height: 40px !important;
        padding: 0 !important;
        background: transparent !important;
        flex-wrap: nowrap !important;
      }

      #wlcheaderpromolinks {
        display: none !important;
      }

      #wlcheaderquicklinks {
        justify-content: flex-end !important;
        gap: 0;
        overflow: visible;
      }

      #wlcheaderpromolinks a {
        min-height: 34px;
        padding: 7px 10px !important;
        color: #181818 !important;
        background: #f5c400 !important;
        border: 1px solid #d5aa00;
        border-radius: 6px !important;
        white-space: nowrap;
      }

      #wlcheaderpromolinks a:hover {
        color: #181818 !important;
        background: #ffd529 !important;
      }

      #wlcheaderquicklinks a {
        min-height: 34px;
        padding: 7px 8px !important;
        color: #30343a !important;
        background: transparent !important;
        border-radius: 4px !important;
        white-space: nowrap;
      }

      #wlcheaderquicklinks a:hover {
        color: #6b0016 !important;
        background: #f2f3f4 !important;
      }

      #wlcheaderquicklinks > a {
        display: none !important;
      }

      #wl-desktop-primary-nav {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 5px;
        width: 100%;
        min-width: 0;
        overflow: visible;
      }

      .wl-primary-menu {
        position: relative;
      }

      #wl-desktop-primary-nav .wl-primary-trigger,
      #wl-desktop-primary-nav .wl-primary-direct-link {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 7px;
        min-height: 40px;
        padding: 8px 11px !important;
        border: 0;
        border-radius: 5px !important;
        background: #fff !important;
        color: #222 !important;
        font: 800 13px/1.2 Arial, Helvetica, sans-serif !important;
        text-decoration: none !important;
        white-space: nowrap;
        cursor: pointer;
      }

      #wl-desktop-primary-nav .wl-primary-trigger:hover,
      #wl-desktop-primary-nav .wl-primary-trigger:focus-visible,
      #wl-desktop-primary-nav .wl-primary-trigger[aria-expanded="true"],
      #wl-desktop-primary-nav .wl-primary-direct-link:hover,
      #wl-desktop-primary-nav .wl-primary-direct-link:focus-visible {
        background: #f2f3f4 !important;
        color: #6b0016 !important;
      }

      .wl-primary-trigger .fas {
        font-size: 11px;
        transition: transform 0.16s ease;
      }

      .wl-primary-trigger[aria-expanded="true"] .fas {
        transform: rotate(180deg);
      }

      .wl-primary-panel {
        position: absolute;
        top: calc(100% + 7px);
        left: 50%;
        z-index: 180;
        display: grid;
        grid-template-columns: 1fr;
        gap: 2px;
        width: 250px;
        padding: 8px;
        transform: translateX(-50%);
        background: #fff;
        border: 1px solid #d9d9d9;
        border-radius: 7px;
        box-shadow: 0 14px 34px rgba(0,0,0,0.20);
      }

      .wl-primary-panel[hidden] {
        display: none !important;
      }

      .wl-primary-panel a {
        display: flex !important;
        align-items: center;
        min-height: 40px;
        padding: 9px 10px !important;
        border-radius: 4px !important;
        background: #fff !important;
        color: #222 !important;
        font: 750 13px/1.2 Arial, Helvetica, sans-serif !important;
        text-decoration: none !important;
      }

      .wl-primary-panel a:hover,
      .wl-primary-panel a:focus-visible {
        background: #f2f3f4 !important;
        color: #6b0016 !important;
      }

      .wl-primary-panel .wl-primary-featured {
        background: #fff7ce !important;
        color: #111 !important;
      }

      .wl-primary-panel .wl-primary-featured:hover,
      .wl-primary-panel .wl-primary-featured:focus-visible {
        background: #f4c400 !important;
        color: #111 !important;
      }

      .wl-primary-menu--locations .wl-primary-panel {
        width: 330px;
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }

      #pageTitleHeader {
        display: none !important;
      }

      #ctl00_PageHeader_searchBarTableRow {
        position: relative !important;
        top: auto !important;
        right: auto !important;
        bottom: auto !important;
        left: auto !important;
        z-index: 110;
        display: grid !important;
        box-sizing: border-box;
        width: 100% !important;
        grid-template-columns: 218px minmax(0, 1fr);
        align-items: center !important;
        gap: 14px;
        min-height: 72px;
        padding: 11px 0 13px !important;
        background: #f6f7f8 !important;
        border-top: 1px solid #e4e6e8;
      }

      #ctl00_PageHeader_searchBarTableRow::before {
        position: absolute;
        inset: 0 calc(50% - 50vw);
        z-index: -1;
        content: "";
        background: #f6f7f8;
        border-top: 1px solid #e4e6e8;
      }

      #ctl00_PageHeader_searchBarTableRow > .flex-grow-1 {
        grid-column: 2;
        min-width: 0;
      }

      .wl-native-department-menu {
        display: none !important;
      }

      #wl-department-nav {
        position: relative;
        z-index: 130;
        grid-column: 1;
        min-width: 0;
      }

      #wl-department-trigger {
        display: inline-flex;
        align-items: center;
        justify-content: flex-start;
        gap: 10px;
        width: 100%;
        min-height: 48px;
        padding: 10px 14px;
        color: #fff;
        font-size: 14px;
        font-weight: 800;
        text-align: left;
        background: #6b0016;
        border: 1px solid #6b0016;
        border-radius: 6px;
        cursor: pointer;
      }

      #wl-department-trigger:hover,
      #wl-department-trigger[aria-expanded="true"] {
        background: #510010;
      }

      #wl-department-trigger .wl-department-chevron {
        margin-left: auto;
        transition: transform 0.18s ease;
      }

      #wl-department-trigger[aria-expanded="true"] .wl-department-chevron {
        transform: rotate(180deg);
      }

      #wl-department-panel[hidden] {
        display: none !important;
      }

      #wl-department-panel {
        position: absolute;
        top: calc(100% + 9px);
        left: 0;
        box-sizing: border-box;
        width: min(980px, calc(100vw - 32px));
        padding: 18px;
        color: #24272b;
        background: #fff;
        border: 1px solid #d8dbde;
        border-top: 4px solid #6b0016;
        border-radius: 0 0 8px 8px;
        box-shadow: 0 18px 46px rgba(20, 24, 28, 0.22);
      }

      .wl-department-panel-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        margin-bottom: 14px;
      }

      .wl-department-panel-title {
        margin: 0;
        color: #24272b;
        font-size: 20px;
        font-weight: 800;
      }

      .wl-department-close {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 38px;
        height: 38px;
        padding: 0;
        color: #4b5055;
        background: #f2f3f4;
        border: 1px solid #d8dbde;
        border-radius: 6px;
        cursor: pointer;
      }

      .wl-department-search {
        position: relative;
        margin-bottom: 14px;
      }

      .wl-department-search > i {
        position: absolute;
        top: 50%;
        left: 14px;
        color: #6b0016;
        transform: translateY(-50%);
        pointer-events: none;
      }

      .wl-department-search input {
        box-sizing: border-box;
        width: 100%;
        min-height: 44px;
        padding: 10px 14px 10px 40px;
        color: #202327;
        font-size: 16px;
        background: #fff;
        border: 1px solid #bfc4c8;
        border-radius: 6px;
      }

      .wl-department-search input:focus {
        border-color: #6b0016;
        outline: 3px solid rgba(107, 0, 22, 0.15);
      }

      .wl-department-grid {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 4px 14px;
        max-height: min(58vh, 520px);
        overflow: auto;
        overscroll-behavior: contain;
      }

      .wl-department-featured-row {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 10px;
        margin-bottom: 10px;
      }

      .wl-department-featured-row .wl-department-link {
        justify-content: center;
        min-height: 44px;
        border: 1px solid #d5aa00;
      }

      .wl-department-link {
        display: flex;
        align-items: center;
        min-height: 42px;
        padding: 8px 10px;
        color: #292d31 !important;
        font-size: 14px;
        font-weight: 700;
        line-height: 1.25;
        text-decoration: none !important;
        border-bottom: 1px solid #eceeef;
        border-radius: 4px;
      }

      .wl-department-link:hover,
      .wl-department-link:focus {
        color: #6b0016 !important;
        background: #f2f3f4;
        outline: none;
      }

      .wl-department-link--featured {
        color: #181818 !important;
        background: #f5c400;
        border-bottom-color: #d5aa00;
      }

      .wl-department-results {
        max-height: min(58vh, 520px);
        overflow: auto;
        overscroll-behavior: contain;
      }

      .wl-department-result-status {
        margin: 0 0 9px;
        color: #5a6066;
        font-size: 13px;
        font-weight: 700;
      }

      .wl-department-result-list {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 6px 12px;
      }

      .wl-department-result {
        display: flex;
        flex-direction: column;
        justify-content: center;
        min-height: 48px;
        padding: 8px 10px;
        color: #292d31 !important;
        font-size: 14px;
        font-weight: 750;
        line-height: 1.25;
        text-decoration: none !important;
        background: #fff;
        border: 1px solid #e0e3e5;
        border-radius: 6px;
      }

      .wl-department-result:hover,
      .wl-department-result:focus {
        color: #6b0016 !important;
        background: #f6f7f8;
        border-color: #b8bdc1;
        outline: none;
      }

      .wl-department-result-context {
        margin-top: 3px;
        color: #6a7075;
        font-size: 12px;
        font-weight: 600;
      }

      .wl-department-empty {
        grid-column: 1 / -1;
        padding: 22px 8px;
        color: #5a6066;
        text-align: center;
      }

      .wl-department-link[hidden],
      .wl-department-empty[hidden],
      .wl-department-featured-row[hidden],
      .wl-department-grid[hidden],
      .wl-department-results[hidden] {
        display: none !important;
      }

      #Div_SearchControls {
        display: grid !important;
        grid-template-columns: minmax(0, 1fr);
        align-items: center;
        width: 100% !important;
      }

      .prod-search-wrapper {
        width: 100% !important;
      }

      #c50_1 {
        display: none !important;
      }

      #c50_2,
      #ctl00_PageHeader_GlobalSearchControl_SearchPanel,
      #ctl00_PageHeader_GlobalSearchControl_RadSearchBox1 {
        position: relative !important;
        top: auto !important;
        right: auto !important;
        bottom: auto !important;
        left: auto !important;
        width: 100% !important;
        min-width: 0 !important;
        height: auto !important;
        transform: none !important;
      }

      #ctl00_PageHeader_GlobalSearchControl_RadSearchBox1 {
        flex: 1 1 100% !important;
      }

      #ctl00_PageHeader_GlobalSearchControl_RadSearchBox1 .rsbInner {
        box-sizing: border-box;
        min-height: 48px;
        background: #fff;
        border: 1px solid #aeb4b9;
        border-radius: 6px !important;
        box-shadow: 0 2px 8px rgba(20, 24, 28, 0.06);
      }

      #ctl00_PageHeader_GlobalSearchControl_RadSearchBox1_Input {
        box-sizing: border-box;
        min-height: 44px;
        padding-left: 14px !important;
        color: #1f2327;
        font-size: 16px !important;
      }

      #ctl00_PageHeader_GlobalSearchControl_RadSearchBox1 .rsbButton {
        min-width: 48px;
        color: #fff !important;
        background: #6b0016 !important;
        border-radius: 0 5px 5px 0 !important;
      }

      #ctl00_PageHeader_GlobalSearchControl_RadSearchBox1 .wl-cart-search-submit {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-height: 46px;
        border: 0;
        cursor: pointer;
      }

      #ctl00_PageHeader_GlobalSearchControl_RadSearchBox1 .wl-cart-search-submit i {
        color: #fff;
        font-size: 17px;
      }

      body #aspnetForm #barcode-scanner-container {
        display: none !important;
        flex: 0 0 auto;
      }

      #start-scanner {
        display: inline-flex !important;
        align-items: center;
        justify-content: center;
        width: 48px !important;
        height: 48px !important;
        min-width: 48px !important;
        min-height: 48px !important;
        padding: 0;
        color: #6b0016;
        font-size: 20px;
        background: #fff !important;
        border: 1px solid #aeb4b9 !important;
        border-radius: 6px !important;
        box-shadow: 0 2px 8px rgba(20, 24, 28, 0.06);
        cursor: pointer;
      }

      #start-scanner:hover,
      #start-scanner:focus {
        color: #fff;
        background: #6b0016 !important;
        outline: none;
      }

      #wl-barcode-overlay [hidden],
      #wl-barcode-overlay[hidden] { display: none !important; }
      #wl-barcode-overlay {
        position: fixed; inset: 0; z-index: 2147483647;
        display: flex; align-items: center; justify-content: center;
        overflow: auto; overscroll-behavior: contain;
        padding: 16px; box-sizing: border-box;
        background: rgba(9, 15, 24, .88); color: #17212c;
        font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      }
      .wl-barcode-panel {
        width: 100%; max-width: 560px; margin: auto;
        border-radius: 24px; background: #fff; overflow: hidden;
        box-shadow: 0 24px 90px rgba(0, 0, 0, .28);
      }
      .wl-barcode-heading {
        display: flex; align-items: center; justify-content: space-between; gap: 16px;
        padding: 22px 24px 16px;
      }
      .wl-barcode-brand { margin: 0 0 5px; font-size: 11px; font-weight: 800; letter-spacing: .13em; color: #78001b; }
      .wl-barcode-heading h2 { margin: 0; font-size: 25px; font-weight: 750; line-height: 1.2; color: #17212c; }
      #wl-barcode-overlay button, #wl-barcode-overlay input, #wl-barcode-overlay a { box-sizing: border-box; font: inherit; }
      #wl-barcode-overlay button { cursor: pointer; min-height: 44px; }
      #wl-barcode-overlay button:focus-visible, #wl-barcode-overlay input:focus-visible, #wl-barcode-overlay a:focus-visible { outline: 3px solid #c89735; outline-offset: 3px; }
      #wl-barcode-overlay .wl-barcode-close {
        display: inline-flex; align-items: center; justify-content: center; flex: 0 0 44px;
        width: 44px; height: 44px; padding: 0; border: 1px solid #dce1e5;
        border-radius: 50%; background: #f5f6f8; color: #23303e; font-size: 30px; line-height: 1;
      }
      .wl-barcode-stage { position: relative; aspect-ratio: 4 / 3; margin: 0 16px; border-radius: 16px; background: #111a23; overflow: hidden; }
      #wl-barcode-reader { position: absolute; inset: 0; width: 100%; height: 100%; }
      #wl-barcode-reader video { position: absolute; inset: 0; width: 100% !important; height: 100% !important; object-fit: contain; }
      #wl-barcode-reader canvas { display: none !important; }
      .wl-barcode-guide {
        position: absolute; top: 50%; left: 50%; width: 80%; height: 44%;
        box-sizing: border-box; border: 2px solid rgba(255,255,255,.9); border-radius: 14px;
        box-shadow: 0 0 0 999px rgba(0,0,0,.18); transform: translate(-50%, -50%); pointer-events: none;
      }
      .wl-barcode-guide::after { content: ""; position: absolute; top: 50%; left: 8%; right: 8%; height: 1px; background: rgba(244, 83, 111, .85); }
      #wl-barcode-overlay[data-scanner-state="confirming"] .wl-barcode-guide { border-color: #68e3a8; }
      .wl-barcode-found { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; background: #edf8f1; color: #125b35; }
      .wl-barcode-check { font-size: 54px; line-height: 1; }
      .wl-barcode-found strong { font-size: 24px; letter-spacing: .06em; overflow-wrap: anywhere; max-width: 95%; }
      .wl-barcode-footer { padding: 20px 24px 24px; }
      .wl-barcode-status { margin: 0 0 8px; font-size: 18px; font-weight: 750; line-height: 1.35; color: #17212c; }
      .wl-barcode-hint { margin: 0; color: #5c6772; font-size: 14px; line-height: 1.5; }
      .wl-barcode-actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 18px; }
      #wl-barcode-overlay .wl-barcode-manual-toggle, #wl-barcode-overlay .wl-barcode-retry {
        border: 1px solid #d7dee4; border-radius: 10px; padding: 10px 14px; background: #fff; color: #630017; font-size: 14px; font-weight: 700;
      }
      #wl-barcode-overlay .wl-barcode-retry { background: #78001b; border-color: #78001b; color: #fff; }
      .wl-barcode-manual { margin-top: 18px; display: grid; gap: 12px; }
      .wl-barcode-manual label { display: grid; gap: 7px; font-size: 14px; font-weight: 650; }
      #wl-barcode-overlay input { width: 100%; min-width: 0; min-height: 48px; border: 1px solid #b8c3cc; border-radius: 9px; padding: 10px 12px; font-size: 16px; background: #fff; color: #17212c; }
      #wl-barcode-overlay input[aria-invalid="true"] { border-color: #a11831; }
      #wl-barcode-overlay .wl-barcode-search { border: 0; border-radius: 9px; padding: 12px 16px; font-weight: 700; background: #78001b; color: #fff; }
      .wl-barcode-results { display: inline-block; margin-top: 16px; padding: 10px 0; color: #630017; font-weight: 700; }
      body.wl-barcode-open { overflow: hidden !important; }
      body.wl-barcode-open iframe[title="Chat widget"] { visibility: hidden !important; pointer-events: none !important; }
      @media (max-width: 600px) {
        #wl-barcode-overlay { padding: 0; align-items: flex-start; background: #fff; }
        .wl-barcode-panel { border-radius: 0; min-height: 100%; box-shadow: none; }
        .wl-barcode-heading { padding: calc(20px + env(safe-area-inset-top, 0px)) 20px 18px; }
        .wl-barcode-footer { padding: 20px 20px calc(24px + env(safe-area-inset-bottom, 0px)); }
      }

      #wl-mobile-account-menu {
        display: none;
      }

      #wl-mobile-account-menu[hidden] {
        display: none !important;
      }

      .RadComboBox_MetroTouch,
      .RadComboBox_MetroTouch .rcbInner,
      .RadSearchBox_MetroTouch,
      .RadSearchBox_MetroTouch .rsbInner {
        border-radius: 6px !important;
      }

      @media (max-width: 1100px) {
        #brandingLogo > .UserContent {
          grid-template-columns: 155px auto minmax(0, 1fr);
          gap: 10px;
        }

        #wlcheader > a img {
          width: 145px !important;
        }

        #wlcheaderquicklinks a {
          padding: 7px 6px !important;
          font-size: 12px !important;
        }

        .wl-department-grid {
          grid-template-columns: repeat(3, minmax(0, 1fr));
        }
      }

      @media (max-width: 991px) {
        .sticky-header,
        .sticky-header .main-nav {
          min-height: 42px !important;
        }

        .sticky-header .main-nav {
          width: 100%;
          padding-left: 10px;
          padding-right: 4px;
        }

        .sticky-header .menu-t1 {
          display: none !important;
        }

        body.wl-mobile-menu-open {
          overflow: hidden !important;
          touch-action: none;
        }

        #wl-mobile-account-menu {
          position: fixed;
          inset: 0;
          z-index: 100500;
          display: flex;
          box-sizing: border-box;
          width: 100%;
          height: 100vh;
          height: 100dvh;
          flex-direction: column;
          color: #202327;
          background: #f4f5f6;
          font-family: Arial, Helvetica, sans-serif;
        }

        .wl-mobile-menu-head {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 18px;
          padding: max(18px, env(safe-area-inset-top)) 18px 20px;
          color: #fff;
          background: #6b0016;
        }

        .wl-mobile-menu-welcome {
          min-width: 0;
          padding-top: 2px;
        }

        #wl-mobile-menu-title {
          margin: 0;
          color: #fff;
          font-size: 24px;
          font-weight: 800;
          line-height: 1.18;
          letter-spacing: 0;
          overflow-wrap: anywhere;
        }

        .wl-mobile-menu-subtitle {
          margin: 6px 0 0;
          color: #f1e8ea;
          font-size: 14px;
          line-height: 1.35;
        }

        .wl-mobile-menu-close {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 50px;
          height: 50px;
          min-width: 50px;
          min-height: 50px;
          padding: 0;
          color: #6b0016;
          font-size: 21px;
          background: #fff;
          border: 2px solid #b8bdc2;
          border-radius: 6px;
          cursor: pointer;
        }

        .wl-mobile-menu-close:focus-visible {
          outline: 3px solid #b8bdc2;
          outline-offset: 2px;
        }

        .wl-mobile-menu-link:focus-visible,
        .wl-mobile-menu-action:focus-visible {
          outline: 3px solid #f5c400;
          outline-offset: 2px;
        }

        .wl-mobile-menu-scroll {
          flex: 1 1 auto;
          min-height: 0;
          padding: 18px 16px max(28px, env(safe-area-inset-bottom));
          overflow-x: hidden;
          overflow-y: auto;
          overscroll-behavior: contain;
          -webkit-overflow-scrolling: touch;
        }

        .wl-mobile-menu-actions {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 10px;
          margin-bottom: 20px;
        }

        .wl-mobile-menu-action {
          display: flex;
          align-items: center;
          gap: 11px;
          box-sizing: border-box;
          min-width: 0;
          min-height: 64px;
          padding: 12px 13px;
          color: #292d31 !important;
          font-size: 15px;
          font-weight: 800;
          line-height: 1.2;
          text-decoration: none !important;
          background: #fff;
          border: 1px solid #d8dbde;
          border-radius: 6px;
        }

        .wl-mobile-menu-action > i {
          color: #6b0016;
          font-size: 20px;
        }

        .wl-mobile-menu-action-label {
          min-width: 0;
          overflow-wrap: anywhere;
        }

        .wl-mobile-menu-count {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-width: 24px;
          height: 24px;
          margin-left: auto;
          padding: 0 6px;
          color: #181818;
          font-size: 12px;
          background: #e2e4e6;
          border-radius: 999px;
        }

        .wl-mobile-menu-section-title {
          margin: 0 0 9px;
          color: #565d63;
          font-size: 12px;
          font-weight: 800;
          letter-spacing: 0;
          text-transform: uppercase;
        }

        .wl-mobile-menu-list {
          display: grid;
          grid-template-columns: 1fr;
          gap: 7px;
        }

        .wl-mobile-menu-link {
          display: flex;
          align-items: center;
          gap: 13px;
          box-sizing: border-box;
          width: 100%;
          min-height: 56px;
          padding: 11px 14px;
          color: #292d31 !important;
          font-size: 16px;
          font-weight: 750;
          line-height: 1.25;
          text-decoration: none !important;
          background: #fff;
          border: 1px solid #dde0e2;
          border-radius: 6px;
        }

        .wl-mobile-menu-link > i {
          width: 23px;
          flex: 0 0 23px;
          color: #6b0016;
          font-size: 18px;
          text-align: center;
        }

        .wl-mobile-menu-link-label {
          min-width: 0;
          overflow-wrap: anywhere;
        }

        .wl-mobile-menu-chevron {
          margin-left: auto;
          color: #80868b;
          font-size: 13px;
        }

        .wl-mobile-menu-link--signout {
          color: #6b0016 !important;
          border-color: #c9aeb4;
        }

        #PageHeaderDiv {
          margin-top: 8px;
        }

        body #aspnetForm .site-content > #PageHeaderDiv > #siteHeaderContent {
          width: min(760px, calc(100% - 24px)) !important;
        }

        #brandingLogo > .UserContent {
          display: block !important;
          min-height: 64px;
        }

        #wlcheader {
          width: 100% !important;
          min-height: 64px !important;
          height: 64px !important;
          justify-content: center !important;
        }

        #wlcheader > a img {
          width: 138px !important;
          max-height: 52px;
        }

        #wlcheader.wl-has-store-hours {
          min-height: 76px !important;
          height: 76px !important;
        }

        #wlcheader.wl-has-store-hours > a:first-child img {
          width: 118px !important;
          max-height: 40px;
        }

        #wlcheaderpromolinks,
        #wlcheaderquicklinks {
          display: none !important;
        }

        #ctl00_PageHeader_searchBarTableRow {
          grid-template-columns: minmax(0, 1fr) 48px;
          grid-template-areas:
            "departments location"
            "search search";
          gap: 9px;
          min-height: 118px;
          padding: 10px 0 12px !important;
        }

        #wl-department-nav {
          grid-area: departments;
          grid-column: auto;
        }

        .wl-header-locations-mobile {
          grid-area: location;
          display: inline-flex !important;
          width: 48px;
          height: 48px;
          min-width: 48px;
          min-height: 48px;
          color: #6b0016 !important;
          background: #fff;
          border: 1px solid #bfc4c8;
          border-radius: 6px;
          box-shadow: none;
        }

        .wl-header-locations-mobile:hover {
          color: #fff !important;
          background: #6b0016;
        }

        #ctl00_PageHeader_searchBarTableRow > .flex-grow-1 {
          grid-area: search;
          grid-column: auto;
          width: 100%;
        }

        #Div_SearchControls {
          display: block !important;
        }

        #c50_1 {
          display: none !important;
        }

        #c50_2 {
          display: flex !important;
          gap: 8px;
          width: 100% !important;
        }

        body #aspnetForm #barcode-scanner-container {
          display: inline-flex !important;
        }

        #wl-department-trigger {
          min-height: 48px;
        }

        #wl-department-panel {
          position: fixed;
          top: 42px;
          right: 0;
          bottom: 0;
          left: 0;
          width: 100%;
          max-height: none;
          padding: 18px 20px 28px;
          overflow: auto;
          border: 0;
          border-top: 1px solid #d6d9dc;
          border-radius: 0;
          box-shadow: none;
        }

        .wl-department-panel-header {
          position: sticky;
          top: -18px;
          z-index: 2;
          padding: 14px 0 10px;
          background: #fff;
        }

        .wl-department-grid {
          grid-template-columns: repeat(2, minmax(0, 1fr));
          max-height: none;
          overflow: visible;
        }

        body.wl-department-open {
          overflow: hidden !important;
        }
      }

      @media (min-width: 600px) and (max-width: 991px) {
        .wl-mobile-menu-scroll {
          padding-right: 24px;
          padding-left: 24px;
        }

        .wl-mobile-menu-list {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
      }

      @media (max-width: 575px) {
        body #aspnetForm .site-content > #PageHeaderDiv > #siteHeaderContent {
          width: calc(100% - 20px) !important;
        }

        #wlcheader > a img {
          width: 126px !important;
          padding: 0 !important;
          border-radius: 0 !important;
          box-shadow: none !important;
        }

        #wlcheader.wl-has-store-hours > a:first-child img {
          width: 112px !important;
        }

        #ctl00_PageHeader_searchBarTableRow {
          min-height: 116px;
          padding-top: 9px !important;
        }

        #wl-department-trigger {
          padding: 9px 12px;
          font-size: 13px;
        }

        #wl-department-panel {
          padding-right: 14px;
          padding-left: 14px;
        }

        .wl-department-panel-title {
          font-size: 18px;
        }

        .wl-department-grid {
          grid-template-columns: 1fr;
          gap: 2px;
        }

        .wl-department-result-list {
          grid-template-columns: 1fr;
        }

        .wl-department-link {
          min-height: 44px;
        }
      }
    `;

    var style = document.createElement("style");
    style.id = "wl-header-enhancer-styles";
    style.textContent = css;
    document.head.appendChild(style);
    return true;
  }

  function pinIconMarkup() {
    return (
      '<span class="wl-pin-icon" aria-hidden="true">' +
        '<svg viewBox="0 0 24 24" focusable="false" aria-hidden="true">' +
          '<path d="M12 2C8.13 2 5 5.13 5 9c0 5.08 5.45 11.42 6.08 12.14a1.2 1.2 0 0 0 1.84 0C13.55 20.42 19 14.08 19 9c0-3.87-3.13-7-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5Z"></path>' +
        '</svg>' +
      '</span>'
    );
  }

  function cleanLabel(value) {
    return String(value || "").replace(/\s+/g, " ").trim();
  }

  function matchStoreName(value) {
    var text = cleanLabel(value).toLowerCase();
    var match = "";

    STORE_NAMES.some(function (storeName) {
      if (text.indexOf(storeName.toLowerCase()) === -1) return false;
      match = storeName;
      return true;
    });

    return match;
  }

  function getCentralClock(date) {
    try {
      var parts = new Intl.DateTimeFormat("en-US", {
        timeZone: CENTRAL_TIME_ZONE,
        weekday: "short",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23"
      }).formatToParts(date);
      var values = {};

      parts.forEach(function (part) {
        if (part.type !== "literal") values[part.type] = part.value;
      });

      var dayMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
      return {
        day: dayMap[values.weekday],
        minutes: (Number(values.hour) % 24) * 60 + Number(values.minute)
      };
    } catch (error) {
      return { day: date.getDay(), minutes: date.getHours() * 60 + date.getMinutes() };
    }
  }

  function getStoreSchedule(storeName, day) {
    if (day === 0) return null;

    var open = 7 * 60 + 30;
    var close;

    if (day === 6) {
      close = /^(Brenham|Bryan)$/.test(storeName) ? 12 * 60 : 16 * 60;
    } else if (/^(Groesbeck|Mexia)$/.test(storeName) && (day === 2 || day === 4)) {
      close = 19 * 60;
    } else {
      close = 17 * 60 + 30;
    }

    return { open: open, close: close };
  }

  function formatStoreTime(minutes) {
    var hour = Math.floor(minutes / 60);
    var minute = minutes % 60;
    var suffix = hour >= 12 ? "PM" : "AM";
    var displayHour = hour % 12 || 12;
    return displayHour + ":" + String(minute).padStart(2, "0") + " " + suffix;
  }

  function getNextOpening(storeName, day) {
    var weekdayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

    for (var offset = 1; offset <= 7; offset++) {
      var nextDay = (day + offset) % 7;
      var schedule = getStoreSchedule(storeName, nextDay);
      if (!schedule) continue;

      return {
        label: offset === 1 ? "tomorrow" : weekdayNames[nextDay],
        time: formatStoreTime(schedule.open)
      };
    }

    return null;
  }

  function getStoreHoursStatus(storeName, date) {
    var clock = getCentralClock(date || new Date());
    var schedule = getStoreSchedule(storeName, clock.day);

    if (schedule && clock.minutes < schedule.open) {
      var opensIn = schedule.open - clock.minutes;
      return {
        state: opensIn <= 60 ? "opening" : "closed",
        text: (opensIn <= 60 ? "Opens soon · " : "Opens at ") + formatStoreTime(schedule.open)
      };
    }

    if (schedule && clock.minutes < schedule.close) {
      var closesIn = schedule.close - clock.minutes;
      return {
        state: closesIn <= 60 ? "closing" : "open",
        text: (closesIn <= 60 ? "Closing soon · " : "Open until ") + formatStoreTime(schedule.close)
      };
    }

    var nextOpening = getNextOpening(storeName, clock.day);
    return {
      state: "closed",
      text: nextOpening ? "Opens " + nextOpening.label + " at " + nextOpening.time : "Closed"
    };
  }

  function detectStoreName() {
    var storeName = "";

    try {
      ["wlDetectedStore", "storeBranchKey", "storeName"].some(function (key) {
        storeName = matchStoreName(window.sessionStorage.getItem(key));
        return Boolean(storeName);
      });
    } catch (error) {
      storeName = "";
    }

    if (storeName) return storeName;

    var selectedBranch = document.querySelector("[id$='ddBranch'] option:checked, [id$='ddBranch'] option[selected='selected']");
    storeName = matchStoreName(selectedBranch ? selectedBranch.textContent : "");
    if (storeName) return storeName;

    var stockMessages = document.querySelectorAll(".wl-stock-message, #LocalStockRow");
    Array.prototype.some.call(stockMessages, function (message) {
      storeName = matchStoreName(message.textContent);
      return Boolean(storeName);
    });

    return storeName;
  }

  function rememberStoreName(storeName) {
    try {
      window.sessionStorage.setItem("wlDetectedStore", storeName);
    } catch (error) {
      debugLog("store context could not be cached", error);
    }
  }

  function addStoreHours() {
    if (document.getElementById("wl-store-hours")) return false;

    var target = document.getElementById("wlcheader");
    if (!target) return false;

    var link = document.createElement("a");
    link.id = "wl-store-hours";
    link.href = LOCATIONS_URL;
    link.title = "Store hours and locations";

    var dot = document.createElement("span");
    dot.className = "wl-store-hours-dot";
    dot.setAttribute("aria-hidden", "true");

    var copy = document.createElement("span");
    copy.className = "wl-store-hours-copy";

    var name = document.createElement("strong");
    name.className = "wl-store-hours-name";

    var status = document.createElement("span");
    status.className = "wl-store-hours-status";

    copy.appendChild(name);
    copy.appendChild(status);
    link.appendChild(dot);
    link.appendChild(copy);
    target.appendChild(link);
    return true;
  }

  function renderStoreHours(storeName) {
    var link = document.getElementById("wl-store-hours");
    var target = document.getElementById("wlcheader");
    if (!link || !target || !storeName) return false;

    var hoursStatus = getStoreHoursStatus(storeName, new Date());
    var name = link.querySelector(".wl-store-hours-name");
    var status = link.querySelector(".wl-store-hours-status");

    name.textContent = storeName;
    status.textContent = hoursStatus.text;
    link.setAttribute("data-ready", "true");
    link.setAttribute("data-state", hoursStatus.state);
    link.setAttribute("data-store", storeName);
    link.setAttribute("aria-label", storeName + ". " + hoursStatus.text);
    target.classList.add("wl-has-store-hours");
    rememberStoreName(storeName);
    return true;
  }

  function renderStoreHoursPrompt() {
    var link = document.getElementById("wl-store-hours");
    var target = document.getElementById("wlcheader");
    if (!link || !target || link.getAttribute("data-store")) return false;

    var name = link.querySelector(".wl-store-hours-name");
    var status = link.querySelector(".wl-store-hours-status");
    name.textContent = "Store hours";
    status.textContent = "Choose a location";
    link.setAttribute("data-ready", "true");
    link.setAttribute("data-state", "unknown");
    link.setAttribute("aria-label", "Choose a location to view store hours");
    target.classList.add("wl-has-store-hours");
    return true;
  }

  function fetchSelectedStore(callback) {
    if (typeof window.fetch !== "function") return;

    window.fetch("/AccountSettings.aspx?cms=1", { credentials: "include" })
      .then(function (response) {
        return response.ok ? response.text() : "";
      })
      .then(function (html) {
        if (!html) return;
        var doc = new DOMParser().parseFromString(html, "text/html");
        var selected = doc.querySelector("#ctl00_PageBody_ChangeUserDetailsControl_ddBranch option:checked, #ctl00_PageBody_ChangeUserDetailsControl_ddBranch option[selected='selected']");
        var storeName = matchStoreName(selected ? selected.textContent : "");
        if (storeName) callback(storeName);
      })
      .catch(function () {});
  }

  function startStoreHoursTracking() {
    var link = document.getElementById("wl-store-hours");
    if (!link || link.getAttribute("data-wl-watching") === "true") return false;

    link.setAttribute("data-wl-watching", "true");
    var discoveryTries = 0;

    function updateDetectedStore() {
      var storeName = detectStoreName() || link.getAttribute("data-store") || "";
      return storeName ? renderStoreHours(storeName) : false;
    }

    if (!updateDetectedStore()) renderStoreHoursPrompt();
    fetchSelectedStore(renderStoreHours);

    var discoveryTimer = window.setInterval(function () {
      discoveryTries++;
      if (updateDetectedStore() || discoveryTries >= 20) window.clearInterval(discoveryTimer);
    }, 750);

    window.setInterval(updateDetectedStore, 60 * 1000);
    return true;
  }

  function normalizeHeaderHref(link) {
    var href = link && link.getAttribute ? link.getAttribute("href") : "";
    if (!href) return "";
    try { return new URL(href, window.location.origin + "/").href; } catch (error) { return href; }
  }

  function collectDepartmentData(sourceDocument) {
    var source = sourceDocument || document;
    var root = source.querySelector("#ctl00_PageHeader_RadMenuDesktop .rmLevel1");
    if (!root) return [];

    var seen = Object.create(null);
    var departments = [];

    Array.prototype.slice.call(root.children).forEach(function (item) {
      var link = null;

      Array.prototype.slice.call(item.children).some(function (child) {
        if (!child.matches || !child.matches("a.rmLink[href]")) return false;
        link = child;
        return true;
      });

      if (!link) return;

      var labelNode = link.querySelector(".rmText");
      var name = cleanLabel(labelNode ? labelNode.textContent : link.textContent);
      var href = normalizeHeaderHref(link);
      var key = name + "|" + href;
      var subcategorySeen = Object.create(null);
      var subcategories = [];

      Array.prototype.forEach.call(item.querySelectorAll("a.rsmLink[href]"), function (subcategoryLink) {
        var subcategoryName = cleanLabel(subcategoryLink.textContent);
        var subcategoryHref = normalizeHeaderHref(subcategoryLink);
        var subcategoryKey = subcategoryName + "|" + subcategoryHref;

        if (!subcategoryName || !subcategoryHref || subcategorySeen[subcategoryKey]) return;
        subcategorySeen[subcategoryKey] = true;
        subcategories.push({ name: subcategoryName, href: subcategoryHref });
      });

      if (!name || !href || seen[key]) return;
      if (/^store locations$/i.test(name)) return;
      if (!subcategories.length && !/^clearance$/i.test(name)) return;

      seen[key] = true;
      departments.push({ name: name, href: href, subcategories: subcategories });
    });

    return departments;
  }

  function readCachedDepartments() {
    try {
      var parsed = JSON.parse(window.sessionStorage.getItem(DEPARTMENT_CACHE_KEY) || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
      return [];
    }
  }

  function cacheDepartments(departments) {
    try { window.sessionStorage.setItem(DEPARTMENT_CACHE_KEY, JSON.stringify(departments)); } catch (error) {}
  }

  function productSearchUrl(value) {
    return "/Products.aspx?pg=0&sort=Relevance&direction=desc&itemsPerPage=48&searchText=" + encodeURIComponent(value);
  }

  function createFallbackCommerceRow() {
    var path = (window.location.pathname || "").toLowerCase();
    if (!/\/(?:shoppingcart|signin|accountinfo_r)\.aspx$/.test(path)) return false;
    if (document.getElementById("ctl00_PageHeader_searchBarTableRow")) return false;

    var header = document.getElementById("siteHeaderContent");
    if (!header) return false;

    var row = document.createElement("div");
    row.id = "ctl00_PageHeader_searchBarTableRow";
    row.className = "d-flex align-items-center wl-cart-commerce-header";

    var searchColumn = document.createElement("div");
    searchColumn.className = "flex-grow-1";

    var panel = document.createElement("div");
    panel.id = "ctl00_PageHeader_GlobalSearchControl_SearchPanel";

    var controls = document.createElement("div");
    controls.id = "Div_SearchControls";

    var searchControl = document.createElement("div");
    searchControl.id = "c50_2";
    searchControl.className = "prod-search-control";

    var searchBox = document.createElement("div");
    searchBox.id = "ctl00_PageHeader_GlobalSearchControl_RadSearchBox1";
    searchBox.className = "RadSearchBox RadSearchBox_MetroTouch wl-cart-search-box";

    var inner = document.createElement("span");
    inner.className = "rsbInner";

    var input = document.createElement("input");
    input.id = "ctl00_PageHeader_GlobalSearchControl_RadSearchBox1_Input";
    input.className = "rsbInput radPreventDecorate";
    input.type = "search";
    input.placeholder = "Search products, brands, or item numbers";
    input.setAttribute("aria-label", "Search products");
    input.autocomplete = "off";

    var button = document.createElement("button");
    button.className = "rsbButton rsbButtonSearch wl-cart-search-submit";
    button.type = "button";
    button.setAttribute("aria-label", "Search button");
    button.innerHTML = '<i class="fas fa-search" aria-hidden="true"></i>';

    function submitSearch() {
      var query = cleanLabel(input.value);
      if (!query) {
        input.focus();
        return;
      }
      window.location.href = productSearchUrl(query);
    }

    button.addEventListener("click", submitSearch);
    input.addEventListener("keydown", function (event) {
      if (event.key !== "Enter") return;
      event.preventDefault();
      submitSearch();
    });

    inner.appendChild(input);
    inner.appendChild(button);
    searchBox.appendChild(inner);
    searchControl.appendChild(searchBox);
    controls.appendChild(searchControl);
    panel.appendChild(controls);
    searchColumn.appendChild(panel);
    row.appendChild(searchColumn);
    header.appendChild(row);

    var cached = readCachedDepartments();
    if (cached.length) {
      buildDepartmentMenu(cached);
      return true;
    }

    if (!fallbackDepartmentRequest) {
      fallbackDepartmentRequest = window.fetch("/Products.aspx?itemsPerPage=12&pageIndex=0", { credentials: "same-origin" })
        .then(function (response) { return response.ok ? response.text() : ""; })
        .then(function (html) {
          if (!html) return [];
          var parsed = new DOMParser().parseFromString(html, "text/html");
          return collectDepartmentData(parsed);
        })
        .then(function (departments) {
          if (!departments.length) return;
          cacheDepartments(departments);
          buildDepartmentMenu(departments);
          addMobileLocationsButton();
        })
        .catch(function () {});
    }

    return true;
  }

  function markNativeDepartmentMenus(row) {
    [
      document.getElementById("ctl00_PageHeader_RadMenuMobile"),
      document.getElementById("RealMonsterMegaDropDown")
    ].forEach(function (menu) {
      if (!menu) return;

      var wrapper = menu;
      while (wrapper.parentElement && wrapper.parentElement !== row) {
        wrapper = wrapper.parentElement;
      }

      if (wrapper.parentElement === row) {
        wrapper.classList.add("wl-native-department-menu");
      }
    });
  }

  function buildDepartmentMenu(departmentOverride) {
    if (document.getElementById("wl-department-nav")) return false;

    var row = document.getElementById("ctl00_PageHeader_searchBarTableRow");
    var departments = departmentOverride && departmentOverride.length ? departmentOverride : collectDepartmentData();
    if (!row || !departments.length) return false;

    markNativeDepartmentMenus(row);

    var nav = document.createElement("div");
    nav.id = "wl-department-nav";
    nav.setAttribute("data-wl-header-departments", "true");

    var trigger = document.createElement("button");
    trigger.id = "wl-department-trigger";
    trigger.type = "button";
    trigger.setAttribute("aria-expanded", "false");
    trigger.setAttribute("aria-controls", "wl-department-panel");
    trigger.innerHTML =
      '<i class="fas fa-th-large" aria-hidden="true"></i>' +
      "<span>Departments</span>" +
      '<i class="fas fa-chevron-down wl-department-chevron" aria-hidden="true"></i>';

    var panel = document.createElement("div");
    panel.id = "wl-department-panel";
    panel.hidden = true;
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", "Shop departments");

    var panelHeader = document.createElement("div");
    panelHeader.className = "wl-department-panel-header";

    var title = document.createElement("h2");
    title.className = "wl-department-panel-title";
    title.textContent = "Shop departments";

    var closeButton = document.createElement("button");
    closeButton.className = "wl-department-close";
    closeButton.type = "button";
    closeButton.setAttribute("aria-label", "Close departments");
    closeButton.title = "Close departments";
    closeButton.innerHTML = '<i class="fas fa-times" aria-hidden="true"></i>';

    panelHeader.appendChild(title);
    panelHeader.appendChild(closeButton);

    var searchWrap = document.createElement("div");
    searchWrap.className = "wl-department-search";
    searchWrap.innerHTML = '<i class="fas fa-search" aria-hidden="true"></i>';

    var search = document.createElement("input");
    search.type = "search";
    search.placeholder = "Search departments and subcategories";
    search.setAttribute("aria-label", "Search departments and subcategories");
    search.autocomplete = "off";
    searchWrap.appendChild(search);

    var featuredRow = document.createElement("div");
    featuredRow.className = "wl-department-featured-row";

    var grid = document.createElement("div");
    grid.className = "wl-department-grid";

    var searchEntries = [];
    var searchEntrySeen = Object.create(null);

    function addSearchEntry(name, href, context, isDepartment) {
      var key = name + "|" + href;
      if (searchEntrySeen[key]) return;
      searchEntrySeen[key] = true;
      searchEntries.push({
        name: name,
        href: href,
        context: context,
        isDepartment: isDepartment,
        searchText: (name + " " + context).toLowerCase()
      });
    }

    function createDepartmentLink(department, featured) {
      var link = document.createElement("a");
      link.className = "wl-department-link";
      link.href = department.href;
      link.textContent = department.name;

      if (featured) link.classList.add("wl-department-link--featured");
      return link;
    }

    departments.forEach(function (department) {
      var featured = /^(deals|clearance)$/i.test(department.name);
      var link = createDepartmentLink(department, featured);

      addSearchEntry(department.name, department.href, "Department", true);
      department.subcategories.forEach(function (subcategory) {
        addSearchEntry(subcategory.name, subcategory.href, department.name, false);
      });

      (featured ? featuredRow : grid).appendChild(link);
    });

    var results = document.createElement("div");
    results.className = "wl-department-results";
    results.hidden = true;

    var resultStatus = document.createElement("p");
    resultStatus.className = "wl-department-result-status";
    resultStatus.setAttribute("aria-live", "polite");

    var resultList = document.createElement("div");
    resultList.className = "wl-department-result-list";

    var empty = document.createElement("div");
    empty.className = "wl-department-empty";
    empty.hidden = true;
    empty.textContent = "No departments or subcategories match your search.";

    results.appendChild(resultStatus);
    results.appendChild(resultList);
    results.appendChild(empty);

    panel.appendChild(panelHeader);
    panel.appendChild(searchWrap);
    panel.appendChild(featuredRow);
    panel.appendChild(grid);
    panel.appendChild(results);
    nav.appendChild(trigger);
    nav.appendChild(panel);
    row.insertBefore(nav, row.firstChild);

    function renderSearch(value) {
      var query = cleanLabel(value).toLowerCase();

      if (!query) {
        featuredRow.hidden = false;
        grid.hidden = false;
        results.hidden = true;
        resultList.textContent = "";
        resultStatus.textContent = "";
        empty.hidden = true;
        return;
      }

      var tokens = query.split(/\s+/);
      var matches = searchEntries.filter(function (entry) {
        return tokens.every(function (token) {
          return entry.searchText.indexOf(token) !== -1;
        });
      });

      matches.sort(function (a, b) {
        var aStarts = a.name.toLowerCase().indexOf(query) === 0 ? 0 : 1;
        var bStarts = b.name.toLowerCase().indexOf(query) === 0 ? 0 : 1;
        if (aStarts !== bStarts) return aStarts - bStarts;
        if (a.isDepartment !== b.isDepartment) return a.isDepartment ? -1 : 1;
        return a.name.localeCompare(b.name);
      });

      featuredRow.hidden = true;
      grid.hidden = true;
      results.hidden = false;
      resultList.textContent = "";
      empty.hidden = matches.length !== 0;

      var visibleMatches = matches.slice(0, 80);
      resultStatus.textContent = matches.length > visibleMatches.length
        ? "Showing " + visibleMatches.length + " of " + matches.length + " results"
        : matches.length + (matches.length === 1 ? " result" : " results");

      visibleMatches.forEach(function (entry) {
        var resultLink = document.createElement("a");
        resultLink.className = "wl-department-result";
        resultLink.href = entry.href;

        var resultName = document.createElement("span");
        resultName.textContent = entry.name;

        var resultContext = document.createElement("span");
        resultContext.className = "wl-department-result-context";
        resultContext.textContent = entry.context;

        resultLink.appendChild(resultName);
        resultLink.appendChild(resultContext);
        resultList.appendChild(resultLink);
      });
    }

    function setOpen(open) {
      panel.hidden = !open;
      trigger.setAttribute("aria-expanded", open ? "true" : "false");
      document.body.classList.toggle("wl-department-open", open);

      if (!open) {
        search.value = "";
        renderSearch("");
      }
    }

    trigger.addEventListener("click", function () {
      setOpen(trigger.getAttribute("aria-expanded") !== "true");
    });

    closeButton.addEventListener("click", function () {
      setOpen(false);
      trigger.focus();
    });

    search.addEventListener("input", function () {
      renderSearch(search.value);
    });

    document.addEventListener("keydown", function (event) {
      if (event.key !== "Escape" || panel.hidden) return;
      setOpen(false);
      trigger.focus();
    });

    document.addEventListener("click", function (event) {
      if (panel.hidden || nav.contains(event.target)) return;
      setOpen(false);
    });

    return true;
  }

  function loadQuagga(callback) {
    if (window.Quagga) {
      callback(null);
      return;
    }

    // The old inline bootstrap may already have requested this same library.
    var script = Array.prototype.find.call(document.querySelectorAll("script[src]"), function (node) {
      return node.src.split("?")[0] === QUAGGA_URL;
    });
    var existing = !!script;
    if (!script) {
      script = document.createElement("script");
      script.src = QUAGGA_URL;
      script.async = true;
    }
    script.setAttribute("data-wl-quagga", "true");
    var settled = false;
    var timer;
    function finish(error) {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      script.removeEventListener("load", loaded);
      script.removeEventListener("error", failed);
      if (error && !window.Quagga) script.remove();
      callback(error);
    }
    function loaded() {
      finish(window.Quagga ? null : new Error("Scanner library is unavailable"));
    }
    function failed() { finish(new Error("Scanner library failed to load")); }
    script.addEventListener("load", loaded);
    script.addEventListener("error", failed);
    timer = window.setTimeout(failed, 12000);
    if (!existing) document.head.appendChild(script);
  }

  function scannerSearchCode(result) {
    var value = String(result && result.codeResult && result.codeResult.code || "").trim();
    var format = String(result && result.codeResult && result.codeResult.format || "");
    if (!value || value.length > 64 || /[^\x20-\x7e]/.test(value)) return "";
    if (!/code_128/i.test(format) && /^\d+$/.test(value) && /^(?:8|12|13|14)$/.test(String(value.length))) {
      var sum = 0;
      for (var i = value.length - 2, weight = 3; i >= 0; i--, weight = 4 - weight) sum += Number(value[i]) * weight;
      if ((10 - sum % 10) % 10 !== Number(value[value.length - 1])) return "";
      if (value.length === 13 && value[0] === "0") value = value.slice(1);
    } else if (/upc|ean/i.test(format)) return "";
    var errors = (result && result.codeResult && result.codeResult.decodedCodes || []).map(function (item) { return item.error; }).filter(function (error) { return typeof error === "number" && isFinite(error); });
    if (errors.length && errors.reduce(function (sum, error) { return sum + error; }, 0) / errors.length > 0.18) return "";
    return value;
  }

  function addBarcodeScanner() {
    if (document.getElementById("barcode-scanner-container")) return false;
    var target = document.getElementById("c50_2");
    if (!target) return false;
    function element(tag, className, text) {
      var node = document.createElement(tag);
      if (className) node.className = className;
      if (text) node.textContent = text;
      return node;
    }
    var container = element("div");
    container.id = "barcode-scanner-container";
    var startButton = element("button");
    startButton.id = "start-scanner";
    startButton.type = "button";
    startButton.setAttribute("aria-label", "Scan a product barcode");
    startButton.title = "Scan a product barcode";
    startButton.innerHTML = '<i class="fas fa-barcode" aria-hidden="true"></i>';
    container.appendChild(startButton);
    target.appendChild(container);

    var overlay = element("div");
    overlay.id = "wl-barcode-overlay";
    overlay.hidden = true;
    overlay.tabIndex = -1;
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", "Barcode scanner");
    var panel = element("section", "wl-barcode-panel");
    var heading = element("header", "wl-barcode-heading");
    var headingText = element("div");
    headingText.appendChild(element("p", "wl-barcode-brand", "WOODSON LUMBER"));
    headingText.appendChild(element("h2", "", "Scan a product"));
    heading.appendChild(headingText);
    var closeButton = element("button", "wl-barcode-close", "×");
    closeButton.type = "button";
    closeButton.setAttribute("aria-label", "Close barcode scanner");
    heading.appendChild(closeButton);
    panel.appendChild(heading);
    var stage = element("div", "wl-barcode-stage");
    var reader = element("div");
    reader.id = "wl-barcode-reader";
    stage.appendChild(reader);
    var guide = element("div", "wl-barcode-guide");
    guide.setAttribute("aria-hidden", "true");
    stage.appendChild(guide);
    var found = element("div", "wl-barcode-found");
    found.hidden = true;
    found.appendChild(element("span", "wl-barcode-check", "✓"));
    var foundCode = element("strong");
    found.appendChild(foundCode);
    found.appendChild(element("span", "", "Barcode found"));
    stage.appendChild(found);
    panel.appendChild(stage);
    var footer = element("div", "wl-barcode-footer");
    var status = element("p", "wl-barcode-status", "Ready to scan");
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    var hint = element("p", "wl-barcode-hint", "Fit the whole barcode inside the frame. Hold it steady and avoid glare.");
    footer.appendChild(status);
    footer.appendChild(hint);
    var actions = element("div", "wl-barcode-actions");
    var retryButton = element("button", "wl-barcode-retry", "Try camera again");
    retryButton.type = "button";
    retryButton.hidden = true;
    var manualButton = element("button", "wl-barcode-manual-toggle", "Enter barcode instead");
    manualButton.type = "button";
    actions.appendChild(retryButton);
    actions.appendChild(manualButton);
    footer.appendChild(actions);
    var manualForm = element("form", "wl-barcode-manual");
    manualForm.hidden = true;
    var label = element("label", "", "Barcode number");
    var manualInput = element("input");
    manualInput.id = "wl-barcode-number";
    manualInput.type = "text";
    manualInput.setAttribute("inputmode", "numeric");
    manualInput.setAttribute("autocomplete", "off");
    manualInput.setAttribute("maxlength", "32");
    manualInput.setAttribute("placeholder", "Numbers printed below the barcode");
    label.appendChild(manualInput);
    manualForm.appendChild(label);
    var manualSubmit = element("button", "wl-barcode-search", "Search products");
    manualSubmit.type = "submit";
    manualForm.appendChild(manualSubmit);
    footer.appendChild(manualForm);
    var resultsLink = element("a", "wl-barcode-results", "View search results");
    resultsLink.hidden = true;
    footer.appendChild(resultsLink);
    panel.appendChild(footer);
    overlay.appendChild(panel);
    document.body.appendChild(overlay);

    var scannerSession = 0, activeHandler = null, processedHandler = null, ownedVideo = null;
    var ownsCamera = false, startupTimer, frameTimer, hintTimer, navigationTimer;
    function releaseVideo(video) {
      if (!video) return;
      try {
        var stream = video.srcObject;
        if (stream && stream.getTracks) stream.getTracks().forEach(function (track) { track.stop(); });
        video.srcObject = null;
      } catch (_) {}
    }
    function stopCapture() {
      window.clearTimeout(startupTimer);
      window.clearTimeout(frameTimer);
      window.clearTimeout(hintTimer);
      var quagga = window.Quagga;
      if (quagga) {
        try {
          if (activeHandler && quagga.offDetected) quagga.offDetected(activeHandler);
          if (processedHandler && quagga.offProcessed) quagga.offProcessed(processedHandler);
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
      button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20 11.5a8 8 0 0 1-8 8H5l-3 2v-6a8 8 0 1 1 18-4Z"/></svg><span class="wl-chat-long" aria-hidden="true">Chat &amp; product help</span><span class="wl-chat-short" aria-hidden="true">Chat &amp; shop</span>';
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

    showChargeAccountOutage();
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
    watchChargePaymentEntries();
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


