import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { Avatar, GameState, MissionId } from "../../types/game.ts";
import { GOAL_PRICE, MISSIONS, PRODUCTS, STARTING_COINS } from "../../data/missions.ts";
import { SPAWN, walkable, type Point } from "../../game/city.ts";
import { ITEMS, type ItemId } from "../../game/items.ts";
import type { Order } from "../../game/payment.ts";

export const initialState: GameState = {
  version: 1, player: null, wallet: 0, savings: 0, xp: 0, completed: [], card: false,
  goalPurchased: false, transactions: [], securityAttempts: 0, position: SPAWN,
  inventory: {}, equipped: [], order: null, receipt: null, paymentRuns: 0, delivery: "available",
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

const gameSlice = createSlice({
  name: "game",
  initialState,
  reducers: {
    startGame(state, action: PayloadAction<{ nickname: string; avatar: Avatar }>) {
      if (state.player) return;
      state.player = { nickname: action.payload.nickname.trim().slice(0, 18) || "قهرمان کوچک", avatar: action.payload.avatar };
    },
    restoreGame(_state, action: PayloadAction<GameState>) { return action.payload; },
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
      state.wallet = STARTING_COINS;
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
      if (payload.product === "bicycle") {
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
      const item = ITEMS[order.product];
      if (order.product === "bicycle") {
        if (!canBuyBike(state)) return;
        awardBike(state);
      } else if (!order.practice) {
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
    craftKite(state) {
      if (state.player && !state.inventory.kite) state.inventory.kite = 1;
    },
  },
});

export const { startGame, restoreGame, resetGame, savePosition, toggleItem, openAccount, runBusiness,
  allocateBudget, beginOrder, cancelOrder, settleOrder, answerSecurity, claimGoal, takeDelivery, deliverPackage, craftKite } = gameSlice.actions;
export default gameSlice.reducer;
