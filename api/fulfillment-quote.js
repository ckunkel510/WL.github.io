"use strict";

const crypto = require("node:crypto");
const { buildAutomaticShippingQuote } = require("./shipping-quote");
const { getCatalogProducts } = require("./shipping-catalog");
const { availableCutToShipOptions } = require("./cut-to-ship");
const { applyShippingMinimumToRates } = require("./shipping-policy");
const { RequestError, requestRates } = require("./ups-rates")._internal;
const { selectFulfillmentClaim, storeFulfillmentClaim, publicOriginBranch } = require("./fulfillment-sessions");
const { quoteWoodsonDelivery } = require("./woodson-delivery");
const christmas = require('./christmas-promotion');
const {approvedRate}=require('./approved-shipping');

const DEFAULT_ORIGINS = [
  "https://webtrack.woodsonlumber.com",
  "http://localhost:3000",
  "http://127.0.0.1:3000"
];
const rateBuckets = new Map();
// The native carrier uses the sign-in's trading branch, which may differ from
// the order's operational branch. Accept only public Woodson store origins.
const CARRIER_ORIGINS = {
  '77833': ['Brenham', '77833'], '77801': ['Bryan', '77803'], '77803': ['Bryan', '77803'],
  '77836': ['Caldwell', '77836'], '78947': ['Lexington', '78947'],
  '75831': ['Buffalo', '75831'], '76667': ['Mexia', '76667'], '76642': ['Groesbeck', '76642']
};

function carrierOriginFor(body) {
  const source = body.carrierOrigin || body.shipFrom;
  const postal = String(source?.postalCode || '').match(/^\d{5}/)?.[0];
  const store = CARRIER_ORIGINS[postal];
  if (!store) throw new RequestError(400, 'A valid Woodson carrier origin is required.');
  return { name: store[0], city: store[0], state: 'TX', postalCode: store[1], country: 'US' };
}

function cleanText(value, maxLength = 120) {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, maxLength);
}

function positive(value) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : 0;
}

function money(value) {
  return Math.max(0, Math.round((Number(value) + Number.EPSILON) * 100) / 100);
}

function allowedOrigins() {
  const configured = String(process.env.UPS_ALLOWED_ORIGINS || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  return new Set(configured.length ? configured : DEFAULT_ORIGINS);
}

function applyCors(req, res) {
  const origin = String(req.headers.origin || "");
  if (!origin) return process.env.VERCEL_ENV !== "production" || process.env.UPS_ALLOW_NO_ORIGIN === "true";
  if (allowedOrigins().has(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  }
  return allowedOrigins().has(origin);
}

function sendJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(payload));
}

function requestIp(req) {
  return String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "unknown").split(",")[0].trim();
}

function enforceRateLimit(req) {
  const key = requestIp(req);
  const now = Date.now();
  const current = rateBuckets.get(key);
  if (!current || current.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + 60000 });
    return;
  }
  current.count += 1;
  if (current.count > 30) throw new RequestError(429, "Too many fulfillment requests. Please try again shortly.");
}

function quantity(value) {
  const number = Math.trunc(Number(value));
  return Number.isFinite(number) && number > 0 ? number : 0;
}

function packageWeight(packages) {
  return (Array.isArray(packages) ? packages : []).reduce(
    (sum, item) => sum + (positive(item?.weight) * Math.max(1, quantity(item?.quantity) || 1)),
    0
  );
}

function isEasyParcel(packages) {
  return Array.isArray(packages) && packages.length > 0 && packages.every((item) => {
    const weight = positive(item?.weight);
    const dimensions = [positive(item?.length), positive(item?.width), positive(item?.height)];
    return weight > 0 && weight <= 50 && dimensions.every(Boolean) && Math.max(...dimensions) <= 48;
  });
}

async function trustedCartWeight(cart, dependencies = {}) {
  if (!Array.isArray(cart) || !cart.length) return 0;
  const catalog = await (dependencies.getCatalogProducts || getCatalogProducts)(cart);
  if (!catalog?.fresh || !Array.isArray(catalog.products) || catalog.products.length !== cart.length) return 0;
  let total = 0;
  for (let index = 0; index < cart.length; index += 1) {
    const weight = positive(catalog.products[index]?.weight);
    const lineQuantity = quantity(cart[index]?.quantity);
    if (!weight || !lineQuantity) return 0;
    total += weight * lineQuantity;
  }
  return total;
}

function offeredRates(automatic) {
  const protectedResult = applyShippingMinimumToRates(automatic?.result || { rates: [] });
  return (Array.isArray(protectedResult?.rates) ? protectedResult.rates : [])
    .map((rate) => ({ ...rate, amount: money(rate.amount), serviceName: String(rate.serviceCode)==="03"?"Standard shipping":String(rate.serviceName||"").replace(/^UPS\s+/i,"") }))
    .filter((rate) => rate.amount > 0 || (christmas.promotionalRate(rate)||approvedRate(rate)));
}

function groundRate(rates) {
  return (Array.isArray(rates) ? rates : []).find((rate) => String(rate?.serviceCode || "") === "03") || null;
}

function upsOption(rates) {
  const ground = groundRate(rates);
  if (!ground || (positive(ground.amount) <= 0 && !christmas.promotionalRate(ground)&&!approvedRate(ground))) return null;
  return {
    available: true,
    mode: "ship",
    serviceCode: "03",
    serviceName: "Standard shipping",
    amount: money(ground.amount),
    currency: cleanText(ground.currency || "USD", 3),
    billingWeight: positive(ground.billingWeight),
    rates,
    ownerApproval: approvedRate(ground) ? ground.ownerApproval : null,
    promotion: christmas.promotionalRate(ground) ? ground.promotion : null
  };
}

function recommendFulfillment({ ups, delivery }) {
  if (ups?.available && !delivery?.available) {
    return { mode: "ship", label: "Ship to home", amount: ups.amount, reason: "ups-only" };
  }
  if (delivery?.available && !ups?.available) {
    return { mode: "delivery", label: "Woodson Local Delivery", amount: delivery.amount, reason: "delivery-only" };
  }
  if (!ups?.available && !delivery?.available) {
    return { mode: "manual", label: "Freight quote required", amount: null, reason: "no-automatic-method" };
  }
  if (money(ups.amount) < money(delivery.amount)) {
    return {
      mode: "ship",
      label: "Ship to home",
      amount: ups.amount,
      reason: "lowest-cost-home-fulfillment"
    };
  }
  return {
    mode: "delivery",
    label: "Woodson Local Delivery",
    amount: delivery.amount,
    reason: money(delivery.amount) < money(ups.amount)
      ? "lowest-cost-home-fulfillment"
      : "equal-cost-local-delivery"
  };
}

async function buildFulfillmentQuote(body, dependencies = {}) {
  const carrierOrigin = dependencies.carrierOrigin || body.shipFrom;
  const cart = Array.isArray(body?.cart) ? body.cart : Array.isArray(body?.items) ? body.items : [];
  const suppliedPackages = Array.isArray(body?.packages) ? body.packages : [];
  const rateRequest = dependencies.requestRates || requestRates;
  let packages = [];
  let rates = [];
  let totalWeight = positive(body?.cartWeight) || positive(body?.totalWeight);
  let upsFailure = "";
  let upsIssues = [];
  let cutToShip = null;
  let promotion = christmas.evaluate(body.promotionCode, [], []);
  const cutToShipOptions = availableCutToShipOptions(cart);

  if (cart.length) {
    try {
      const automaticOptions = {
        requestRates: rateRequest,
        ...(dependencies.getCatalogProducts ? { getCatalogProducts: dependencies.getCatalogProducts } : {})
      };
      if(dependencies.getShippingPolicies)automaticOptions.getShippingPolicies=dependencies.getShippingPolicies;
      if (dependencies.shippingPolicy) automaticOptions.policy = dependencies.shippingPolicy;
      const automatic = await (dependencies.buildAutomaticShippingQuote || buildAutomaticShippingQuote)({ ...body, shipFrom: carrierOrigin }, automaticOptions);
      packages = automatic.claim?.packages || [];
      totalWeight = positive(automatic.claim?.productWeight) || totalWeight;
      rates = offeredRates(automatic);
      cutToShip = automatic.result?.cutToShip || null;
      promotion = christmas.evaluate(body.promotionCode, cart, automatic.claim?.basis?.productRefs);
      if (promotion.applied && !groundRate(rates)) promotion = { ...promotion, applied: false, reason: 'ground-unavailable' };
      rates = christmas.apply(rates, promotion, cutToShip?.addedCharge);
      if(promotion.applied)rates=rates.map(rate=>{if(String(rate.serviceCode)!=='03')return rate;const {ownerApproval,...rest}=rate;return rest;});
    } catch (error) {
      upsFailure = cleanText(error?.message || "UPS automatic packing was unavailable.", 180);
      upsIssues = Array.isArray(error?.shippingIssues) ? error.shippingIssues.slice(0, 50) : [];
    }
  }

  // Browser-supplied packages may support package-only callers, but they must
  // never override missing or invalid trusted product data for a cart quote.
  if (!rates.length && suppliedPackages.length && !cart.length) {
    packages = suppliedPackages;
    totalWeight = totalWeight || packageWeight(suppliedPackages);
    try {
      const rated = applyShippingMinimumToRates(
        await rateRequest({ shipFrom: carrierOrigin, shipTo: body.shipTo, packages: suppliedPackages })
      );
      rates = (Array.isArray(rated?.rates) ? rated.rates : [])
        .map((rate) => ({ ...rate, amount: money(rate.amount), serviceName: String(rate.serviceCode)==="03"?"Standard shipping":String(rate.serviceName||"").replace(/^UPS\s+/i,"") }))
        .filter((rate) => rate.amount > 0);
    } catch (error) {
      upsFailure = cleanText(error?.message || "UPS rating was unavailable.", 180);
    }
  }

  if (!totalWeight && cart.length) {
    try { totalWeight = await trustedCartWeight(cart, dependencies); } catch {}
  }

  if (!rates.length && cutToShipOptions.some((option) => !option.selected)) {
    const pendingOptions = cutToShipOptions.filter((option) => !option.selected);
    upsIssues = upsIssues.concat(pendingOptions.map((option) => ({
      productId: option.productId,
      productCode: option.productCode,
      reason: "cut-option-available",
      message: `${option.productCode || `Item ${option.productId}`} can ship by UPS after selecting “${option.label}.”`
    })));
  }

  const ratedUps = upsOption(rates) || {
    available: false,
    reason: upsIssues.length ? "shipping-items-unavailable" : (upsFailure || "ups-unavailable"),
    ...(upsIssues.length ? { issues: upsIssues } : {})
  };
  const delivery = await (dependencies.quoteWoodsonDelivery || quoteWoodsonDelivery)({
    shipFrom: body.shipFrom,
    shipTo: body.shipTo,
    totalWeight
  }, dependencies);
  const easyParcel = Boolean(ratedUps.available && isEasyParcel(packages));
  const customCutParcel = Boolean(ratedUps.available && cutToShip?.applied && cutToShip?.customParcelEligible);
  // A successful UPS Ground quote is the availability decision. Package
  // validation and carrier limits have already run before ratedUps is created;
  // profile labels must not hide a carrier-rated option from the customer.
  const ups = ratedUps;
  const recommendation = recommendFulfillment({
    ups,
    delivery
  });

  const selectedRates = recommendation.mode === "ship"
    ? rates
    : recommendation.mode === "delivery"
      ? [{
          serviceCode: delivery.serviceCode,
          serviceName: delivery.serviceName,
          currency: delivery.currency,
          amount: delivery.amount,
          billingWeight: delivery.billingWeight
        }]
      : [];
  const claim = selectedRates.length
    ? await (dependencies.storeFulfillmentClaim || storeFulfillmentClaim)({
        shipFrom: carrierOrigin,
        shipTo: body.shipTo,
        totalWeight,
        packages,
        recommendation,
        rates: selectedRates,
        availableRates: {
          ship: ups.available ? rates : [],
          delivery: delivery.available ? [{
            serviceCode: delivery.serviceCode,
            serviceName: delivery.serviceName,
            currency: delivery.currency,
            amount: delivery.amount,
            billingWeight: delivery.billingWeight
          }] : []
        },
        cutToShip
      })
    : { ok: false, reason: "no-automatic-method" };

  return {
    quoteId: `wl-fulfillment-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`,
    recommendation,
    options: { ups, delivery },
    shippingIssues: ups.available ? [] : upsIssues,
    promotion,
    cutToShip: {
      availableOptions: cutToShipOptions,
      applied: cutToShip?.applied === true,
      addedCharge: positive(cutToShip?.addedCharge),
      specialOrder: cutToShip?.specialOrder === true,
      nonRefundable: cutToShip?.nonRefundable === true,
      customParcelEligible: cutToShip?.customParcelEligible === true,
      selections: Array.isArray(cutToShip?.selections) ? cutToShip.selections : []
    },
    packageProfile: {
      easyParcel,
      customCutParcel,
      packageCount: packages.length,
      totalWeight: totalWeight || null
    },
    session: claim,
    expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString()
  };
}

async function handler(req, res) {
  if (!applyCors(req, res)) return sendJson(res, 403, { error: "Origin is not allowed." });
  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    return res.end();
  }
  if (req.method !== "POST") return sendJson(res, 405, { error: "Method not allowed." });
  try {
    enforceRateLimit(req);
    const body = req.body && typeof req.body === "object" ? req.body : JSON.parse(req.body || "{}");
    const carrierOrigin = carrierOriginFor(body);
    if (body.action === "select") {
      const carrierSelection = { ...body, shipFrom: carrierOrigin };
      const selected = await selectFulfillmentClaim(carrierSelection);
      console.log("[fulfillment-quote]", JSON.stringify({ event: "selection-result", mode: body.mode === 'delivery' ? 'delivery' : body.mode === 'ship' ? 'ship' : 'invalid', originBranch: publicOriginBranch(carrierSelection), saved: selected.ok === true }));
      if (!selected.ok) throw new RequestError(409, "That fulfillment method is no longer available. Please refresh the quote.");
      return sendJson(res, 200, selected);
    }
    const result = await buildFulfillmentQuote(body, { carrierOrigin });
    console.log("[fulfillment-quote]", JSON.stringify({
      event: "quote-complete",
      quoteId: result.quoteId,
      originBranch: publicOriginBranch(body),
      carrierOriginBranch: publicOriginBranch({ shipFrom: carrierOrigin }),
      destinationState: cleanText(body.shipTo?.state || body.shipTo?.StateProvinceCode, 24),
      productCodes: (Array.isArray(body.cart) ? body.cart : []).map((item) => cleanText(item?.productCode || item?.code, 40)).filter(Boolean),
      recommendation: result.recommendation?.mode || "manual",
      upsAvailable: result.options?.ups?.available === true,
      deliveryAvailable: result.options?.delivery?.available === true,
      issueCodes: (result.shippingIssues || []).map((issue) => issue.productCode || issue.reason).filter(Boolean)
    }));
    return sendJson(res, 200, result);
  } catch (error) {
    const status = error instanceof RequestError ? error.status : 500;
    console.error("[fulfillment-quote]", JSON.stringify({
      event: "quote-failed",
      status,
      error: cleanText(error instanceof Error ? error.message : error, 180)
    }));
    return sendJson(res, status, { error: error instanceof Error ? error.message : "Fulfillment quoting is temporarily unavailable." });
  }
}

module.exports = handler;
module.exports._test = {
  carrierOriginFor,
  buildFulfillmentQuote,
  isEasyParcel,
  packageWeight,
  offeredRates,
  recommendFulfillment,
  trustedCartWeight
};
