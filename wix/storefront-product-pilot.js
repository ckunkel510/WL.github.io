
// WOODSON PRIVATE PRODUCT PILOT — START (20261211)
// The query flag selects the test UI; native WebTrack still verifies ckunkel2.
$w.onReady(function () {
  const frame=$w('#html1'),dataset=$w('#dynamicDataset');
  const publicControls=['#text1','#text360','#text359','#button2'];
  let activePid='';
  frame.collapse();frame.scrolling='auto';
  function publicView(){publicControls.forEach((id)=>$w(id).expand());}
  function loadProductPilot(){
    activePid='';frame.collapse();publicView();
    if(wixLocation.query.wlStorefrontPilot!=='1')return;
    const item=dataset.getCurrentItem(),pid=String(item&&item.productId||'');
    if(!/^[1-9]\d{0,19}$/.test(pid))return;
    let nativeUrl;try{nativeUrl=new URL(String(item.webTrackUrl||item.webtrackUrl||''));}catch(_){return;}
    if(nativeUrl.origin!=='https://webtrack.woodsonlumber.com'||nativeUrl.pathname.toLowerCase()!=='/productdetail.aspx'||nativeUrl.searchParams.get('pid')!==pid)return;
    activePid=pid;
    const search=String(wixLocation.query.wlSearchId||'');
    frame.src='https://wl-upsrates.vercel.app/api/storefront-product?surface=product&product='+encodeURIComponent(pid)+(/^[a-f0-9]{32}$/.test(search)?'&search='+search:'');
    publicControls.forEach((id)=>$w(id).collapse());
    frame.expand();
  }
  dataset.onReady(loadProductPilot);
  dataset.onCurrentIndexChanged(loadProductPilot);
});
// WOODSON PRIVATE PRODUCT PILOT — END
