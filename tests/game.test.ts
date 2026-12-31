import test from "node:test";
import assert from "node:assert/strict";
import {restoreSave} from "../src/store/restoreSave.ts";
import reducer,{startGame,openAccount,runBusiness,allocateBudget,beginOrder,settleOrder,answerSecurity,claimGoal,resetGame,toggleItem,savePosition,takeDelivery,deliverPackage,craftKite} from "../src/store/slices/gameSlice.ts";
test("complete story, wallet and XP carry across missions",()=>{
  let s=reducer(undefined,startGame({nickname:"قهرمان",avatar:"fox"}));
  s=reducer(s,runBusiness());assert.equal(s.wallet,0);
  s=reducer(s,openAccount());assert.equal(s.wallet,100);
  s=reducer(s,openAccount());assert.equal(s.wallet,100);
  s=reducer(s,runBusiness());assert.equal(s.wallet,190);
  s=reducer(s,allocateBudget({fun:40,saving:100}));assert.equal(s.wallet,190);
  s=reducer(s,allocateBudget({fun:10,saving:100}));assert.equal(s.wallet,40);assert.equal(s.savings,100);
  s=reducer(s,beginOrder({id:"order-1",product:"helmet",practice:false}));
  assert.equal(s.wallet,40);
  s=reducer(s,settleOrder("wrong-order"));assert.equal(s.wallet,40);
  s=reducer(s,settleOrder("order-1"));assert.equal(s.wallet,10);assert.equal(s.inventory.helmet,1);
  s=reducer(s,settleOrder("order-1"));assert.equal(s.wallet,10);assert.equal(s.inventory.helmet,1);
  s=reducer(s,answerSecurity(false));assert.equal(s.securityAttempts,1);assert.equal(s.xp,80);
  s=reducer(s,answerSecurity(true));assert.equal(s.xp,100);
  s=reducer(s,claimGoal());assert.equal(s.goalPurchased,true);assert.equal(s.savings,0);assert.equal(s.completed.length,5);
  s=reducer(s,claimGoal());assert.equal(s.savings,0);
  assert.equal(s.inventory.bicycle,1);
  s=reducer(s,toggleItem("bicycle"));assert.ok(s.equipped.includes("bicycle"));
  s=reducer(s,toggleItem("bicycle"));assert.ok(!s.equipped.includes("bicycle"));
  s=reducer(s,beginOrder({id:"practice",product:"light",practice:true}));
  s=reducer(s,settleOrder("practice"));assert.equal(s.wallet,10);assert.equal(s.inventory.light,undefined);
  assert.equal(s.paymentRuns,2);
  assert.equal(reducer(s,resetGame()).player,null);
});

test("position updates reject buildings and recover a completed legacy save", () => {
  const full = reducer(undefined, startGame({ nickname: "دوچرخه‌سوار", avatar: "panda" }));
  const point = { x: 405, y: 318 };
  const moved = reducer(full, savePosition(point));
  assert.deepEqual(moved.position, point);
  assert.deepEqual(reducer(moved, savePosition({ x: 515, y: 180 })).position, point);

  const legacy = restoreSave({
    version: 1, player: full.player, wallet: 10, savings: 0, xp: 100,
    completed: ["bank", "business", "budget", "shopping", "security"], card: true,
    goalPurchased: true, transactions: [{ title: "چراغ دوچرخه", amount: -30, account: "wallet" }], securityAttempts: 1,
  });
  assert.equal(legacy?.inventory.bicycle, 1);
  assert.equal(legacy?.inventory.light, 1);
  assert.equal(legacy?.wallet, 10);
  assert.equal(legacy?.xp, 100);
  assert.deepEqual(legacy?.equipped, []);
  assert.deepEqual(restoreSave(JSON.parse(JSON.stringify(moved)))?.position, point);
});

test("bicycle checkout spends savings once and delivery pays once", () => {
  const started = reducer(undefined, startGame({ nickname: "کاشف", avatar: "fox" }));
  const withCard = reducer(started, openAccount());
  let state = reducer(withCard, beginOrder({ id: "early", product: "bicycle", practice: false }));
  assert.equal(state.order, null);
  state = reducer(state, takeDelivery());
  assert.equal(state.delivery, "carrying");
  state = reducer(state, deliverPackage());
  const wallet = state.wallet;
  state = reducer(state, deliverPackage());
  assert.equal(state.wallet, wallet);
  assert.equal(state.transactions.filter(t => t.title === "دستمزد تحویل بسته").length, 1);
  state = reducer(state, craftKite());
  assert.equal(reducer(state, craftKite()).inventory.kite, 1);

  state = {
    ...state, savings: 100, completed: ["bank", "business", "budget", "shopping", "security"],
  };
  state = reducer(state, beginOrder({ id: "bike", product: "bicycle", practice: false }));
  assert.equal(state.order?.id, "bike");
  state = reducer(state, settleOrder("bike"));
  assert.equal(state.inventory.bicycle, 1);
  assert.equal(state.savings, 0);
  assert.equal(state.wallet, wallet);
  assert.equal(state.receipt?.product, "bicycle");
  assert.equal(reducer(state, settleOrder("bike")).transactions.length, state.transactions.length);
  assert.equal(restoreSave(state)?.delivery, "delivered");
});
