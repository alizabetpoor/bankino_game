import type { LifeState } from "../game/life.ts";
import type { Point } from "../game/city.ts";
import type { ItemId } from "../game/items.ts";
import type { Order } from "../game/payment.ts";
import type { KiteWorkshopState } from "../game/kites.ts";

export type MissionId = "bank" | "business" | "budget" | "shopping" | "security";
export type Skill = "banking" | "earning" | "budgeting" | "payment" | "safety";
export type Avatar = "fox" | "panda" | "cat" | "bear";
export type CardDesign = "coast" | "sunset" | "night";
export interface Transaction { title: string; amount: number; account: "wallet" | "savings" }
export interface GameState {
  version: 1;
  player: { nickname: string; avatar: Avatar; cardDesign?: CardDesign } | null;
  wallet: number;
  savings: number;
  xp: number;
  completed: MissionId[];
  card: boolean;
  goalPurchased: boolean;
  transactions: Transaction[];
  securityAttempts: number;
  position: Point;
  inventory: Partial<Record<ItemId, number>>;
  equipped: ItemId[];
  order: Order | null;
  receipt: Order | null;
  paymentRuns: number;
  life: LifeState;
  delivery: "available" | "carrying" | "delivered";
  kiteWorkshop: KiteWorkshopState;
}
