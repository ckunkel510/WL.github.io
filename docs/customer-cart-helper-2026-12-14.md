# Customer-directed cart helper

The customer requested add, quantity-change and removal help followed by checkout guidance, with card entry and final order submission left to the customer. The new runtime is `wl-cart-chat.js`; the existing `wl-chat.js` remains the ordinary entry until native preview checks are complete. `headermodern.js` selects the new runtime only for `wlCartHelper=1`. This is a verification stage within the authorized release, not a rollout of the private storefront pilot. Its gates and paused suggestions stay unchanged.

## Customer behavior

An explicit exact-SKU add can resolve through the existing public product search without waiting for an AI reply. The native-session helper then shows a separate item/quantity/price/unit review. Quantity changes and removals use an exact cart code or an explicit customer-selected line. Every mutation requires its own deliberate confirmation. Ambiguous bulk/partial removals and invalid quantities do not silently become a different action. Cancel and negated chat requests stop the review.

Native product forms, current customer price, selling unit, fresh cart forms and the existing session remain authoritative. The helper rechecks identity, branch, price and the full basket before POST, uses the same account-scoped browser lock as Quick Buy/private storefront plus its own shared lock, and proves the complete expected basket afterward. Global uncertainty records block another change after an unconfirmed send. An exact expected basket can reconcile without resending. Otherwise the customer can review current quantities and explicitly discard the old request, which is never replayed. Storage or lock failures fail closed.

No full cart, account headers/identifiers, native tokens, addresses or payment fields are sent to AI or the public API. Only the explicitly requested product code reaches the existing public product search. Same-origin POST targets are restricted to the native product AddProductButton or one cart-line refQty/del action. Unsupported/configured/cut/pallet lines use native controls, and existing purchase exclusions are respected. The helper does not alter a basket while native checkout is open.

Checkout guidance follows the presence of native details, shipping, payment and final-review controls. It never reads payment values, fills card fields, accepts terms or clicks final submission. Customer confirmation updates the cart; only the customer completes the purchase.

## Validation and rollout

Initial focused checks: 69 pass. Full candidate after integration/recovery checks: 1,236 tests, 1,233 pass, the same three pre-existing failures as the released base (owned Buy Now header pattern, analytics PDP-option pattern, smart-search version pattern). The latest helper suite has 21 passing checks, including sentence punctuation, strict quantities and raw native cart descriptions.

Local browser fixture using actual DOMParser/native-shaped HTML: explicit-SKU review opens; confirmed add2 -> set5 -> remove, with an unrelated quantity4 line preserved. A changed native price stops before POST. The checkout observer changes guidance when native steps change, and payment/final-review guidance stops at the customer boundary. Helper layout inspected at390px and820px. The fixture is simulated evidence.

Real guest preview: exact SKU1441328/PID3890 add2 at native $7.69/ea -> set5 at $38.45 subtotal -> remove all5. Every edit used its own review and confirmation; the empty starting basket was restored. The cart guide correctly described native sign-in/guest checkout and customer-only payment/order submission. Authenticated test-account and native checkout-step verification remain required before ordinary entry changes. No order/card transaction is part of testing.

Rollback: revert the helper rollout commit through normal Pages deployment. Native cart changes already confirmed by customers remain their valid cart state; do not attempt mass restoration. Disabling this helper must not clear uncertainty receipts or touch the private storefront pilot.

Native preview found WebTrack also assigns `.shopping-cart-item` to the noninteractive Product/Stock/Price/Quantity/Total heading. The first guest add reached native quantity2, then verification stopped rather than treating that header as a product. The parser excludes only that exact heading; other unreadable rows still fail closed. A regression covers both cases. The persisted request reconciled against quantity2 without sending another add, before the successful quantity/removal checks. Cart-line names now use the raw native description as well as the styled description.
