import test from "node:test";
import assert from "node:assert/strict";
import reducer,{startGame,openAccount,runBusiness,allocateBudget,buyProduct,answerSecurity,claimGoal,resetGame} from "../src/store/slices/gameSlice.ts";
test("complete story, wallet and XP carry across missions",()=>{
  let s=reducer(undefined,startGame({nickname:"قهرمان",avatar:"fox"}));
  s=reducer(s,runBusiness());assert.equal(s.wallet,0);
  s=reducer(s,openAccount());assert.equal(s.wallet,100);
  s=reducer(s,openAccount());assert.equal(s.wallet,100);
  s=reducer(s,runBusiness());assert.equal(s.wallet,190);
  s=reducer(s,allocateBudget({fun:40,saving:100}));assert.equal(s.wallet,190);
  s=reducer(s,allocateBudget({fun:10,saving:100}));assert.equal(s.wallet,40);assert.equal(s.savings,100);
  s=reducer(s,buyProduct("helmet"));assert.equal(s.wallet,10);
  s=reducer(s,answerSecurity(false));assert.equal(s.securityAttempts,1);assert.equal(s.xp,80);
  s=reducer(s,answerSecurity(true));assert.equal(s.xp,100);
  s=reducer(s,claimGoal());assert.equal(s.goalPurchased,true);assert.equal(s.savings,0);assert.equal(s.completed.length,5);
  s=reducer(s,claimGoal());assert.equal(s.savings,0);
  assert.equal(reducer(s,resetGame()).player,null);
});
