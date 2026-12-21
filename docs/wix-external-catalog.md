# Read-only Wix external product catalog

Wix currently reports 27,296 native CMS items against a 4,000-item limit. Existing product updates work, but new native items cannot be inserted. Wix-supported external collections do not consume this native quota.

This adapter exposes the customer-safe merchant catalog as a separate, administrator-only external collection. Each SKU retains an independent ID. The adapter never modifies native CMS rows, product routes, prices, orders, checkout, or billing. Use the Wix Data count and query APIs to verify live coverage. Compare external product IDs to the native Products collection to measure newly available items.

The adapter implements Wix V3 capabilities, collection discovery, queries and counts. All writes are rejected. Requests require Wix's RS256 signature, expected audience, issuer and valid token times. Only two public verification settings are needed: WIX_CATALOG_PUBLIC_KEY and WIX_CATALOG_APP_ID. Until configured, catalog access is unavailable. No new dependencies are added.

Queries support bounded filters, sorting and projection with a maximum of 100 returned items. Unknown fields, unbounded operators, excessive nesting and duplicate source IDs fail closed. Public fields are allowlisted and product destinations are validated. Observations older than 48 hours retain identity but withdraw price and stock claims; the existing catalog's global freshness check also remains enforced.

Run `node --test test/wix-catalog-adapter.test.js` before a deployment. Check discovery, count and a known missing product through Wix after deployment. Confirm a request without a valid Wix signature is denied. The collection has no customer-facing pages.

The connection is WoodsonMerchantCatalog and its endpoint is https://wl-upsrates.vercel.app/api/wix-catalog. Manage it through a Wix identity with Manage External Database Connections permission. Keep the connection public key and application ID paired. Never use a Wix administrative API key as an adapter password.

References:
- https://support.wix.com/en/article/cms-understanding-collection-storage-limits-and-quotas
- https://dev.wix.com/docs/studio-two/code-your-site/work-with-data/external-databases/connect-an-external-database
- https://github.com/wix/velo-external-db
