# Private storefront bridge pilot

User authorization: build and discreetly test a Wix discovery layer with WebTrack cart/account handoff, and enable native testing only for signed-in ckunkel2 (December 11, 2026). No WebTrack API is available.

Opt-in native entry: https://webtrack.woodsonlumber.com/Products.aspx?itemsPerPage=1&wlStorefrontPilot=1
Workbench: https://wl-upsrates.vercel.app/api/storefront-lab

The header loads the bridge only with the explicit pilot flag on catalog/cart paths. The bridge independently checks native account-settings headings for ckunkel2, the active branch, and a local hash of the native account header. Workbench messages receive no account details, cookies or native form state. Exact origin, source window and per-connection channel checks apply.

Product adds use a fresh native product form, the native session and a shared browser lock. A persisted pending record blocks uncertain retries. Success requires the entire native cart to match the expected change. Request receipts prevent duplicate adds with the same ID. Standard units only; configured/special-order products require their native page. No order, payment, sign-in, branch or saved-list mutations are implemented.

The unlisted workbench uses noindex, private/no-store and a nonce CSP. It can embed under WebTrack or Woodson. External discovery uses a user-opened first-party WebTrack window to retain native cookies. The popup path was tested from the standalone workbench, Wix Preview, and the published Wix page. Public menus and product templates stay unchanged.

Search reuses the existing grounded catalog retrieval endpoint. It is not yet a conversational AI guide. Only two verified Wix product detail links are seeded; other results retain native detail URLs. Native account, cart/checkout and saved-list links are included. Cross-origin saved-list creation is not implemented.

Validation: node --test test/storefront-bridge.test.js covers native login, request schema, origin/window checks, fresh form state, quantity preservation, replay, uncertain results, account/branch switches, storage failures and route security. Live evidence must be recorded separately.

Recovery: close the pilot and inspect the native cart after any unconfirmed add. Do not automatically retry, empty a cart, or remove unrelated products. Remove only the known newly created test line. To disable new pilot sessions remove the conditional StorefrontBridge.js loader from headermodern.js; the module and route can then be removed in a follow-up release. Existing sessions can close/reload the pilot.

## Live verification — December 11, 2026

Published Wix owner pilot: https://www.woodsonlumber.com/storefront-lab-c2-1211

The page is hidden from the site menu and has a live `robots=noindex` meta tag. The existing product templates and main navigation were not edited. Prior to this work, Wix history showed the latest saved revision was also published (December 11, 8:13 AM).

Four isolated native adds succeeded across the embedded WebTrack lab, standalone popup, Wix Preview, and published Wix page. Tested catalog codes 34CSL (PID 9404) and 0356683 (PID 1584). Each native confirmation preserved the complete baseline cart. Every known test item was individually removed afterward; the original three lines and their quantities were restored. No order was placed. Native Quicklists destination opened signed in; no saved lists were changed.

Desktop Wix embed/section: 980 × 1150. Mobile embed: 280 × 1800 within a 320 × 1850 section; two seeded cards measured 1536px high and 280px wide, with no internal overflow at that state. Longer result lists can still require scrolling; no customer-ready visual or broad device certification is claimed.

Runtime release 3e587ba5798d3d7facbce2460bb13d3ae5f04d34 passed 19 focused bridge/header checks and GitHub Pages deployment; Vercel production was READY. Editor frame-origin support shipped in 96cc914087f2e4f18a6bab2d0a27a4096a452813.

Before a customer rollout: expand verified Wix product mappings from the existing CMS feed; add consent-aware search/click/confirmed-cart attribution for the new discovery surface; implement and verify native quicklist actions separately; test account switching, custom quantities, special orders, supported browsers and popup closure/reconnect. Current native search tracking remains its existing owner. The pilot itself does not add a second analytics tag.

## Pilot 2 release scope — December 11, 2026

The owner approved continued ckunkel2 build-out, richer Wix shopping/product control, pricing/availability, cart proof and larger-result load checks. This release adds a separate /api/storefront-search endpoint (12 desktop / 6 mobile results per page; at most 40 ranked candidates), compact product cards and an inline product view in the existing hidden Wix lab. Existing chat search stays capped at three and the live product template/main search remain unchanged.

A selected product can request native selling price, unit and all seven public store stock quantities. Native account scope/branch is revalidated before sending the quote to the same paired workbench window. No customer names, account headers, cookies, form tokens or internal costs are sent. Stock failure stays unknown instead of becoming zero. Price and inventory are fetched only for the selected product, keeping catalog rendering independent of native lookups.

Each Add now requires a two-minute native quote. The adapter reads a fresh native product form, checks its selling price/unit against the quote, and revalidates identity before POST. Changed/expired prices stop without adding. Same request receipts and whole-basket proof remain; new intentional adds can accumulate quantity. The interface uses native account/list/cart buttons; direct saved-list edits are still separate work. Unsupported units/special orders use native product options.

Thirty focused tests pass, including paginated/40-candidate responses, singular exact IDs, unchanged chat cap, public field allowlist, stock unknown handling, changed/expired quotes, account switch during inspection, cumulative quantities, replay and uncertain mutation barriers.

The WebTrack reboot cleared the browser's ckunkel2 session. Browser saved login offered only ckunkel, which was not used. Native price/stock parsing was inspected read-only; authenticated live quote and quantity tests must be completed after the owner restores ckunkel2. No cart mutation has occurred during Pilot 2 development.

## Pilot 2 live commerce proof

The owner restored the native ckunkel2 session during development. Verified the native account-settings heading and Caldwell store. Native signed-in selling price matched the Wix workbench exactly and differed from the catalog/public price, confirming why catalog price cannot substitute for account pricing. All seven store quantities matched the native ShowStock table.

Live adds of 2 and then 3 of the same new test SKU produced exactly quantity 5, preserving the complete original basket. Closing the native connection disabled Add; reconnecting retained the exact native basket and refreshed the live quote. The known test line was individually deleted and the complete original three-line basket/quantities were proved restored. No order, saved-list or account change was made.

Initial larger-page observations were 3.63s for twelve Kwikset results and 2.63s for ten star-bit results. The shopping endpoint now caches prepared product fields and a bounded 32 query result sets, invalidated when the catalog array changes. The source freshness guard remains in place. The first observed query after this deployment was 3.73s; a subsequent star-bit query rendered in 0.384s. These are bounded owner-session observations, not production load or percentile guarantees. Final pagination timings are in the local verification artifact.

Thirty-one focused checks pass, including cached/uncached rank equivalence and catalog replacement invalidation. Product photos are constrained to their card boxes after visual browser inspection. Search page size is chosen at a new search when the Wix iframe has its final width; narrow frames retain smaller pages.

### Owner-requested card and dimensional-lumber follow-up — December 11

The private shopping route now uses a nominal lumber index for size/material queries. Matching Lumber categories are interleaved across actual families before the 40-item cap. Material, explicit length, treatment and grade requests constrain the results; hardware/accessory intent retains the regular ranker. This avoids the existing ranker's 120-point length penalty and 75-point score window hiding longer boards. The shared chat ranker and its three-result contract are unchanged.

Every result card has quantity and Add. First click obtains a live native quote and stock; the card then shows the account price and requires a second deliberate Add confirmation. No bulk price requests are launched while browsing. Existing native quote expiry, price-change validation, account/branch checks, single-request lock, whole-cart reconciliation and uncertain-add barrier remain authoritative. Unsupported units/configured items expose native options. Late replies cannot attach to a replacement card after search or pagination, and account loss clears card quotes and prices.

Focused validation: 35 passing tests including mixed lumber families, strict material/length filtering, quoted sizes, hardware intent, two-step card add, quantity/double-click handling, stale quotes, wrong-PID replies, replacement cards and account loss. Production browser verification is recorded separately after deployment. Release remains the owner-authorized ckunkel2 private pilot; no order or payment action is added.

## Account-price correction — December 11

Owner reported 24082YPL showing a feed price in Wix while ckunkel2’s native account price was $2.68. Live reproduction confirmed the bridge’s inspected quote was correct, but result cards initially showed public feed prices. The private lab now waits for native ckunkel2 verification, renders no catalog prices, and automatically reads account selling prices for the visible result page. Native read batches are capped at twelve PIDs and three concurrent product reads, with account/branch checks before and after disclosure. Unknown prices remain unknown. Add still requires its separate fresh native quote and exact cart proof. Native bridge build/cache key advances to pilot-3. No order, checkout, payment, saved-list or branch mutation is added. This release is within the owner’s explicit private-pilot authorization.

## Private AI, feedback and compiled search — release scope

The owner explicitly requested continued catalog-wide AI and feedback work plus lower first-search latency, scoped to ckunkel2. Search refresh now builds a compressed price-free catalog and inverted word index before activation; live requests rank candidates from that snapshot. Native quote and cart authority remain separate. Validated Wix product URLs from the approved public feed can carry the private flag and a search reference into product-page feedback.

The private AI/feedback routes require signed requests from one approved browser public key configured server-side. The corresponding non-extractable private key stays in browser IndexedDB. Native ckunkel2 verification still gates shopping; AI requests first revalidate the native connection. No provider key or account details enter the page. Feedback requires Wix analytics consent, stores only bounded product-search interactions for thirty days, and separately forwards allowlisted pilot events through Wix’s existing analytics owner. AI interprets product requests and retrieves real catalog products; explicit formulation, dimensions and requested brands remain constraints. Prior helpful selections may inform interpretation, with no automatic compatibility claims or price changes. The pilot has a hard fifty-inference daily limit and bounded prompts/output. Live provider, feedback, pricing and cold-search checks must be recorded after deployment and browser-key setup.
