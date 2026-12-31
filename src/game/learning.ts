import { chooseStory, freshStory, replayStory, restoreStory, storyFinished, type StoryState } from "./story.ts";
import { storyMissions } from "./storyMissions.ts";
import { SHOP } from "./payment.ts";

export const SKILLS = [
  ["intro", "اولین حساب من", "مهتاب، کارمند بانک", "به شعبه خوش اومدی! بیا فرق کیف و حساب رو ببین و کارت تمرینی‌ات رو بگیر.", "بانک ورود و خروج پول حساب رو ثبت می‌کنه."],
  ["card", "کارت بانکی من", "مهتاب، کارمند بانک", "کارتت رو بررسی کن و هر بخش رو با کاربردش جور کن.", "رمزها و کد امنیتی رو توی تماس یا پیام به کسی نده."],
  ["balance", "پولم کجاست؟", "مهتاب، کارمند بانک", "موجودی رو نگاه کن، یک واریز بگیر و رسیدهای ورود و خروج رو جدا کن.", "موجودی پول الانته؛ گردش حساب فهرست جابه‌جایی‌هاست."],
  ["deposit", "پول توجیبی", "آوا، راهنمای شهر", "پول توجیبی رسیده! اعلانش رو باز کن و رسید همون واریز رو پیدا کن.", "اعلان خبر می‌ده؛ رسید جزئیات واریز رو نشون می‌ده."],
  ["transfer", "پول برای دوستم", "مینا، دوستت در شهر", "اسم، شماره حساب، مبلغ و کارمزد رو بررسی کن و برام پول تمرینی بفرست.", "پیش از تأیید، گیرنده و مبلغ و هزینه رو نگاه کن."],
  ["atm", "خودپرداز هوشمند", "سام، راهنمای شهر", "به خودپرداز برو، با کارت بازی وارد شو و کارت رو پس بگیر.", "هنگام زدن رمز مراقب باش کسی نبینه و کارتت رو جا نذار."],
  ["online", "اولین خرید اینترنتی", "آوا، فروشنده", "قیمت و تحویل کالاها رو مقایسه کن و با کارت بازی خریدت رو انجام بده.", "پیش از پرداخت، نام فروشنده و جمع سبد رو با درگاه مقایسه کن."],
  ["password", "رمز مخفی من", "مهتاب، کارمند بانک", "روی گوشی بازی رمز کوتاه‌مدت بگیر و بعد از پایان اعتبارش یه رمز تازه بخواه.", "رمز پویا یک‌بارمصرفه؛ فقط در درگاه مطمئن برای پرداخت خودت واردش کن."],
  ["permission", "خرید با اجازه", "والدِ داستان", "سبدت رو بفرست تا والدِ داستان قیمتش رو بررسی کنه. اجازه هنوز پرداخت نیست.", "رد شدن درخواست جریمه نداره؛ می‌تونی سبدت رو تغییر بدی."],
  ["savings", "قلک بانکی", "مانی، دوچرخه‌سوار", "یه هدف انتخاب کن و کم‌کم بخشی از موجودی رو کنار بذار.", "پول قلک جدا از پول قابل خرجه."],
  ["loan", "بانک به من قرض می‌دهد", "مانی، دوچرخه‌سوار", "قبل از تصمیم، قرض، پس‌انداز و خرید ارزون‌تر رو مقایسه کن.", "بازپرداخت ممکنه از مبلغ قرض بیشتر باشه. صبر هم یه انتخابه."],
  ["installments", "قسط‌های من", "مهتاب، کارمند بانک", "در تقویم تمرینی تاریخ و مبلغ هر قسط رو پیدا کن و پرداختش رو ثبت کن.", "پرداخت هر قسط بدهی باقی‌مونده رو کم می‌کنه."],
  ["security", "کارآگاه بانکینو", "مینا، کارآگاه شهر", "تماس و پیام مشکوک رو بررسی کن و از راه امن گزارش بده.", "عجله نکن، اطلاعات نده و از یه بزرگسال کمک بگیر."],
  ["management", "قهرمان بانکداری", "مهتاب، کارمند بانک", "همه مهارت‌هات رو توی یه ماجرای تازه به کار ببر و گواهی بگیر.", "حالا بلدی خرید و انتقال رو بررسی کنی و پیام مشکوک رو بشناسی."],
] as const;

export type Skill = typeof SKILLS[number][0];
export type LessonEntry = { title: string; amount: number; at: number; ref?: string };
export const SCHOOL_PRODUCTS = {
  pencil: { name: "جامدادی", price: 12, shipping: 3, icon: "pencil" },
  book: { name: "دفتر نقاشی", price: 16, shipping: 0, icon: "book" },
  bag: { name: "کوله مدرسه", price: 30, shipping: 5, icon: "bag" },
} as const;
export type SchoolProduct = keyof typeof SCHOOL_PRODUCTS;
export type ShopSkill = "online" | "permission" | "management";
export type SchoolReceipt = { id: string; product: SchoolProduct; at: number; balance: number };
export type SchoolOrder = { product: SchoolProduct; stage: "cart" | "review" | "pending" | "rejected" | "ready" | "paid"; seen?: boolean };
export const schoolTotal = (product: SchoolProduct) => SCHOOL_PRODUCTS[product].price + SCHOOL_PRODUCTS[product].shipping;
export const SCHOOL_SHOP_BALANCE = 50;
export const INSTALLMENT_DATES = ["۵ مهر", "۵ آبان", "۵ آذر", "۵ دی"] as const;
export type Learning = {
  completed: Skill[]; entries: LessonEntry[]; balance: number; savings: number;
  goal: { name: string; target: number } | null; loan: { debt: number; paid: number } | null;
  story: StoryState;
  activity: Partial<Record<"intro" | "balance" | "deposit" | "atm" | "security", number>>;
  orders: Partial<Record<ShopSkill, SchoolOrder>>;
  receipts: Partial<Record<ShopSkill, SchoolReceipt>>;
  capstone: { step: number; balance: number; savings: number; entries: LessonEntry[] };
};
const startCapstone = { step: 0, balance: 60, savings: 0, entries: [] };
export const freshLearning: Learning = { completed: [], entries: [], balance: 0, savings: 0, goal: null, loan: null, story: freshStory, activity: {}, orders: {}, receipts: {}, capstone: startCapstone };
export const nextSkill = (state: Learning) => SKILLS.find(([id]) => !state.completed.includes(id) || (id === "management" && state.capstone.step < 7))?.[0];
export const PRACTICE_RECIPIENTS = { mina: "مینا · حساب تمرینی ۰۱", sam: "سام · حساب تمرینی ۰۲" } as const;
export type StorySkill = keyof typeof storyMissions;
export const isStorySkill = (id: string): id is StorySkill => Object.hasOwn(storyMissions, id);
export function canSettleStory(state: Learning, id: StorySkill) {
  const progress = state.story.progress[id];
  return !!progress && !progress.replay && storyFinished(storyMissions[id], progress);
}

export function restorePractice(value: unknown): Learning | null {
  if (!value || typeof value !== "object") return null;
  const saved = value as Learning;
  const integer = (n: number, max: number) => Number.isSafeInteger(n) && n >= 0 && n <= max;
  const entriesValid = (entries: LessonEntry[], max: number) => Array.isArray(entries) && entries.length <= max && entries.every(entry => entry && typeof entry.title === "string" && entry.title.length <= 80 && Number.isSafeInteger(entry.amount) && Math.abs(entry.amount) <= 150 && integer(entry.at, Date.now() + 86_400_000) && (entry.ref === undefined || typeof entry.ref === "string" && entry.ref.length <= 64));
  if (!Array.isArray(saved.completed) || new Set(saved.completed).size !== saved.completed.length || saved.completed.some(id => !SKILLS.some(skill => skill[0] === id)) ||
      !integer(saved.balance, 150) || !integer(saved.savings, 40) || !entriesValid(saved.entries, 16)) return null;
  if (saved.goal !== null && (!saved.goal || ![20, 30, 40].includes(saved.goal.target) || !["کتاب", "لوازم نقاشی", "توپ"].includes(saved.goal.name))) return null;
  if (saved.loan !== null && (!saved.loan || !integer(saved.loan.paid, 4) || saved.loan.debt !== 220 - saved.loan.paid * 55)) return null;
  const completed = SKILLS.map(([id]) => id).filter(id => saved.completed.includes(id));
  const story = restoreStory(storyMissions, saved.story, isStorySkill);
  const activity: Learning["activity"] = {};
  for (const [id, max] of [["intro", 1], ["balance", 2], ["deposit", 2], ["atm", 1], ["security", 1]] as const) {
    const step = saved.activity?.[id];
    if (step !== undefined && integer(step, max)) activity[id] = step;
  }
  const orders: Learning["orders"] = {};
  const receipts: Learning["receipts"] = {};
  for (const id of ["online", "permission", "management"] as const) {
    const order = saved.orders?.[id];
    const receipt = saved.receipts?.[id];
    if (order && Object.hasOwn(SCHOOL_PRODUCTS, order.product) && ["cart", "review", "pending", "rejected", "ready", "paid"].includes(order.stage)) {
      orders[id] = { product: order.product, stage: order.stage, ...(order.seen === true ? { seen: true } : {}) };
      if (order.stage === "paid" && receipt?.product === order.product && receipt.id === `school-${id}-${receipt.at}` && integer(receipt.at, Date.now() + 86_400_000) && integer(receipt.balance, 150)) receipts[id] = receipt;
      if (order.stage === "paid" && !receipts[id]) delete orders[id];
    }
  }
  const final = saved.capstone;
  const capstone = final && integer(final.step, 7) && integer(final.balance, 85) && [0, 15].includes(final.savings) && entriesValid(final.entries, 4) ? final : startCapstone;
  return { completed, entries: saved.entries, balance: saved.balance, savings: saved.savings, goal: saved.goal, loan: saved.loan, story: story ?? freshStory, activity, orders, receipts, capstone };
}

export function transferError(balance: number, recipient: string, amount: number) {
  if (!Number.isSafeInteger(amount) || amount <= 0) return "یه مبلغ درست وارد کن.";
  if (amount > balance) return "سکه کافی توی حساب نیست. مبلغ رو نگاه کن.";
  if (recipient !== "mina") return "این حساب مال مینا نیست. اسم و شماره رو دوباره نگاه کن.";
  if (amount !== 20) return "مینا ۲۰ سکه خواسته. مبلغ رو دوباره نگاه کن.";
  return "";
}

export type PracticeAction = { type: "visit" | "open" | "balanceView" | "balanceDeposit" | "buy" | "deposit" | "notice" | "withdraw" | "returnCard" | "card" | "password" | "loan" | "security" | "check" }
  | { type: "transfer"; recipient: string; amount: number }
  | { type: "receiptMatch"; ref?: string }
  | { type: "installment"; date: string; amount: number }
  | { type: "shopSelect"; mission: ShopSkill; product: SchoolProduct }
  | { type: "shop"; mission: ShopSkill; step: "review" | "continue" | "request" | "answer" | "pay" | "receipt" }
  | { type: "final"; step: "balance" | "deposit" | "history" | "save" | "report" }
  | { type: "finalTransfer"; recipient: string; amount: number }
  | { type: "storyChoice"; mission: StorySkill; scene: string; choice: string; replay?: boolean }
  | { type: "storyReplay"; mission: StorySkill; active: boolean }
  | { type: "goal"; name: string; target: number }
  | { type: "save"; amount: number };

export function practice(state: Learning, action: PracticeAction, at: number): Learning {
  const current = nextSkill(state);
  const complete = (patch: Partial<Learning> = {}): Learning => current ? { ...state, ...patch, completed: SKILLS.map(([id]) => id).filter(id => id === current || state.completed.includes(id)) } : state;
  const movement = (title: string, amount: number, ref?: string) => ({ balance: state.balance + amount, entries: [{ title, amount, at, ...(ref ? { ref } : {}) }, ...state.entries] });
  const stage = (id: keyof Learning["activity"], step: number) => ({ activity: { ...state.activity, [id]: step } });
  const final = state.capstone;
  const finalMove = (title: string, amount: number, step = final.step + 1, ref?: string) => ({ ...final, step, balance: final.balance + amount, entries: [{ title, amount, at, ...(ref ? { ref } : {}) }, ...final.entries] });
  const shopReady = (id: ShopSkill) => current === id && (id !== "management" || final.step === 5) && (id !== "online" || canSettleStory(state, "online"));
  switch (action.type) {
    case "storyChoice": {
      if (action.replay ? !state.completed.includes(action.mission) : current !== action.mission || (action.mission === "loan" && !!state.loan)) return state;
      const story = chooseStory(storyMissions, state.story, action, action.replay ?? false);
      return story === state.story ? state : { ...state, story };
    }
    case "storyReplay": {
      if (!state.completed.includes(action.mission)) return state;
      const story = replayStory(storyMissions, state.story, action.mission, action.active);
      return story === state.story ? state : { ...state, story };
    }
    case "visit": return current === "intro" && !state.activity.intro ? { ...state, ...stage("intro", 1) } : state;
    case "open": return current === "intro" && state.activity.intro === 1 ? complete(movement("موجودی آغاز حساب", 100, "opening")) : state;
    case "balanceView": return current === "balance" && !state.activity.balance ? { ...state, ...stage("balance", 1) } : state;
    case "balanceDeposit": return current === "balance" && state.activity.balance === 1 && !state.entries.some(entry => entry.amount === -30) ? { ...state, ...movement("واریز تمرین موجودی", 10, "balance-deposit"), ...stage("balance", 2) } : state;
    case "buy": return current === "balance" && state.activity.balance === 2 && !state.entries.some(entry => entry.amount === -30) ? { ...state, ...movement("خرید دفتر تمرینی", -30, "notebook") } : state;
    case "deposit": return current === "deposit" && !state.activity.deposit ? { ...state, ...movement("واریز پول‌توجیبی تمرینی", 20, "allowance"), ...stage("deposit", 1) } : state;
    case "notice": return current === "deposit" && state.activity.deposit === 1 ? { ...state, ...stage("deposit", 2) } : state;
    case "receiptMatch": return current === "deposit" && state.activity.deposit === 2 && action.ref === "allowance" ? complete() : state;
    case "transfer": return current === "transfer" && canSettleStory(state, "transfer") && !transferError(state.balance, action.recipient, action.amount) ? complete(movement("انتقال به مینا · حساب ۰۱", -action.amount)) : state;
    case "card": return current === "card" ? complete() : state;
    case "withdraw": return current === "atm" && !state.activity.atm && state.balance >= 10 ? { ...state, ...movement("برداشت از خودپرداز تمرینی", -10, "atm"), ...stage("atm", 1) } : state;
    case "returnCard": return current === "atm" && state.activity.atm === 1 ? complete() : state;
    case "password": return current === "password" ? complete() : state;
    case "shopSelect": {
      if (!shopReady(action.mission) || !Object.hasOwn(SCHOOL_PRODUCTS, action.product) || ["pending", "paid"].includes(state.orders[action.mission]?.stage ?? "")) return state;
      return { ...state, orders: { ...state.orders, [action.mission]: { product: action.product, stage: "cart" } } };
    }
    case "shop": {
      const id = action.mission;
      const order = state.orders[id];
      if (!shopReady(id) || !order) return state;
      const update = (stage: SchoolOrder["stage"], seen = false) => ({ orders: { ...state.orders, [id]: { ...order, stage, ...(seen ? { seen: true } : {}) } } });
      if (action.step === "review" && order.stage === "cart") return { ...state, ...update("review") };
      if (action.step === "continue" && id === "online" && order.stage === "review") return { ...state, ...update("ready") };
      if (action.step === "request" && id !== "online" && order.stage === "review") return { ...state, ...update("pending") };
      if (action.step === "answer" && order.stage === "pending") return { ...state, ...update(schoolTotal(order.product) <= 20 ? "ready" : "rejected") };
      if (action.step === "pay" && order.stage === "ready") {
        const balance = id === "management" ? final.balance : SCHOOL_SHOP_BALANCE;
        const total = schoolTotal(order.product);
        if (balance < total) return state;
        const receipt = { id: `school-${id}-${at}`, product: order.product, at, balance: balance - total };
        const title = `خرید ${SCHOOL_PRODUCTS[order.product].name} · ${SHOP}`;
        return { ...state, ...update("paid"), receipts: { ...state.receipts, [id]: receipt }, ...(id === "management" ? { capstone: finalMove(title, -total, 5, receipt.id) } : {}) };
      }
      if (action.step === "receipt" && order.stage === "paid" && state.receipts[id]) return id === "management" ? { ...state, ...update("paid", true), capstone: { ...final, step: 6 } } : complete(update("paid", true));
      return state;
    }
    case "final": {
      if (current !== "management") return state;
      if (action.step === "balance" && final.step === 0) return { ...state, capstone: { ...final, step: 1 } };
      if (action.step === "deposit" && final.step === 1) return { ...state, capstone: finalMove("واریز ماجرای پایانی", 25, 2, "final-deposit") };
      if (action.step === "history" && final.step === 2) return { ...state, capstone: { ...final, step: 3 } };
      if (action.step === "save" && final.step === 4) return { ...state, capstone: { ...finalMove("کنار گذاشتن در قلک", -15), savings: 15 } };
      if (action.step === "report" && final.step === 6) return complete({ capstone: { ...final, step: 7 } });
      return state;
    }
    case "finalTransfer": return current === "management" && final.step === 3 && !transferError(final.balance, action.recipient, action.amount) ? { ...state, capstone: finalMove("انتقال به مینا · حساب ۰۱", -action.amount, 4, "final-transfer") } : state;
    case "goal": return current === "savings" && !state.goal && [20, 30, 40].includes(action.target) && ["کتاب", "لوازم نقاشی", "توپ"].includes(action.name) ? { ...state, goal: { name: action.name, target: action.target } } : state;
    case "save": {
      if (current !== "savings" || !state.goal || action.amount !== 10 || state.balance < action.amount) return state;
      const patch = { ...movement("انتقال به هدف پس‌انداز", -action.amount), savings: state.savings + action.amount };
      return patch.savings >= state.goal.target ? complete(patch) : { ...state, ...patch };
    }
    case "loan": return current === "loan" && (state.loan || canSettleStory(state, "loan")) ? complete() : state;
    case "installment": {
      const previous = state.loan ?? { debt: 220, paid: 0 };
      if (current !== "installments" || previous.debt < 55 || action.date !== INSTALLMENT_DATES[previous.paid] || action.amount !== 55) return state;
      const loan = { debt: previous.debt - 55, paid: previous.paid + 1 };
      return loan.debt === 0 ? complete({ loan }) : { ...state, loan };
    }
    case "security": return current === "security" && canSettleStory(state, "security") ? complete(stage("security", 1)) : state;
    case "check": return current === "balance" && state.entries.some(entry => entry.amount === -30) ? complete() : current === "installments" && state.loan?.debt === 0 ? complete() : state;
  }
}
