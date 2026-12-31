# Supervised demo marketplace payment

## Existing behavior and fix

| Area | Pre-change status | Action |
| --- | --- | --- |
| Product catalog, cart quantities, immutable quote, retry after lost acknowledgement | COMPLETED | Preserved the existing marketplace and its server-priced checkout review. |
| Supervised approval | PARTIALLY_IMPLEMENTED | Kept family and role authorization, pinned terms, and time limits. Added the path from a pending request to cancellation, rejection, or separately authorized checkout. |
| Supervised online gateway | BROKEN | Removed direct purchase execution. Reused the existing payment form for the approved request, with a server-issued demo OTP. |
| Educational card and gateway | COMPLETED | Preserved educational `/payment`, practice checkout, card artwork, fictional values, and month-right/year-left display. |
| Successful return and persistent receipt | NOT_IMPLEMENTED | Checkout navigates to `/marketplace?receipt=<request ID>`. The URL selects a record; it does not establish success. |
| Order status and tracking | PARTIALLY_IMPLEMENTED | Preserved simulated preparation, shipping and delivery transitions and exposed linked tracking after payment. |

## Flow and authorization

1. The child reviews the server-priced cart, shipping and total and sends it to the linked parent. Editing the cart does not edit an existing approved request.
2. The parent confirms or rejects the immutable request. Neither changes the balance. Only the child can open an approved purchase in `/marketplace/pay/[requestId]`. The form appears after the server verifies the session, family, request, current catalog terms, timing, balance and applicable limits.
3. The child enters the fictional card credentials and requests a six-digit, 60-second code in the on-screen phone. The server binds the code to the child's payment session. A new code replaces the prior code; a paid or cancelled checkout invalidates its code. Failed attempts do not deduct money or confirm an order.
4. The successful SQLite transaction records one debit, the updated balance, payment receipt, simulated fulfillment and notifications. Duplicate submission cannot produce a second debit. Cancelled checkout preserves otherwise valid approval for retry.
5. Marketplace return and subsequent reloads read the paid receipt through the role-scoped snapshot. The receipt shows merchandise, amounts, merchant, payment time, references, the masked educational card number and the post-payment balance. Fulfillment remains simulated.

## Verification

- The live Chrome smoke check opened independent mobile-width and desktop-width sessions, added a product through the cart UI, blocked a pending direct checkout link, approved in the parent UI, entered the demo card and dynamic password, confirmed that a wrong OTP did not debit, and paid successfully. It verified marketplace navigation, the receipt after reload, one ledger debit, notifications, and the tracking link. This was emulation, not a test on a physical mobile device.
- The HTTP/SQLite suite covers immutable terms, expiry, availability and balance checks, role/family isolation, wrong and stale OTP, cancellation/reopen, competing or duplicate payment, transaction rollback, and persistence. Old settled purchases remain in ledger history and are not represented as if they used the new gateway.
- The dashboard shows payment available, in progress, failed, cancelled, and paid separately from the approval and fulfillment states. A verified failed attempt can notify the parent without recording a debit. All 50 automated tests, TypeScript, ESLint, and the production build passed.
- No actual merchant, shipping provider, SMS, or real payment integration is present.
