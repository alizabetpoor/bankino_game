import { chooseStory, freshStory, replayStory, restoreStory, storyFinished, type StoryState } from "./story.ts";
import { storyMissions } from "./storyMissions.ts";

export const SKILLS = [
  ["intro", "آشنایی با بانک", "مهتاب، کارمند بانک", "دوست داری پولت جایی امن باشه؟ توی حساب می‌تونی ببینی چقدر پول داری و چه وقت پولت کم یا زیاد شده.", "بانک دفتر ورود و خروج پولت رو نگه می‌داره. اسکناس توی دستته، ولی پول حساب رو از راه خدمات بانک جابه‌جا می‌کنی."],
  ["balance", "موجودی و گردش حساب", "مهتاب، کارمند بانک", "۱۰۰ سکه توی حساب تمرینته. یه دفتر ۳۰ سکه‌ای بخر و ببین چقدر می‌مونه.", "موجودی یعنی پولی که همین الان توی حسابت داری. گردش حساب فهرست پول‌هاییه که وارد یا خارج شده‌ان."],
  ["deposit", "دریافت و واریز", "آوا، راهنمای شهر", "این هفته ۲۰ سکه پول‌توجیبی داری. ببین چطور پول وارد حسابت می‌شه.", "واریز یعنی پول وارد حساب می‌شه. واریز و رسیدش رو توی گردش حساب می‌بینی."],
  ["transfer", "انتقال وجه", "مینا، دوستت در شهر", "اول توی قصه بررسی انتقال رو یاد بگیر، بعد با یه درخواست تازه توی حساب تمرینی امتحانش کن.", "اسم، شماره حساب، مبلغ و هزینه انتقال رو قبل از تأیید نگاه کن."],
  ["card", "کارت بانکی", "مهتاب، کارمند بانک", "روی قسمت‌های کارت بازی بزن تا ببینی هرکدوم برای چیه.", "رمزهای کارت رو به کسی نده. برای اطلاعات کارت فقط از صفحه مطمئن استفاده کن."],
  ["atm", "دستگاه خودپرداز", "سام، راهنمای شهر", "کارت بازی رو وارد کن و ۱۰ سکه تمرینی بردار.", "دستگاه خودپرداز می‌تونه موجودی رو نشون بده یا پول نقد بده. خدمات دستگاه‌ها ممکنه فرق داشته باشه."],
  ["online", "خرید اینترنتی و رمز پویا", "آوا، فروشنده", "برای خرید یه کوله مدرسه، نشونه‌های دو فروشگاه رو مقایسه کن و بعد پرداخت رو با کارت بازی تمرین کن.", "رمز پویا فقط مدت کوتاهی کار می‌کنه. رمز رو فقط توی درگاه مطمئن وارد کن، نه توی پیام."],
  ["savings", "هدف پس‌انداز", "مانی، دوچرخه‌سوار", "یه هدف کوچک انتخاب کن و چند بار کمی سکه برای اون کنار بذار.", "با کنار گذاشتن پول، کم‌کم به هدف می‌رسی. پولی که کنار گذاشتی از موجودی قابل خرج جداست."],
  ["loan", "تسهیلات و قسط‌ها", "مانی، دوچرخه‌سوار", "برای خرید دوچرخه چند راه داری. هزینه هر راه رو ببین و مبلغ و تاریخ یه قسط فرضی رو پیدا کن.", "قسط یعنی بخشی از بدهی رو در زمان مشخص پس بدی. قرض هزینه هم ممکنه داشته باشه. صبر کردن هم انتخاب خوبیه."],
  ["security", "کارآگاه بانکی", "مینا، کارآگاه شهر", "گوشی بازی زنگ می‌زنه. ببین وقتی کسی رمز یا اطلاعات کارت می‌خواد، چه کار امن‌تره.", "اگر مطمئن نیستی، عجله نکن. اطلاعاتت رو نده و از یه بزرگسال مورداعتماد کمک بگیر."],
  ["management", "مدیریت حساب", "مهتاب، کارمند بانک", "یه رسید رو کنار گردش حساب بذار. رسید می‌گه چی شد؛ موجودی می‌گه چقدر پول مونده.", "گردش حساب رو گاهی نگاه کن. اگه چیزی رو نمی‌شناسی، از یه بزرگسال مورداعتماد کمک بگیر."],
] as const;

export type Skill = typeof SKILLS[number][0];
export type LessonEntry = { title: string; amount: number; at: number };
export type Learning = {
  completed: Skill[]; entries: LessonEntry[]; balance: number; savings: number;
  goal: { name: string; target: number } | null; loan: { debt: number; paid: number } | null;
  story: StoryState;
};
export const freshLearning: Learning = { completed: [], entries: [], balance: 0, savings: 0, goal: null, loan: null, story: freshStory };
export const nextSkill = (state: Learning) => SKILLS[state.completed.length]?.[0];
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
  if (!Array.isArray(saved.completed) || saved.completed.length > SKILLS.length || saved.completed.some((id, i) => id !== SKILLS[i][0]) ||
      !integer(saved.balance, 100) || !integer(saved.savings, 40) || !Array.isArray(saved.entries) || saved.entries.length > 9 ||
      saved.entries.some(entry => !entry || typeof entry.title !== "string" || entry.title.length > 80 || !integer(Math.abs(entry.amount), 100) || !integer(entry.at, Date.now() + 86_400_000))) return null;
  if (saved.goal !== null && (!saved.goal || ![20, 30, 40].includes(saved.goal.target) || !["کتاب", "لوازم نقاشی", "توپ"].includes(saved.goal.name))) return null;
  if (saved.loan !== null && (!saved.loan || !integer(saved.loan.paid, 4) || saved.loan.debt !== 220 - saved.loan.paid * 55)) return null;
  const current = nextSkill(saved);
  const story = restoreStory(storyMissions, saved.story, id => isStorySkill(id) && (current === id || saved.completed.includes(id)));
  return { completed: saved.completed, entries: saved.entries, balance: saved.balance, savings: saved.savings, goal: saved.goal, loan: saved.loan, story: story ?? freshStory };
}

export function transferError(balance: number, recipient: string, amount: number) {
  if (!Number.isSafeInteger(amount) || amount <= 0) return "یه مبلغ درست وارد کن.";
  if (amount > balance) return "سکه کافی توی حساب نیست. مبلغ رو نگاه کن.";
  if (recipient !== "mina") return "این حساب مال مینا نیست. اسم و شماره رو دوباره نگاه کن.";
  if (amount !== 20) return "مینا ۲۰ سکه خواسته. مبلغ رو دوباره نگاه کن.";
  return "";
}

export type PracticeAction = { type: "open" | "buy" | "deposit" | "withdraw" | "online" | "card" | "loan" | "installment" | "security" | "check" }
  | { type: "transfer"; recipient: string; amount: number }
  | { type: "storyChoice"; mission: StorySkill; scene: string; choice: string; replay?: boolean }
  | { type: "storyReplay"; mission: StorySkill; active: boolean }
  | { type: "goal"; name: string; target: number }
  | { type: "save"; amount: number };

export function practice(state: Learning, action: PracticeAction, at: number): Learning {
  const current = nextSkill(state);
  const complete = (patch: Partial<Learning> = {}): Learning => current ? { ...state, ...patch, completed: [...state.completed, current] } : state;
  const movement = (title: string, amount: number) => ({ balance: state.balance + amount, entries: [{ title, amount, at }, ...state.entries] });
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
    case "open": return current === "intro" ? complete(movement("موجودی آغاز حساب", 100)) : state;
    case "buy": return current === "balance" && state.balance === 100 ? { ...state, ...movement("خرید دفتر تمرینی", -30) } : state;
    case "deposit": return current === "deposit" ? complete(movement("واریز پول‌توجیبی تمرینی", 20)) : state;
    case "transfer": return current === "transfer" && canSettleStory(state, "transfer") && !transferError(state.balance, action.recipient, action.amount) ? complete(movement("انتقال به مینا · حساب ۰۱", -action.amount)) : state;
    case "card": return current === "card" ? complete() : state;
    case "withdraw": return current === "atm" && state.balance >= 10 ? complete(movement("برداشت از خودپرداز تمرینی", -10)) : state;
    case "online": return current === "online" && canSettleStory(state, "online") ? complete() : state;
    case "goal": return current === "savings" && !state.goal && [20, 30, 40].includes(action.target) && ["کتاب", "لوازم نقاشی", "توپ"].includes(action.name) ? { ...state, goal: { name: action.name, target: action.target } } : state;
    case "save": {
      if (current !== "savings" || !state.goal || action.amount !== 10 || state.balance < action.amount) return state;
      const patch = { ...movement("انتقال به هدف پس‌انداز", -action.amount), savings: state.savings + action.amount };
      return patch.savings >= state.goal.target ? complete(patch) : { ...state, ...patch };
    }
    case "loan": return current === "loan" && !state.loan && canSettleStory(state, "loan") ? complete() : state;
    case "installment": {
      if (current !== "loan" || !state.loan || state.loan.debt < 55) return state;
      const loan = { debt: state.loan.debt - 55, paid: state.loan.paid + 1 };
      return loan.debt === 0 ? complete({ loan }) : { ...state, loan };
    }
    case "security": return current === "security" && canSettleStory(state, "security") ? complete() : state;
    case "check": return current === "management" || (current === "balance" && state.balance === 70) ? complete() : state;
  }
}
