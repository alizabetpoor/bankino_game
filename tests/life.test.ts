import test from "node:test";
import assert from "node:assert/strict";
import reducer,{beginOrder, buyFurniture, buyGroceries, changeArea, finishActivity, finishShift, handOverLifeParcel, initialState,
  openAccount,placeFurniture,sellFurniture,settleOrder,startGame,tickLife,transferCoins,upgradeFurniture} from "../src/store/slices/gameSlice.ts";
import { freshLife, FURNITURE, HOME_DOOR, HOME_START, homeNavigator, homeWalkable, placementValid, type Furnishing } from "../src/game/life.ts";
import { restoreSave } from "../src/store/restoreSave.ts";

const player=()=>reducer(initialState,startGame({nickname:"خانه من",avatar:"fox"}));
test("from a free breakfast through work, savings transfer, shopping and furnishing",()=>{
  let s=player();
  assert.equal(s.life.area,"home");
  s=reducer(s,finishActivity("breakfast"));
  assert.equal(s.wallet,0);
  assert.ok(s.life.needs.hunger>90);
  s=reducer(s,changeArea("town"));
  s=reducer(s,finishShift("lemonade"));
  assert.equal(s.wallet,30);
  assert.equal(s.life.jobs.lemonade,1);
  s=reducer(s,openAccount());
  assert.equal(s.wallet,130);
  s=reducer(s,transferCoins(20));
  assert.equal(s.savings,20); assert.equal(s.wallet,110);
  s=reducer(s,transferCoins(-5));
  assert.equal(s.savings,15); assert.equal(s.wallet,115);
  s=reducer(s,buyGroceries());
  assert.equal(s.life.groceries,1);
  s=reducer(s,buyFurniture("plant"));
  assert.equal(s.life.stock.plant,1);
  s=reducer(s,changeArea("home"));
  const item:Furnishing={uid:"fern",kind:"plant",x:10,y:2,rotation:0};
  s=reducer(s,placeFurniture(item));
  assert.equal(s.life.furniture.find(f=>f.uid==="fern")?.kind,"plant");
  s=reducer(s,upgradeFurniture("fern"));
  assert.equal(s.life.furniture.find(f=>f.uid==="fern")?.upgraded,true);
  s=reducer(s,sellFurniture("fern"));
  assert.equal(s.life.furniture.some(f=>f.uid==="fern"),false);
  assert.equal(s.wallet,115-8-12-6+6);
});

test("paths and furnishing validation keep the door, furniture and free needs reachable",()=>{
  const {furniture}=freshLife();
  assert.ok(homeWalkable(HOME_START,furniture));
  const destination={x:459,y:187};
  const path=homeNavigator(furniture)(HOME_START,destination);
  assert.deepEqual(path.at(-1),destination);
  for(const p of path)assert.ok(homeWalkable(p,furniture));
  assert.equal(placementValid({uid:"entry",kind:"plant",x:8,y:10,rotation:0},furniture),false);
  assert.equal(placementValid({uid:"overlap",kind:"lamp",x:1,y:2,rotation:0},furniture),false);
  assert.equal(placementValid({uid:"valid",kind:"lamp",x:10,y:2,rotation:0},furniture,HOME_DOOR),true);
});

test("older saves migrate and a paid online furnishing is issued only once",()=>{
  let s=open();
  function open(){return reducer(player(),openAccount());}
  const {life:oldLife,...legacy}=s;
  assert.equal(oldLife.area,"home");
  assert.equal(restoreSave(legacy)?.life.area,"town");
  s=reducer(s,beginOrder({id:"light-1",product:"lamp",practice:false}));
  s=reducer(s,settleOrder("light-1"));
  assert.equal(s.life.stock.lamp,1);
  assert.equal(s.wallet,100-FURNITURE.lamp.price);
  assert.deepEqual(reducer(s,settleOrder("light-1")),s);
  assert.equal(restoreSave(JSON.parse(JSON.stringify(s)))?.life.stock.lamp,1);
});

test("needs stop at a forgiving floor, jobs honor hours and parcels pay only on delivery",()=>{
  let s=player();
  for(let i=0;i<20;i++)s=reducer(s,tickLife(720));
  assert.ok(Object.values(s.life.needs).every(n=>n>=22));
  s=reducer(s,finishActivity("bath"));
  assert.ok(s.life.needs.hygiene>=75);
  s={...s,life:{...s.life,minutes:120,area:"town"}};
  assert.equal(reducer(s,finishShift("lemonade")).wallet,0);
  s={...s,life:{...s.life,minutes:500}};
  s=reducer(s,finishShift("delivery"));
  assert.equal(s.life.parcel,true);
  assert.equal(s.wallet,0);
  s=reducer(s,handOverLifeParcel());
  assert.equal(s.wallet,24);
  assert.deepEqual(reducer(s,handOverLifeParcel()),s);
});
