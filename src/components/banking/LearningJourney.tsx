"use client";

import Link from "next/link";
import { BadgeCheck, BookOpen, CircleHelp, CreditCard, Landmark, LockKeyhole, PiggyBank, ReceiptText, Send, ShieldCheck, ShoppingBag, Wallet } from "lucide-react";
import { useState } from "react";
import { nextSkill, PRACTICE_RECIPIENTS, SKILLS, transferError, type Learning, type PracticeAction, type Skill } from "@/game/learning";
import { normalizeDigits } from "@/game/payment";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { performPractice } from "@/store/slices/learningSlice";
import { Checkout } from "@/components/missions/PaymentGateway";
import VirtualCard from "@/components/missions/VirtualCard";

const fa = (value: number) => value.toLocaleString("fa-IR");
const money = (value: number) => `${fa(value)} سکه بازی`;
const icons = [Landmark, Wallet, ReceiptText, Send, CreditCard, Wallet, ShoppingBag, PiggyBank, BookOpen, ShieldCheck, BadgeCheck];
const fields = [
  ["شماره کارت", "شماره کارت، کارت تو رو از کارت‌های دیگه جدا می‌کنه."],
  ["تاریخ انقضا", "این تاریخ می‌گه کارت تا چه زمانی کار می‌کنه."],
  ["CVV2", "این عدد کوچک به بررسی اطلاعات کارت کمک می‌کنه."],
  ["رمز اول", "این رمز رو برای دستگاه خودپرداز وارد می‌کنی. به کسی نگو."],
  ["رمز پویا", "این رمز برای زمان کوتاهی قابل استفاده‌ست. توی پیام برای کسی نفرست."],
];
const security = [
  ["یکی توی پیام می‌گه رمز پویات رو بفرست تا جایزه بگیری.", "رمز رو نمی‌فرستم و به یک بزرگسال خبر می‌دم.", "رمز رو می‌فرستم."],
  ["یه پیام ناشناس لینک داده و می‌گه دوچرخه با ۹۰ درصد تخفیف فقط همین الان!", "لینک رو باز نمی‌کنم و فروشگاه رو جداگانه بررسی می‌کنم.", "سریع روی لینک می‌زنم."],
  ["اسم گیرنده و مبلغ روی رسید با چیزی که انتظار داشتی فرق داره.", "فعلاً تأیید نمی‌کنم؛ دوباره اطلاعات رو چک می‌کنم.", "بدون نگاه دوباره تأیید می‌کنم."],
];

function Ledger({ state }: { state: Learning }) {
  return <div className="bank-ledger">
    <div className="bank-balance"><span>موجودی قابل خرج</span><strong key={state.balance}>{money(state.balance)}</strong></div>
    <h3>گردش حساب تمرینی</h3>
    {state.entries.length ? <ul className="bank-list">{state.entries.map((entry, index) => <li key={index}>
      <span>{entry.title}<small>{new Date(entry.at).toLocaleDateString("fa-IR")} · انجام شد</small></span>
      <b>{entry.amount > 0 ? "ورودی" : "خروجی"} · {money(Math.abs(entry.amount))}</b>
    </li>)}</ul> : <p>هنوز پولی وارد یا خارج نشده.</p>}
  </div>;
}

function Exercise({ id, state, run }: { id: Skill; state: Learning; run: (action: PracticeAction) => void }) {
  const [recipient, setRecipient] = useState("");
  const [amount, setAmount] = useState("");
  const [review, setReview] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [inspected, setInspected] = useState<number[]>([]);
  const [pin, setPin] = useState("");
  const [step, setStep] = useState(0);
  const [goal, setGoal] = useState("کتاب");
  const [target, setTarget] = useState(30);
  const value = Number(amount);
  switch (id) {
    case "intro": return <><div className="bank-compare"><p><b>پول نقد</b><br />توی کیف یا دستته.</p><p><b>پول حساب</b><br />بانک موجودی و گردش رو ثبت می‌کنه.</p></div><button className="primary" onClick={() => run({ type: "open" })}>باز کردن حساب تمرینی</button></>;
    case "balance": return <><Ledger state={state} />{state.balance === 100 ? <button className="primary" onClick={() => run({ type: "buy" })}>خرید دفتر تمرینی · {money(30)}</button> : <><p>الان چقدر توی حسابت مونده؟</p><div className="bank-actions">{[30, 70, 100].map(n => <button key={n} className="outline" onClick={() => n === state.balance ? run({ type: "check" }) : setFeedback("یه بار دیگه موجودی رو با مبلغ خرید مقایسه کن.")}>{money(n)}</button>)}</div>{feedback && <p role="status">{feedback}</p>}</>}</>;
    case "deposit": return <><Ledger state={state} /><button className="primary" onClick={() => run({ type: "deposit" })}>دریافت {money(20)} از خانواده بازی</button></>;
    case "transfer": return <><Ledger state={state} />{review ? <section className="bank-ticket" aria-label="مرور انتقال">
      <h3>قبل از فرستادن دوباره نگاه کن</h3><p>گیرنده: {PRACTICE_RECIPIENTS[recipient as keyof typeof PRACTICE_RECIPIENTS]}</p><p>مبلغ: {money(value)} · هزینه: {money(0)}</p>
      <div className="bank-actions"><button className="primary" onClick={() => { const error = transferError(state.balance, recipient, value); if (error) setFeedback(error); else run({ type: "transfer", recipient, amount: value }); }}>تأیید انتقال تمرینی</button><button className="outline" onClick={() => { setReview(false); setFeedback(""); }}>ویرایش</button></div>
    </section> : <form className="bank-form" onSubmit={event => { event.preventDefault(); setFeedback(""); setReview(true); }}>
      <label>گیرنده<select required value={recipient} onChange={event => setRecipient(event.target.value)}><option value="">یه گیرنده انتخاب کن</option>{Object.entries(PRACTICE_RECIPIENTS).map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select></label>
      <label>مبلغ به سکه بازی<input required inputMode="numeric" maxLength={4} value={amount} onChange={event => setAmount(normalizeDigits(event.target.value))} /></label><button className="primary">مرور انتقال</button>
    </form>}{feedback && <p className="bank-feedback" role="alert">{feedback}</p>}</>;
    case "card": return <><VirtualCard /><div className="bank-actions">{fields.map(([label, text], i) => <button key={label} className="outline" aria-pressed={inspected.includes(i)} onClick={() => { setFeedback(text); if (!inspected.includes(i)) setInspected([...inspected, i]); }}>{label}</button>)}</div><p role="status">{feedback}</p><button className="primary" disabled={inspected.length !== fields.length} onClick={() => run({ type: "card" })}>نشان شناخت کارت</button></>;
    case "atm": return <div className="bank-ticket"><h3>خودپرداز تمرینی</h3>
      {step === 0 ? <button className="primary" onClick={() => setStep(1)}>وارد کردن کارت بازی</button> : step === 1 ? <form className="bank-form" onSubmit={event => { event.preventDefault(); if (pin === "2048") { setStep(2); setFeedback(""); } else setFeedback("رمز دستگاه بازی ۲۰۴۸ است. هیچ رمز واقعی وارد نکن."); }}>
        <label>رمز تمرینی: ۲۰۴۸<input inputMode="numeric" value={pin} onChange={event => setPin(normalizeDigits(event.target.value).slice(0, 4))} autoComplete="off" /></label><button className="primary">ورود</button>
      </form> : step === 2 ? <div className="bank-actions"><button className="outline" onClick={() => setFeedback(`موجودی: ${money(state.balance)}`)}>دیدن موجودی</button><button className="primary" onClick={() => { setStep(3); setFeedback(""); }}>مرور برداشت {money(10)}</button></div> : <><p>برداشت تمرینی: {money(10)}. بعد از تأیید، کارت و رسیدت رو تحویل بگیر.</p><button className="primary" onClick={() => run({ type: "withdraw" })}>تأیید برداشت و گرفتن کارت</button></>}
      {step > 0 && <button className="outline" onClick={() => { setPin(""); setStep(0); setFeedback("تراکنش لغو شد؛ کارت رو بردار."); }}>انصراف و گرفتن کارت</button>}{feedback && <p role="status">{feedback}</p>}
    </div>;
    case "online": return step === 2 ? <Checkout order={{ id: "learning-online", product: "light", practice: true }} lesson={{ finish: () => run({ type: "online" }), cancel: () => setStep(1) }} /> : step === 1 ?
      <div className="bank-ticket"><h3>سبد تمرینی چراغ دوچرخه</h3><p>پذیرنده: فروشگاه شهر بانکینو</p><p>کالا: {money(30)} · هزینه تحویل از غرفه شهر: صفر</p><strong>جمع: {money(30)}</strong><div className="bank-actions"><button className="primary" onClick={() => setStep(2)}>رفتن به درگاه تمرینی</button><button className="outline" onClick={() => setStep(0)}>مقایسه دوباره</button></div></div> :
      <><h3>کدوم فروشگاه رو برای چراغ دوچرخه بررسی می‌کنی؟</h3><div className="bank-grid"><section className="bank-ticket"><h4>فروشگاه شهر بانکینو</h4><p>{money(30)} · تحویل از غرفه شهر، بدون هزینه</p><button className="outline" onClick={() => { setFeedback(""); setStep(1); }}>افزودن چراغ به سبد تمرینی</button></section><section className="bank-ticket"><h4>فروشگاه بی‌نام</h4><p>{money(3)} · هزینه تحویل و اسم فروشنده مشخص نیست</p><button className="outline" onClick={() => setFeedback("قیمت خیلی پایینه و نمی‌دونی فروشنده کیه. عجله نکن؛ از یه بزرگسال کمک بگیر.")}>بررسی پیشنهاد فروشگاه بی‌نام</button></section></div>{feedback && <p className="bank-feedback" role="status">{feedback}</p>}</>;
    case "savings": return <><Ledger state={state} />{!state.goal ? <form className="bank-form" onSubmit={event => { event.preventDefault(); run({ type: "goal", name: goal, target }); }}><label>هدف<select value={goal} onChange={event => setGoal(event.target.value)}>{["کتاب", "لوازم نقاشی", "توپ"].map(label => <option key={label}>{label}</option>)}</select></label><label>مبلغ هدف<select value={target} onChange={event => setTarget(Number(event.target.value))}>{[20, 30, 40].map(n => <option key={n} value={n}>{money(n)}</option>)}</select></label><button className="primary">ثبت هدف تمرینی</button></form> : <div className="bank-ticket"><b>{state.goal.name}: {money(state.savings)} از {money(state.goal.target)}</b><progress aria-label="پیشرفت هدف پس‌انداز" value={state.savings} max={state.goal.target} /><button className="primary" onClick={() => run({ type: "save", amount: 10 })}>کنار گذاشتن {money(10)}</button></div>}</>;
    case "loan": return <div className="bank-ticket"><p>قرض فرضی {money(200)} · هزینه فرضی {money(20)} · مجموع بازپرداخت {money(220)}</p><p>این مثال جدا از موجودی تمرینیته و بدهی واقعی ایجاد نمی‌کنه.</p>{!state.loan ? <div className="bank-actions"><button className="outline" onClick={() => run({ type: "alternative" })}>ادامه پس‌انداز</button><button className="outline" onClick={() => run({ type: "alternative" })}>انتخاب دوچرخه ارزون‌تر</button><button className="primary" onClick={() => run({ type: "borrow" })}>تمرین قرض گرفتن</button></div> : <><p>بدهی باقی‌مانده: {money(state.loan.debt)}</p><ol className="bank-list">{[1, 2, 3, 4].map(n => <li key={n}>ماه {fa(n)} · {money(55)} · {n <= state.loan!.paid ? "پرداخت شد" : "در برنامه"}</li>)}</ol><div className="bank-actions"><button className="primary" onClick={() => { setFeedback(""); run({ type: "installment" }); }}>تمرین پرداخت قسط بعدی</button><button className="outline" onClick={() => setFeedback("اگر قسطی جا بمونه، هنوز بدهکاری و ممکنه طبق قرارداد هزینه اضافه بشه. به یه بزرگسال معتمد بگو تا با هم پیگیری کنین. توی این تمرین جریمه‌ای نیست.")}>اگه قسط یادم بره چی؟</button></div>{feedback && <p role="status">{feedback}</p>}</>}</div>;
    case "security": return <div className="bank-ticket"><h3>پیام تمرینی {fa(step + 1)} از {fa(security.length)}</h3><p>{security[step][0]}</p><div className="bank-actions"><button className="outline" onClick={() => { if (step === security.length - 1) run({ type: "security" }); else { setStep(step + 1); setFeedback("آفرین، داری اطلاعاتت رو امن نگه می‌داری."); } }}>{security[step][1]}</button><button className="outline" onClick={() => setFeedback("یه لحظه صبر کن. اگر نمی‌دونی پیام از کیه، اطلاعات نده و کمک بگیر.")}>{security[step][2]}</button></div><p role="status">{feedback}</p></div>;
    case "management": return <><Ledger state={state} /><section className="bank-ticket"><h3>رسید تمرینی</h3><p>انتقال به مینا · حساب ۰۱ · {money(20)}</p><button className="primary" onClick={() => run({ type: "check" })}>این رسید توی گردش حساب هست</button></section></>;
  }
}

export default function LearningJourney({ initial, compact = false }: { initial?: Skill; compact?: boolean }) {
  const state = useAppSelector(s => s.learning);
  const dispatch = useAppDispatch();
  const current = nextSkill(state);
  const [selected, setSelected] = useState<Skill | null>(initial ?? null);
  const id = selected ?? current ?? "management";
  const lesson = SKILLS.find(skill => skill[0] === id)!;
  const completed = state.completed.includes(id);
  const run = (action: PracticeAction) => { setSelected(id); dispatch(performPractice({ action, at: Date.now() })); };
  return <section className={`bank-content learning-journey${compact ? " learning-compact" : ""}`}>
    <p className="bank-env practice-env"><ShieldCheck size={17} /> محیط تمرینی — پول واقعی نیست</p>
    {!compact && <header><h1>مسیر یادگیری بانکینو</h1><p>هر نشان یعنی یه مهارت بانکی تازه یاد گرفتی. برای شروع لازم نیست کار کنی یا سکه جمع کنی.</p></header>}
    {!compact && <ol className="bank-atlas" aria-label="نقشه مهارت‌ها">{SKILLS.map(([key, title], i) => {
      const Icon = icons[i];
      const done = state.completed.includes(key);
      return <li key={key}><button className="bank-stop" disabled={!done && key !== current} aria-pressed={key === id} onClick={() => setSelected(key)}><Icon aria-hidden="true" /><b>{title}</b><small>{done ? "نشان گرفتی" : key === current ? "آماده تمرین" : "بعد از درس قبلی"}</small></button></li>;
    })}</ol>}
    <article className="bank-paper" key={id}>
      <h2>{lesson[1]}</h2><p className="bank-npc"><CircleHelp size={20} /><span><b>{lesson[2]}</b><br />{lesson[3]}</span></p>
      {completed ? <>
        <p className="bank-feedback" role="status"><BadgeCheck size={20} /> نشان «{lesson[1]}» رو گرفتی! {lesson[4]}</p>
        {id === "intro" && <VirtualCard />}
        {["intro", "balance", "deposit", "transfer", "atm", "savings", "management"].includes(id) && <Ledger state={state} />}
        {id === "transfer" && <section className="bank-ticket"><h3>رسید انتقال تمرینی</h3><p>مینا · حساب ۰۱ · {money(20)} · هزینه: {money(0)}</p></section>}
        {id === "online" && <section className="bank-ticket"><h3>رسید پرداخت تمرینی</h3><p>چراغ دوچرخه · {money(30)} · پرداخت تمرینی انجام شد.</p></section>}
        {id === "savings" && state.goal && <section className="bank-ticket"><h3>به هدفت رسیدی: {state.goal.name}</h3><p>{money(state.savings)} آماده هدفته.</p></section>}
        {id === "loan" && state.loan && <p>هر ۴ قسط تمرینی پرداخت شد. بدهی باقی‌مانده: {money(state.loan.debt)}</p>}
        <div className="bank-actions">{current && <button className="primary" onClick={() => setSelected(current)}>مهارت بعدی</button>}{(id === "transfer" || !current) && <Link className="outline" href="/bank">دیدن بانک من · نسخه نمایشی</Link>}{compact && <Link className="outline" href="/learn">دیدن کل مسیر یادگیری</Link>}</div>
      </> : id === current ? <Exercise id={id} state={state} run={run} /> : <p><LockKeyhole size={17} /> اول مهارت «{SKILLS.find(skill => skill[0] === current)?.[1]}» رو تمرین کن. <Link href="/learn">رفتن به مسیر یادگیری</Link></p>}
    </article>
  </section>;
}
