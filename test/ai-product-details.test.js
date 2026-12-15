"use strict";
process.env.NODE_ENV = "test";
const test = require("node:test");
const assert = require("node:assert/strict");
const handler = require("../api/ai-product-search");
const catalog = require("../api/ai-product-catalog");
const content = require("../api/product-content");
const { publishedDetails, enrichProduct } = require("../lib/ai-product-details");
const product = { productId: "3890", productCode: "1441328", title: "Omaha Grill Brush, 18 inch Hardwood Handle", price: 7.69, productUrl: "https://webtrack.woodsonlumber.com/ProductDetail.aspx?pid=3890" };

test("an exact SKU plus a specification question reaches the published product details", async () => {
  catalog.resetMemoryAiCatalog();
  content._test.resetProductContentCache();
  await catalog.beginAiCatalogSnapshot({ id: "details-test-20261214", expectedProducts: 1 });
  await catalog.writeAiCatalogChunk({ id: "details-test-20261214", products: [product] });
  await catalog.activateAiCatalogSnapshot("details-test-20261214");
  const originalFetch = global.fetch;
  let calls = 0;
  global.fetch = async url => {
    calls++;
    assert.equal(new URL(url).searchParams.get("tq"), "select A, B, C, D, E, F where A = 3890");
    return { ok: true, text: async () => "Productid,Description,Specifications,Features,Resources,Resource Link\n3890,Curved wooden handle with stainless steel bristles,Bristle Material:Stainless Steel,Stainless steel bristles,,\n3890,,Handle Material:Wood,,," };
  };
  try {
    const response = { headers: {}, setHeader(key, value) { this.headers[key] = value; }, end(value) { this.body = JSON.parse(value); } };
    await handler({ method: "POST", headers: {}, body: { query: "1441328 bristle and handle material" } }, response);
    assert.equal(response.statusCode, 200);
    assert.equal(response.body.results.length, 1);
    assert.equal(response.body.results[0].productId, "3890");
    assert.equal(response.body.results[0].detailsStatus, "available");
    assert.equal(response.body.results[0].price, undefined);
    assert.equal(response.body.results[0].priceBasis, "website_session_required");
    assert.match(response.body.answer, /Bristle Material: Stainless Steel/);
    assert.match(response.body.answer, /Handle Material: Wood/);
    assert.equal(calls, 1);
    await content.getPublishedProductContent("3890");
    assert.equal(calls, 1, "chat and product pages share the published-content cache");
  } finally { global.fetch = originalFetch; catalog.resetMemoryAiCatalog(); content._test.resetProductContentCache(); }
});

test("product questions do not reinterpret quantities or two different SKUs as one product", () => {
  const rows = [product, { productId: "5", productCode: "1234567" }, { productId: "3893", productCode: "7654321" }];
  assert.equal(handler._test.informationalIdentifier(rows, "5 grill brushes"), "");
  assert.equal(handler._test.informationalIdentifier(rows, "compare 1441328 and 7654321"), "");
  assert.equal(handler._test.informationalIdentifier(rows, "not product 1441328, a Weber brush"), "");
  assert.equal(handler._test.informationalIdentifier(rows, "what material is product id 3890"), "3890");
});

test("published enrichment is product-bound and drops unknown or internal fields", () => {
  const raw = { productId: "3890", description: "Public description", cost: 2, vendorTerms: "private", features: ["Stainless steel bristles", "Supplier price: private"], specifications: [{ name: "Bristle Material", value: "Stainless Steel" }, { name: "Average cost", value: "$2" }], merchant: { private: "never" } };
  assert.equal(publishedDetails(raw, "3893"), null);
  const result = publishedDetails(raw, "3890");
  assert.deepEqual(result.specifications, [{ name: "Bristle Material", value: "Stainless Steel" }]);
  assert.deepEqual(result.features, ["Stainless steel bristles"]);
  assert.doesNotMatch(JSON.stringify(result), /private|vendorTerms|merchant|Average cost/);
});

test("failed or missing supplementary content preserves verified identity without inventing specifications", async () => {
  const failed = await enrichProduct(product, async () => { throw Error("timeout"); });
  assert.equal(failed.productCode, "1441328");
  assert.equal(failed.price, 7.69);
  assert.equal(failed.detailsStatus, "temporarily_unavailable");
  assert.equal(failed.specifications, undefined);
  const absent = await enrichProduct(product, async () => null);
  assert.equal(absent.detailsStatus, "not_published");
  assert.equal(absent.productUrl, product.productUrl);
});

test("an ordinary catalog miss offers clarification without claiming a transfer occurred", () => {
  const response = handler._test.formatSearchResponse("unlisted product", []);
  assert.equal(response.hasResults, false);
  assert.doesNotMatch(response.answer, /connect you|transferr|\[option\]/i);
  assert.match(response.answer, /source or quote/i);
});


test('catalog storage, published details and final response all filter internal economics embedded in text',()=>{
 for(const secret of ['Co&#115;t: $123.45','Co\u200bst: $123.45','Cost: $123.45','COGS $123.45','Vendor $123.45','Dealer price $123.45','Supplier price $123.45','Margin 40%','Mark-up 40%','Wholesale pricing $123.45']){
  const raw={...product,description:secret,cost:123.45,detailsStatus:'available',features:[secret,'Water resistant'],specifications:[{name:'Cost',value:'$123.45'},{name:'Material',value:'Steel'},{name:'Notes',value:secret}]};
  assert.equal(catalog.normalizeAiProduct(raw).description,'');const details=publishedDetails(raw,'3890');assert.deepEqual(details.specifications,[{name:'Material',value:'Steel'}]);
  const output=handler._test.publicProduct(raw,1);assert.doesNotMatch(JSON.stringify(output),/123\.45|40%/);assert.deepEqual(output.features,['Water resistant']);assert.equal(output.priceBasis,'public_catalog');assert.equal(output.customerPriceVerified,false);assert.equal(output.price,'$7.69');
 }
 assert.equal(catalog.normalizeAiProduct({...product,description:'Stainless steel with a hardwood handle'}).description,'Stainless steel with a hardwood handle');
});


test('chat search and every product action omit numeric catalog prices while storefront serialization stays intact',()=>{
 const rows=[{...product,salePrice:6.49},{...product,productId:'3893',productCode:'7654321',title:'Another Grill Brush',price:15.79}];
 const ranked=handler._test.searchCatalog(rows,'grill brush');
 const responses=[handler._test.formatSearchResponse('grill brush',ranked),handler._test.formatProductActionResponse('grill brush',ranked,'add_to_cart')];
 for(const action of ['view_product','add_to_cart'])responses.push(handler._test.formatProductActionResponse('1441328',handler._test.searchCatalog(rows,'1441328'),action));
 for(const reply of responses){
  assert.ok(reply.results.length);
  for(const p of reply.results){assert.equal(p.price,undefined);assert.equal(p.salePrice,undefined);assert.equal(p.priceBasis,'website_session_required');assert.equal(p.customerPriceVerified,false);}
  assert.doesNotMatch(JSON.stringify(reply),/7\.69|6\.49|15\.79/);
  assert.doesNotMatch(reply.answer,/View product image|sending this item|Prices shown/);
 }
 const storefront=handler._test.publicProduct(rows[0],1);assert.equal(storefront.price,'$7.69');assert.equal(storefront.salePrice,'$6.49');
});
