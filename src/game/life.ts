import { distance, type PlaceId, type Point } from "./city.ts";

export const HOME = { w: 680, h: 480 };
export const GRID = 40;
export const HOME_DOOR = { x: 340, y: 424 };
export const HOME_START = { x: 185, y: 188 };
export const NEEDS = {
  hunger: { label: "سیری", icon: "🍎", rate: .072 },
  energy: { label: "انرژی", icon: "⚡", rate: .047 },
  fun: { label: "تفریح", icon: "🎈", rate: .041 },
  hygiene: { label: "پاکیزگی", icon: "🫧", rate: .034 },
  social: { label: "دوستی", icon: "💬", rate: .035 },
};
export type Need = keyof typeof NEEDS;
export type Needs = Record<Need, number>;
export type Area = "home" | "town";
export const ACTIVITIES = {
  sleep: { label: "بخواب", icon: "🌙", duration: 2.4, minutes: 360, gains: { energy: 82 } },
  rest: { label: "کمی استراحت کن", icon: "🛋️", duration: 1.8, minutes: 18, gains: { energy: 24 } },
  breakfast: { label: "صبحانه درست کن و بخور", icon: "🥣", duration: 2.1, minutes: 15, gains: { hunger: 56 } },
  eat: { label: "میان‌وعده بخور", icon: "🍎", duration: 1.5, minutes: 8, gains: { hunger: 30 } },
  bath: { label: "دوش بگیر", icon: "🫧", duration: 1.7, minutes: 12, gains: { hygiene: 55 } },
  relax: { label: "تفریح کن", icon: "📺", duration: 1.7, minutes: 14, gains: { fun: 35, energy: 9 } },
  study: { label: "دفتر پول رو مرور کن", icon: "📒", duration: 1.7, minutes: 14, gains: { fun: 10 } },
  dress: { label: "لباست رو عوض کن", icon: "👕", duration: 1.4, minutes: 5, gains: { hygiene: 15 } },
  chat: { label: "با هم گپ بزن", icon: "💬", duration: 1.4, minutes: 4, gains: { social: 28 } },
  water: { label: "به گل‌ها آب بده", icon: "🌱", duration: 1.6, minutes: 9, gains: { fun: 25 } },
} satisfies Record<string, { label: string; icon: string; duration: number; minutes: number; gains: Partial<Needs> }>;
export type ActivityId = keyof typeof ACTIVITIES;
export const FURNITURE = {
  bed: { label: "تخت", category: "اتاق خواب", icon: "🛏️", w: 2, h: 2, color: "#47a09a", price: 34, actions: ["sleep", "rest"] },
  fridge: { label: "یخچال", category: "آشپزخانه", icon: "🥛", w: 1, h: 1, color: "#a9cfbb", price: 40, actions: ["breakfast", "eat"] },
  table: { label: "میز", category: "آشپزخانه", icon: "🍽️", w: 2, h: 1, color: "#bc8054", price: 18, actions: ["eat"] },
  chair: { label: "صندلی", category: "اتاق نشیمن", icon: "🪑", w: 1, h: 1, color: "#d2985f", price: 9, actions: ["rest"] },
  sofa: { label: "مبل", category: "اتاق نشیمن", icon: "🛋️", w: 2, h: 1, color: "#dc8765", price: 24, actions: ["relax", "rest"] },
  shower: { label: "دوش", category: "حمام", icon: "🚿", w: 1, h: 1, color: "#7fb8bc", price: 35, actions: ["bath"] },
  wardrobe: { label: "کمد لباس", category: "اتاق خواب", icon: "👕", w: 2, h: 1, color: "#a87558", price: 28, actions: ["dress"] },
  desk: { label: "میز مطالعه", category: "اتاق خواب", icon: "📒", w: 2, h: 1, color: "#c08655", price: 21, actions: ["study"] },
  tv: { label: "تلویزیون", category: "وسایل برقی", icon: "📺", w: 2, h: 1, color: "#415363", price: 30, actions: ["relax"] },
  lamp: { label: "چراغ مطالعه", category: "وسایل برقی", icon: "💡", w: 1, h: 1, color: "#e6af48", price: 16, actions: ["study"] },
  plant: { label: "گلدان شمعدانی", category: "باغچه", icon: "🪴", w: 1, h: 1, color: "#c16c57", price: 12, actions: ["water"] },
  rug: { label: "قالی کوچک", category: "تزئینات", icon: "🧶", w: 2, h: 1, color: "#997697", price: 14, actions: ["relax"] },
} satisfies Record<string, { label: string; category: string; icon: string; w: number; h: number; color: string; price: number; actions: ActivityId[] }>;
export type FurnitureId = keyof typeof FURNITURE;
export type Furnishing = { uid: string; kind: FurnitureId; x: number; y: number; rotation: 0 | 1 | 2 | 3; starter?: boolean; upgraded?: boolean };
export type JobId = "lemonade" | "delivery" | "garden" | "retail" | "bakery";
export const JOBS = {
  lemonade: { name: "فروش لیموناد", icon: "🍋", place: "business", opens: 7, closes: 21, revenue: 50, cost: 20 },
  delivery: { name: "پیک شهر", icon: "📦", place: "future", opens: 7, closes: 21, revenue: 24, cost: 0 },
  garden: { name: "باغبانی", icon: "🌱", place: "park", opens: 6, closes: 20, revenue: 22, cost: 4 },
  retail: { name: "کمک به فروشنده", icon: "🛍️", place: "shopping", opens: 8, closes: 22, revenue: 26, cost: 0 },
  bakery: { name: "نان‌پزی", icon: "🥖", place: "school", opens: 6, closes: 20, revenue: 34, cost: 8 },
} satisfies Record<JobId, { name: string; icon: string; place: PlaceId; opens: number; closes: number; revenue: number; cost: number }>;

export const ASPIRATIONS = {
  bicycle: { label: "دوچرخه رؤیایی", goal: 1 },
  savings: { label: "۵۰۰ سکه در قلک", goal: 500 },
  home: { label: "خانه دلخواه", goal: 3 },
  business: { label: "کسب‌وکار کوچک", goal: 5 },
  payment: { label: "خرید اینترنتی امن", goal: 1 },
};
export type Aspiration = keyof typeof ASPIRATIONS;
export type LifeState = {
  area: Area; homePosition: Point; minutes: number; needs: Needs;
  furniture: Furnishing[]; stock: Partial<Record<FurnitureId, number>>;
  jobs: Partial<Record<JobId, number>>; parcel: boolean; groceries: number;
  wall: number; floor: number; outfit: number; aspiration: Aspiration;
};
export const WALLS = ["#f3d9b2", "#b8d8ca", "#f0bfad", "#ced2e4"];
export const FLOORS = ["#d9aa77", "#bda17f", "#acc4a6", "#deb6a3"];
export const OUTFITS = ["#c96555", "#42978b", "#6e77b0", "#d9a83b"];
export const GROCERIES_PRICE = 8;
export function isFurniture(value: string): value is FurnitureId { return Object.hasOwn(FURNITURE, value); }

export function restoreLife(value: unknown): LifeState {
  const life = freshLife("town");
  if (!value || typeof value !== "object") return life;
  const save = value as Partial<LifeState>;
  if (save.area === "home") life.area = "home";
  if (Number.isSafeInteger(save.minutes) && save.minutes! >= 0) life.minutes = save.minutes!;
  for (const key of Object.keys(NEEDS) as Need[]) {
    const n = save.needs?.[key];
    if (typeof n === "number" && Number.isFinite(n)) life.needs[key] = Math.max(22, Math.min(100,n));
  }
  const furniture: Furnishing[] = [];
  if (Array.isArray(save.furniture)) for (const f of save.furniture.slice(0, 60)) {
    if (!f || typeof f.uid !== "string" || typeof f.kind !== "string" || !isFurniture(f.kind) ||
        !Number.isInteger(f.x) || !Number.isInteger(f.y) || ![0,1,2,3].includes(f.rotation) ||
        furniture.some(item => item.uid === f.uid)) continue;
    const a=footprint(f);
    if (a.x<40 || a.y<40 || a.x+a.w>640 || a.y+a.h>440) continue;
    furniture.push({ uid:f.uid, kind:f.kind, x:f.x, y:f.y, rotation:f.rotation, starter: f.starter === true, upgraded: f.upgraded === true });
  }
  if (["bed","fridge","shower","sofa"].every(kind => furniture.some(f => f.kind===kind && f.starter))) life.furniture=furniture;
  if (save.homePosition && homeWalkable(save.homePosition,life.furniture)) life.homePosition=save.homePosition;
  else if (!homeWalkable(life.homePosition,life.furniture)) life.homePosition=HOME_DOOR;
  for (const id of Object.keys(FURNITURE) as FurnitureId[]) {
    const q=save.stock?.[id]; if (typeof q==="number" && Number.isSafeInteger(q) && q>0) life.stock[id]=q;
  }
  for (const id of Object.keys(JOBS) as JobId[]) {
    const n=save.jobs?.[id]; if (typeof n==="number" && Number.isSafeInteger(n) && n>0) life.jobs[id]=n;
  }
  if (typeof save.groceries==="number" && Number.isSafeInteger(save.groceries) && save.groceries>=0) life.groceries=save.groceries;
  life.parcel=save.parcel === true;
  if (save.aspiration && Object.hasOwn(ASPIRATIONS, save.aspiration)) life.aspiration=save.aspiration;
  if (Number.isInteger(save.wall) && WALLS[save.wall!]) life.wall=save.wall!;
  if (Number.isInteger(save.floor) && FLOORS[save.floor!]) life.floor=save.floor!;
  if (Number.isInteger(save.outfit) && OUTFITS[save.outfit!]) life.outfit=save.outfit!;
  return life;
}
export function freshLife(area: Area = "home"): LifeState {
  return {
    area, homePosition: HOME_START, minutes: 420, needs: { hunger: 54, energy: 72, fun: 84, hygiene: 73, social: 82 },
    furniture: [
      { uid:"bed", kind:"bed", x:1,y:2,rotation:0,starter:true },
      { uid:"wardrobe", kind:"wardrobe", x:1,y:1,rotation:0,starter:true },
      { uid:"desk", kind:"desk", x:4,y:2,rotation:0,starter:true },
      { uid:"fridge", kind:"fridge", x:11,y:1,rotation:0,starter:true },
      { uid:"table", kind:"table", x:12,y:3,rotation:0,starter:true },
      { uid:"chair", kind:"chair", x:14,y:4,rotation:0,starter:true },
      { uid:"sofa", kind:"sofa", x:1,y:7,rotation:0,starter:true },
      { uid:"tv", kind:"tv", x:2,y:10,rotation:0,starter:true },
      { uid:"shower", kind:"shower", x:14,y:7,rotation:0,starter:true },
    ],
    stock: {}, jobs: {}, parcel: false, groceries: 0, wall: 0, floor: 0, outfit: 0, aspiration: "bicycle",
  };
}

export function dim(item: Furnishing) {
  const { w, h } = FURNITURE[item.kind];
  return item.rotation % 2 ? { w: h, h: w } : { w, h };
}

export function footprint(item: Furnishing) {
  const { w, h } = dim(item);
  return { x: item.x * GRID, y: item.y * GRID, w: w * GRID, h: h * GRID };
}

export const HOME_DIVIDERS = [
  { x: 283, y: 40, w: 7, h: 124 }, { x: 393, y: 40, w: 7, h: 124 },
  { x: 91, y: 211, w: 155, h: 7 }, { x: 488, y: 211, w: 129, h: 7 },
];
const STATIC = [...HOME_DIVIDERS,{ x: 488, y: 40, w: 68, h: 32 }, { x: 508, y: 282, w: 41, h: 31 }, { x: 582, y: 375, w: 49, h: 45 }];
const collides = (a: {x:number;y:number;w:number;h:number}, b: {x:number;y:number;w:number;h:number}) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

export function homeWalkable(point: Point, furniture: Furnishing[]) {
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y) || point.x < 40 || point.x > 640 || point.y < 38 || point.y > 446) return false;
  const cell = { x: point.x - 12, y: point.y - 12, w: 24, h: 24 };
  return ![...STATIC, ...furniture.filter(f => f.kind !== "rug").map(footprint)].some(obstacle => collides(cell, obstacle));
}

export function approach(item: Furnishing, at: Point, furniture: Furnishing[]) {
  const box = footprint(item);
  const a = [
    {x:box.x + box.w / 2,y:box.y + box.h + 22}, {x:box.x + box.w + 22,y:box.y + box.h / 2},
    {x:box.x + box.w / 2,y:box.y - 22}, {x:box.x - 22,y:box.y + box.h / 2},
  ];
  return a.filter(p => homeWalkable(p, furniture)).sort((p, q) => distance(p, at) - distance(q, at));
}

export function placementValid(candidate: Furnishing, furniture: Furnishing[], player?: Point) {
  const a = footprint(candidate);
  const fixed = [{ x: 280, y: 40, w: 120, h: 408 }, { x: 40, y: 205, w: 600, h: 70 }, ...STATIC];
  if (!Number.isInteger(candidate.x) || !Number.isInteger(candidate.y) || a.x < 40 || a.y < 40 ||
      a.x + a.w > 640 || a.y + a.h > 440 || fixed.some(b => collides(a,b))) return false;
  const others = furniture.filter(f => f.uid !== candidate.uid);
  if (others.some(f => collides(a, footprint(f)))) return false;
  const placed = [...others, candidate];
  if (player && !homeWalkable(player, placed)) return false;
  const nav = homeNavigator(placed);
  return placed.every(f => approach(f, HOME_DOOR, placed).some(p => nav(HOME_DOOR, p).length));
}

function visible(a: Point, b: Point, walk: (p: Point) => boolean) {
  const steps = Math.max(1, Math.ceil(distance(a, b) / 5));
  for (let i=1;i<=steps;i++) if (!walk({ x:a.x+(b.x-a.x)*i/steps, y:a.y+(b.y-a.y)*i/steps })) return false;
  return true;
}

export function homeNavigator(furniture: Furnishing[]) {
  const walk = (p: Point) => homeWalkable(p, furniture);
  const columns = 34, rows = 24;
  const center = (i: number) => ({x: (i % columns + .5) * 20, y: (Math.floor(i / columns) + .5) * 20});
  const valid = Array.from({length: columns * rows}, (_,i) => walk(center(i)));
  function nearest(point: Point, check: boolean) {
    let best = Infinity, index = -1;
    for (let i=0;i<valid.length;i++) {
      if (!valid[i]) continue;
      const at = center(i), d = distance(at, point);
      if (d >= best || (check && !visible(point, at, walk))) continue;
      best=d; index=i;
    }
    return index;
  }
  return (from: Point, to: Point): Point[] => {
    if (visible(from,to,walk)) return [to];
    const start=nearest(from,true), end=nearest(to,walk(to));
    if (start<0 || end<0) return [];
    const previous = new Int32Array(valid.length).fill(-1);
    previous[start]=start;
    const queue=[start];
    for (let i=0;i<queue.length && previous[end]<0;i++) {
      const current=queue[i];
      for (const n of [current-columns,current+columns,current%columns ? current-1 : -1,current%columns<columns-1 ? current+1 : -1]) {
        if (!valid[n] || previous[n]>=0 || !visible(center(current),center(n),walk)) continue;
        previous[n]=current; queue.push(n);
      }
    }
    if (previous[end]<0) return [];
    const points=[center(end)];
    for(let i=end;i!==start;i=previous[i]) points.push(center(previous[i]));
    points.reverse();
    if (walk(to)) points.push(to);
    return points;
  };
}

export function advance(life: LifeState, minutes: number) {
  if (!Number.isSafeInteger(minutes) || minutes < 1 || minutes > 720) return;
  life.minutes += minutes;
  for (const key of Object.keys(NEEDS) as Need[]) {
    life.needs[key] = Math.max(22, life.needs[key] - NEEDS[key].rate * minutes);
  }
}

export const inGameHour = (minutes: number) => Math.floor(minutes / 60) % 24;
export function jobOpen(id: JobId, minutes: number) {
  const { opens, closes } = JOBS[id], hour = inGameHour(minutes);
  return hour >= opens && hour < closes;
}
