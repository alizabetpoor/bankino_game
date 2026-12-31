# Bankino Banking Integration Architecture

## Environment Boundaries

| Environment | Amount and authority | Operations and persistence |
| --- | --- | --- |
| Education | Whole `سکه بازی`; Redux is authoritative only for the browser exercises. | `/game`, `/learn`, and `/payment`. The legacy `bankino-world-v1` save and new `bankino-practice-v1` lesson save are independent. Fixed fictional card and simulated OTP never leave the browser. |
| Supervision and commerce demo | Whole `DEMO_TOMAN`; display `تومان نمایشی`. The server owns balances, permissions, terms and receipts. | `/api/demo` over same-origin requests. Separate SQLite family, session, request, ledger, audit and idempotency records. No banking network calls, checkout redirects, or shipment integrations. |
| Authorized banking | Not implemented. Provider contract must specify canonical currency and unit. For a provider that requires IRR, use integer rials on the server; do not assume that a provider uses that unit until confirmed. | Separate verified identities, endpoints, database/credentials and production configuration. There is no real banking route or environment switch in the demo. |

There is no exchange rate, cross-environment balance total, or path from coins to demo or real money. The only optional cross-boundary data is a list of known educational skill IDs, explicitly shared by the child for display. This is unverified browser data and cannot affect authorization, a ledger, or eligibility. For an IRR contract, convert displayed whole toman to rial by multiplying by 10 with integer arithmetic. When displaying a rial balance that is not a multiple of 10, retain the remainder explicitly rather than rounding it away. Never infer a unit from a value or use floating point for amounts.

## Demo Request Lifecycle

1. Start an isolated fictional family in `/bank`. The child receives a random family reference and an opaque HttpOnly session. The separate `/parents` entry requires the family reference and an operator-held key to create a parent session. It does not verify actual parenthood or identity.
2. The child submits a recipient and integer amount, or a catalog item ID. The server validates input, looks up recipients/merchants and computes fees and total. The request stores immutable terms, a revision and digest, and a 30-minute expiry.
3. Only an authenticated parent scoped to that family can approve or decline. Approval checks the exact stored revision and digest; it creates no debit. New terms require a new request and approval. Expired or declined requests cannot execute.
4. A separate parent operation executes approved terms. It rechecks expiry, catalog availability/price/merchant, and balance. A single SQLite transaction records the debit, receipt, status, and audit trail. The scoped idempotency key and unique ledger request reference prevent duplicate debits. The demo records a fictional transfer debit, not an account-to-account settlement at a provider.
5. A demo purchase can move from processing to shipped to delivered as a simulation only. The child refreshes the status in `/bank` or `/marketplace`. No address, provider payment, parcel, or real delivery is involved.

Requests validate origin and JSON shape, cap bodies, and reject insecure non-local access. HTTPS uses a `Secure`, `HttpOnly`, `SameSite=Strict` host cookie. Secrets stay on the server; session tokens are hashed at rest. Login and mutations have SQLite rate limits. Session expiry and authorization are checked server-side, and errors do not include payment secrets. SQLite is intended for a single durable demo host, not a distributed production ledger.

## Future Adapter Contracts

Define separate production interfaces once providers are selected: `AccountProvider` for owned accounts and balance read, `TransferProvider` for initiation and status, `CardProvider` for masked metadata and permitted controls, `PaymentProvider` for hosted checkout and verified events, and merchant/order/shipping/notification adapters for provider-confirmed status. Keep educational simulation local, the demo adapter bounded to fictional data, and production adapters separately deployed and disabled by default. Do not send demo cookies, family references, request IDs, or currency codes to a real provider.

An authorized execution worker must verify ownership, limits, exact consent, and pricing/stock again, then submit with an immutable provider idempotency reference. Timeouts and unclear responses enter reconciliation; do not debit, retry blindly, or claim completion. Validate signed webhooks with replay defense, reconcile using authenticated provider status, and mark completed only on provider confirmation. Do not collect real PINs, CVV2, or OTPs in Bankino. There is no real lending in scope.
