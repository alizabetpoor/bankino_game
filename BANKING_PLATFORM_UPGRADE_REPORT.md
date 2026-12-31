# Bankino Banking Platform Upgrade

## What Changed

The home page now leads with banking practice, then offers a separate supervised banking demo. The Persian RTL navigation shares the existing logo and cream, gold and teal design tokens. `/game` prioritizes the branch and uses the existing 3D controller, camera, city geometry and NPCs. The game still preserves old balances, inventory, home customizations, jobs, bicycle, checkout and legacy missions; those are not prerequisites for lessons.

The new skill map has 11 chapters: account introduction, balance and ledger, deposits, recipient-verified transfer, card, ATM, online payment and dynamic password, savings, loans/installments, security, and account management. Starting funds are scripted. Progress comes from practice and badges, not earnings, purchases or real spending. The lesson path uses its own browser save and ledger. The online lesson reuses the existing simulated gateway and OTP timer without spending legacy coins or updating demo balances. Borrowing, continuing to save and choosing a cheaper product award the same lesson badge.

`/bank`, `/marketplace` and `/parents` use the separate demo backend. The child can review and request a transfer or fictional product; the parent reviews the exact terms, can approve or decline, and separately executes approved demo requests. The resulting demo receipt and status are visible in both dashboards. Parents can see skills only after the child shares them. `/messages` is a practice inbox with guidance and the demo status link, not a messaging service.

## Run the Competition Demo

With Node 24 and the dependencies installed:

```sh
export BANKINO_DEMO_PARENT_KEY="$(openssl rand -hex 32)"
npm run dev
```

Open `http://localhost:3000`. The game works without configuration; the supervised demo is off unless a 24–256-character presenter key is configured. Share the key only with the adult presenter. For a public HTTPS test host behind a reverse proxy, set `BANKINO_DEMO_ORIGIN` to the trusted public origin. `BANKINO_DEMO_DB_PATH` overrides the default ignored `bankino-demo.sqlite` file; use durable host-local storage and delete or rotate the test database when no longer needed.

1. In the child browser, enter `/game`, create a game character and take the branch shortcut or walk to the bank. Open a practice account with مهتاب. Buy the practice notebook, read the remaining balance, receive the allowance, and review a transfer of 20 game coins to مینا. The wrong recipient or amount can be corrected before any debit.
2. From the transfer receipt, open `بانک من`, start the demo, and obtain the family code. The initial 300 demo tomans are unrelated to the game balance. Optionally share badges in the bank dashboard.
3. Open the marketplace and review the fictional notebook at 35 demo tomans. Send the request. No demo funds move at this step.
4. From a separate profile or private window, open `/parents`. Sign in with the family code and presenter key. Review and approve the purchase, then separately confirm its demo execution.
5. In the child marketplace, refresh status to see the demo receipt, order tracking and balance of 265 demo tomans. Parents can advance fictional fulfillment and review the ledger and any shared badges. No package is sent.

## Verification and Limits

- `npm test`: 24 tests passed, including the 14 baseline tests, 3 new lesson tests and 7 demo backend tests. Coverage includes wrong roles and family scope, stale terms, separate and duplicate execution, expiry/rejection, insufficient balance, invalid recipients, persistence, OTP rules and legacy game behavior.
- `npm run lint`, `npm run typecheck`, `npm run build` and `git diff --check`: passed after the integrated changes. A live Next.js HTTP smoke test exercised separate child and parent login, approval with no debit, and separate purchase execution.
- Headless Chrome with two isolated 390 × 844 browser contexts exercised the branch through its non-WebGL fallback, account and balance badges, badge sharing, child-role denial at the parent entry, marketplace request, exact approval, execution, fictional shipping and delivery, receipt and updated child balance. No horizontal overflow was observed on the tested lesson, dashboard and marketplace pages. The full 3D WebGL path, physical mobile devices and full lesson chain were not covered by that run; transfer and savings rules were tested separately.
- Current parent controls are approval and status only, with presenter-managed fictional linking. Real identity, limits, allowed merchant/recipient management, service freezing, scheduled notifications, separate hosted checkout, multi-item cart, address handling, returns/refunds and settlement reconciliation are not implemented. The educational ATM provides a guided balance/withdrawal path rather than every possible ATM action. The original world is reused rather than adding a dedicated 3D building for every lesson.

See [product audit](PRODUCT_DIRECTION_AUDIT.md), [integration architecture](BANKING_INTEGRATION_ARCHITECTURE.md), and [production checklist](PRODUCTION_READINESS_CHECKLIST.md).
