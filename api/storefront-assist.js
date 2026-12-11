"use strict";
const access=require('../lib/storefront-private'),catalog=require('../lib/storefront-index'),ai=require('../lib/storefront-assist');
const {SENSITIVE_REQUEST}=require('./ai-product-search')._test;
module.exports=async function(req,res){
 access.headers(res);const send=(s,d)=>{res.statusCode=s;return res.end(JSON.stringify(d));};if(req.method!=='POST')return send(405,{ok:false});
 try{const {body}=await access.authenticate(req,'/api/storefront-assist'),query=access.query(body.query);if(!query||SENSITIVE_REQUEST.test(query))return send(400,{ok:false,error:'use_product_request'});
  const prepared=await catalog.active();if(!prepared)return send(503,{ok:false,error:'catalog_refreshing'});
  const token=process.env.AI_GATEWAY_API_KEY||req.headers['x-vercel-oidc-token']||process.env.VERCEL_OIDC_TOKEN,model=process.env.STOREFRONT_AI_MODEL;
  return send(200,await ai.assist(prepared,query,token,model));
 }catch(error){const allowed=['setup_required','private_access_required','request_replayed','ai_not_connected','ai_credit_required','ai_busy','pilot_daily_limit','invalid_ai_response','ai_provider_request_invalid','ai_model_unavailable','ai_timeout'];const code=allowed.includes(error.message)?error.message:['AbortError','TimeoutError'].includes(error.name)?'ai_timeout':'ai_unavailable';return send(['setup_required','private_access_required','request_replayed'].includes(code)?403:503,{ok:false,error:code,...(error.detail?{detail:error.detail}:{})});}
};
