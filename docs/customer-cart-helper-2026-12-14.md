# Customer-directed cart helper

The customer authorized add, quantity-change and removal help followed by checkout guidance, with card entry, terms and final order submission left to the customer. The canonical runtime is `wl-cart-chat.js`; both older entry names are compatibility loaders, and the ordinary header loads the canonical runtime. The private storefront pilot gates and paused suggestions stay unchanged.

## Customer behavior

An explicit exact-SKU add can resolve through the existing public product search without waiting for an AI reply. The native-session helper then shows a separate item/quantity/price/unit review. Quantity changes and removals use an exact cart code or an explicit customer-selected line. Every mutation requires its own deliberate confirmation. Ambiguous bulk/partial removals and invalid quantities do not silently become a different action. Cancel and negated chat requests stop the review.

Native product forms, current customer price, selling unit, fresh cart forms and the existing session remain authoritative. The helper rechecks identity, branch, price and the full basket before POST, uses the same account-scoped browser lock as Quick Buy/private storefront plus its own shared lock, and proves the complete expected basket afterward. Global uncertainty records block another change after an unconfirmed send. An exact expected basket can reconcile without resending. Otherwise the customer can review current quantities and explicitly discard the old request, which is never replayed. Storage or lock failures fail closed.

No full cart, account headers/identifiers, native tokens, addresses or payment fields are sent to AI or the public API. Only the explicitly requested product code reaches the existing public product search. Same-origin POST targets are restricted to the native product AddProductButton or one cart-line refQty/del action. Unsupported/configured/cut/pallet lines use native controls, and existing purchase exclusions are respected. The helper does not alter a basket while native checkout is open.

Checkout guidance follows the presence of native details, shipping, payment and final-review controls. It never reads payment values, fills card fields, accepts terms or clicks final submission. Customer confirmation updates the cart; only the customer completes the purchase.

## Validation and rollout

Initial focused checks: 69 pass. Full candidate after integration/recovery checks: 1,245 tests, 1,242 pass, the same three pre-existing failures as the released base (owned Buy Now header pattern, analytics PDP-option pattern, smart-search version pattern). The helper checks include sentence punctuation, strict quantities, raw native cart descriptions, single canonical loading from cached entry names and safe refusal of zero/unconfirmed native prices.

Local browser fixture using actual DOMParser/native-shaped HTML: explicit-SKU review opens; confirmed add2 -> set5 -> remove, with an unrelated quantity4 line preserved. A changed native price stops before POST. The checkout observer changes guidance when native steps change, and payment/final-review guidance stops at the customer boundary. Helper layout inspected at390px and820px. The fixture is simulated evidence.

Real guest preview: exact SKU1441328/PID3890 add2 at native $7.69/ea -> set5 at $38.45 subtotal -> remove all5. Every edit used its own review and confirmation; the empty starting basket was restored. The cart guide correctly described native sign-in/guest checkout and customer-only payment/order submission. Signed-in test account at Caldwell: exact SKU6210140/PID14906 add2 at the verified native customer price -> set5 using sentence punctuation -> remove5. All four pre-existing lines and their quantities were preserved and restored. Native guide followed details, shipping service at $9.95, and payment; native required-field validation stayed on details. No payment method/card was selected, terms accepted, or order submitted. Final-review text was checked in the fixture and source, without advancing through payment.

Rollback: revert the helper rollout commit through normal Pages deployment. Native cart changes already confirmed by customers remain their valid cart state; do not attempt mass restoration. Disabling this helper must not clear uncertainty receipts or touch the private storefront pilot.

Native preview found WebTrack also assigns `.shopping-cart-item` to the noninteractive Product/Stock/Price/Quantity/Total heading. The first guest add reached native quantity2, then verification stopped rather than treating that header as a product. The parser excludes only that exact heading; other unreadable rows still fail closed. A regression covers both cases. The persisted request reconciled against quantity2 without sending another add, before the successful quantity/removal checks. Cart-line names now use the raw native description as well as the styled description.


A native price limitation surfaced during testing: the brush returned $0.00 for the signed-in test session even though guest pricing was available earlier. The helper refuses zero/unconfirmed native prices and offers the product page or Woodson staff. It never substitutes the public catalog price for a customer price. Main Tawk instructions now defer cart prices and success claims to the native review/confirmation. A saved and reopened plain-text rule keeps customer replies readable while preserving the existing human-transfer action.

Ordinary customer entry, without a preview flag, loaded v4 and passed add1 -> set2 -> remove2 with all four original lines and quantities restored. The live zero-price fallback offered the native product page or staff verification and left the basket unchanged. The fresh chat reply asked for native confirmation without a catalog-price or success claim.


## Natural follow-ups and review recovery

The original release missed conversational confirmations such as “Yep that’s the one can you add it to my cart.” It also depended on per-tab recommendation storage and discarded a pending review on Back to chat. v5 accepts bounded acknowledgment/pronoun wording, carries only a recent public product identifier/URL across tabs, and uses that shared fallback only when it exactly matches the current native product page. Listing pages, other products, ambiguous recommendations and expired records cannot use the shared fallback. An add reply must still include its grounded product URL for cases without browser context.

Back to chat now preserves only the requested action/item/quantity in memory. The visible Cart review button or the in-chat Open cart review choice reopens a fresh native review without submitting anything. Where-is-the-helper follow-ups can do the same. Cancel discards the request; a confirmed or uncertain mutation cannot be replayed by reopening. Native cart, price, identity, expiry and confirmation checks remain unchanged.

Regression validation: 47 focused checks pass, including the exact M18 wording in a new product tab, mismatched/ambiguous/expired public context, refresh-on-reopen pricing, stale Confirm rejection and cancel behavior. Local DOMParser browser fixture reproduced the phrase and Back to chat/Where is that/reopen flow with zero POSTs. At390px, review width358px stays inside the viewport and the review button remains visible after returning to chat. This is a responsive Chrome check, not an iOS Safari engine test. Live ordinary verification follows deployment.

The live390px check additionally found the informational product-preview card could cover chat after collapsing a pending review. v6 suppresses and clears that card while a review is open or pending, including late linked agent replies. A regression verifies there is no preview fetch/card in that state. The ordinary v5 live test already opened the correct M18 review from the exact conversational phrase in a fresh product tab; no Confirm was pressed before this visual correction.

The preview suppression also rechecks state after an already-running lookup resolves, preventing a slow earlier recommendation from covering a later pending cart review. A separate deferred-response regression covers this race.

Phone chat no longer opens a floating informational preview card; its verified product link and recommendation context remain available. The page Cart review launcher hides while chat is maximized so it cannot cover the composer, and returns when chat is minimized. The in-chat Open cart review choice remains the direct route to a pending review. Existing chat callbacks are chained and preserved.


## Caulk quantity and accessory search correction

Explicit quantities following the selection, including “can you add the second one to my cart? I need 5”, now reach native cart review as five. An ordinal selection waits for one grounded product reply rather than reusing an earlier recommendation. Invalid or excessive quantities are rejected, and a later explicit correction takes precedence.

Caulk-gun search now recognizes the longer “fits that tube” request, caulking-gun wording and the observed “caulk gins” typo. It searches actual guns before generic category navigation and excludes caulk cartridges from those results. Published cartridge capacities are included for compatibility questions; finding a gun does not claim that tube compatibility has been verified. Native cart confirmation and customer-only payment/order submission remain unchanged.

Validation: focused66/66 passed; full suite1247 tests,1244 passed with the same three pre-existing failures (owned BuyNow header, PDP analytics option pattern, Products smart-search version). Syntax and diff checks passed. Cache key20261214-cart-helper-8 refreshes the canonical runtime and compatibility loaders.


## Visual shopping list and website-session pricing

The helper accepts up to ten lines with explicit quantities, such as `5 x SKU 6875504`, pasted in WebTrack chat or the Paste a shopping list editor. Matching progress appears immediately in the page review. Exact SKUs can be selected automatically; descriptions show verified candidates for deliberate choice. Missing quantities, unclear matches and missing products stay visible. The customer reviews the selected subset, native selling units, cumulative quantities and current website-session prices before one Confirm add selected items action. No products are added during matching or review.

The batch rechecks the whole basket, account/store identity and all approved prices before the first native add. It adds sequentially under the existing shared cart locks and proves each change against the complete expected basket. It stops on the first failure or uncertainty, reports confirmed progress and does not replay the list. Supported unit/options/pallet/policy restrictions remain in force. Payment, terms and final order submission remain customer-only.

Product review uses native website prices in the current browser, including signed-in prices, instead of the public catalog price. Product photos use verified public catalog images. Account prices, identity and private baskets stay in the browser and are not sent to the product API or AI. The public API explicitly labels its price basis as public_catalog/customerPriceVerified=false. Tawk instructions direct product price requests to the visual price review and avoid numeric product-price quotes in chat.

Customer catalog storage, published description/specification enrichment and final response formatting now filter internal economics embedded in text as well as unknown fields. Tests cover Cost, COGS, supplier/vendor/dealer pricing, margin and markup, including encoded/zero-width text. Ordinary selling prices and customer-facing product facts remain available. No internal cost feed or additional service credentials were connected.

Validation so far:78 focused checks passed. The native-shaped browser fixture passed ambiguous choice, missing-item exclusion, native-price review and one-confirmation ten-item add with quantities1–10 while preserving an original basket line. Phone390px review inspected and viewport reset. Live signed-in verification follows deployment. Cache key20261214-cart-helper-9.

Full validation:1254 tests,1251 passed, with the same three known baseline failures (owned BuyNow header, PDP analytics option pattern and Products smart-search version).78 focused checks passed. Source syntax and diff checks passed.


## Automatic visual product browsing

Verified product replies now open the Woodson product-detail view automatically on WebTrack, without adding anything. The view shows the photo, SKU, current website-session price, published description/features and expandable named specifications. It offers an optional native add review and Back to chat. The product body scrolls independently so the return control stays available on phones without covering other actions. Full product page remains available.

Generic photo/price follow-ups to recent verified products reuse public product context and read the current native price; they do not require another product search from the browser. New named products and expired contexts cannot reuse that shortcut. Auto-open is suppressed during pending cart/list review, and returning to chat cancels late visual rendering. Product choices preserve the agent’s displayed order. No add, quantity, removal or checkout POST occurs merely by browsing.

Review of the lumber tests also exposed a class mismatch: a broad dimensional post search could return a solar post cap. Dimensional post requests now filter actual posts/lumber, preserve material and length, and ask for missing length/material. Requests explicitly seeking post caps/hardware retain their own search behavior.

Focused84checks passed. Full1260tests/1257passed with the same three pre-existing failures. Syntax/diff checks passed. Native-shaped phone visual verification and live checks follow the final layout adjustment. Cachekey20261214-cart-helper-10; tool schema12.3.

Final local verification:84 focused checks passed; full1260/1257pass with the same3baseline failures. The phone390px and tablet820px browser fixture verified automatic image/native-price/facts/specification view, independent body scrolling with an unobstructed Back to chat footer, direct photo/price follow-ups, and optional ten-unit add review. Native POST count remained zero throughout browsing and cancelled review.


## Chat price source correction

A live photo/price follow-up test showed the AI could still quote a public catalog price despite the no-price instruction, while the visual card correctly displayed the native signed-in price. Ordinary chat search and both action responses now omit numeric catalog price/sale-price fields and amounts in generated answer lines, explicitly requiring website-session pricing. The separate storefront serializer and marketing candidates keep their existing public catalog behavior. Verified photo URLs stay structured for the local visual view, without adding image-file links to the chat answer. Native pricing, confirmation and cart mutations remain unchanged.


A final live timing test found a local photo/price card could reopen after Back to chat when the AI later repeated its product URL. The callback now records locally handled visitor turns and suppresses redundant automatic opening for those turns. A newly named product still opens normally. This does not change manual View product details, native pricing, cart review or mutations. Cachekey20261214-cart-helper-11.


## Direct product-card add and automatic category browsing

The user explicitly requested removing the second review after entering quantity in the visual product popup. The card now offers Add to cart: that deliberate click performs the native add and shows verified success. Native quotes are bound to the shown product, account/store identity, price, unit and a short expiry. A one-use quote is consumed before the add; changed price/account/store, invalid quantity, concurrent actions and uncertain sends stop without replay. Existing native form, locks and whole-basket verification remain authoritative. A confirmed result updates the visible cart line-count badge. Chat-requested edits and batch lists retain their existing confirmation. Payment, terms and order submission remain customer-only.

One grounded product-group result opens the actual native category page automatically with a persistent Return to chat control. Same-origin category URLs and supported query fields are validated; ambiguous groups stay in chat for customer choice. Pending cart/list reviews block automatic navigation. Old single-product context is cleared before category navigation. The return control survives category navigation, hides while chat/product helper is open and preserves the Tawk conversation. Cachekey20261214-cart-helper-12; tool schema12.5.

Validation:93focusedchecks passed; full1,269tests/1,266pass with the same3pre-existing failures. Phone390px native-shaped fixture added quantity5 with exactly one button click/one POST and preserved the original line. At820px, a changed native price blocked the next add without another POST. Group URL allowlist, single/ambiguous/pending navigation, Return to chat restore/hiding, one-use quotes, expiry, account/store/price/unit changes, double-click and uncertain-response regressions passed. Live verification follows deployment.

## Wix shopping entry and lumber follow-up correction — December15

The user authorized extending the public chat shopping flow to woodsonlumber.com and reported a generic2x4x8 request showing only treated lumber, followed by an unnecessary product-choice question after asking for five. Live Wix reproduction showed only one treated SKU plus three repeated details buttons, while the public API already returned yellow pine, treated and cedar.

The existing Wix shared header now loads the canonical chat callbacks. Shopping actions move to the first-party native WebTrack surface with only a bounded action, verified product identifiers/SKUs and quantities in a one-time fragment. The fragment is cleared before processing; it cannot submit a cart change, payment or order. Account identity, native prices, baskets and chat history are not transported. Product comparisons, single-item adds, cart review, quantity/removal, list entry and checkout guidance use the existing native helper after handoff. Pasted lists resolve public candidate IDs before transfer; native lists preserve quantities and require deliberate choice for descriptions and the existing confirmation. Only customer-safe product search adds exact Wix CORS origins, without credentials. Private storefront pilot gates remain unchanged.

A single displayed product is remembered on arrival, so an add-five pronoun follow-up keeps that exact item and quantity. Multiple choices clear old single-product context. Generic nominal lumber responses explicitly flag material choices, start with framing and require every returned material/SKU/URL to be presented, followed by one shared details button. Explicit treatment/material queries retain their constraints. Wix and native page-context updates clear stale product attributes.

Validation:110 focused checks pass. Full1,280tests/1,277pass with the same three pre-existing failures. Browser simulation verified Wix exact-SKU add5 arrives at native review5 with no POST during navigation, one customer confirmation adds exactly5 while preserving an existing line, one-product handoff supports add5of them without another selection, and a two-line list transfers quantities without mutation. Live deployment/handoff and AI wording verification follow release. Cache20261215-cart-helper-13; tool12.6.

Wix startup follow-up: Tawk captures API callbacks during its own startup. For an already initialized widget, the Wix bridge listens to the corresponding DOM events emitted by the current Tawk widget; earlier loading still uses API callbacks. Only one transport is selected per page, preventing duplicate handling. No cart mutation or payment behavior changes.

Wix event transport is now selected whenever DOM events are available, including early startup before Wix can replace the API object. Grounded agent and system replies share the same strict URL parser and navigation guard. DOM diagnostics expose only bridge version and transport, never chat text or account data.

Product handoffs now enter the first verified ProductDetail.aspx page, including comparisons. The bare native Products.aspx page normalizes its URL during startup and lost the first handoff in live testing. All candidate IDs remain in the validated fragment; the destination still opens the same comparison helper without adding anything.

Chat placement: user requested matching, more visible placement without covering shopping controls. Both sites use a white/gold Chat & product help button in the maroon top header, shortened to Chat & shop on phones. Wix keeps an in-flow top strip on narrow screens and hides the floating widget only after its API is ready. Existing Tawk engine opens normally; minimizing hides the floating widget and returns focus. Desktop1920 and responsive390/820 fixture geometry passed, both390chatcontrolsopen/minimizepassed, nohorizontaloverflow. No Wix draft publication or checkout behavior change.
