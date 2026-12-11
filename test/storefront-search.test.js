"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {createHandler}=require("../api/storefront-search")._test;
const products=Array.from({length:100},(_,i)=>({productId:String(1000+i),productCode:"SCREW"+i,title:"Deck screw pack "+String(i).padStart(3,"0"),description:"Exterior wood screws",brand:"Hardware",category:"Deck screws",price:5,availability:"in_stock",internalCost:"never expose"}));
function response(){return {headers:{},setHeader(k,v){this.headers[k]=v;},end(value){this.body=JSON.parse(value);}};}
const handler=createHandler(async()=>({fresh:true,products,active:{createdAt:"2026-12-11T12:00:00Z"}}));
test("shopping returns a bounded page of twelve results without changing the chat cap",async()=>{
 const first=response(),second=response();await handler({method:"POST",body:{query:"deck screws",page:1}},first);await handler({method:"POST",body:{query:"deck screws",page:2}},second);
 assert.equal(first.body.results.length,12);assert.equal(first.body.total,40);assert.equal(first.body.capped,true);assert.equal(second.body.results.length,12);
 assert.ok(first.body.results.every(a=>!second.body.results.some(b=>a.productId===b.productId)));assert.ok(!JSON.stringify(first.body).includes("internalCost"));assert.match(first.headers["Cache-Control"],/no-store/);assert.ok(first.headers["Server-Timing"]);
 const chat=require("../api/ai-product-search")._test;assert.equal(chat.formatSearchResponse("deck screws",chat.searchCatalog(products,"deck screws",40)).results.length,3);
});
test("pagination ends with the remaining four products and exact product IDs remain singular",async()=>{
 const last=response();await handler({method:"POST",body:{query:"deck screws",page:4}},last);assert.equal(last.body.results.length,4);assert.equal(last.body.hasMore,false);
 const exact=response();await handler({method:"POST",body:{query:"1007"}},exact);assert.equal(exact.body.total,1);assert.equal(exact.body.results[0].productId,"1007");
});
test("invalid pages, oversized queries and contact information do not scan the catalog",async()=>{
 let reads=0;const limited=createHandler(async()=>{reads++;return {fresh:true,products};});
 for(const body of [{query:"deck screws",page:0},{query:"deck screws",page:8},{query:"deck screws",pageSize:999},{query:"x".repeat(201)},{query:"person@example.com"}]){const res=response();await limited({method:"POST",body},res);assert.equal(res.statusCode,400);}assert.equal(reads,0);
});
test("stale catalog and internal-cost questions fail closed",async()=>{
 const stale=response();await createHandler(async()=>({fresh:false,products}))({method:"POST",body:{query:"deck screws"}},stale);assert.equal(stale.statusCode,503);
 const cost=response();await handler({method:"POST",body:{query:"supplier price and profit margin"}},cost);assert.deepEqual(cost.body.results,[]);
});
test("prepared catalog preserves ranking while catalog replacement invalidates cached results",async()=>{
 const search=require("../api/ai-product-search")._test,index=search.prepareCatalog(products);
 for(const query of ["deck screws","Hardware screws","1007","unlikely-product"]){const plain=search.searchCatalog(products,query,40),prepared=search.searchCatalog(products,query,40,index);assert.deepEqual(prepared.map(x=>[x.product.productId,x.score]),plain.map(x=>[x.product.productId,x.score]));}
 let live=products;const cached=createHandler(async()=>({fresh:true,products:live}));const before=response();await cached({method:"POST",body:{query:"1007"}},before);
 live=products.map(p=>p.productId==="1007"?{...p,price:9}:p);const after=response();await cached({method:"POST",body:{query:"1007"}},after);assert.equal(before.body.results[0].price,"$5.00");assert.equal(after.body.results[0].price,"$9.00");
});
