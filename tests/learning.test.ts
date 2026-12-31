import assert from "node:assert/strict";
import test from "node:test";
import { canSettleStory, freshLearning, nextSkill, practice, restorePractice, SKILLS, transferError, type Learning, type PracticeAction, type StorySkill } from "../src/game/learning.ts";
import { chooseStory, freshStory, readStory, restoreStory, type StoryCatalog } from "../src/game/story.ts";
import { storyMissions } from "../src/game/storyMissions.ts";
import game, { initialState } from "../src/store/slices/gameSlice.ts";
import { performPractice } from "../src/store/slices/learningSlice.ts";

const at = 1_750_000_000_000;
const setup = (...steps: PracticeAction[]) => steps.reduce((state, action) => practice(state, action, at), freshLearning);
const toTransfer = () => setup({ type: "open" }, { type: "buy" }, { type: "check" }, { type: "deposit" });
const choose = (state: Learning, scene: string, choice: string, replay = false) => practice(state, { type: "storyChoice", mission: "transfer", scene, choice, replay }, at);
const verify = (state: Learning, replay = false) => choose(choose(choose(state, "recipient", "mina", replay), "amount", "fifty", replay), "review", "confirm", replay);
const toSettlement = () => verify(choose(toTransfer(), "request", "review"));
const transfer = { type: "transfer", recipient: "mina", amount: 20 } as const;
const reload = (state: Learning) => restorePractice(JSON.parse(JSON.stringify(state)))!;
const act = (state: Learning, action: PracticeAction) => practice(state, action, at);
const storyStep = (state: Learning, mission: StorySkill, scene: string, choice: string, replay = false) => act(state, { type: "storyChoice", mission, scene, choice, replay });
const toOnline = () => act(act(act(toSettlement(), transfer), { type: "card" }), { type: "withdraw" });
const toLoan = () => ([
  { type: "online" }, { type: "goal", name: "توپ", target: 40 },
  ...Array.from({ length: 4 }, () => ({ type: "save", amount: 10 }) as const),
] satisfies PracticeAction[]).reduce((state, action) => act(state, action), storyStep(storyStep(toOnline(), "online", "stores", "known"), "online", "review", "match"));
const toSecurity = () => act(storyStep(storyStep(storyStep(toLoan(), "loan", "compare", "compare"), "loan", "amount", "fiftyFive"), "loan", "date", "azar"), { type: "loan" });

test("the first account and balance lesson are free, gated by practice, and cannot double charge", () => {
  assert.equal(practice(freshLearning, { type: "buy" }, at), freshLearning);
  const open = setup({ type: "open" });
  assert.equal(open.balance, 100);
  assert.equal(practice(open, { type: "open" }, at), open);
  assert.equal(practice(open, { type: "check" }, at), open);
  const purchased = practice(open, { type: "buy" }, at);
  assert.equal(purchased.balance, 70);
  assert.equal(practice(purchased, { type: "buy" }, at), purchased);
  assert.deepEqual(purchased.entries.map(entry => entry.amount), [-30, 100]);
  assert.equal(game(initialState, performPractice({ action: { type: "open" }, at })), initialState);
});

test("a transfer rejects mistakes without affecting the sandbox and records only one debit", () => {
  assert.equal(choose(freshLearning, "request", "wrongRecipient"), freshLearning);
  const unverified = toTransfer();
  assert.equal(practice(unverified, transfer, at), unverified);
  const state = toSettlement();
  assert.equal(state.balance, 90);
  assert.match(transferError(90, "mina", 100), /کافی/);
  assert.match(transferError(90, "sam", 20), /مینا/);
  for (const [recipient, amount] of [["sam", 20], ["mina", 100], ["mina", 3.5], ["mina", 1], ["", 20]] as const) {
    assert.equal(practice(state, { type: "transfer", recipient, amount }, at), state);
  }
  const next = practice(state, transfer, at);
  assert.equal(next.balance, 70);
  assert.equal(next.entries[0].amount, -20);
  assert.equal(nextSkill(next), "card");
  assert.equal(practice(next, transfer, at), next);
  assert.equal(next.story, state.story);
});

test("savings and in-flight legacy repayment persist without touching other balances", () => {
  const state = toLoan();
  assert.equal(state.balance, 20);
  assert.equal(state.savings, 40);
  assert.equal(nextSkill(state), "loan");
  assert.equal(act(state, { type: "installment" }), state);
  let loan = reload({ ...state, loan: { debt: 220, paid: 0 } });
  assert.equal(storyStep(loan, "loan", "compare", "rush"), loan);
  for (let remaining = 165; remaining >= 0; remaining -= 55) {
    loan = practice(loan, { type: "installment" }, at);
    assert.equal(loan.loan?.debt, remaining);
  }
  assert.deepEqual(toSecurity().completed, loan.completed);
  assert.equal(loan.balance, state.balance);
  assert.deepEqual(loan.entries, state.entries);
  loan = storyStep(loan, "security", "call", "refuse");
  loan = storyStep(loan, "security", "help", "trusted");
  loan = act(act(loan, { type: "security" }), { type: "check" });
  assert.deepEqual(loan.completed, SKILLS.map(skill => skill[0]));
  assert.deepEqual(restorePractice(JSON.parse(JSON.stringify(loan))), loan);
  assert.equal(restorePractice({ ...loan, completed: ["transfer"] }), null);
});

test("both shopping paths require matching store and amount before opening the practice checkout", () => {
  const start = toOnline();
  assert.equal(act(start, { type: "online" }), start);
  assert.equal(storyStep(start, "security", "call", "refuse"), start);
  const suspicious = reload(storyStep(start, "online", "stores", "unknown"));
  assert.equal(suspicious.story.progress.online?.scene, "suspicious");
  assert.equal(storyStep(suspicious, "online", "suspicious", "continue"), suspicious);
  assert.equal(act(suspicious, { type: "online" }), suspicious);
  for (const review of [storyStep(suspicious, "online", "suspicious", "verify"), storyStep(start, "online", "stores", "known")]) {
    for (const wrong of ["mismatch", "otherShop"]) assert.equal(storyStep(review, "online", "review", wrong), review);
    assert.equal(canSettleStory(review, "online"), false);
    const ready = reload(storyStep(review, "online", "review", "match"));
    assert.equal(canSettleStory(ready, "online"), true);
    assert.equal(ready.story.coins, start.story.coins + 2);
    assert.equal(storyStep(ready, "online", "review", "match"), ready);
    assert.equal(act(ready, { type: "storyReplay", mission: "online", active: true }), ready);
    const paid = act(ready, { type: "online" });
    assert.equal(nextSkill(paid), "savings");
    assert.equal(paid.balance, start.balance);
    assert.deepEqual(paid.entries, start.entries);
    assert.equal(act(paid, { type: "online" }), paid);
    assert.equal(game(initialState, performPractice({ action: { type: "online" }, at })), initialState);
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
    assert.equal(nextSkill(state), "security");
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
  assert.equal(nextSkill(restored), "card");
  assert.equal(practice(restored, transfer, at), restored);
  const changed = restorePractice({ ...state, story: { ...state.story, coins: 999, progress: {} } });
  assert.deepEqual(changed, state);
  const impossible = restorePractice({ ...state, story: { history: [{ mission: "transfer", scene: "review", choice: "confirm" }] } });
  assert.deepEqual(impossible, { ...legacy, story: freshStory });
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
