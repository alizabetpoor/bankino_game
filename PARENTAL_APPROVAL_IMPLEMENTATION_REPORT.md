# Bankino parental approval

## Pre-change audit

| Area | Status | Finding |
| --- | --- | --- |
| Demo storage, sessions, roles, and account separation | COMPLETED | SQLite owned balances, immutable requests, audit entries, and role-scoped opaque cookies. World and banking-practice balances lived in separate browser saves. |
| Competition family linking | PARTIALLY_IMPLEMENTED | Operator key and random family code allowed a separate parent session, but did not verify real-world parent identity or provide child recovery. |
| Request creation, approval and rejection | PARTIALLY_IMPLEMENTED | Immutable cart terms and separate approval worked, but history had no rejection explanation or child cancellation. |
| Marketplace settlement and gateway access | BROKEN | An approved order could be debited by direct child confirmation or parent execution without any gateway or OTP interaction. |
| Dashboard and announcements | PARTIALLY_IMPLEMENTED | Balance, transfers, decisions, some history and optionally shared badges were available. The child audit feed required refresh; there was no durable notification read state or parent approval counter. |
| Allowance and enforceable financial settings | NOT_IMPLEMENTED | No deposits or configurable supervision settings beyond fixed operation constraints. |

The visual-reference inventory records fourteen source JPEGs in `ui_refrence`: thirteen scenes and the original Bankino logo. The update uses its documented cream paper, gold buttons, turquoise card and phone, illustrated merchandise, and green success treatment. Original source assets were not altered. This session inspected the catalog of files and the existing per-image visual review in `UI_REFERENCE_REPORT.md`, not a new individual visual rendering of all fourteen.

## Implementation

- `/parents` retains the independently authenticated fictional role and adds account overview, approval review, rejection notes, unread notifications, ledger filters, allowances, limits, and shared skill summaries. Purchase authorization cannot debit money or execute the child's purchase.
- Linked role sessions exchange no frontend role switches. The parent opens a distinct browser profile, signs in with the child's family code and the operator-held demo key, and sees only that family's records. Cookies are HttpOnly, sessions expire, and mutations are same-origin and rate-limited. Loopback development and explicit externally hosted configuration retain the existing security gates.
- The account snapshot provides role-scoped notification history; browser polling updates active views without manual reload. Read and unread markers persist. Notifications can link to a specific request. No SMS, browser push, or external delivery is provided.
- The ledger distinguishes opening balance, allowance, outgoing marketplace payment, and existing supervised fictional transfer. Educational balances and penalties do not enter this ledger. Allowance uses a confirmation and an idempotency key. Configured spending limits and restrictions are enforced server-side.
- School reporting shows shared skill IDs as progress only, not transaction authorization or behavioral monitoring. Educational savings remain separate from the supervised demo balance.

## Verification and limits

- Two independent Chrome contexts (child at 390 px, parent at 1280 px) completed a live purchase beginning with child account creation, parent login, and child request. Parent polling surfaced the request without refresh; approval did not debit the balance. The accepted payment was visible in both authoritative snapshots.
- A second two-context browser run verified rejection with a reason, exact request navigation, polling and persistent read marks in Messages, payment cancellation and retry, cancellation of the underlying approval, financial limits, allowance, and the live child profile summary. Desktop and mobile-sized views were checked for horizontal overflow.
- SQLite integration tests cover role and family isolation, notification scope, decisions, allowance idempotency, changes to spending controls, session policy and resolution races. See the [marketplace report](MARKETPLACE_PAYMENT_FLOW_REPORT.md) for the checkout path.
- Final integration: `npm test` (50 passing, 14 demo banking tests), `npm run typecheck`, `npm run lint`, and `npm run build` passed.
- This is an operator-controlled demo, not verified parental identity. It has one fictional child per family, no scheduled allowances or account recovery, and no real account linkage or banking provider. Do not treat the parent key as a production credential model. No external notification preferences, real shipment, refund, or currency conversion are offered.
