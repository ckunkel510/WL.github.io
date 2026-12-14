# Product help and shopping assistance

The product API previously rejected `1441328 bristle material`, although SKU 1441328 was present. Plain SKU lookup returned title/price/links without the richer published specifications. Informational searches now preserve a single explicit product identifier and enrich up to three selected results from the same cached, product-scoped content service used by the public product page. The response explicitly distinguishes unavailable supplementary details from unpublished details and retains verified catalog identity and price if enrichment fails. Unknown source fields and internal economics are excluded. Cart action validation and native checkout behavior are unchanged.

The public shipping API already returns a customer rate for the reproduced five-brush/ZIP case. Tawk configuration must route complete item/quantity/ZIP requests to that operation and reconcile old shipping shortcuts/FAQs. A generic checkout answer is not a verified shipping result.

## Validation

Focused product/catalog/content/shipping/chat-bridge tests pass. The full candidate suite has 1,215 tests, with the same three failures as the unchanged 1,210-test production base: owned Buy Now frame header pattern, analytics PDP-option pattern, and smart-search version pattern. These unrelated existing failures are not changed in this scope. Production API and Tawk end-to-end verification must be recorded after release.

## Cart and checkout options — proposal, not enabled by this change

1. **Guided cart building.** Resolve one exact SKU and selling unit, ask for missing quantity, show a reviewable item/quantity list, then run customer-requested adds in a serial queue. Preserve the existing native-session adapter, fresh price check, shared browser lock, replay receipt and whole-cart confirmation. Never add inferred accessories or substitutions automatically.
2. **Cart review and adjustment.** Add a same-origin website helper that reads a bounded cart summary locally. A customer can request a precise line quantity or removal; show the proposed change and require a deliberate customer confirmation. Before the native update, verify the entire cart still matches the captured baseline; after it, prove only the expected line changed. Stale sessions, unsupported/configured lines, concurrent edits and uncertain responses stop with a native-cart link. Do not send account/customer identifiers or full cart contents to a public API.
3. **Checkout guidance.** Explain the current native step and required inputs, highlight the correct control, and help compare verified pickup/delivery choices. Delivery/contact information stays in native WebTrack fields. Start with guidance; automated branch/address/fulfillment changes need a separately reviewed adapter and customer confirmation.
4. **Customer completion.** Payment-card entry, saved-card choices, legal acceptance and the final Place order control remain entirely with the customer. No AI tool receives card/bank credentials or a final-order submission operation.

The existing `wl-chat.js` public bridge already supports one verified add/view and cart navigation. The newer `StorefrontBridge.js` private ckunkel2 pilot supplies stronger fresh-price, whole-cart, replay and uncertainty guards and is a better base for a cart-edit helper. Its account gate stays private. Paused cart suggestions stay paused. This release does not broaden that pilot, add quantity/removal/checkout operations, or alter existing native commerce scripts.

## Release scope

Only the product search/content API, an allowlisted enrichment module, OpenAPI product response documentation, regression tests and this note change. Revert this commit to undo the API enhancement; no data migration or cart restoration is required. Tawk UI changes and their rollback records are tracked separately in the task checkpoint.
