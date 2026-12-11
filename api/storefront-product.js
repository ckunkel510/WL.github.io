"use strict";
const {randomBytes}=require("node:crypto");
const page=require("../lib/storefront-lab-page");
const css=`<style>
body{background:transparent}main{padding:0;max-width:none}.top{margin:0 0 10px;display:block}.top>div{display:none}h1,.preview,.top nav a:not(#cart),.top .nav-label{display:none}.top nav{justify-content:flex-start;margin:0;gap:8px}.pill,#cart{font-size:11px;padding:7px 10px}.detail-grid{display:block}.detail-grid>div:first-child,#back,#detail-title,#detail-code,#detail-description,.detail-links #wix-page{display:none!important}#browse{display:none!important}#detail-price{font-size:34px;margin:3px 0}#price-source{font-size:11px}#stock-summary{font-size:14px;margin:8px 0}#stock-disclosure{margin:7px 0;font-size:12px}#store-stock{max-height:100px;overflow:auto}#checked{font-size:10px;margin:6px 0}#notice{font-size:12px;margin:8px 0}.cart-actions{margin:10px 0}.detail-links{margin-top:5px}#native-options{font-size:12px}#product[hidden]{display:none!important}
</style>`;
module.exports=function(req,res){
 res.setHeader("Cache-Control","private, no-store");res.setHeader("X-Robots-Tag","noindex, nofollow, noarchive");res.setHeader("Referrer-Policy","no-referrer");res.setHeader("Content-Type","text/html; charset=utf-8");
 if(req.method!=="GET"){res.statusCode=405;res.setHeader("Allow","GET");return res.end("Method not allowed");}
 const pid=String(req.query?.product||"");
 // The editor's default, non-pilot component loads no code or product data.
 if(!pid){res.statusCode=200;return res.end('<!doctype html><html><head><meta name="robots" content="noindex,nofollow"></head><body></body></html>');}
 if(!/^[1-9]\d{0,19}$/.test(pid)||req.query?.surface!=="product"){res.statusCode=400;return res.end("Invalid product preview");}
 const nonce=randomBytes(18).toString("base64");
 res.setHeader("Content-Security-Policy","default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'unsafe-inline'; connect-src 'self'; img-src https://images-woodsonlumber.sirv.com https://webtrack.woodsonlumber.com; frame-ancestors https://www.woodsonlumber.com https://woodsonlumber.com https://ckunkel0-woodson1.editor.wix.com; base-uri 'none'; form-action 'none'");
 res.statusCode=200;return res.end(page.replace("{{SCRIPT_NONCE}}",nonce).replace("</head>",css+"</head>"));
};
