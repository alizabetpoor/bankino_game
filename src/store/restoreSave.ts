import { AVATARS, MISSIONS } from "../data/missions.ts";
import { SPAWN, walkable } from "../game/city.ts";
import { ITEMS, type ItemId } from "../game/items.ts";
import { restoreLife } from "../game/life.ts";
import { restoreKiteWorkshop } from "../game/kites.ts";
import type { Order } from "../game/payment.ts";
import type { GameState } from "../types/game.ts";

function validOrder(order: Order | null | undefined): order is Order {
  return !!order && typeof order.id === "string" && (order.product === "helmet" || order.product === "light" || order.product === "bicycle" || order.product === "lamp") &&
    typeof order.practice === "boolean";
}

export function restoreSave(value: unknown): GameState | null {
  if (!value || typeof value !== "object") return null;
  const save = value as GameState;
  if (save.version !== 1 || !(save.player === null || (typeof save.player?.nickname === "string" &&
    AVATARS.some(a => a.id === save.player?.avatar))) ||
    ![save.wallet, save.savings, save.xp, save.securityAttempts].every(n => Number.isFinite(n) && n >= 0) ||
    !Array.isArray(save.completed) || save.completed.length > MISSIONS.length ||
    !save.completed.every((m, i) => m === MISSIONS[i].id) ||
    typeof save.card !== "boolean" || typeof save.goalPurchased !== "boolean" ||
    !Array.isArray(save.transactions) ||
    !save.transactions.every(t => typeof t?.title === "string" && Number.isFinite(t.amount) && ["wallet", "savings"].includes(t.account))) return null;

  const inventory: GameState["inventory"] = {};
  const ids = Object.keys(ITEMS) as ItemId[];
  for (const id of ids) {
    const quantity = save.inventory?.[id];
    if (typeof quantity === "number" && Number.isInteger(quantity) && quantity > 0) inventory[id] = quantity;
  }
  if (save.completed.includes("shopping")) {
    if (save.transactions.some(t => t.title === "کلاه ایمنی")) inventory.helmet ??= 1;
    if (save.transactions.some(t => t.title === "چراغ دوچرخه")) inventory.light ??= 1;
  }
  if (save.goalPurchased) inventory.bicycle ??= 1;
  const skin = save.player?.cardDesign;
  const player = save.player && (skin === undefined || skin === "coast" || skin === "sunset" || skin === "night") ? save.player :
    save.player ? { nickname: save.player.nickname, avatar: save.player.avatar } : null;
  return {
    ...save, player, inventory, life: restoreLife(save.life),
    position: save.position && walkable(save.position) ? save.position : SPAWN,
    equipped: Array.isArray(save.equipped) ? ids.filter(id => inventory[id] && save.equipped.includes(id)) : [],
    order: validOrder(save.order) ? save.order : null,
    receipt: validOrder(save.receipt) ? save.receipt : null,
    delivery: save.delivery === "carrying" || save.delivery === "delivered" ? save.delivery : "available",
    kiteWorkshop: restoreKiteWorkshop(save.kiteWorkshop),
    paymentRuns: Number.isSafeInteger(save.paymentRuns) && save.paymentRuns >= 0 ? save.paymentRuns : 0,
  };
}
