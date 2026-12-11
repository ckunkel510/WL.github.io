# Private storefront bridge pilot

User authorization: build and discreetly test a Wix discovery layer with WebTrack cart/account handoff, and enable native testing only for signed-in ckunkel2 (December 11, 2026). No WebTrack API is available.

Opt-in native entry: https://webtrack.woodsonlumber.com/Products.aspx?itemsPerPage=1&wlStorefrontPilot=1
Workbench: https://wl-upsrates.vercel.app/api/storefront-lab

The header loads the bridge only with the explicit pilot flag on catalog/cart paths. The bridge independently checks native account-settings headings for ckunkel2, the active branch, and a local hash of the native account header. Workbench messages receive no account details, cookies or native form state. Exact origin, source window and per-connection channel checks apply.

Product adds use a fresh native product form, the native session and a shared browser lock. A persisted pending record blocks uncertain retries. Success requires the entire native cart to match the expected change. Request receipts prevent duplicate adds with the same ID. Standard units only; configured/special-order products require their native page. No order, payment, sign-in, branch or saved-list mutations are implemented.

The unlisted workbench uses noindex, private/no-store and a nonce CSP. It can embed under WebTrack or Woodson. External discovery uses a user-opened first-party WebTrack window to retain native cookies. That popup path must be live-tested separately before claiming Wix integration. Public menus and product templates stay unchanged.

Search reuses the existing grounded catalog retrieval endpoint. It is not yet a conversational AI guide. Only two verified Wix product detail links are seeded; other results retain native detail URLs. Native account, cart/checkout and saved-list links are included. Cross-origin saved-list creation is not implemented.

Validation: node --test test/storefront-bridge.test.js covers native login, request schema, origin/window checks, fresh form state, quantity preservation, replay, uncertain results, account/branch switches, storage failures and route security. Live evidence must be recorded separately.

Recovery: close the pilot and inspect the native cart after any unconfirmed add. Do not automatically retry, empty a cart, or remove unrelated products. Remove only the known newly created test line. To disable new pilot sessions remove the conditional StorefrontBridge.js loader from headermodern.js; the module and route can then be removed in a follow-up release. Existing sessions can close/reload the pilot.
