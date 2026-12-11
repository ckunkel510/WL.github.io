"use strict";
const {createPublicKey,createHash,verify,timingSafeEqual}=require('node:crypto');
const facts=require('./search-content-catalog');
const memory={nonces:new Set(),daily:new Map()};
const ORIGIN='https://wl-upsrates.vercel.app';
function publicKey(value){try{const key=createPublicKey({key:Buffer.from(String(value),'base64url'),format:'der',type:'spki'});return key.asymmetricKeyType==='ec'&&key.asymmetricKeyDetails?.namedCurve==='prime256v1'?key:null;}catch{return null;}}
async function authenticate(req,path,options={}){
 const expected=options.publicKey??process.env.STOREFRONT_PILOT_PUBLIC_KEY;
 if(!expected)throw Error('setup_required');
 const headers=req.headers||{},candidate=String(headers['x-wl-device']||''),origin=String(headers.origin||'');
 if(origin!==ORIGIN)throw Error('private_access_required');
 const a=Buffer.from(candidate),b=Buffer.from(expected);if(a.length!==b.length||!timingSafeEqual(a,b))throw Error('private_access_required');
 const key=publicKey(candidate),at=String(headers['x-wl-time']||''),nonce=String(headers['x-wl-nonce']||''),signature=String(headers['x-wl-signature']||'');
 if(!key||!/^\d{13}$/.test(at)||Math.abs(Date.now()-Number(at))>120000||!/^[A-Za-z0-9_-]{22}$/.test(nonce)||!/^[A-Za-z0-9_-]{86}$/.test(signature))throw Error('private_access_required');
 const body=typeof req.body==='string'?req.body:JSON.stringify(req.body),message='POST\n'+path+'\n'+at+'\n'+nonce+'\n'+body;
 if(Buffer.byteLength(body)>18000||!verify('sha256',Buffer.from(message),{key,dsaEncoding:'ieee-p1363'},Buffer.from(signature,'base64url')))throw Error('private_access_required');
 const device=createHash('sha256').update(candidate).digest('hex').slice(0,24),id='wl:pilot:nonce:'+device+':'+nonce,r=options.redis===undefined?facts.redis():options.redis;
 if(r){if(!await r.set(id,1,{nx:true,ex:180}))throw Error('request_replayed');}
 else{if(process.env.VERCEL_ENV==='production')throw Error('private_service_unavailable');if(memory.nonces.has(id))throw Error('request_replayed');memory.nonces.add(id);if(memory.nonces.size>1000)memory.nonces.clear();}
 return {device,body:typeof req.body==='string'?JSON.parse(body):req.body};
}
function query(value){
 if(typeof value!=='string')return null;const s=String(value||'').replace(/\s+/g,' ').trim();if(!s||s.length>200)return null;
 if(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b|(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}|\b\d{3}-\d{2}-\d{4}\b|https?:\/\/|\b(?:password|ssn|credit card|my account|email address|account number)\b|\b\d{2,6}\s+\w+\s+(?:street|avenue|drive|lane)\b/i.test(s))return null;
 return s;
}
async function reserveAi(){
 const day=new Date().toISOString().slice(0,10),key='wl:pilot:ai-calls:'+day,r=facts.redis();let count;
 if(r){count=await r.incr(key);if(count===1)await r.expire(key,2*86400);}else{if(process.env.VERCEL_ENV==='production')throw Error('private_service_unavailable');count=(memory.daily.get(day)||0)+1;memory.daily.set(day,count);}
 if(count>50)throw Error('pilot_daily_limit');
}
function headers(res){res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','private, no-store');res.setHeader('X-Robots-Tag','noindex, nofollow');}
module.exports={authenticate,publicKey,query,reserveAi,headers};
