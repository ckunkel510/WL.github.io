"use strict";

const {cartonizeCandidates,settingsFromEnv}=require('./cartonizer');
const {shippingEligibilityIssues}=require('./shipping-quote');

function merchantPackagePlans(products,env=process.env){
  if(!Array.isArray(products)||!products.length||products.length>500)throw Error('Merchant package requests require 1–500 products.');
  const seen=new Set(),settings=settingsFromEnv(env);
  return products.map(input=>{
    const productId=String(input?.productId||'').trim();
    if(!/^\d{1,12}$/.test(productId)||seen.has(productId))throw Error('Invalid or duplicate Merchant product ID.');
    seen.add(productId);
    const product={productId,productCode:String(input.productCode||'').slice(0,80),quantity:1};
    for(const key of ['weight','length','width','height'])product[key]=Number(input[key]);
    const issues=shippingEligibilityIssues([{productId,quantity:1}],[product],env);
    if(issues.length)return {productId,eligible:false,reason:issues[0].reason};
    try{
      const candidates=cartonizeCandidates([product],{env});
      // The quote engine rates these same candidate cartons. Use the largest
      // billable single-carton candidate for a conservative Merchant estimate.
      // Multi-parcel and unavailable plans need separate review, not invented
      // one-box dimensions or prices.
      if(!candidates.length||candidates.some(p=>p.packageCount!==1))return {productId,eligible:false,reason:'multi-parcel-review'};
      const ranked=candidates.map(p=>p.packages[0]).sort((a,b)=>{
        const bill=p=>Math.max(p.weight,p.length*p.width*p.height/settings.dimDivisor);
        return bill(b)-bill(a)||Math.max(b.length,b.width,b.height)-Math.max(a.length,a.width,a.height);
      });
      const p=ranked[0];
      return {productId,eligible:true,weight:p.weight,length:p.length,width:p.width,height:p.height};
    }catch{return {productId,eligible:false,reason:'package-data-review'};}
  });
}

module.exports={merchantPackagePlans};
