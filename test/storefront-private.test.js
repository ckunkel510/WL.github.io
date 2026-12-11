"use strict";
const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const access=require('../lib/storefront-private'),feedback=require('../lib/storefront-feedback'),ai=require('../lib/storefront-assist'),index=require('../lib/storefront-index');
test('private AI and feedback require the approved browser key, exact origin, fresh signature and an unused nonce',async()=>{
 const pair=crypto.generateKeyPairSync('ec',{namedCurve:'prime256v1'}),publicKey=pair.publicKey.export({format:'der',type:'spki'}).toString('base64url'),path='/api/storefront-feedback',body={action:'summary'},at=String(Date.now()),nonce=crypto.randomBytes(16).toString('base64url');
 const signature=crypto.sign('sha256',Buffer.from('POST\n'+path+'\n'+at+'\n'+nonce+'\n'+JSON.stringify(body)),{key:pair.privateKey,dsaEncoding:'ieee-p1363'}).toString('base64url');
 const req={body,headers:{origin:'https://wl-upsrates.vercel.app','x-wl-device':publicKey,'x-wl-time':at,'x-wl-nonce':nonce,'x-wl-signature':signature}};
 await assert.rejects(access.authenticate({...req,headers:{...req.headers,origin:'https://evil.example'}},path,{publicKey}),/private_access_required/);
 await assert.rejects(access.authenticate({...req,body:{action:'other'}},path,{publicKey}),/private_access_required/);
 assert.equal((await access.authenticate(req,path,{publicKey})).body.action,'summary');await assert.rejects(access.authenticate(req,path,{publicKey}),/request_replayed/);
 await assert.rejects(access.authenticate(req,path,{publicKey:'different'}),/private_access_required/);
});
test('feedback joins arbitrary catalog searches to clicks, confirmed quantities and helpfulness without account or price fields',async()=>{
 const searchId='1'.repeat(32);await feedback.event({consent:true,name:'search',eventId:'2'.repeat(32),searchId,query:'replacement garden hose washer',total:4,items:['123'],internalCost:9,account:'private',price:2});
 const click={consent:true,name:'result_click',eventId:'3'.repeat(32),searchId,productId:'123'};await feedback.event(click);await feedback.event(click);
 await feedback.event({consent:true,name:'add_confirmed',eventId:'4'.repeat(32),searchId,productId:'123',quantity:2});await feedback.event({consent:true,name:'feedback',eventId:'5'.repeat(32),searchId,helpful:true});
 const summary=await feedback.summary();assert.equal(summary.searches,1);assert.equal(summary.withClicks,1);assert.equal(summary.withAdds,1);assert.equal(summary.recent[0].clicks,1);assert.equal(summary.recent[0].adds,2);assert.ok(!JSON.stringify(summary).includes('private'));assert.ok(!JSON.stringify(summary).includes('price'));assert.equal((await feedback.hints('replacement garden hose washer'))[0].productId,'123');
 assert.throws(()=>feedback.clean({...click,consent:false}),/invalid_feedback/);assert.throws(()=>feedback.clean({consent:true,name:'search',eventId:'6'.repeat(32),searchId,query:'person@example.com'}),/invalid_feedback/);
});
test('AI interprets a catalog-wide request, returns only real IDs and never relaxes explicit formulation constraints',async()=>{
 const records=[{productId:'6061',title:'Valspar Barn & Fence Paint Red Oil',category:'Paint > Barn & Fence Paint'},{productId:'7',title:'Exterior Latex Paint',category:'Paint'},{productId:'8',title:'Garden hose rubber washers',category:'Lawn > Watering',description:'Replacement hose gaskets prevent leaking at faucet connections'}],ready=index.materialize(index.compile(records),{id:'test-ai',count:3});let calls=0;
 const fetcher=async(url,options)=>{calls++;assert.equal(url,'https://ai-gateway.vercel.sh/v1/chat/completions');assert.ok(!options.body.includes('unitPrice'));return {ok:true,json:async()=>({choices:[{message:{content:JSON.stringify(JSON.parse(options.body).messages[0].content.startsWith('Select the real')?{ids:['6061'],question:''}:{queries:['exterior paint'],question:''})}}]})};};
 const result=await ai.assist(ready,'exterior oil based paint','test-only-token','model/test',fetcher);assert.deepEqual(result.results.map(p=>p.productId),['6061']);assert.ok(result.results.every(p=>!p.price));assert.equal(calls,2);
 const cached=await ai.assist(ready,'exterior oil based paint','test-only-token','model/test',fetcher);assert.equal(cached.cached,true);assert.equal(calls,2);
 await feedback.event({consent:true,name:'search',eventId:'a'.repeat(32),searchId:'b'.repeat(32),query:'exterior oil based paint',total:6});await feedback.event({consent:true,name:'feedback',eventId:'c'.repeat(32),searchId:'b'.repeat(32),helpful:false});const revised=await ai.assist(ready,'exterior oil based paint','test-only-token','model/test',fetcher);assert.equal(calls,4);assert.equal(revised.cached,false);
 assert.throws(()=>ai.parse({queries:['x'],question:'x'.repeat(181)}),/invalid_ai_response/);assert.equal(ai.constrained({title:'2 X 4 - 08 Cedar'},'2x4x12 cedar'),false);
});
test('browser private keys can remain non-extractable while public setup keys are exportable',async()=>{
 const keys=await crypto.webcrypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},false,['sign','verify']);assert.equal(keys.privateKey.extractable,false);assert.ok((await crypto.webcrypto.subtle.exportKey('spki',keys.publicKey)).byteLength>0);
});

test('AI authorization failures expose only a safe diagnostic type, never provider messages',async()=>{
 const ready=index.materialize(index.compile([{productId:'91',title:'Garden hose washer'}]),{id:'test-ai-errors',count:1});
 const fetcher=async()=>({ok:false,status:403,json:async()=>({error:{type:'customer_verification_required',message:'private provider diagnostic must not leave the service'}})});
 await assert.rejects(ai.assist(ready,'replace hose washer','test-only-token','model/error-test',fetcher),error=>error.message==='ai_not_connected'&&error.detail==='403:customer_verification_required'&&!JSON.stringify(error).includes('private provider'));
});

test('AI checks intended use against real candidates and rejects invented product IDs',async()=>{
 const records=[{productId:'901',title:'Door Stop Moulding',category:'Building Materials > Wood Moulding',description:'Trim for the door frame'},{productId:'902',title:'Rubber Wall Door Stop Bumper',category:'Hardware > Door Stops',description:'Cushions the door to protect the wall'}],ready=index.materialize(index.compile(records),{id:'test-purpose-ai',count:2});let calls=0;
 const fetcher=async(url,options)=>{calls++;const messages=JSON.parse(options.body).messages;let answer;if(messages[0].content.startsWith('Select the real')){const input=JSON.parse(messages[1].content);assert.deepEqual(input.candidates.map(p=>p.id).sort(),['901','902']);assert.ok(input.candidates.every(p=>!('price' in p)));answer={ids:['902'],question:''};}else answer={queries:['door stop'],question:''};return {ok:true,json:async()=>({choices:[{message:{content:JSON.stringify(answer)}}]})};};
 const result=await ai.assist(ready,'stop a door from hitting the wall','test-only-token','model/purpose-test',fetcher);assert.equal(calls,2);assert.equal(result.qualityChecked,true);assert.deepEqual(result.results.map(p=>p.productId),['902']);
 assert.throws(()=>ai.parseSelection({ids:['invented'],question:''},new Map([['902',{}]])),/invalid_ai_response/);
});

test('feedback separates initial zero results from AI recovery and retains timing and search version',async()=>{
 const searchId='d'.repeat(32);await feedback.event({consent:true,name:'search',eventId:'e'.repeat(32),searchId,query:'protect the wall behind my door',total:0});
 await feedback.event({consent:true,name:'ai_assist',eventId:'f'.repeat(32),searchId,total:3,latencyMs:1200,reason:'empty_results',version:'intent-and-selection-2:model/test'});
 const summary=await feedback.summary(),row=summary.recent.find(r=>r.query==='protect the wall behind my door');assert.equal(row.total,0);assert.equal(row.aiResults,3);assert.equal(row.aiLatencyMs,1200);assert.equal(row.aiTrigger,'empty_results');assert.equal(row.aiVersion,'intent-and-selection-2:modeltest');assert.equal(summary.aiRecoveries,1);
});

test('explicit helpful feedback can recover a real product outside fresh keyword candidates',async()=>{
 const query='repair a leaking garden hose connection',searchId='0a'.repeat(16);
 await feedback.event({consent:true,name:'search',eventId:'0b'.repeat(16),searchId,query,total:0});await feedback.event({consent:true,name:'result_click',eventId:'0c'.repeat(16),searchId,productId:'903'});await feedback.event({consent:true,name:'feedback',eventId:'0d'.repeat(16),searchId,helpful:true});
 const ready=index.materialize(index.compile([{productId:'903',title:'Heavy duty sealing rings',category:'Watering',description:'Replacement rings for hose couplings'}]),{id:'remembered-product-test',count:1});
 const fetcher=async(url,options)=>{const messages=JSON.parse(options.body).messages;let answer;if(messages[0].content.startsWith('Select the real')){const input=JSON.parse(messages[1].content);assert.ok(input.candidates.some(p=>p.id==='903'));assert.deepEqual(input.priorHelpfulIds,['903']);answer={ids:['903'],question:''};}else answer={queries:['faucet gaskets'],question:''};return {ok:true,json:async()=>({choices:[{message:{content:JSON.stringify(answer)}}]})};};
 const result=await ai.assist(ready,query,'test-only-token','model/remembered-test',fetcher);assert.equal(result.feedbackInformed,true);assert.deepEqual(result.results.map(p=>p.productId),['903']);
});
