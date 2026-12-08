'use strict';

const {getCatalogProducts}=require('./shipping-approvals-store');
const {normalizeUsStateForPostal}=require('./us-state');
const STATES=new Set('AL AZ AR CA CO CT DE FL GA ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' '));
const money=n=>Math.round(Number(n)*100)/100;

function publicPolicy(record,fresh){
  if(!record)return null;
  const localOnly=record.carrier==='Woodson (local delivery only)';
  return {productId:record.productId,localOnly,freeStandard:!localOnly&&fresh&&record.approval==='Approved',
    minimumMerchandiseCents:!localOnly&&fresh&&record.approval==='Free with $75 minimum'?7500:null};
}

async function getPolicies(cart){
  try{return await getCatalogProducts(cart);}catch{return {active:null,fresh:false,products:[]};}
}

function qualification(cart,lines,policies,shipTo){
  const records=cart.map((_,i)=>publicPolicy(policies?.products?.[i],policies?.fresh===true));
  const localOnly=records.some(p=>p?.localOnly);
  const country=String(shipTo?.country||'US').toUpperCase();
  const state=normalizeUsStateForPostal(shipTo?.state,shipTo?.postalCode);
  const area=['US','USA','UNITED STATES'].includes(country)&&STATES.has(state);
  // Never use a client subtotal or retail alone. Clamp each current native net
  // line to the server's catalog price, including any server merchandise savings.
  const net=cart.map((p,i)=>{
    const native=p.netLineTotalCents,cap=Math.round(Number(lines[i]?.price)*100)*Number(lines[i]?.quantity);
    return Number.isSafeInteger(native)&&native>=0&&Number.isSafeInteger(cap)&&cap>=0?Math.min(native,cap):null;
  });
  const subtotal=net.every(n=>n!==null)?net.reduce((s,n)=>s+n,0):null;
  const approved=records.map(p=>Boolean(area&&p&&!p.localOnly&&(p.freeStandard||p.minimumMerchandiseCents!==null&&subtotal!==null&&subtotal>=p.minimumMerchandiseCents)));
  return {localOnly,approved,subtotal,policyId:policies?.active?.id||''};
}

function apply(result,qualified,regularAmount,processingCharge=0){
  if(!qualified.approved.some(Boolean))return result;
  const ground=result.rates.find(r=>String(r.serviceCode)==='03');
  if(!ground)return result;
  const base=Math.max(0,Number(ground.amount)-Number(processingCharge||0));
  const amount=money(Math.min(base,Math.max(0,Number(regularAmount)))+Number(processingCharge||0));
  if(!Number.isFinite(amount))return result;
  const approval={verified:true,applied:true,policyId:qualified.policyId,standardAmount:amount,
    processingCharge:money(processingCharge||0),expiresAt:new Date(Date.now()+15*60*1000).toISOString()};
  return {...result,ownerApproval:approval,rates:result.rates.map(r=>String(r.serviceCode)==='03'?{...r,amount,ownerApproval:approval}:r)};
}

function approvedRate(rate,now=Date.now()){
  const p=rate?.ownerApproval;
  return String(rate?.serviceCode)==='03'&&p?.verified===true&&p.applied===true&&typeof p.policyId==='string'&&p.policyId.length>=8&&
    Number.isFinite(Number(p.standardAmount))&&Number(p.standardAmount)>=0&&money(rate.amount)===money(p.standardAmount)&&
    Date.parse(p.expiresAt)>now&&Date.parse(p.expiresAt)<=now+15*60*1000+5000;
}

module.exports={STATES,publicPolicy,getPolicies,qualification,apply,approvedRate};
