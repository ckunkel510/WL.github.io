# Read-only Wix external product catalog

Wix currently reports 27,296 native CMS items against a 4,000-item limit. Existing product updates work, but new native items cannot be inserted. Wix-supported external collections do not consume this native quota.

This draft exposes the existing customer-safe merchant catalog as a separate read-only external collection. Each SKU retains an independent ID; no native CMS rows, existing product routes, prices, orders, checkout controls, private shopping gates, or billing settings are changed. The current catalog has 22,007 eligible products; the latest Wix comparison reports 394 absent from the native Products collection. Connection and live counts are not yet verified.

The adapter implements Wix V3 capabilities, collection discovery, queries and counts. All writes are rejected. Requests require Wix's RS256 signature, expected audience, issuer and valid token times. Only two public verification settings are needed: WIX_CATALOG_PUBLIC_KEY and WIX_CATALOG_APP_ID. Until configured, catalog access is unavailable. No new dependencies are added.

Queries support bounded filters, sorting and projection with a maximum of 100 returned items. Unknown fields, unbounded operators, excessive nesting and duplicate source IDs fail closed. Public fields are allowlisted and product destinations are validated. Observations older than 48 hours retain identity but withdraw price and stock claims; the existing catalog's global freshness check also remains enforced.

Validation: seven functional checks and syntax checks passed. Native Wix schema/query interoperability, live catalog counts, source coverage and hosting deployment remain pending. No customer-facing page is released by this draft.

Connection name: WoodsonMerchantCatalog. Intended endpoint: https://wl-upsrates.vercel.app/api/wix-catalog. The existing Wix API key returned HTTP 403 / WDE0144 when preparing the disconnected connection; no connection was created. A Wix connection with Manage External Database Connections permission is required. Do not weaken signature checks or reuse an administrative API key as an adapter password.

References:
- https://support.wix.com/en/article/cms-understanding-collection-storage-limits-and-quotas
- https://dev.wix.com/docs/studio-two/code-your-site/work-with-data/external-databases/connect-an-external-database
- https://github.com/wix/velo-external-db
