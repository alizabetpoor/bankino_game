# Bankino Test Feedback Fixes

## Starting Point

The v1.5 baseline passed all 24 existing tests. The review covered the App Router pages, shared practice checkout and card, player profile and save restore, the child/parent dashboards, server demo authorization and ledger, and both the 11-skill banking curriculum and the optional legacy missions. The educational checkout and demo purchase flow are separate: the former uses a fictional card and browser state; the latter uses role-scoped server sessions and a SQLite ledger.

| Reported issue | Cause in the baseline |
| --- | --- |
| Expiration date appeared in the wrong order | The graphical card explicitly rendered month before year inside its left-to-right field. Payment validation already treated the two values separately. |
| No personal card on the profile | The reusable card was mounted in some lessons and checkout but not in the profile or supervised dashboard. Its holder text was optional at each call site. |
| Inactive Bank and Marketplace | The demo API returned `enabled: false` unless a server-side presenter key had been configured before starting Next.js. |
| One product per purchase | The backend approved immutable terms for a single catalog item, with no cart quote or quantity model. |
| Lessons lacked durable outcomes | Several correct/incorrect decisions were component-local feedback. Refresh lost the scene, and there was no persistent correction or bounded educational penalty policy. |

## Design References

Inventoried the entire `ui_refrence` directory: thirteen 1500 × 844 reference images and the 1024 × 1024 original `logo.webp.jpeg`. The [reference inventory](UI_REFERENCE_REPORT.md) records the visual mapping for all fourteen. The original file was not modified. The existing web logo and coastal artwork are the only preexisting deployed image assets; there were no deployed GIF, sprite, Lottie or standalone product pictures to reuse. The card, shop and learning panels follow the reference themes: teal card faces, cream receipts, gold controls, phone messages and clear visual status badges.

## Card and Profile

The same component renders the fictional card in the profile, My Bank and checkout. It reads the browser's existing player name and card design, with no hardcoded cardholder name. Optional controls reveal field explanations, show the reverse and switch between three designs. The rendered expiry reads `99 / 09` in an isolated left-to-right run, while the values submitted by the form remain `expirationMonth: "09"` and `expirationYear: "99"`. Card number, CVV2 and OTP are isolated; input stays LTR and normalizes Persian or Arabic-Indic digits. No card entry is used for supervised demo payments.

## My Bank and Marketplace

Use Node 24 and run `npm run dev` from the project directory. The default launcher binds to loopback and sets up an independent, randomly generated local presenter key. It exposes the key only in the local terminal or writes it to a temporary private file and prints the path for the operator. Use the child account's family code and the operator's key from a separate browser profile or private window at `/parents`. Shared or production deployments still require explicit server configuration and HTTPS; no default credentials are shipped.

My Bank uses the SQLite-backed balance, requests, notifications and filterable ledger. Educational savings and goals are labeled separately and do not spend demo tomans. The illustrated demo catalog supports product details, quantity, cart persistence, a server-generated quote, review, parent decision and order tracking. Cart data in the browser is a draft only. The server seals canonical line items, quantities, merchant, price and total in the request. Approval binds its exact revision and digest and does not debit the account. The owning child can separately confirm payment on an approved cart. The server checks catalog and available funds again and atomically writes one debit, one receipt and one order status. Idempotent retries after a lost response reuse the same request rather than creating another. The fulfillment timeline is explicitly simulated, with no collection of addresses or payment credentials.

Seven original local SVGs cover books, school supplies, toys, art, sport, tabletop puzzles and technology accessories. The product detail view offers full and close-up views of the same illustration, not a photo gallery. The SVG files total 7,665 bytes uncompressed and use no external dependencies. This is an asset-size check, not a runtime frame-rate or Lighthouse benchmark.

## Education and 3D Integration

- `story.ts` evaluates named scenes and choices, records decisions and derives the current checkpoint, rewards and balance again on restore. `storyMissions.ts` supplies the dialogue, visual state, corrective branches and valid endings. Saved progress still uses `bankino-practice-v1`; the older scripted practice ledger and legacy `bankino-world-v1` save remain separate. The loan lesson can resume a legacy in-flight schedule.
- The story purse starts with 10 educational coins. A configured mistake can deduct at most 3 coins once in its mission, never below zero. Recovery returns no more than the actual deduction. The transfer completion reward is 2 coins, granted once. Replays cannot award, recover, or lose coins and cannot debit the practice ledger. Help, timeout, and wrong choices in the corrective activity do not incur repeat charges. Neither the game wallet nor the server demo ledger can be accessed by these effects.
- Transfer compares recipient and amount, shows a simulated wrong-recipient or wrong-amount outcome, and requires verification before the existing 20-coin practice transfer. Shopping compares stores, corrects unsafe choices, checks merchant and total, then reuses the fictional backpack checkout and OTP. Security rehearses refusing to disclose a password and reporting the request. Loans compare saving and borrowing and match a due date to a payment before awarding the skill, without creating debt.
- Additional exercises use card hotspots, receipt sorting with drag or button input, an animated ATM insertion and receipt, and a drag-or-tap savings goal. The UI uses Lucide, CSS, and the existing design tokens with reduced-motion support. The original logo is unchanged. There is no added sound or externally loaded animation.
- The town exposes the ATM as a learning destination, the transfer correction can reopen at the branch, and Mina responds after the successful practice transfer. Traveling from the optional legacy atlas now retains the requested legacy activity instead of opening a different active banking lesson at the same building.

## Verification

| Check | Result |
| --- | --- |
| `npm test` | 36 tests passed, including legacy gameplay, distinct expiration fields, card skin restore, checkout/OTP, bounded cart and pinned terms, approval/authorization, repeat payment prevention, branch correction/recovery, old saves and no reward farming. |
| `npm run lint`, `npm run typecheck`, `npm run build`, `git diff --check` | Passed. |
| Local `npm run dev` without configured key | Live API smoke passed: child start, separate parent login, approval with no debit, child payment once, retry and private temporary key cleanup on normal shutdown. |
| Headless Chrome card layout | At 1440 × 900 and 390 × 844, DOM rectangles confirmed year on the left and month on the right on `/profile`, `/payment` and `/bank`. Verified name/skin after reload, card flip, localized numeric normalization, and practice OTP completion. Payment used a seeded practice order rather than creating it through the old shop. |
| Headless Chrome marketplace | 390 px child and 1280 px parent viewports, no horizontal overflow on tested surfaces. Product cards/details, cart quantity/removal/reload, quote, lost-response retry, exact approval, separate payment, receipt and simulated delivery passed. Approval left 300 demo tomans unchanged; payment debited 140 once. The later detail close-up and replacement technology illustration were checked by build/typecheck, not rerun in this browser scenario. |
| Headless Chrome transfer lesson | 390 px: wrong-recipient penalty persisted after reload, could be recovered once, and practice ledger settled once. Replay left both balances unchanged. The additional decision paths were tested at the domain layer. |

## Remaining Limits

The demo verifies neither real identity nor real parenthood. There is no live banking provider, payment credential collection, physical fulfillment, or real lending. Shared environments must use an operator-provided key and their configured HTTPS origin. The desktop and mobile checks used headless Chrome rather than physical devices; native mobile keyboard behavior, a full visual WebGL playthrough, dedicated performance benchmarks, and a browser playthrough of every new branch were not verified. Parent progress is based on explicitly shared skill badges, not detailed behavioral analytics. The other existing lessons remain usable; not all eleven have a fully scripted branching story.
