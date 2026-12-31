import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { Avatar, CardDesign, GameState, MissionId } from "../../types/game.ts";
import { GOAL_PRICE, MISSIONS, PRODUCTS, STARTING_COINS } from "../../data/missions.ts";
import { entrance, PLACES, SPAWN, walkable, type Point } from "../../game/city.ts";
import { ITEMS, type ItemId } from "../../game/items.ts";
import { ACTIVITIES, advance, ASPIRATIONS, FLOORS, FURNITURE, freshLife, GROCERIES_PRICE, HOME_DOOR, homeWalkable, isFurniture, JOBS, jobOpen, OUTFITS, placementValid, WALLS, type ActivityId, type Area, type Aspiration, type Furnishing, type FurnitureId, type JobId, type Need } from "../../game/life.ts";
import type { Order } from "../../game/payment.ts";
import { buyKiteMaterials, sellWorkshopKite, type KiteDesign } from "../../game/kites.ts";

export const initialState: GameState = {
  version: 1, player: null, wallet: 0, savings: 0, xp: 0, completed: [], card: false,
  goalPurchased: false, transactions: [], securityAttempts: 0, position: SPAWN,
  inventory: {}, equipped: [], order: null, receipt: null, paymentRuns: 0, delivery: "available", life: freshLife(),
  kiteWorkshop: { kites: [] },
};

const active = (state: GameState, id: MissionId) => !!state.player && MISSIONS[state.completed.length]?.id === id;

function complete(state: GameState, id: MissionId) {
  state.completed.push(id);
  state.xp += MISSIONS.find(m => m.id === id)!.xp;
}

const canBuyBike = (state: GameState) =>
  state.completed.length === MISSIONS.length && !state.goalPurchased && state.savings >= GOAL_PRICE;

function awardBike(state: GameState) {
  state.savings -= GOAL_PRICE;
  state.goalPurchased = true;
  state.inventory.bicycle = 1;
  state.transactions.push({ title: "خرید دوچرخه رؤیایی", amount: -GOAL_PRICE, account: "savings" });
}

export const DELIVERY_REWARD = 15;

function walletEntry(state: GameState, title: string, amount: number) {
  state.wallet += amount;
  state.transactions.push({ title, amount, account: "wallet" });
}

function purchaseFurnishing(state: GameState, id: FurnitureId) {
  const item = FURNITURE[id];
  walletEntry(state, `خرید ${item.label}`, -item.price);
  state.life.stock[id] = (state.life.stock[id] ?? 0) + 1;
}

function payShift(state: GameState, id: JobId) {
  const job = JOBS[id];
  const count = state.life.jobs[id] ?? 0;
  walletEntry(state, `درآمد ${job.name}`, job.revenue + Math.min(10, Math.floor(count / 3) * 5));
  if (job.cost) walletEntry(state, `هزینه کار ${job.name}`, -job.cost);
  state.life.jobs[id] = count + 1;
  advance(state.life, 18);
}

const gameSlice = createSlice({
  name: "game",
  initialState,
  reducers: {
    startGame(state, action: PayloadAction<{ nickname: string; avatar: Avatar }>) {
      if (state.player) return;
      state.player = { nickname: action.payload.nickname.trim().slice(0, 18) || "قهرمان کوچک", avatar: action.payload.avatar };
    },
    restoreGame(_state, action: PayloadAction<GameState>) { return action.payload; },
    chooseCardDesign(state, { payload }: PayloadAction<CardDesign>) {
      if (state.player && (payload === "coast" || payload === "sunset" || payload === "night")) state.player.cardDesign = payload;
    },
    resetGame() { return initialState; },
    savePosition(state, { payload }: PayloadAction<Point>) {
      if (state.player && walkable(payload)) state.position = payload;
    },
    toggleItem(state, { payload }: PayloadAction<ItemId>) {
      if (!state.inventory[payload] || !ITEMS[payload].usable) return;
      state.equipped = state.equipped.includes(payload)
        ? state.equipped.filter(item => item !== payload)
        : [...state.equipped, payload];
    },
    openAccount(state) {
      if (!active(state, "bank")) return;
      state.wallet += STARTING_COINS;
      state.card = true;
      state.transactions.push({ title: "هدیه شروع بازی", amount: STARTING_COINS, account: "wallet" });
      complete(state, "bank");
    },
    runBusiness(state) {
      if (!active(state, "business") || state.wallet < 60) return;
      state.wallet += 90;
      state.transactions.push({ title: "خرید مواد اولیه", amount: -60, account: "wallet" }, { title: "فروش لیموناد", amount: 150, account: "wallet" });
      complete(state, "business");
    },
    allocateBudget(state, action: PayloadAction<{ fun: number; saving: number }>) {
      if (!active(state, "budget")) return;
      const { fun, saving } = action.payload;
      if (!Number.isInteger(fun) || !Number.isInteger(saving) || fun < 0 || saving < GOAL_PRICE || 40 + fun + saving + 30 > state.wallet) return;
      state.wallet -= 40 + fun + saving;
      state.savings += saving;
      state.transactions.push({ title: "نیازهای ضروری", amount: -40, account: "wallet" }, { title: "تفریح", amount: -fun, account: "wallet" },
        { title: "انتقال به قلک", amount: -saving, account: "wallet" }, { title: "پس‌انداز هدف", amount: saving, account: "savings" });
      complete(state, "budget");
    },
    beginOrder(state, { payload }: PayloadAction<Order>) {
      if (!state.player || !state.card || state.order || state.receipt?.id === payload.id) return;
      if (payload.product === "lamp") {
        if (payload.practice || state.wallet < FURNITURE.lamp.price) return;
      } else if (payload.product === "bicycle") {
        if (payload.practice || !canBuyBike(state)) return;
      } else {
        const product = PRODUCTS.find(p => p.id === payload.product);
        if (!product || (payload.practice ? !state.completed.includes("shopping") : !active(state, "shopping") || state.wallet < product.price)) return;
      }
      state.order = payload;
    },
    cancelOrder(state) { state.order = null; },
    settleOrder(state, { payload }: PayloadAction<string>) {
      const order = state.order;
      if (!order || order.id !== payload || !state.card) return;
      if (order.product === "lamp") {
        if (state.wallet < FURNITURE.lamp.price) return;
        purchaseFurnishing(state, "lamp");
      } else if (order.product === "bicycle") {
        if (!canBuyBike(state)) return;
        awardBike(state);
      } else if (!order.practice) {
        const item = ITEMS[order.product];
        if (!active(state, "shopping") || state.wallet < item.purchasePrice) return;
        state.wallet -= item.purchasePrice;
        state.transactions.push({ title: item.id === "helmet" ? "کلاه ایمنی" : "چراغ دوچرخه", amount: -item.purchasePrice, account: "wallet" });
        state.inventory[item.id] = (state.inventory[item.id] ?? 0) + 1;
        complete(state, "shopping");
      }
      state.paymentRuns++;
      state.receipt = order;
      state.order = null;
    },
    answerSecurity(state, action: PayloadAction<boolean>) {
      if (!active(state, "security")) return;
      if (!action.payload) { state.securityAttempts++; return; }
      complete(state, "security");
    },
    claimGoal(state) {
      if (canBuyBike(state)) awardBike(state);
    },
    takeDelivery(state) {
      if (state.card && state.delivery === "available") state.delivery = "carrying";
    },
    deliverPackage(state) {
      if (state.delivery !== "carrying") return;
      state.delivery = "delivered";
      state.wallet += DELIVERY_REWARD;
      state.transactions.push({ title: "دستمزد تحویل بسته", amount: DELIVERY_REWARD, account: "wallet" });
    },
    changeArea(state, {payload}: PayloadAction<Area>) {
      if (!state.player || state.life.area === payload) return;
      state.life.area = payload;
      if (payload === "home") state.life.homePosition = HOME_DOOR;
      else state.position = entrance(PLACES.find(p => p.id === "home")!);
    },
    saveHomePosition(state, {payload}: PayloadAction<Point>) {
      if (state.player && state.life.area === "home" && homeWalkable(payload, state.life.furniture)) state.life.homePosition = payload;
    },
    tickLife(state, {payload}: PayloadAction<number>) {
      if (state.player) advance(state.life, payload);
    },
    finishActivity(state, {payload}: PayloadAction<ActivityId>) {
      if (!state.player || !Object.hasOwn(ACTIVITIES,payload)) return;
      if (state.life.area !== "home" && payload !== "chat" && payload !== "water") return;
      const task = ACTIVITIES[payload];
      advance(state.life, task.minutes);
      for (const [need,value] of Object.entries(task.gains)) {
        const key = need as Need;
        state.life.needs[key] = Math.min(100, state.life.needs[key] + value);
      }
      if ((payload === "eat" || payload === "breakfast") && state.life.groceries > 0) {
        state.life.groceries--;
        state.life.needs.hunger = Math.min(100,state.life.needs.hunger + 15);
      }
      if (payload === "dress") state.life.outfit = (state.life.outfit + 1) % OUTFITS.length;
    },
    finishShift(state, {payload}: PayloadAction<JobId>) {
      if (!state.player || state.life.area !== "town" || !Object.hasOwn(JOBS,payload) || !jobOpen(payload,state.life.minutes)) return;
      if (payload === "delivery") state.life.parcel = true;
      else payShift(state,payload);
    },
    handOverLifeParcel(state) {
      if (!state.life.parcel || state.life.area !== "town") return;
      state.life.parcel = false;
      payShift(state,"delivery");
    },
    transferCoins(state, {payload}: PayloadAction<number>) {
      if (!state.card || !Number.isSafeInteger(payload) || payload === 0 || state.wallet - payload < 0 || state.savings + payload < 0) return;
      state.wallet -= payload;
      state.savings += payload;
      const title = payload > 0 ? "انتقال به قلک" : "برداشت از قلک";
      state.transactions.push({title,amount:-payload,account:"wallet"},{title,amount:payload,account:"savings"});
    },
    buyGroceries(state) {
      if (!state.player || state.wallet < GROCERIES_PRICE) return;
      walletEntry(state,"خرید خوراکی",-GROCERIES_PRICE);
      state.life.groceries++;
    },
    buyFurniture(state, {payload}: PayloadAction<FurnitureId>) {
      if (!state.player || !isFurniture(payload) || state.wallet < FURNITURE[payload].price) return;
      purchaseFurnishing(state,payload);
    },
    placeFurniture(state, {payload}: PayloadAction<Furnishing>) {
      if (state.life.area !== "home" || !isFurniture(payload.kind) || ![0,1,2,3].includes(payload.rotation)) return;
      const existing = state.life.furniture.find(f => f.uid === payload.uid);
      if (existing ? existing.kind !== payload.kind : !state.life.stock[payload.kind]) return;
      if (!placementValid(payload,state.life.furniture,state.life.homePosition)) return;
      if (existing) Object.assign(existing,{x:payload.x,y:payload.y,rotation:payload.rotation});
      else {
        state.life.stock[payload.kind]!--;
        state.life.furniture.push({uid:payload.uid,kind:payload.kind,x:payload.x,y:payload.y,rotation:payload.rotation});
      }
    },
    sellFurniture(state, {payload}: PayloadAction<string>) {
      if (state.life.area !== "home") return;
      const item = state.life.furniture.find(f => f.uid === payload);
      if (!item || item.starter) return;
      state.life.furniture = state.life.furniture.filter(f => f.uid !== payload);
      walletEntry(state,`فروش ${FURNITURE[item.kind].label}`,Math.floor(FURNITURE[item.kind].price / 2));
    },
    upgradeFurniture(state, {payload}: PayloadAction<string>) {
      const item = state.life.furniture.find(f => f.uid === payload);
      if (state.life.area !== "home" || !item || item.upgraded || state.wallet < 6) return;
      walletEntry(state,`بهسازی ${FURNITURE[item.kind].label}`,-6);
      item.upgraded = true;
    },
    decorateHome(state, {payload}: PayloadAction<{surface:"wall"|"floor";index:number}>) {
      if (state.life.area !== "home" || !Number.isInteger(payload.index)) return;
      const palette = payload.surface === "wall" ? WALLS : FLOORS;
      if (palette[payload.index]) state.life[payload.surface] = payload.index;
    },
    chooseAspiration(state,{payload}:PayloadAction<Aspiration>) {
      if (Object.hasOwn(ASPIRATIONS,payload)) state.life.aspiration=payload;
    },
    craftKite(state) {
      if (state.player && !state.inventory.kite) state.inventory.kite = 1;
    },
    finishWorkshopKite(state, { payload }: PayloadAction<{ id: number; design: KiteDesign }>) {
      if (state.player) buyKiteMaterials(state.kiteWorkshop, payload.id, payload.design);
    },
    sellKite(state, { payload }: PayloadAction<number>) {
      if (state.player) sellWorkshopKite(state.kiteWorkshop, payload);
    },
  },
});

export const { startGame, restoreGame, chooseCardDesign, resetGame, savePosition, toggleItem, openAccount, runBusiness,
  finishWorkshopKite, sellKite,
  allocateBudget, beginOrder, cancelOrder, settleOrder, answerSecurity, claimGoal, takeDelivery, deliverPackage, craftKite, changeArea, saveHomePosition, tickLife, finishActivity, finishShift, handOverLifeParcel, transferCoins, buyGroceries, buyFurniture, placeFurniture, sellFurniture, upgradeFurniture, decorateHome, chooseAspiration } = gameSlice.actions;
export default gameSlice.reducer;
