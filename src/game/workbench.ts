import type { JobId } from "./life.ts";

export type Prop = "dough" | "oven" | "basket" | "lemon" | "water" | "sugar" | "jug" | "glass" | "seed" | "pot" | "parcel" | "box" | "bread" | "bag";
export type Slot = { id: string; label: string; prop: Prop; tone?: string; amount?: number; tag?: string; active?: boolean };
export type Move = { from: string; to: string };
export type WorkState = {
  job: JobId; variant: number; step: number; counts: Record<string, number>;
  selection: string | null; note: string; ovenMs: number | null; done: boolean;
};

const copy: Record<JobId, string> = {
  bakery: "خمیر رو چند بار ورز بده، بعد ببرش توی فر.",
  lemonade: "مواد رو به اندازهٔ دستور داخل پارچ بریز.",
  garden: "بذرها رو فقط توی گلدان‌های علامت‌دار بکار.",
  retail: "وسایل روی فهرست رو پیدا کن و داخل سبد مشتری بذار.",
  delivery: "هر بسته رو روی قفسه‌ای با همون علامت بذار.",
};

const RECIPE = { lemon: 2, water: 3, sugar: 1 };
const RETAIL = [
  { id: "bread", label: "نان", prop: "bread" },
  { id: "jug", label: "پارچ", prop: "jug" },
  { id: "pot", label: "گلدان", prop: "pot" },
] as const;
const LABELS = [
  { icon: "★", text: "مدرسه", tone: "#d8a34c" },
  { icon: "◆", text: "بانک", tone: "#7e9fbb" },
  { icon: "●", text: "فروشگاه", tone: "#81a96a" },
];
const NAMES = { lemon: "لیمو", water: "آب", sugar: "شکر" };
const KNEADS = 4;
export const OVEN_READY = 2700;
export const OVEN_OVER = 5900;

export function startWork(job: JobId, previousShifts: number): WorkState {
  return { job, variant: previousShifts % 3, step: 0, counts: {}, selection: null, note: copy[job], ovenMs: null, done: false };
}

const value = (state: WorkState, id: string) => state.counts[id] ?? 0;
const note = (state: WorkState, message: string): WorkState => ({ ...state, selection: null, note: message });
const count = (state: WorkState, id: string, n: number): WorkState => ({ ...state, selection: null, counts: { ...state.counts, [id]: n } });
const next = (state: WorkState, message: string): WorkState => ({ ...state, step: state.step + 1, selection: null, note: message });
const finish = (state: WorkState, message: string): WorkState => ({ ...note(state, message), done: true });
const digit = (n: number) => n.toLocaleString("fa-IR");

export function workOrder(s: WorkState) {
  if (s.job === "lemonade") return Object.entries(RECIPE).map(([id, n]) => `${digit(value(s, id))} از ${digit(n)} ${NAMES[id as keyof typeof NAMES]}`);
  if (s.job === "retail") return RETAIL.map((item, i) => `${digit(value(s, item.id))} از ${digit(i === s.variant ? 2 : 1)} ${item.label}`);
  if (s.job === "garden") {
    const targets = gardenTargets(s);
    return targets.map(i => `گلدان ${digit(i + 1)}`);
  }
  return [];
}

function gardenTargets(s: WorkState) {
  return [s.variant, (s.variant + 1) % 3].sort();
}

export function workstation(s: WorkState): Slot[] {
  switch (s.job) {
    case "bakery": return [
      { id: "dough", label: s.step < 2 ? "خمیر روی تخته" : "تخته خمیر", prop: "dough", amount: s.step < 2 ? value(s, "dough") + 1 : 0, active: s.step < 2 },
      { id: "oven", label: "فر", prop: "oven", amount: s.step === 2 ? 1 : 0, active: s.step === 1 || s.step === 2 },
      { id: "basket", label: "سبد نان", prop: "basket", active: s.step === 2, amount: 0 },
    ];
    case "lemonade": return [
      { id: "lemon", label: "لیمو", prop: "lemon" },
      { id: "water", label: "آب", prop: "water" },
      { id: "sugar", label: "شکر", prop: "sugar" },
      { id: "jug", label: "پارچ", prop: "jug", active: s.step < 2, amount: Object.keys(RECIPE).reduce((sum, id) => sum + value(s, id), 0) },
      { id: "glass", label: "لیوان", prop: "glass", amount: s.step === 2 ? 1 : 0, active: s.step > 0 },
      { id: "serve", label: "پیشخوان مشتری", prop: "basket", active: s.step === 2, amount: 0 },
    ];
    case "garden": return [
      { id: "seed", label: "بذر", prop: "seed", active: s.step === 0 },
      { id: "water", label: "آب‌پاش", prop: "water", active: s.step === 1 },
      { id: "harvest", label: "سبد برداشت", prop: "basket", active: s.step === 2, amount: Object.values(s.counts).filter(v => v === 3).length },
      ...[0, 1, 2].map(i => ({ id: `pot-${i}`, label: `گلدان ${digit(i + 1)}`, prop: "pot" as const, active: gardenTargets(s).includes(i), amount: value(s, `pot-${i}`) === 3 ? 0 : value(s, `pot-${i}`) })),
    ];
    case "retail": return [
      ...RETAIL,
      { id: "bag", label: "سبد مشتری", prop: "bag", active: s.step === 0, amount: Object.values(s.counts).reduce((sum, n) => sum + n, 0) },
      { id: "cash", label: "پیشخوان تحویل", prop: "basket", active: s.step === 1, amount: 0 },
    ];
    case "delivery": return [
      ...[0, 1, 2].map(i => {
        const label = LABELS[(i + s.variant) % 3];
        return { id: `parcel-${i}`, label: `بستهٔ ${label.text}`, prop: "parcel" as const, tag: label.icon, tone: label.tone, amount: value(s, `parcel-${i}`) ? 0 : 1 };
      }),
      ...LABELS.map((label, i) => ({ id: `rack-${i}`, label: `قفسهٔ ${label.text}`, prop: "box" as const, tag: label.icon, tone: label.tone, amount: value(s, `rack-${i}`) })),
    ];
  }
}

export function kneadDough(s: WorkState): WorkState {
  if (s.job !== "bakery" || s.step !== 0 || s.done) return s;
  const n = value(s, "dough") + 1;
  const updated = count(s, "dough", n);
  return n >= KNEADS ? next(updated, "خمیر آماده‌ست. از تخته ببرش توی فر.") : note(updated, `${digit(KNEADS - n)} بار دیگه ورز بده.`);
}

export function tickOven(s: WorkState, ms: number): WorkState {
  if (s.ovenMs === null || s.step !== 2 || s.done || !Number.isFinite(ms) || ms <= 0) return s;
  return { ...s, ovenMs: Math.min(OVEN_OVER, s.ovenMs + ms) };
}

function bake(s: WorkState, { from, to }: Move) {
  if (s.step === 1 && from === "dough" && to === "oven") return { ...next(s, "وقتی نشان فر به بخش طلایی رسید، نان رو توی سبد بذار."), ovenMs: 0 };
  if (s.step === 2 && from === "oven" && to === "basket") {
    if ((s.ovenMs ?? 0) < OVEN_READY) return note(s, "نان هنوز خمیریه. صبر کن نشان به بخش طلایی برسه.");
    if ((s.ovenMs ?? 0) >= OVEN_OVER) return note(startWork("bakery", s.variant), "این نان زیاد پخت. خمیر تازه داری و می‌تونی دوباره امتحان کنی.");
    return finish(s, "نان طلایی شد و توی سبد رفت!");
  }
  return note(s, s.step === 0 ? "اول خمیر رو روی تخته ورز بده." : "نان رو از تخته به فر و از فر به سبد ببر.");
}

function pour(s: WorkState, { from, to }: Move) {
  if (s.step === 0 && Object.hasOwn(RECIPE, from) && to === "jug") {
    const id = from as keyof typeof RECIPE;
    if (value(s, id) >= RECIPE[id]) return note(s, `همین‌قدر ${NAMES[id]} کافیه. دستور روی پیشخوان رو نگاه کن.`);
    const changed = count(s, id, value(s, id) + 1);
    return Object.entries(RECIPE).every(([key, n]) => value(changed, key) === n)
      ? next(changed, "لیموناد آماده‌ست. از پارچ توی لیوان بریز.")
      : note(changed, `${NAMES[id]} به پارچ اضافه شد.`);
  }
  if (s.step === 1 && from === "jug" && to === "glass") return next(s, "لیوان رو به پیشخوان مشتری ببر.");
  if (s.step === 2 && from === "glass" && to === "serve") return finish(s, "مشتری لیمونادش رو گرفت!");
  return note(s, "از روی دستور و علامت‌های پیشخوان، ابزار مناسب رو پیدا کن.");
}

function plant(s: WorkState, { from, to }: Move) {
  const targets = gardenTargets(s).map(i => `pot-${i}`);
  if (s.step === 0 && from === "seed" && targets.includes(to) && value(s, to) === 0) {
    const planted = count(s, to, 1);
    return targets.every(id => value(planted, id) === 1) ? next(planted, "حالا به هر دو گلدان آب بده.") : note(planted, "بذر کاشته شد. گلدان بعدی رو هم پیدا کن.");
  }
  if (s.step === 1 && from === "water" && targets.includes(to) && value(s, to) === 1) {
    const watered = count(s, to, 2);
    return targets.every(id => value(watered, id) === 2) ? next(watered, "گیاه‌ها سبز شدن! هر دو رو به سبد برداشت ببر.") : note(watered, "این گلدان آب خورد. گلدان بعدی مونده.");
  }
  if (s.step === 2 && targets.includes(from) && value(s, from) === 2 && to === "harvest") {
    const picked = count(s, from, 3);
    return targets.every(id => value(picked, id) === 3) ? finish(picked, "هر دو گلدان رو برداشت کردی!") : note(picked, "یک گیاه دیگه برای برداشت مونده.");
  }
  return note(s, "گلدان‌های علامت‌دار و راهنمای این مرحله رو نگاه کن.");
}

function pack(s: WorkState, { from, to }: Move) {
  const i = RETAIL.findIndex(item => item.id === from);
  if (s.step === 0 && i >= 0 && to === "bag") {
    if (value(s, from) >= (i === s.variant ? 2 : 1)) return note(s, "تعداد این کالا کامله. فهرست سفارش رو نگاه کن.");
    const bagged = count(s, from, value(s, from) + 1);
    return RETAIL.every((item, j) => value(bagged, item.id) === (j === s.variant ? 2 : 1))
      ? next(bagged, "سفارش کامله. سبد رو به پیشخوان تحویل ببر.")
      : note(bagged, "کالا به سبد مشتری اضافه شد.");
  }
  if (s.step === 1 && from === "bag" && to === "cash") return finish(s, "سفارش کامل به مشتری رسید!");
  return note(s, "کالاها اول توی سبد مشتری می‌رن، بعد سبد به پیشخوان می‌ره.");
}

function sort(s: WorkState, { from, to }: Move) {
  if (!/^parcel-[0-2]$/.test(from) || value(s, from)) return note(s, "یکی از بسته‌های روی میز رو بردار.");
  const match = (Number(from.slice(-1)) + s.variant) % 3;
  if (to !== `rack-${match}`) return note(s, "رنگ و علامت بسته باید با قفسه یکی باشه.");
  const placed = count(count(s, from, 1), to, 1);
  return [0, 1, 2].every(i => value(placed, `parcel-${i}`)) ? finish(placed, "همهٔ بسته‌ها مرتب شدن. بستهٔ مدرسه آمادهٔ تحویله.") : note(placed, "بسته جاش رو پیدا کرد. حالا بستهٔ بعدی.");
}

export function moveAtWork(s: WorkState, move: Move): WorkState {
  if (s.done || move.from === move.to) return s;
  switch (s.job) {
    case "bakery": return bake(s, move);
    case "lemonade": return pour(s, move);
    case "garden": return plant(s, move);
    case "retail": return pack(s, move);
    case "delivery": return sort(s, move);
  }
}

export function pickAtWork(s: WorkState, id: string): WorkState {
  if (s.done) return s;
  if (s.selection && s.selection !== id) return moveAtWork(s, { from: s.selection, to: id });
  if (s.job === "bakery" && s.step === 0 && id === "dough") return kneadDough(s);
  return { ...s, selection: s.selection === id ? null : id };
}
