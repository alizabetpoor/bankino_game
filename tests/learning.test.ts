import assert from "node:assert/strict";
import test from "node:test";
import { canSettleStory, freshLearning, INSTALLMENT_DATES, nextSkill, practice, restorePractice, SKILLS, transferError, type Learning, type PracticeAction, type ShopSkill, type StorySkill } from "../src/game/learning.ts";
import { chooseStory, freshStory, readStory, restoreStory, type StoryCatalog } from "../src/game/story.ts";
import { storyMissions } from "../src/game/storyMissions.ts";
import game, { initialState } from "../src/store/slices/gameSlice.ts";
import { performPractice } from "../src/store/slices/learningSlice.ts";

const at = 1_750_000_000_000;
const setup = (...steps: PracticeAction[]) => steps.reduce((state, action) => practice(state, action, at), freshLearning);
const toTransfer = () => setup({ type: "visit" }, { type: "open" }, { type: "card" }, { type: "balanceView" }, { type: "balanceDeposit" }, { type: "buy" }, { type: "check" }, { type: "deposit" }, { type: "notice" }, { type: "receiptMatch", ref: "allowance" });
const choose = (state: Learning, scene: string, choice: string, replay = false) => practice(state, { type: "storyChoice", mission: "transfer", scene, choice, replay }, at);
const verify = (state: Learning, replay = false) => choose(choose(choose(state, "recipient", "mina", replay), "amount", "fifty", replay), "review", "confirm", replay);
const toSettlement = () => verify(choose(toTransfer(), "request", "review"));
const transfer = { type: "transfer", recipient: "mina", amount: 20 } as const;
const reload = (state: Learning) => restorePractice(JSON.parse(JSON.stringify(state)))!;
const act = (state: Learning, action: PracticeAction) => practice(state, action, at);
const storyStep = (state: Learning, mission: StorySkill, scene: string, choice: string, replay = false) => act(state, { type: "storyChoice", mission, scene, choice, replay });
const toOnline = () => act(act(act(toSettlement(), transfer), { type: "withdraw" }), { type: "returnCard" });
const shop = (state: Learning, mission: ShopSkill, ...steps: Extract<PracticeAction, { type: "shop" }>["step"][]) => steps.reduce((value, step) => act(value, { type: "shop", mission, step }), state);
const select = (state: Learning, mission: ShopSkill, product: Extract<PracticeAction, { type: "shopSelect" }>["product"] = "pencil") => act(state, { type: "shopSelect", mission, product });
const onlineReady = (state = toOnline()) => storyStep(storyStep(state, "online", "stores", "known"), "online", "review", "match");
const toPermission = () => act(shop(select(onlineReady(), "online"), "online", "review", "continue", "pay", "receipt"), { type: "password" });
const toLoan = () => ([
  { type: "goal", name: "توپ", target: 40 },
  ...Array.from({ length: 4 }, () => ({ type: "save", amount: 10 }) as const),
] satisfies PracticeAction[]).reduce((state, action) => act(state, action), shop(select(toPermission(), "permission"), "permission", "review", "request", "answer", "pay", "receipt"));
const toInstallments = () => act(storyStep(storyStep(storyStep(toLoan(), "loan", "compare", "compare"), "loan", "amount", "fiftyFive"), "loan", "date", "azar"), { type: "loan" });
const payInstallment = (state: Learning, date: string, amount = 55) => act(state, { type: "installment", date, amount });
const toSecurity = () => INSTALLMENT_DATES.reduce((state, date) => payInstallment(state, date), toInstallments());

test("the first account and balance lesson are free, gated by practice, and cannot double charge", () => {
  assert.equal(practice(freshLearning, { type: "buy" }, at), freshLearning);
  assert.equal(act(freshLearning, { type: "open" }), freshLearning);
  const open = setup({ type: "visit" }, { type: "open" });
  assert.equal(open.balance, 100);
  assert.equal(practice(open, { type: "open" }, at), open);
  assert.equal(practice(open, { type: "check" }, at), open);
  const viewed = act(act(open, { type: "card" }), { type: "balanceView" });
  assert.equal(act(viewed, { type: "buy" }), viewed);
  const credited = act(viewed, { type: "balanceDeposit" });
  assert.equal(act(credited, { type: "balanceDeposit" }), credited);
  const purchased = practice(credited, { type: "buy" }, at);
  assert.equal(purchased.balance, 80);
  assert.equal(practice(purchased, { type: "buy" }, at), purchased);
  assert.deepEqual(purchased.entries.map(entry => entry.amount), [-30, 10, 100]);
  assert.equal(game(initialState, performPractice({ action: { type: "open" }, at })), initialState);
});

test("a transfer rejects mistakes without affecting the sandbox and records only one debit", () => {
  assert.equal(choose(freshLearning, "request", "wrongRecipient"), freshLearning);
  const unverified = toTransfer();
  assert.equal(practice(unverified, transfer, at), unverified);
  const state = toSettlement();
  assert.equal(state.balance, 100);
  assert.match(transferError(90, "mina", 100), /کافی/);
  assert.match(transferError(90, "sam", 20), /مینا/);
  for (const [recipient, amount] of [["sam", 20], ["mina", 101], ["mina", 3.5], ["mina", 1], ["", 20]] as const) {
    assert.equal(practice(state, { type: "transfer", recipient, amount }, at), state);
  }
  const next = practice(state, transfer, at);
  assert.equal(next.balance, 80);
  assert.equal(next.entries[0].amount, -20);
  assert.equal(nextSkill(next), "atm");
  assert.equal(practice(next, transfer, at), next);
  assert.equal(next.story, state.story);
});

test("savings and in-flight legacy repayment persist without touching other balances", () => {
  const state = toLoan();
  assert.equal(state.balance, 30);
  assert.equal(state.savings, 40);
  assert.equal(nextSkill(state), "loan");
  assert.equal(payInstallment(state, INSTALLMENT_DATES[0]), state);
  let loan = reload({ ...state, loan: { debt: 165, paid: 1 } });
  assert.equal(storyStep(loan, "loan", "compare", "rush"), loan);
  loan = act(loan, { type: "loan" });
  assert.equal(payInstallment(loan, INSTALLMENT_DATES[0]), loan);
  assert.equal(payInstallment(loan, INSTALLMENT_DATES[1], 50), loan);
  for (const [index, date] of INSTALLMENT_DATES.entries()) if (index > 0) {
    loan = reload(payInstallment(loan, date));
    assert.equal(loan.loan?.debt, 165 - index * 55);
  }
  assert.deepEqual(toSecurity().completed, loan.completed);
  assert.equal(loan.balance, state.balance);
  assert.deepEqual(loan.entries, state.entries);
  loan = storyStep(loan, "security", "call", "refuse");
  loan = storyStep(loan, "security", "help", "trusted");
  loan = act(loan, { type: "security" });
  assert.deepEqual(loan.completed, SKILLS.slice(0, -1).map(skill => skill[0]));
  assert.deepEqual(restorePractice(JSON.parse(JSON.stringify(loan))), loan);
  assert.equal(restorePractice({ ...loan, completed: ["transfer", "transfer"] }), null);
});

test("both shopping paths require matching store and amount before opening the practice checkout", () => {
  const start = toOnline();
  assert.equal(select(start, "online"), start);
  assert.equal(storyStep(start, "security", "call", "refuse"), start);
  const suspicious = reload(storyStep(start, "online", "stores", "unknown"));
  assert.equal(suspicious.story.progress.online?.scene, "suspicious");
  assert.equal(storyStep(suspicious, "online", "suspicious", "continue"), suspicious);
  assert.equal(select(suspicious, "online"), suspicious);
  for (const review of [storyStep(suspicious, "online", "suspicious", "verify"), storyStep(start, "online", "stores", "known")]) {
    for (const wrong of ["mismatch", "otherShop"]) assert.equal(storyStep(review, "online", "review", wrong), review);
    assert.equal(canSettleStory(review, "online"), false);
    const ready = reload(storyStep(review, "online", "review", "match"));
    assert.equal(canSettleStory(ready, "online"), true);
    assert.equal(ready.story.coins, start.story.coins + 2);
    assert.equal(storyStep(ready, "online", "review", "match"), ready);
    assert.equal(act(ready, { type: "storyReplay", mission: "online", active: true }), ready);
    const staged = shop(select(ready, "online"), "online", "review", "continue");
    const paid = reload(shop(staged, "online", "pay"));
    assert.equal(nextSkill(paid), "online");
    assert.equal(paid.balance, start.balance);
    assert.deepEqual(paid.entries, start.entries);
    assert.equal(shop(paid, "online", "pay"), paid);
    assert.deepEqual(paid.receipts.online, { id: `school-online-${at}`, product: "pencil", at, balance: 35 });
    assert.equal(nextSkill(shop(paid, "online", "receipt")), "password");
    assert.equal(game(initialState, performPractice({ action: { type: "shop", mission: "online", step: "pay" }, at })), initialState);
  }
});

test("loan choices lead to matching both amount and date without debt, penalty, or a debit", () => {
  const start = toLoan();
  assert.equal(act(start, { type: "loan" }), start);
  for (const [choice, branch, correction, mistake] of [
    ["rush", "missed", "repair", null], ["save", "saving", "four", "two"], ["cheaper", "budget", "safety", "cheapest"], ["compare", "amount", null, null],
  ] as const) {
    let state = reload(storyStep(start, "loan", "compare", choice));
    assert.equal(state.story.progress.loan?.scene, branch);
    if (mistake) assert.equal(storyStep(state, "loan", branch, mistake), state);
    if (correction) state = storyStep(state, "loan", branch, correction);
    assert.equal(storyStep(state, "loan", "amount", "fifty"), state);
    assert.equal(storyStep(state, "loan", "date", "azar"), state);
    state = storyStep(state, "loan", "amount", "fiftyFive");
    assert.equal(storyStep(state, "loan", "date", "aban"), state);
    assert.equal(act(state, { type: "loan" }), state);
    state = act(storyStep(state, "loan", "date", "azar"), { type: "loan" });
    assert.equal(nextSkill(state), "installments");
    assert.equal(state.loan, null);
    assert.equal(state.balance, start.balance);
    assert.deepEqual(state.entries, start.entries);
    assert.equal(state.story.coins, start.story.coins);
    assert.equal(act(reload(state), { type: "loan" }).loan, null);
  }
});

test("security refusal and both correction paths teach reporting and award the same one-time reward", () => {
  const start = toSecurity();
  assert.equal(act(start, { type: "security" }), start);
  for (const [choice, setback] of [["refuse", null], ["code", "codeRisk"], ["details", "detailsRisk"]] as const) {
    let state = reload(storyStep(start, "security", "call", choice));
    if (setback) {
      assert.equal(state.story.progress.security?.scene, setback);
      assert.equal(storyStep(state, "security", "help", "trusted"), state);
      state = storyStep(state, "security", setback, "correct");
    }
    assert.equal(storyStep(state, "security", "help", "callback"), state);
    assert.equal(act(state, { type: "security" }), state);
    const safe = reload(storyStep(state, "security", "help", "trusted"));
    assert.equal(safe.story.coins, start.story.coins + 2);
    assert.equal(storyStep(safe, "security", "help", "trusted"), safe);
    state = act(safe, { type: "security" });
    assert.equal(nextSkill(state), "management");
    assert.equal(state.balance, start.balance);
    assert.deepEqual(state.entries, start.entries);
  }
});

test("P1 replay cannot farm rewards or change the practice account, including after refresh", () => {
  const security = toSecurity();
  const done = act(storyStep(storyStep(security, "security", "call", "refuse"), "security", "help", "trusted"), { type: "security" });
  const paths = {
    online: [["stores", "unknown"], ["suspicious", "verify"], ["review", "match"]],
    loan: [["compare", "rush"], ["missed", "repair"], ["amount", "fiftyFive"], ["date", "azar"]],
    security: [["call", "details"], ["detailsRisk", "correct"], ["help", "trusted"]],
  } as const;
  for (const mission of ["online", "loan", "security"] as const) {
    let replay = act(done, { type: "storyReplay", mission, active: true });
    for (const [scene, choice] of paths[mission]) replay = reload(storyStep(replay, mission, scene, choice, true));
    assert.equal(replay.story.coins, done.story.coins);
    assert.deepEqual(replay.story.history, done.story.history);
    assert.deepEqual(act(replay, { type: "storyReplay", mission, active: false }), done);
  }
  const legacyStory = act(toSettlement(), transfer).story;
  const legacy = reload({ ...done, story: legacyStory });
  assert.deepEqual(legacy, { ...done, story: legacyStory });
  assert.equal(storyStep(legacy, "online", "stores", "known"), legacy);
  assert.equal(storyStep(legacy, "security", "call", "refuse"), legacy);
});

test("both unchecked transfer choices resume with one penalty and require recipient and amount correction", () => {
  const ready = toTransfer();
  for (const mistake of ["wrongRecipient", "wrongAmount"]) {
    const lost = reload(choose(ready, "request", mistake));
    assert.equal(lost.story.coins, 7);
    assert.equal(lost.story.progress.transfer?.scene, mistake);
    assert.equal(lost.balance, ready.balance);
    assert.deepEqual(lost.entries, ready.entries);
    assert.deepEqual(lost.completed, ready.completed);
    assert.equal(choose(lost, "request", mistake), lost);
    assert.equal(practice(lost, transfer, at), lost);
    const correction = choose(lost, mistake, "correct");
    assert.equal(choose(correction, "recipient", "sam"), correction);
    assert.equal(choose(correction, "review", "confirm"), correction);
    const amount = reload(choose(correction, "recipient", "mina"));
    assert.equal(choose(amount, "amount", "twenty"), amount);
    assert.equal(amount.story.coins, 7);
    assert.deepEqual(amount.story.progress.transfer?.choices.map(step => step.choice), [mistake, "correct", "mina"]);
    const reviewed = choose(amount, "amount", "fifty");
    const corrected = reload(choose(reviewed, "review", "confirm"));
    assert.equal(corrected.story.coins, 12);
    assert.deepEqual(corrected.story.progress.transfer?.change, { lost: 0, recovered: 3, rewarded: 2 });
    assert.equal(choose(corrected, "review", "confirm"), corrected);
    assert.equal(corrected.balance, ready.balance);
    assert.deepEqual(corrected.entries, ready.entries);
    assert.equal(game(initialState, performPractice({ action: { type: "storyChoice", mission: "transfer", scene: "request", choice: mistake }, at })), initialState);
  }
});

test("replay resumes separately and cannot penalize, recover, reward, or create a new debit", () => {
  const clean = toSettlement();
  assert.deepEqual(clean.story.progress.transfer?.change, { lost: 0, recovered: 0, rewarded: 2 });
  const settled = practice(clean, transfer, at);
  const replay = (state: Learning, active: boolean) => practice(state, { type: "storyReplay", mission: "transfer", active }, at);
  const started = replay(settled, true);
  assert.equal(replay(started, true), started);
  assert.equal(choose(started, "request", "wrongAmount"), started);
  const setback = reload(choose(started, "request", "wrongAmount", true));
  assert.deepEqual(readStory(storyMissions.transfer, setback.story.progress.transfer), {
    sceneId: "wrongAmount", replaying: true, change: { lost: 0, recovered: 0, rewarded: 0 },
  });
  const replayed = verify(choose(setback, "wrongAmount", "correct", true), true);
  assert.equal(replayed.story.coins, settled.story.coins);
  assert.deepEqual(replayed.story.history, settled.story.history);
  assert.deepEqual(replayed.entries, settled.entries);
  assert.deepEqual(replay(reload(replayed), false), settled);
});

test("old learning saves keep their ledger; saved coin totals and scene positions are derived", () => {
  const state = practice(toSettlement(), transfer, at);
  const legacy: Partial<Learning> = { ...state };
  delete legacy.story;
  const restored = restorePractice(legacy)!;
  assert.deepEqual(restored, { ...legacy, story: freshStory });
  assert.equal(nextSkill(restored), "atm");
  assert.equal(practice(restored, transfer, at), restored);
  const changed = restorePractice({ ...state, story: { ...state.story, coins: 999, progress: {} } });
  assert.deepEqual(changed, state);
  const impossible = restorePractice({ ...state, story: { history: [{ mission: "transfer", scene: "review", choice: "confirm" }] } });
  assert.deepEqual(impossible, { ...legacy, story: freshStory });
});

test("ordered roadmap migrates all original skills and unlocks missing chapters in order", () => {
  assert.deepEqual(SKILLS.map(([id]) => id), ["intro", "card", "balance", "deposit", "transfer", "atm", "online", "password", "permission", "savings", "loan", "installments", "security", "management"]);
  const old = restorePractice({ completed: ["intro", "balance", "deposit", "transfer", "card", "atm", "online", "savings", "loan", "security", "management"], balance: 20, savings: 40, entries: [{ title: "old", amount: -10, at }], loan: { debt: 0, paid: 4 }, goal: { name: "توپ", target: 40 } })!;
  assert.equal(old.completed.length, 11);
  assert.equal(old.balance, 20);
  assert.equal(old.savings, 40);
  assert.equal(old.entries[0].title, "old");
  assert.equal(nextSkill(old), "password");
  const permission = act(old, { type: "password" });
  assert.equal(nextSkill(permission), "permission");
  const installment = shop(select(permission, "permission"), "permission", "review", "request", "answer", "pay", "receipt");
  assert.equal(nextSkill(installment), "installments");
  assert.equal(nextSkill(act(installment, { type: "check" })), "management");
  const partial = restorePractice({ ...old, completed: ["intro", "balance", "deposit"], story: toSettlement().story });
  assert.equal(partial?.story.progress.transfer?.scene, "success");
  assert.equal(nextSkill(partial!), "card");
});

test("allowance requires notice and matching receipt; ATM withdrawal survives reload before card collection", () => {
  const before = setup({ type: "visit" }, { type: "open" }, { type: "card" }, { type: "balanceView" }, { type: "balanceDeposit" }, { type: "buy" }, { type: "check" });
  const deposited = reload(act(before, { type: "deposit" }));
  assert.equal(deposited.balance, before.balance + 20);
  assert.equal(act(deposited, { type: "deposit" }), deposited);
  assert.equal(act(deposited, { type: "receiptMatch", ref: "allowance" }), deposited);
  const noticed = act(deposited, { type: "notice" });
  assert.equal(act(noticed, { type: "receiptMatch", ref: "notebook" }), noticed);
  assert.equal(nextSkill(act(noticed, { type: "receiptMatch", ref: "allowance" })), "transfer");
  const atm = act(toSettlement(), transfer);
  assert.equal(act(atm, { type: "returnCard" }), atm);
  const withdrawn = reload(act(atm, { type: "withdraw" }));
  assert.equal(withdrawn.balance, atm.balance - 10);
  assert.equal(act(withdrawn, { type: "withdraw" }), withdrawn);
  assert.equal(nextSkill(act(withdrawn, { type: "returnCard" })), "online");
});

test("NPC rejects over-budget purchases without penalty; approval is tied to one reviewed cart", () => {
  const start = toPermission();
  const pending = reload(shop(select(start, "permission", "bag"), "permission", "review", "request"));
  assert.equal(shop(pending, "permission", "pay"), pending);
  assert.equal(select(pending, "permission", "book"), pending);
  const rejected = reload(shop(pending, "permission", "answer"));
  assert.equal(rejected.orders.permission?.stage, "rejected");
  assert.equal(rejected.story.coins, start.story.coins);
  assert.equal(rejected.balance, start.balance);
  assert.equal(rejected.receipts.permission, undefined);
  assert.equal(shop(rejected, "permission", "continue", "pay"), rejected);
  const approved = shop(select(rejected, "permission", "book"), "permission", "review", "request", "answer");
  assert.equal(approved.orders.permission?.stage, "ready");
  assert.equal(approved.receipts.permission, undefined);
  const changed = select(approved, "permission");
  assert.equal(shop(changed, "permission", "pay"), changed);
  const paid = reload(shop(approved, "permission", "pay"));
  assert.equal(paid.receipts.permission?.balance, 34);
  assert.equal(shop(paid, "permission", "pay"), paid);
  assert.equal(nextSkill(shop(paid, "permission", "receipt")), "savings");
});

test("capstone requires every operation and deducts exactly once from its separate account", () => {
  const start = act(storyStep(storyStep(toSecurity(), "security", "call", "refuse"), "security", "help", "trusted"), { type: "security" });
  const final = (state: Learning, step: Extract<PracticeAction, { type: "final" }>["step"]) => act(state, { type: "final", step });
  assert.equal(final(start, "deposit"), start);
  assert.equal(select(start, "management"), start);
  const reviewed = reload(final(final(final(start, "balance"), "deposit"), "history"));
  assert.equal(reviewed.capstone.balance, 85);
  assert.equal(act(reviewed, { type: "finalTransfer", recipient: "sam", amount: 20 }), reviewed);
  const sent = act(reviewed, { type: "finalTransfer", recipient: "mina", amount: 20 });
  const saved = final(sent, "save");
  assert.equal(saved.capstone.savings, 15);
  const cart = shop(select(saved, "management"), "management", "review", "request");
  assert.equal(final(cart, "report"), cart);
  assert.equal(shop(cart, "management", "pay"), cart);
  const paid = reload(shop(cart, "management", "answer", "pay"));
  assert.equal(paid.capstone.balance, 35);
  assert.equal(shop(paid, "management", "pay"), paid);
  assert.equal(final(paid, "report"), paid);
  const done = final(reload(shop(paid, "management", "receipt")), "report");
  assert.deepEqual(done.capstone.entries.map(entry => entry.amount), [-15, -15, -20, 25]);
  assert.deepEqual(done.entries, start.entries);
  assert.equal(done.balance, start.balance);
  assert.deepEqual(reload(done), done);
  assert.equal(final(done, "report"), done);
  assert.equal(nextSkill(done), undefined);
});

test("the reusable engine caps recovery at actual loss, ignores duplicate effects, and never blocks at zero", () => {
  const lose = { kind: "lose", coins: 30, id: "loss" } as const;
  const recover = { kind: "recover", coins: 30, id: "loss" } as const;
  const reward = { kind: "reward", coins: 2, id: "reward" } as const;
  const catalog: StoryCatalog = { sample: { title: "sample", start: "start", scenes: {
    start: { title: "start", text: "", visual: "request", choices: { choose: { label: "", next: "again", effects: [lose] } } },
    again: { title: "again", text: "", visual: "setback", choices: { choose: { label: "", next: "done", effects: [lose, recover, recover, reward, reward] } } },
    done: { title: "done", text: "", visual: "success", choices: {} },
  } } };
  const empty = chooseStory(catalog, freshStory, { mission: "sample", scene: "start", choice: "choose" });
  assert.equal(empty.coins, 0);
  const ended = chooseStory(catalog, empty, { mission: "sample", scene: "again", choice: "choose" });
  assert.equal(ended.coins, 12);
  assert.deepEqual(ended.progress.sample?.change, { lost: 0, recovered: 10, rewarded: 2 });
  assert.deepEqual(restoreStory(catalog, JSON.parse(JSON.stringify(ended)), () => true), ended);
});
