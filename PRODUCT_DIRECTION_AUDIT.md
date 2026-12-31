# Bankino World: Product Direction Audit

## Baseline

The existing Next.js App Router app uses React 19, TypeScript, Redux Toolkit, Sass, Three.js and React Three Fiber. `/` and `/game` mounted the same game; `/payment` was the only other product surface. `npm test` on Node 24 passed all 14 baseline tests. This is a source and existing-test audit, not a claim that all legacy flows were re-tested in a browser.

Status here describes the starting project. `COMPLETED` means functional in its original scope, not that the revised brief is met.

| Feature | Classification | Baseline status and decision |
| --- | --- | --- |
| App shell, RTL, logo | CORE_BANKING | PARTIALLY_IMPLEMENTED: Persian RTL and shared tokens; no platform navigation. Preserve logo and add a common child entry. |
| 3D places, NPCs, camera, movement | SUPPORTING_GAMEPLAY | COMPLETED: `LifeWorld`, `Models`, `city`, `life` implement R3F world, keyboard/touch, queued navigation, collisions, orthographic camera and 3D props. Reuse controls, prioritize bank visits. Older `City` is not the main renderer. |
| Practice account, card, balance and ledger | BANKING_EDUCATION | PARTIALLY_IMPLEMENTED: `MissionPanel`, `VirtualCard`, `BankLife`, Redux wallet and savings. Balance filters and transactions exist, but the ledger has limited detail and no dedicated banking app. |
| Deposits, transfers and ATM | BANKING_EDUCATION | PARTIALLY_IMPLEMENTED: can move coins between wallet and savings; ATM is an express bank panel. No recipient, peer transfer, fee review or ATM card workflow. |
| Shop, gateway and dynamic password | BANKING_EDUCATION | COMPLETED in legacy scope: fictional orders, exact fictional card validation, 60-second OTP in memory, retry, receipt and cancellation. Progress and funds can gate access. Keep legacy checkout; provide independent training access. |
| Savings, bicycle, budgeting, fraud | BANKING_EDUCATION | PARTIALLY_IMPLEMENTED: fixed bicycle target, budget allocation, suspicious message and amount-mismatch lessons. Add independent goals and skills; retain older content. |
| Loans and installments | BANKING_EDUCATION | NOT_IMPLEMENTED: the kite investment activity is not a loan workflow. |
| Mission atlas, XP and inventory | SUPPORTING_GAMEPLAY | COMPLETED in legacy scope: `MissionMap`, `missions`, `gameSlice`, `items` drive sequential missions, XP and equipment. Keep as optional; do not make earning or spending an educational gate. |
| Lemonade, bakery, retail, gardening, delivery | SUPPORTING_GAMEPLAY | COMPLETED: `workbench` and `JobWorkbench` have real mini-games and award fictional income. Demote to optional practice/entertainment. |
| Home needs, furniture, outfits and décor | UNRELATED_GAMEPLAY | COMPLETED in legacy scope: `life`, `LifePanels`, `gameSlice`. Preserve placement, items and saved progress; remove these from the primary objective. |
| Child bank, parent controls, identity, roles and linking | CORE_BANKING | NOT_IMPLEMENTED: no prior authenticated dashboard, account ownership or authorization. |
| Backend, database, APIs, provider and real-money security | CORE_BANKING | NOT_IMPLEMENTED: no server financial/API routes, database, credentials, provider, payment processing, webhooks or reconciliation. Add only isolated demo infrastructure. |
| Marketplace approvals, fulfillment and tracking | CORE_BANKING | NOT_IMPLEMENTED: existing orders are game-only. Use separate fictional merchants, requests and fulfillment. |

No baseline feature is classified `BROKEN` on the evidence collected; missing features and scope gaps are recorded above. Existing browser saves use `bankino-world-v1` and `restoreSave`; neither that storage nor Redux can authorize or fund a demo operation.

## Designer References

Inventoried every file in `ui_refrence` and verified dimensions: 13 landscape JPEGs (1500 × 844) and one original square logo (1024 × 1024), with no layered files or fonts. Image tools could not display the assets in this session; individual asset appearances and mappings were cross-checked against the repository's [visual inspection report](UI_REFERENCE_REPORT.md). That report covers all 14 originals: school, coastal town, account book, OTP phone, budgeting chests, cart, bicycle showroom, gateway, mission atlas, backpack, security comparison, payment receipt, workshop and logo.

Use the original web logo derivative without redesign, cream paper, teal banking surfaces, gold actions, wood-edged lesson cards, red dotted paths, visible status text, and receipt styling. Reuse the independent coastal illustration for atmosphere only. All forms and controls must be functional, not mockup images.
