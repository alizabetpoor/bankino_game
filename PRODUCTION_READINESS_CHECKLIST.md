# Bankino Production Readiness Checklist

**Status: competition demo only. Not approved to handle real money, real identity or real fulfillment.**

## In Place for the Demo

- [x] Educational coins and demo ledger separated; no real-money execution path.
- [x] Isolated fictional families, role-scoped sessions and server-enforced request access.
- [x] Exact-term approval, separate execution, expiry, deduplication and atomic demo debit/receipt/audit.
- [x] Shop and order tracking marked fictional; no address, live merchant or payment integration.
- [x] Server-side input validation, rate limits, no-store responses, and private session cookies.

## Required Before Real Banking

- [ ] Secure an authorized banking/payment partner. Verify API contracts, canonical units, supported products, service eligibility, sandbox fidelity and binding provider responsibilities.
- [ ] With qualified legal and provider teams, verify Iranian banking, payment, identity verification, minor-account, privacy, electronic commerce, advertising and consumer protection rules that apply to the deployment. Verify parental consent, meaning of account ownership, permitted transfer limits, refunds and complaints.
- [ ] Replace presenter credentials with verified identity and independent authentication for both roles. Implement verified parent-child linking, revocation/custody handling, strong authentication and step-up for financial approvals. Keep all child-initiated real outgoing transfers approval-required for MVP.
- [ ] Design a separate production database and secrets, secure deployment defaults, migration/rollback, encrypted backups, recovery/retention, least-privilege operations, access review and alerting. Add production throttling, durable audit review and incident response.
- [ ] Validate server-side eligibility, balances, recipient/merchant permissions and spend limits; add freezing, parental controls and safe updating of limits.
- [ ] Implement provider-hosted payments, verified webhooks, asynchronous idempotent execution, exception handling and reconciliation. Never store real payment credentials or create real lending for children.
- [ ] Verify marketplace stock, price, address access, vendor eligibility, regulated and age-appropriate categories, delivery confirmation, cancellation, returns and refunds with authorized vendors.
- [ ] Test at the provider integration boundary, including duplicate events, stale consent, timeouts, mismatched amounts, partial failure, refunds and recovery. Complete independent security, privacy, accessibility and regulatory reviews before authorizing a launch.
