'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const header = fs.readFileSync(require.resolve('../headermodern.js'), 'utf8');
const origin = 'https://webtrack.woodsonlumber.com';
const functions = header.slice(header.indexOf('  function showChargeAccountOutage('), header.indexOf('  function isSmoothAccountExperience('));

function fixture(url = '/AccountPayment_r.aspx', opts = {}) {
  const window = { location: new URL(url, origin) };
  window.top = opts.frame ? {} : window;
  const notices = [], banners = [];
  const ids = {
    PageHeaderDiv: { appendChild(el) { banners.push(el); ids[el.id] = el; } },
    ctl00_PageBody_PaymentAmountTextBox: {
      closest() {
        if (opts.noForm) return null;
        return { replaceChildren(el) { notices.push(el); ids[el.id] = el; } };
      }
    }
  };
  const markers = new Set(opts.markers || ['#ctl00_PageBody_accountsTransactionsPanel']);
  let pending;
  const document = {
    getElementById: id => ids[id] || null,
    createElement: () => ({style: {}, setAttribute(k,v) { this[k] = v; }}),
    querySelectorAll: () => [{textContent: opts.title || 'Make a Payment'}],
    querySelector: selector => Array.from(markers).some(m => selector.includes(m)) ? {} : null
  };
  class MutationObserver {
    constructor(cb) { pending = cb; }
    observe() {}
    disconnect() { pending = null; }
  }
  const ctx = vm.createContext({window, document, WEBTRACK:origin, CHARGE_ACCOUNT_OUTAGE:!opts.off,
    cleanLabel:s=>s.replace(/\s+/g, ' ').trim(), MutationObserver});
  vm.runInContext(functions,ctx);
  ctx.showChargeAccountOutage();
  ctx.watchChargePaymentEntries();
  ctx.showChargeAccountOutage();
  return {banners, notices, add(marker) { markers.add(marker); pending?.(); }};
}

test('charge payment form gets one notice and a clean account link, even with repeat header runs', () => {
  for (const url of ['/AccountPayment_r.aspx', '/accountpayment_R.aspx?utm_total=12&wl_payment_flow=preview',
    '/AccountPayment_r.aspx?wl_payment_flow=native', '/AccountPayment_r.aspx?utm_action=ReloadBalance']) {
    const {banners, notices} = fixture(url);
    assert.equal(banners.length,1);
    assert.equal(banners[0].role,'status');
    assert.match(banners[0].innerHTML,/charge account payments are temporarily unavailable/i);
    assert.match(banners[0].innerHTML,/processor is experiencing an outage/);
    assert.equal(notices.length,1);
    assert.match(notices[0].innerHTML,/Please check back soon/);
    assert.match(notices[0].innerHTML,/href="\/AccountInfo_R\.aspx"/);
    assert.doesNotMatch(notices[0].innerHTML,/utm_|wl_payment_flow/);
  }
  assert.equal(fixture(undefined,{markers:['#ctl00_PageBody_RemittanceAdviceTextBox']}).notices.length,1);
});

test('cash, successful payments, unrecognized forms, embedded pages and the off switch leave controls alone',()=>{
  for (const opts of [{title:'Load  Cash Account Balance'}, {markers:[]}, {noForm:true}, {off:true}, {frame:true},
    ...['table.paymentDataTable','body.wl-payment-success','body.wl-payment-cash','#ctl00_PageBody_btnLoadCashAccountBalance']
      .map(m=>({markers:[m,'#ctl00_PageBody_accountsTransactionsPanel']}))]) {
    const page = fixture('/AccountPayment_r.aspx?utm_action=MakePayment', opts);
    assert.equal(page.banners.length+page.notices.length,0);
  }
});

test('cart, retail checkout, payment links, saved methods, sign-in redirects and unrelated paths are untouched',()=>{
  for(const path of ['/Payment.aspx','/ShoppingCart.aspx','/Checkout.aspx','/CustomerTokens.aspx','/Products.aspx',
    '/SignIn.aspx?Redirect=AccountPayment_r.aspx','/AccountPayment_r.aspx.old','https://example.org/AccountPayment_r.aspx']) {
    const page = fixture(path);
    assert.equal(page.banners.length+page.notices.length,0,path);
  }
});

test('only charge entry pages with payment signals warn in the header and keep their content',()=>{
  for (const [path,marker] of [['/AccountInfo_R.aspx','#GetInterimStatementLink'],['/Statements_R.aspx','[data-act="pay"]'],
    ['/Invoices_r.aspx','[data-status="open"]'],['/Invoices_r.aspx','[data-status="partial"]']]) {
    const page = fixture(path,{markers:[marker]});
    assert.equal(page.banners.length,1);
    assert.equal(page.notices.length,0);
    assert.equal(fixture(path,{markers:[]}).banners.length,0);
    assert.equal(fixture(path,{markers:[marker,'#ctl00_PageBody_btnLoadCashAccountBalance']}).banners.length,0);
    assert.equal(fixture(path,{markers:[marker],off:true}).banners.length,0);
  }
});

test('late invoice badges and statement actions still trigger a single banner',()=>{
  for (const [path,marker] of [['/Invoices_r.aspx','[data-status="open"]'],['/Statements_R.aspx','[data-act="pay"]']]) {
    const page = fixture(path,{markers:['#ctl00_PageBody_InvoicesGrid, #ctl00_PageBody_StatementsDataGrid']});
    assert.equal(page.banners.length,0);
    page.add(marker);
    page.add(marker);
    assert.equal(page.banners.length,1);
    assert.equal(page.notices.length,0);
  }
});
