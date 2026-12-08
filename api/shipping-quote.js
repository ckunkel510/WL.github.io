"use strict";

const { cartonizeCandidates } = require("./cartonizer");
const { getCatalogProducts } = require("./shipping-catalog");
const {
  applyCutToShipCharge,
  applyCutToShipSelections
} = require("./cut-to-ship");
const {
  applyShippingOfferToRates,
  evaluateShippingOffer,
  policyFromEnv
} = require("./shipping-policy");

const approvedShipping = require('./approved-shipping');
const {priceCart} = require('./merchandise-pricing');

const DEFAULT_MANUAL_REVIEW_CODES = new Set(["HOGRBP636"]);

class ShippingEligibilityError extends Error {
  constructor(issues) {
    super("One or more cart items cannot be shipped by UPS.");
    this.name = "ShippingEligibilityError";
    this.code = "shipping-items-unavailable";
    this.shippingIssues = Array.isArray(issues) ? issues : [];
  }
}

function cleanText(value, maxLength = 80) {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, maxLength);
}

function quantity(value) {
  const number = Math.trunc(Number(value));
  return Number.isFinite(number) && number > 0 ? number : 0;
}

function publicPackages(plan) {
  return plan.packages.map((item) => ({
    weight: item.weight,
    length: item.length,
    width: item.width,
    height: item.height
  }));
}

function groundRate(result) {
  return result?.rates?.find((rate) => String(rate.serviceCode || "") === "03") || null;
}

function manualReviewCodes(env = process.env) {
  const configured = String(env.SHIPPING_MANUAL_REVIEW_PRODUCT_CODES || "")
    .split(",")
    .map((value) => cleanText(value, 80).toUpperCase())
    .filter(Boolean);
  return new Set([...DEFAULT_MANUAL_REVIEW_CODES, ...configured]);
}

function shippingEligibilityIssues(cart, products, env = process.env) {
  const reviewCodes = manualReviewCodes(env);
  return (Array.isArray(cart) ? cart : []).flatMap((item, index) => {
    const product = Array.isArray(products) ? products[index] : null;
    const productCode = cleanText(product?.productCode || item?.productCode || item?.code, 80).toUpperCase();
    const productId = cleanText(product?.productId || item?.productId || item?.id, 40);
    const label = productCode || (productId ? `Item ${productId}` : `Cart item ${index + 1}`);

    if (!product) {
      return [{
        productId,
        productCode,
        reason: "missing-product-data",
        message: `${label} cannot be shipped because its shipping information is unavailable.`
      }];
    }

    const missingFields = ["weight", "length", "width", "height"]
      .filter((field) => !(Number.isFinite(Number(product[field])) && Number(product[field]) > 0));
    if (missingFields.length) {
      return [{
        productId,
        productCode,
        reason: "missing-package-data",
        missingFields,
        message: `${label} cannot be shipped because its package ${missingFields.join(", ")} ${missingFields.length === 1 ? "is" : "are"} unavailable.`
      }];
    }

    if (reviewCodes.has(productCode)) {
      return [{
        productId,
        productCode,
        reason: "package-data-review",
        message: `${label} cannot be shipped because its package dimensions need to be verified.`
      }];
    }

    return [];
  });
}

function trustedCartLines(cart, products, env = process.env) {
  if (!Array.isArray(cart) || !cart.length || cart.length > 50) throw new Error("The cart is unavailable for automatic shipping offers.");
  const trustedProducts = Array.isArray(products) ? products : [];
  const issues = shippingEligibilityIssues(cart, trustedProducts, env);
  if (issues.length) throw new ShippingEligibilityError(issues);
  if (trustedProducts.length !== cart.length) throw new Error("The trusted product catalog is incomplete.");
  let totalQuantity = 0;
  const lines = cart.map((item, index) => {
    const product = trustedProducts[index];
    const lineQuantity = quantity(item?.quantity);
    totalQuantity += lineQuantity;
    if (!product || !lineQuantity) throw new Error("The trusted product catalog is incomplete.");
    return {
      productId: cleanText(product.productId || item.productId || item.id, 40),
      productCode: cleanText(product.productCode || item.productCode || item.code, 80),
      brand: cleanText(product.brand, 80),
      isClearance: product.isClearance === true,
      quantity: lineQuantity,
      price: product.price,
      averageCost: product.averageCost,
      weight: product.weight,
      length: product.length,
      width: product.width,
      height: product.height
    };
  });
  if (!totalQuantity || totalQuantity > 2000) throw new Error("The cart quantity is outside the automatic shipping limit.");
  return lines;
}

async function buildAutomaticShippingQuote(body, dependencies = {}) {
  const requestRates = dependencies.requestRates;
  if (typeof requestRates !== "function") throw new Error("UPS rating is unavailable.");
  const policy = dependencies.policy || policyFromEnv();
  const cart = Array.isArray(body?.cart) ? body.cart : Array.isArray(body?.items) ? body.items : [];
  const catalog = await (dependencies.getCatalogProducts || getCatalogProducts)(cart);
  if (!catalog?.fresh) throw new ShippingEligibilityError(shippingEligibilityIssues(cart, [], dependencies.env || process.env));
  const ownerPolicies = dependencies.skipApprovedShipping ? {fresh:false,products:[]} :
    await (dependencies.getShippingPolicies || approvedShipping.getPolicies)(catalog.products);
  const restricted = catalog.products.flatMap((p,i)=>ownerPolicies.products?.[i]?.carrier==='Woodson (local delivery only)' ? [{
    productId:String(p?.productId || cart[i]?.productId || ''),productCode:p?.productCode || '',reason:'woodson-local-delivery-only',
    message:'This item is available for Woodson local delivery within the service area or store pickup; parcel shipping is unavailable.'
  }] : []);
  if(restricted.length)throw new ShippingEligibilityError(restricted);
  const lines = trustedCartLines(cart, catalog.products, dependencies.env || process.env);
  const cutPlan = (dependencies.applyCutToShipSelections || applyCutToShipSelections)(lines, cart, dependencies.cutToShipPolicy);
  const cutProductIds = new Set(cutPlan.selections.map((selection) => String(selection.productId || "")));
  cutPlan.customParcelEligible = cutPlan.selections.length > 0 && lines.every((line) => (
    cutProductIds.has(String(line.productId || "")) ||
    (Number(line.weight) <= 50 && Math.max(Number(line.length), Number(line.width), Number(line.height)) <= 48)
  ));
  const plans = (dependencies.cartonizeCandidates || cartonizeCandidates)(cutPlan.packingLines, dependencies.cartonizerOptions);
  if (!plans.length) throw new Error("The cart could not be packed for UPS shipping.");

  const ratedPlans = [];
  for (const plan of plans.slice(0, 3)) {
    const packages = publicPackages(plan);
    const rated = await requestRates({
      shipFrom: body.shipFrom,
      shipTo: body.shipTo,
      packages
    });
    const ground = groundRate(rated);
    if (!ground || !Number.isFinite(Number(ground.amount))) continue;
    ratedPlans.push({ plan, packages, rated, groundCost: Number(ground.amount) });
  }
  if (!ratedPlans.length) throw new Error("UPS Ground is unavailable for the packed cart.");
  ratedPlans.sort((left, right) => left.groundCost - right.groundCost || left.plan.packageCount - right.plan.packageCount);
  const selected = ratedPlans[0];
  const decision = evaluateShippingOffer({
    lines,
    groundCost: selected.groundCost,
    packageCount: selected.plan.packageCount,
    packages: selected.packages,
    billingWeight: groundRate(selected.rated)?.billingWeight,
    policy
  });
  let result = (dependencies.applyCutToShipCharge || applyCutToShipCharge)(
    applyShippingOfferToRates(selected.rated, decision, { creditExpedited: false }),
    cutPlan
  );
  if(!dependencies.skipApprovedShipping){
    let netCart=cart;
    try{const pricing=priceCart(cart,catalog);netCart=cart.map((p,i)=>({...p,...pricing.cart[i]}));}catch{}
    const qualified=approvedShipping.qualification(netCart,lines,ownerPolicies,body.shipTo);
    if(qualified.approved.some(Boolean)){
      const regular=cart.filter((_,i)=>!qualified.approved[i]);
      let regularAmount=0;
      if(regular.length){
        const subset=await buildAutomaticShippingQuote({...body,cart:regular},{...dependencies,skipApprovedShipping:true,
          getCatalogProducts:async()=>({...catalog,products:catalog.products.filter((_,i)=>!qualified.approved[i])})});
        regularAmount=Math.max(0,Number(groundRate(subset.result)?.amount)-Number(subset.result.cutToShip?.addedCharge||0));
      }
      result=approvedShipping.apply(result,qualified,regularAmount,result.cutToShip?.addedCharge||0);
    }
  }
  const merchandiseRevenue = lines.reduce((sum, line) => sum + (Number(line.price) * line.quantity), 0);
  const rawCogs = lines.reduce((sum, line) => sum + (Number(line.averageCost) * line.quantity), 0);
  const productWeight = lines.reduce((sum, line) => sum + (Number(line.weight) * line.quantity), 0);

  return {
    result: {
      ...result,
      packagePlan: {
        packageCount: selected.plan.packageCount,
        totalWeight: selected.plan.totalWeight
      }
    },
    claim: {
      catalogId: catalog.active?.id || "",
      packages: selected.packages,
      productWeight,
      basis: {
        merchandiseRevenue,
        rawCogs,
        packageCount: selected.plan.packageCount,
        productRefs: lines.map((line, index) => ({
          productId: line.productId,
          productCode: line.productCode,
          quantity: line.quantity,
          unitPriceCents: Math.round(Number(line.price) * 100),
          cutToShip: cart[index]?.cutToShip || null
        }))
      },
      policy: {
        enabled: policy.enabled !== false,
        offerMode: "all",
        marginFloor: policy.marginFloor,
        cardFeeRate: policy.cardFeeRate,
        cogsBufferRate: policy.cogsBufferRate,
        contingencyRate: policy.contingencyRate,
        minimumGroundAmount: policy.minimumGroundAmount || policy.reducedGroundAmount,
        reducedGroundAmount: policy.reducedGroundAmount,
        packagingCostPerPackage: policy.packagingCostPerPackage,
        handlingCostPerOrder: policy.handlingCostPerOrder,
        configured: policy.configured
      },
      decision: {
        reason: decision.reason,
        mode: decision.mode,
        customerGroundAmount: decision.customerGroundAmount,
        groundCost: decision.groundCost,
        subsidyAmount: decision.subsidyAmount,
        reviewRequired: decision.reviewRequired === true,
        protectedMargin: Number.isFinite(decision.economics?.margin) ? decision.economics.margin : null
      },
      cutToShip: result.cutToShip || null
    }
  };
}

module.exports = {
  ShippingEligibilityError,
  buildAutomaticShippingQuote,
  groundRate,
  manualReviewCodes,
  publicPackages,
  shippingEligibilityIssues,
  trustedCartLines
};
