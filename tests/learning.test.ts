import assert from "node:assert/strict";
import test from "node:test";
import { freshLearning, nextSkill, practice, restorePractice, SKILLS, transferError, type PracticeAction } from "../src/game/learning.ts";
import game, { initialState } from "../src/store/slices/gameSlice.ts";
import { performPractice } from "../src/store/slices/learningSlice.ts";

const at = 1_750_000_000_000;
const setup = (...steps: PracticeAction[]) => steps.reduce((state, action) => practice(state, action, at), freshLearning);
const toTransfer = () => setup({ type: "open" }, { type: "buy" }, { type: "check" }, { type: "deposit" });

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
  const state = toTransfer();
  assert.equal(state.balance, 90);
  assert.match(transferError(90, "mina", 100), /کافی/);
  assert.match(transferError(90, "sam", 20), /مینا/);
  for (const [recipient, amount] of [["sam", 20], ["mina", 100], ["mina", 3.5], ["mina", 1], ["", 20]] as const) {
    assert.equal(practice(state, { type: "transfer", recipient, amount }, at), state);
  }
  const transfer = { type: "transfer", recipient: "mina", amount: 20 } as const;
  const next = practice(state, transfer, at);
  assert.equal(next.balance, 70);
  assert.equal(next.entries[0].amount, -20);
  assert.equal(nextSkill(next), "card");
  assert.equal(practice(next, transfer, at), next);
});

test("savings, repayment and skills persist without touching other balances", () => {
  const state = setup(
    { type: "open" }, { type: "buy" }, { type: "check" }, { type: "deposit" }, { type: "transfer", recipient: "mina", amount: 20 },
    { type: "card" }, { type: "withdraw" }, { type: "online" }, { type: "goal", name: "توپ", target: 40 },
    ...Array.from({ length: 4 }, () => ({ type: "save", amount: 10 }) as const),
  );
  assert.equal(state.balance, 20);
  assert.equal(state.savings, 40);
  assert.equal(nextSkill(state), "loan");
  const noLoan = practice(state, { type: "alternative" }, at);
  let loan = practice(state, { type: "borrow" }, at);
  for (let remaining = 165; remaining >= 0; remaining -= 55) {
    loan = practice(loan, { type: "installment" }, at);
    assert.equal(loan.loan?.debt, remaining);
  }
  assert.deepEqual(noLoan.completed, loan.completed);
  assert.equal(loan.balance, state.balance);
  loan = practice(practice(loan, { type: "security" }, at), { type: "check" }, at);
  assert.deepEqual(loan.completed, SKILLS.map(skill => skill[0]));
  assert.deepEqual(restorePractice(JSON.parse(JSON.stringify(loan))), loan);
  assert.equal(restorePractice({ ...loan, completed: ["transfer"] }), null);
});
