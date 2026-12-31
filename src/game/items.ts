import { GOAL_PRICE, PRODUCTS } from "../data/missions.ts";

export type ItemId = "helmet" | "light" | "bicycle" | "kite";
export const ITEMS = {
  helmet: { id: "helmet", name: PRODUCTS[0].name, image: "⛑️", description: "کلاه ایمنی‌ات را در شهر بپوش.", category: "پوشیدنی", purchasePrice: PRODUCTS[0].price, usable: true, gameplayEffect: "helmet" },
  light: { id: "light", name: PRODUCTS[1].name, image: "🔦", description: "چراغ را روشن کن تا جلوی شخصیتت روشن شود.", category: "ابزار", purchasePrice: PRODUCTS[1].price, usable: true, gameplayEffect: "light" },
  bicycle: { id: "bicycle", name: "دوچرخه رؤیایی", image: "🚲", description: "سوار شو تا سریع‌تر در شهر بگردی.", category: "وسیله نقلیه", purchasePrice: GOAL_PRICE, usable: true, gameplayEffect: "ride" },
  kite: { id: "kite", name: "بادبادک", image: "🪁", description: "بادبادکت رو در شهر هوا کن.", category: "دست‌سازه", purchasePrice: 0, usable: true, gameplayEffect: "kite" },
} as const;
