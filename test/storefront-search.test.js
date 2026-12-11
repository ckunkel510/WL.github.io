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
test("a Wix CMS product ID resolves its exact product even when another item's MPN is identical",async()=>{
 const items=[{productId:'1584',productCode:'0356683',title:'Kwikset Juno door knob',price:33.69},{productId:'164527',productCode:'1584H',mpn:'1584',title:'Metric Hex Nut Fine',price:1.39}];
 const h=createHandler(async()=>({fresh:true,products:items}));const result=response();await h({method:'POST',body:{productId:'1584'}},result);assert.equal(result.body.results.length,1);assert.equal(result.body.results[0].productId,'1584');
 const bad=response();await h({method:'POST',body:{productId:'1584',query:'hex nut'}},bad);assert.equal(bad.statusCode,400);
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
 const search=require("../api/ai-product-search")._test,index=search.prepareCatalog(products),lazy=search.prepareCatalog(products,{lazy:true});
 for(const query of ["deck screws","Hardware screws","1007","unlikely-product"]){const plain=search.searchCatalog(products,query,40);for(const prepared of [index,lazy])assert.deepEqual(search.searchCatalog(products,query,40,prepared).map(x=>[x.product.productId,x.score]),plain.map(x=>[x.product.productId,x.score]));}
 let live=products;const cached=createHandler(async()=>({fresh:true,products:live}));const before=response();await cached({method:"POST",body:{query:"1007"}},before);
 live=products.map(p=>p.productId==="1007"?{...p,price:9}:p);const after=response();await cached({method:"POST",body:{query:"1007"}},after);assert.equal(before.body.results[0].price,"$5.00");assert.equal(after.body.results[0].price,"$9.00");
});
test('concurrent first searches share completed index state and each returns its own results',async()=>{
 const h=createHandler(async()=>({fresh:true,products})),a=response(),b=response();await Promise.all([h({method:'POST',body:{query:'deck screws'}},a),h({method:'POST',body:{query:'1007'}},b)]);
 assert.equal(a.body.success,true);assert.equal(a.body.results.length,12);assert.equal(b.body.success,true);assert.equal(b.body.results[0].productId,'1007');
});
test("nominal lumber searches include real families, exclude accessories, and respect material and length",async()=>{
 const real=[['6698','2 X 4 - 08 #2 Yellow Pine (Stud GR)','Yellow Pine'],['6708','2 X 4 - 10 #2 Yellow Pine','Yellow Pine'],['6703','2 X 4 - 08 Cedar','Cedar'],['6713','2 X 4 - 10 Cedar','Cedar'],['6716','2 X 4 - 116-5/8" Spf/DF/HF Stud','Studs > SPF/Doug Fir Studs'],['6728','2 X 4 - 140-5/8" Stud','Studs > SPF/Doug Fir Studs'],['6729','2 X 4 - 12 #2 Treated','Treated'],['6700','2 X 4 - 08 #2 Treated','Treated'],['6500','2" x 4" x 8\' Spruce','Spruce'],['6501','2 X 6 - 08 Cedar','Cedar']].map(([productId,title,category])=>({productId,title,category:'Lumber > '+category,price:5,availability:'in_stock'}));
 real.push({productId:'1234',title:'Simpson 2x4 joist hanger',category:'Hardware',price:5});
 const h=createHandler(async()=>({fresh:true,products:real}));
 async function search(query){const r=response();await h({method:'POST',body:{query}},r);return r.body.results;}
 const broad=await search('2x4');assert.equal(broad.length,9);assert.ok(broad.slice(0,6).some(p=>/Cedar/.test(p.title)));assert.ok(broad.slice(0,6).some(p=>/Yellow Pine/.test(p.title)));assert.ok(broad.slice(0,6).some(p=>/Treated/.test(p.title)));assert.ok(!broad.some(p=>p.productId==='1234'||p.productId==='6501'));
 for(const query of ['2x4 cedar','two by four cedar','2" x 4" cedar'])assert.deepEqual((await search(query)).map(p=>p.productId),['6703','6713']);
 assert.deepEqual((await search('2x4x8 cedar')).map(p=>p.productId),['6703']);assert.ok((await search('2x4 treated')).every(p=>/Treated/.test(p.title)));assert.ok((await search('2x4 spruce')).every(p=>/Spruce|Spf|Stud/.test(p.title)));
 assert.deepEqual(await search('2x4x16 cedar'),[]);assert.equal((await search('2x4 joist hanger'))[0].productId,'1234');
});
test("sheetrock, gypsum, drywall and plasterboard share boards without mixing tape, compound or other thicknesses",async()=>{
 const rows=[['3386','1/2" 4X8 Gypsum Board','Gypsum > 1/2 Ultralight'],['3148','1/2" 4X12 Gypsum Board','Gypsum > 1/2 Ultralight'],['3459','1/2" 4X8 Mold-Tough Sheetrock','Gypsum > Mold Tough'],['4007','1/4" 4X8 Gypsum Board','Gypsum > Other Gypsum'],['25719','Sheetrock Joint Tape','Paint > Drywall Tapes'],['4321','Ready Mix Joint Compound','Gypsum > Joint Compounds']].map(([productId,title,category])=>({productId,title,category,price:4}));
 rows.push(...[['3651','Grip-Rite Cupped Head Drywall Nails, 1-3/8 (1#)'],['14333','**Cutter Circle Drywall 8-1/2in'],['6584','**Marshalltown Drywall Rasp W/Rails'],['6585','Drywall Carry Handle']].map(([productId,title])=>({productId,title,category:'Hardware > Drywall Accessories',price:4})));
 const h=createHandler(async()=>({fresh:true,products:rows}));async function search(query){const r=response();await h({method:'POST',body:{query}},r);return r.body.results;}
 for(const term of ['sheetrock','gypsum','drywall','plasterboard'])assert.deepEqual((await search(term)).map(p=>p.productId).sort(),['3148','3386','3459','4007']);
 assert.deepEqual((await search('1/2 sheetrock 4x8')).map(p=>p.productId).sort(),['3386','3459']);assert.deepEqual((await search('1/4 drywall')).map(p=>p.productId),['4007']);assert.deepEqual((await search('sheetrock mud')).map(p=>p.productId),['4321']);assert.equal((await search('sheetrock tape'))[0].productId,'25719');
});
