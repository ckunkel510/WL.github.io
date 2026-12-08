# Progressive shipping approvals

Release state: prepared for review; not approved for production publication.

The owner reviews the private Shipping Approvals sheet. Approved items receive free standard parcel shipping in the contiguous 48 states. “Free with $75 minimum” qualifies when the entire cart's merchandise after discounts reaches $75, before tax and shipping. Pending and Not approved retain existing shipping prices. A Woodson local-only choice blocks parcel shipping for the entire consolidated cart, including while Pending; local delivery eligibility and charges remain separate.

Mixed carts retain the approved items' benefit. Standard shipping is the regular items' independently packed contribution, capped at the current whole-cart standard charge. The actual shipment still packs the full compatible cart together. Customer paid upgrades and custom processing remain payable. USPS/UPS/FedEx preferences are fulfillment hints; this release does not purchase postage or integrate new carrier rates.

A separate reviewed main-branch workflow in wlmarketingdashboard reads Product ID, approval and preferred carrier every five minutes, subject to scheduler delays. It validates the full source and publishes an atomic private policy snapshot using the existing workload identity and sync credential. It never exports costs or notes. PDP messaging and checkout use that same policy. Bad refreshes retain the last good snapshot; after 30 minutes without refresh, parcel free offers fall back to existing prices. Previously known local-only restrictions remain enforced. Existing 15-minute quotes retain their normal expiry.

The existing private fulfillment-claim bridge validates free standard rates for both normal and Quick buy checkout. Approval quotes are stored only against a complete destination and exact catalog weight, never the broad ZIP/weight fallback. Public request fields cannot supply approved flags or arbitrary zero rates. Basket changes invalidate cached approval quotes. The native shipping service codes remain unchanged while customer labels use Standard shipping / Ship to home.

Prerequisites: approve this runtime release and grant Viewer access on the private review sheet to merchant-feed-sync@woodsonlumbermobileapp.iam.gserviceaccount.com. Viewer access covers the whole sheet, which includes internal costs; the workflow reads only the three policy fields. No public sharing and no static credentials are required.

Release sequence: publish the backend and page sources, verify deployment commit and endpoint behavior, publish the reviewed main-branch approval workflow, verify a readable source and successful snapshot activation, then verify the owner's existing selections on product pages and address-specific cart/native shipping screens without submitting an order. Rate backfilling is an independent Codex job; its completion does not disable this approval refresh. Merchant Center shipping configuration/feed publication is separate and must be aligned before advertising free shipping there.

Rollback: revert the runtime release and stop the approval-refresh workflow. Do not modify owner review choices or shopper carts. No order submission is part of this release's verification.
