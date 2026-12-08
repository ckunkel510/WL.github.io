'use strict';
const {getPolicies,publicPolicy}=require('./approved-shipping');
module.exports=async(req,res)=>{
  res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store');
  const origin=req.headers?.origin;
  if(origin==='https://webtrack.woodsonlumber.com'){res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin');}
  if(req.method!=='GET'){res.statusCode=405;return res.end(JSON.stringify({error:'GET required'}));}
  const id=String(req.query?.productId||new URL(req.url,'https://woodson.local').searchParams.get('productId')||'');
  if(!/^\d{1,12}$/.test(id)){res.statusCode=400;return res.end(JSON.stringify({error:'Invalid product'}));}
  const data=await getPolicies([{productId:id}]);
  res.statusCode=200;res.end(JSON.stringify({fresh:data.fresh===true,policy:publicPolicy(data.products[0],data.fresh===true)}));
};
