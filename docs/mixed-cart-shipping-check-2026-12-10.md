# Mixed-cart packing correction

Release state: owner approved production release and rechecking on December 10, 2026. Production verification is required after deployment.

A live checkout test found that six Kwikset Cove knobs (8215) with one 20x25x1 filter (20322) offered no parcel shipping. Both items quote individually. The cartonizer tried each stock carton and each product's individual custom carton; none could accommodate both shapes, so it rejected the cart before requesting UPS rates.

When all existing candidates fail, the correction derives one additional custom-carton candidate from the largest oriented dimension on each axis across the actual catalog items. The existing placement, package-weight, length and girth checks must still succeed. Existing successful candidates are preserved. For the reproduced cart, the verified result is one 26x21x4-inch carton, seven units and 7.76 pounds including the existing 0.5-pound tare.

This does not override product package-review or local-only restrictions, change approval selections, create a free-shipping rule, or change the paid-upgrade calculation. Quantity-one merchant projections retain their existing candidates. Regression coverage checks the reproduced geometry, $75 qualification below/above the threshold, paid upgrades, existing mixed-cart candidates and oversized exclusions.

The signed-in audit also observed one WebTrack database execution timeout while advancing a filter-only order to shipping; the same transition succeeded on retry. That external timeout has not been corrected by this packing change. No orders or payments were submitted.

After release, re-run the reproduced mixed cart at the native shipping-and-total step, then remove the test items and restore the original cart. The original approval audit passed; the mixed-cart production recheck remains the release verification step.
