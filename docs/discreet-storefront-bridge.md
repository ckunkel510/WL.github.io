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
