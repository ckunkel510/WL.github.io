# Search to product to cart measurement — December 11, 2026

Analytics 1.9.2 carries a sanitized search term and the numeric product ID on existing `select_item`, `view_item`, and `add_to_cart` events. There is one existing GA4 transport; no extra Google tag or forwarding tag is installed.

## Attribution

- A native result click stores the selected product and term. Recovery and merchandising shelf selections use their existing click owner and identify their own source.
- A sole-result direct open stores `direct` context but never fabricates a `select_item` click. Its real PDP view and subsequent add can still be attributed.
- Context is per product, in tab session storage, capped at twelve selections and thirty minutes from the selection. A later search for another product cannot overwrite it; a newer selection for the same product replaces it. Explicit non-search selection of that product clears its old search context.
- Event fields: `search_term` (built-in Search term), `product_id` (existing custom dimension), `search_result_source` (`native`, `recovery`, `merchandising`, `direct`), and optional `search_result_rank` (one-based position on the displayed page). Ranks remain unknown if the native list observer has not assigned a position.
- No query/session/visitor identifier, full URL, account identifier, or localStorage search history is added. Existing email/phone sanitization applies. Sign-out and confirmed purchase clear these records.
- Cart quantity changes, Saved for Later additions, unrelated products, and multi-product add events are excluded from event-level query attribution. Checkout and purchase attribution are outside this change.

## Attempt versus confirmed addition

`search_add_to_cart_click` is the native PDP add attempt. It does not prove the product entered the basket.

For an attributed PDP, an asynchronous same-origin GET reads inert native cart HTML to capture that product's starting quantity. It does not delay or intercept the customer's add. A native add stores its exact product, query, expected delta and baseline. After the next native document loads, one more GET verifies the exact resulting quantity. Only that proof emits the attributed `add_to_cart`, with `search_cart_confirmation=native_quantity`. The existing popup's static heading cannot supply proof.

Unknown baseline, unavailable native cart, or mismatched quantity emits `search_cart_unconfirmed` with a bounded `error_code` rather than reporting success. This means **measurement could not confirm the add**, not necessarily that the customer's add failed. A baseline older than two minutes is not trusted; a pending add expires after two minutes. GETs time out after eight seconds on browsers with AbortController. Unexpected login responses and ambiguous native quantity inputs fail closed. At most two extra read-only requests occur for this native PDP flow; no POST or checkout action is added by measurement.

Other custom add widgets retain their existing confirmation owner. Single-product confirmed events can inherit matching context; multi-product widgets are deliberately not assigned one event-level query. Direct adds from a search list without opening a PDP are outside this first product-click-to-PDP release.

## Reports

Extend `WebTrack | Search terms and outcomes` with an outcomes table: Search term rows; Event name columns; Event count values. Include `search`, `select_item`, `view_item`, `search_add_to_cart_click`, `add_to_cart`, and `search_cart_unconfirmed`. Filter Stream name = Webtrack and Hostname = webtrack.woodsonlumber.com. Exclude `(not set)` Search term rows when looking at attributed outcomes. A separate product table can use Search term plus product_id, omitting `search` events that do not identify a selected product.

Register only the low-cardinality event dimension Search Result Source (`search_result_source`). Keep the existing Search term and product_id definitions. Do not register query IDs or visitor identifiers and do not mark these observation events as key events.

The tables compare recorded activity, not a deduplicated submitted-query funnel or a conversion rate. Multiple clicks, reloads, direct opens, consent limits, timeouts and attribution expiry matter. Use the first few weeks to investigate where demand produces no product selection, PDP views without add attempts, or attempts without confirmed additions; verify an apparent drop before diagnosing a product or cart problem. New context applies prospectively and GA4 custom definitions need processing time.

## Verification and release

Focused tests cover query/product matching across documents, replacement and expiry, personal-data-shaped terms, direct opens without fake clicks, exact native cart deltas, unknown/mismatched cart proof, and repeated observer callbacks. Existing analytics, checkout/purchase guards, native mutation and single-result navigation suites remain required. All 85 focused tests passed before release. Live verification uses a reversible guest cart item and Google Tag Assistant; no order submission is needed. Publish only the narrow runtime, loader, tests and this document, preserving unrelated shipping work.

Restore with a new revert commit for these exact hunks. Pre-release main was 4fec7a4e7048afa275b210ea9811957afafde678; do not reset the branch or overwrite later unrelated changes.
