"use strict";
const access=require('../lib/storefront-private'),feedback=require('../lib/storefront-feedback');
module.exports=async function(req,res){
 access.headers(res);const send=(s,d)=>{res.statusCode=s;return res.end(JSON.stringify(d));};if(req.method!=='POST')return send(405,{ok:false});
 try{const {body}=await access.authenticate(req,'/api/storefront-feedback');if(body.action==='status')return send(200,{ok:true,aiConfigured:!!process.env.STOREFRONT_AI_MODEL&&!!(process.env.AI_GATEWAY_API_KEY||req.headers['x-vercel-oidc-token']||process.env.VERCEL_OIDC_TOKEN)});if(body.action==='summary')return send(200,{ok:true,...await feedback.summary()});await feedback.event(body);return send(200,{ok:true});}
 catch(error){const code=['setup_required','private_access_required','request_replayed','invalid_feedback'].includes(error.message)?error.message:'private_service_unavailable';return send(code==='invalid_feedback'?400:code==='private_service_unavailable'?503:403,{ok:false,error:code});}
};
