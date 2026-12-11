"use strict";
const { randomBytes } = require("node:crypto");
const page = require("../lib/storefront-lab-page");
module.exports = function (req, res) {
  if (req.method !== "GET") { res.statusCode=405; res.setHeader("Allow","GET"); return res.end("Method not allowed"); }
  const nonce=randomBytes(18).toString("base64");
  res.setHeader("Content-Type","text/html; charset=utf-8");
  res.setHeader("Cache-Control","private, no-store");
  res.setHeader("X-Robots-Tag","noindex, nofollow, noarchive");
  res.setHeader("Referrer-Policy","no-referrer");
  res.setHeader("Content-Security-Policy", "default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'unsafe-inline'; connect-src 'self'; img-src https://images-woodsonlumber.sirv.com https://webtrack.woodsonlumber.com; frame-ancestors https://webtrack.woodsonlumber.com https://www.woodsonlumber.com https://woodsonlumber.com https://ckunkel0-woodson1.editor.wix.com; base-uri 'none'; form-action 'none'");
  res.statusCode=200; res.end(page.replace("{{SCRIPT_NONCE}}",nonce));
};
