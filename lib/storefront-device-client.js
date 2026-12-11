"use strict";
// Browser-held non-extractable key. Only the public key is used for pilot setup.
module.exports=function privateDevice(){
 var cached=null,opening=null;
 function base64(bytes){return btoa(Array.from(new Uint8Array(bytes)).map(function(b){return String.fromCharCode(b);}).join('')).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}
 async function keys(){
  if(cached)return cached;if(opening)return opening;
  opening=(async function(){
   var db=null,pair=null;
   try{db=await new Promise(function(resolve,reject){var r=indexedDB.open('woodson-private-shopping',1);r.onupgradeneeded=function(){r.result.createObjectStore('device');};r.onsuccess=function(){resolve(r.result);};r.onerror=function(){reject(r.error);};});pair=await new Promise(function(resolve,reject){var r=db.transaction('device').objectStore('device').get('key');r.onsuccess=function(){resolve(r.result);};r.onerror=function(){reject(r.error);};});}catch(_){}
   if(!pair){pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},false,['sign','verify']);if(db)try{await new Promise(function(resolve,reject){var t=db.transaction('device','readwrite');t.objectStore('device').put(pair,'key');t.oncomplete=resolve;t.onerror=function(){reject(t.error);};});}catch(_){}}
   var publicKey=base64(await crypto.subtle.exportKey('spki',pair.publicKey));cached={pair:pair,publicKey:publicKey,persistent:!!db};if(db)db.close();return cached;
  })();try{return await opening;}finally{opening=null;}
 }
 async function request(path,payload){
  var k=await keys(),body=JSON.stringify(payload),at=String(Date.now()),nonce=base64(crypto.getRandomValues(new Uint8Array(16))),message='POST\n'+path+'\n'+at+'\n'+nonce+'\n'+body;
  var signature=base64(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},k.pair.privateKey,new TextEncoder().encode(message)));
  var response=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json','X-WL-Device':k.publicKey,'X-WL-Time':at,'X-WL-Nonce':nonce,'X-WL-Signature':signature},body:body,signal:AbortSignal.timeout(path==='/api/storefront-assist'?30000:15000)}),data=await response.json();
  if(!response.ok){var error=Error(data.error||'private_service_unavailable');error.code=data.error;error.detail=String(data.detail||'').slice(0,180);throw error;}return data;
 }
 return {publicKey:async function(){return (await keys()).publicKey;},request:request};
};
