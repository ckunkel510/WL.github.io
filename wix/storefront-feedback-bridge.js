// WOODSON PRIVATE SHOPPING FEEDBACK — START (20261211)
// Requires the existing HTML component and Wix consent/analytics imports.
function connectWoodsonPrivateFeedback(enabled) {
  if (!enabled) return;
  const frame=$w('#html1');
  const events=new Set(['pilot_search','pilot_result_click','pilot_product_view','pilot_add_confirmed','pilot_search_error','pilot_cart_error','pilot_feedback','pilot_ai_assist']);
  const allowed=new Set(['surface','pilot_mode','item_id','quantity','result_count','response_ms','search_term','helpful','reason']);
  async function policy(){try{const details=await Promise.resolve(consentPolicy.getCurrentConsentPolicy());return details&&details.policy&&details.policy.analytics===true;}catch(_){return false;}}
  async function sendConsent(){frame.postMessage({type:'woodson:pilot:consent',version:1,analytics:await policy()});}
  frame.onMessage(async(event)=>{
    const message=event.data;
    if(!message||message.source!=='woodson_storefront_pilot'||message.schema_version!=='1')return;
    if(message.event_name==='request_consent'){await sendConsent();return;}
    if(!events.has(message.event_name)||!await policy())return;
    const params={};
    for(const [key,value] of Object.entries(message.params||{})){
      if(!allowed.has(key))continue;
      if(typeof value==='string'){if(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b|(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}|https?:\/\//i.test(value))continue;params[key]=value.slice(0,100);}
      else if(typeof value==='number'&&Number.isFinite(value)||typeof value==='boolean')params[key]=value;
    }
    wixWindowFrontend.trackEvent('CustomEvent',{event:message.event_name,eventCategory:'woodson_private_shopping',eventAction:message.event_name,eventLabel:params.item_id||params.search_term||'private_test',eventValue:1,module_version:'20261211-private-4',...params});
  });
  consentPolicy.onConsentPolicyChanged(sendConsent);
  sendConsent();
}
// WOODSON PRIVATE SHOPPING FEEDBACK — END
