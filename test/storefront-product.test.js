"use strict";
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const route=require('../api/storefront-product');
function response(){return {headers:{},setHeader(k,v){this.headers[k]=v;},end(body){this.body=body;}};}
test('normal product template embed loads no script; private route binds a valid product and a nonce-scoped script',()=>{
 const normal=response();route({method:'GET',query:{}},normal);assert.equal(normal.statusCode,200);assert.ok(!normal.body.includes('<script'));assert.ok(!normal.body.includes('fetch('));
 const res=response();route({method:'GET',query:{product:'1584',surface:'product',token:'abcdefghijklmnop'}},res);assert.equal(res.statusCode,200);assert.match(res.headers['Cache-Control'],/no-store/);assert.match(res.headers['Content-Security-Policy'],/frame-ancestors https:\/\/www.woodsonlumber.com/);new vm.Script(res.body.match(/<script nonce="[^"]+">([\s\S]*?)<\/script>/)[1]);
 for(const product of ['../../other','0','1584<script>']){const invalid=response();route({method:'GET',query:{product,surface:'product',token:'abcdefghijklmnop'}},invalid);assert.equal(invalid.statusCode,400);}
});
test('Wix pilot requires opt-in plus matching CMS/native PID and only changes test-link controls',()=>{
 const code=fs.readFileSync(require.resolve('../wix/storefront-product-pilot.js'),'utf8');
 function run(flag,pid='1584',nativePid=pid){let ready,index,handler;const elements=new Map();function el(){return {collapsed:false,src:'',collapse(){this.collapsed=true;},expand(){this.collapsed=false;},onMessage(fn){handler=fn;},onReady(fn){ready=fn;},onCurrentIndexChanged(fn){index=fn;},getCurrentItem(){return {productId:pid,webTrackUrl:'https://webtrack.woodsonlumber.com/ProductDetail.aspx?pid='+nativePid};}};}
 const w=id=>{if(!elements.has(id))elements.set(id,el());return elements.get(id);};w.onReady=fn=>fn();vm.runInNewContext(code,{$w:w,wixLocation:{query:{wlStorefrontPilot:flag}},URL,Date,Math,encodeURIComponent});ready();return {elements,w,handler,index};}
 for(const f of [run(undefined),run('1','1584','9999')]){assert.equal(f.w('#html1').collapsed,true);assert.equal(f.w('#html1').src,'');}
 const f=run('1'),url=new URL(f.w('#html1').src);assert.equal(url.searchParams.get('product'),'1584');assert.equal(f.w('#html1').collapsed,false);
 assert.equal(f.w('#button2').collapsed,true);assert.equal(f.w('#text1').collapsed,true);
});
