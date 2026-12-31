# Financial School Redesign

## Previous Curriculum Audit

| Existing task | Classification | Redesign |
| --- | --- | --- |
| Bank introduction and account opening | DIRECT_BANKING_EDUCATION | Added a branch counter visit and a choice about how to track money; issues the existing fictional card. |
| Balance and account history | DIRECT_BANKING_EDUCATION | Added a practice deposit and sorts receipts taken from the practice ledger. |
| Receiving allowance | NEEDS_REDESIGN | A credit now creates a notice; opening it and finding its receipt are required. |
| Transfer and correction story | DIRECT_BANKING_EDUCATION | Retained its branches and non-financial replay; separately checks the recipient, account number, amount and fee before the practice debit. |
| Card field inspection | NEEDS_REDESIGN | Added field-to-function matching and a privacy decision after inspection. |
| ATM | DIRECT_BANKING_EDUCATION | Added a separate card collection step after withdrawal, including on reload. |
| Online purchase and OTP | NEEDS_REDESIGN | Retained the store verification story, then added a product comparison and cart, staged checkout and durable receipt. Expiration and replacement also get their own chapter. |
| Savings goal | DIRECT_BANKING_EDUCATION | Retained named goals, reserved funds and the drag/tap deposit; moved later in the curriculum. |
| Borrowing and installments | NEEDS_REDESIGN | Retained the alternatives-to-borrowing story; the schedule and practice payments now have their own chapter. |
| Fraud call | DIRECT_BANKING_EDUCATION | Retained refusal and correction branches; added a message comparison and report decision. |
| Final account/receipt confirmation | NEEDS_REDESIGN | Replaced the solitary confirmation with a capstone and certificate. |
| In-world needs/wants quiz; overlapping budgeting exercises elsewhere in the game | SUPPORTING_FINANCIAL_EDUCATION / DUPLICATED | Not required for Financial School. The school entrance links to the new roadmap; side activities remain available separately. |
| Workshop, delivery and other coin-earning activities | UNRELATED_TO_BANKING as a school prerequisite | Not part of the roadmap; no work or coin farming is necessary. |

## Ordered Chapters

| # | Chapter (stable ID) | What the player does |
| --- | --- | --- |
| 1 | اولین حساب من (`intro`) | Visit the branch, compare wallet/account, open a practice account, and receive the graphical card. |
| 2 | کارت بانکی من (`card`) | Inspect the card and holder name, match five fields to their uses, and refuse a request for private information. |
| 3 | پولم کجاست؟ (`balance`) | Open the balance view, receive a credit, buy a practice notebook, and sort incoming/outgoing receipts with drag or taps. |
| 4 | پول توجیبی (`deposit`) | Receive an allowance once, open the notification, and choose its receipt from the practice ledger. |
| 5 | پول برای دوستم (`transfer`) | Correct a bad fictional transfer in the story, then review and send a separate transfer to the right recipient. |
| 6 | خودپرداز هوشمند (`atm`) | Approach the animated device, insert the practice card, enter the displayed fictional PIN, check the balance or withdraw, and collect the card. |
| 7 | اولین خرید اینترنتی (`online`) | Compare sellers and products, check the cart including shipping, pay through the existing educational gateway, and review a stored receipt back in the school shop. |
| 8 | رمز مخفی من (`password`) | Receive a fictional phone code, simulate expiry without waiting a minute, request and verify a replacement, and refuse a suspicious request. |
| 9 | خرید با اجازه (`permission`) | Send a cart to a parent NPC; an over-budget rejection prompts a cheaper selection without a charge or penalty. Approval allows the educational gateway for the specific cart only. |
| 10 | قلک بانکی (`savings`) | Set a goal, deposit toward it, and see spendable funds and savings separately. |
| 11 | بانک به من قرض می‌دهد (`loan`) | Compare saving, a less expensive purchase and a fictional loan, including loan cost and the schedule. No debt is created in the account. |
| 12 | قسط‌های من (`installments`) | Read the calendar, enter the date and amount of the next installment, and reduce the sample debt. |
| 13 | کارآگاه بانکینو (`security`) | Inspect a suspicious call and message, refuse requests, compare the payment situation, and report it in the lesson. |
| 14 | قهرمان بانکداری (`management`) | Check the separate balance, receive a deposit, inspect history, verify and send a transfer, save, obtain NPC permission, complete a card and OTP payment, review its receipt, and report a suspicious message to unlock the certificate. |

## Persistence and Integration

- Saves still use `bankino-practice-v1`. Existing completed IDs, entries, available balance, savings, goals, pending installment count and valid story history are preserved. The next chapter is the first unfinished one in the new order. Previous `management` credit is retained, but the new certificate requires finishing the new capstone.
- Story replays do not create a second reward, penalty or ledger movement. The standalone shopping exercises have separate starting funds; the capstone has its own ledger and savings. Purchases and receipts update together, and a paid cart cannot be debited twice. No educational approval, payment, savings transfer, report, or debt changes marketplace or supervised bank state.
- The dashboard skill sync retains its existing `skillIds` contract; the dashboard and backend integrations accept the three added IDs. The parent summary does not infer private choices or corrections from badge data. My Bank links to the individual card, balance, transfer, payment and savings lessons.
- The roadmap uses the documented reference palette, dotted route, framed panels and original Bankino logo through the existing navigation and card. It includes chapter status, overall progress and keyboard/touch alternatives. Direct reference-image interpretation was not available in this session; visual decisions used `UI_REFERENCE_REPORT.md` and the project's existing assets.

## Verification and Limits

- `node --experimental-strip-types --test tests/learning.test.ts`: 15 passing tests for order, old and in-progress saves, transfer correction, allowance reconciliation, ATM card collection, story replay, savings and installments, NPC approval/rejection, receipt persistence and duplicate prevention, capstone ordering and balance isolation.
- `npm test`: 50 passing repository tests at the time of verification. Workspace TypeScript and scoped ESLint passed. The shared payment tests exercise exact fictional credentials, code expiration and replacement.
- Final full-project ESLint and production build passed.
- Headless Chrome: at 390px verified the 14-stop map, first account, preexisting save, OTP expiry and replacement, NPC rejection and approval, actual educational gateway input, receipt after refresh, and the capstone through certificate. At 1280px verified certificate refresh and no horizontal overflow. This was a smoke run, not an exhaustive browser test of every branch or a physical-device test.
- Branch and ATM visits are illustrated screen steps rather than new 3D navigation routes. The card uses the existing game profile name when available. The existing four stories support replay; other completed simulations show their relevant summaries and receipts, not a fresh, separately scored run. OTPs and in-flight form fields reset when the page reloads; persisted activities and receipts remain available. No printed certificate or actual financial activity is produced.
