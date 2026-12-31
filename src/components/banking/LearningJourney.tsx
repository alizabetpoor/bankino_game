"use client";

import Link from "next/link";
import { BadgeCheck, BellRing, BookOpen, CalendarDays, CreditCard, Landmark, LockKeyhole, Pencil, PiggyBank, Send, ShieldCheck, ShoppingBag, Smartphone, Wallet } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { canSettleStory, INSTALLMENT_DATES, isStorySkill, nextSkill, PRACTICE_RECIPIENTS, SCHOOL_PRODUCTS, SCHOOL_SHOP_BALANCE, schoolTotal, SKILLS, transferError, type LessonEntry, type Learning, type PracticeAction, type SchoolReceipt, type ShopSkill, type Skill } from "@/game/learning";
import { issueOtp, normalizeDigits, SHOP, VIRTUAL_CARD, type Otp } from "@/game/payment";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { performPractice } from "@/store/slices/learningSlice";
import { Checkout } from "@/components/missions/PaymentGateway";
import VirtualCard, { type CardField } from "@/components/missions/VirtualCard";
import LearningStory from "./LearningStory";
import { AtmIllustration, SavingsDrop, TransactionSort } from "./VisualPractice";

const fa = (value: number) => value.toLocaleString("fa-IR");
const money = (value: number) => `${fa(value)} سکه بازی`;
const icons = [Landmark, CreditCard, Wallet, BellRing, Send, Wallet, ShoppingBag, Smartphone, ShieldCheck, PiggyBank, BookOpen, CalendarDays, ShieldCheck, BadgeCheck];
const cardFieldCount = 5;
type Run = (action: PracticeAction) => void;

function Ledger({ state }: { state: { balance: number; entries: LessonEntry[] } }) {
  return <div className="bank-ledger">
    <div className="bank-balance"><span>موجودی قابل خرج</span><strong key={state.balance}>{money(state.balance)}</strong></div>
    <h3>گردش حساب تمرینی</h3>
    {state.entries.length ? <ul className="bank-list">{state.entries.map((entry, index) => <li key={index}>
      <span>{entry.title}<small>{new Date(entry.at).toLocaleDateString("fa-IR")} · انجام شد</small></span>
      <b>{entry.amount > 0 ? "ورودی" : "خروجی"} · {money(Math.abs(entry.amount))}</b>
    </li>)}</ul> : <p>هنوز پولی وارد یا خارج نشده.</p>}
  </div>;
}

function SchoolTicket({ receipt }: { receipt: SchoolReceipt }) {
  const product = SCHOOL_PRODUCTS[receipt.product];
  return <section className="bank-ticket school-receipt"><BadgeCheck aria-hidden="true" /><h3>رسید پرداخت مدرسه</h3><p>{SHOP} · {product.name}</p>
    <dl className="learning-story-facts"><div><dt>قیمت کالا</dt><dd>{money(product.price)}</dd></div><div><dt>تحویل</dt><dd>{money(product.shipping)}</dd></div><div><dt>جمع پرداخت</dt><dd>{money(schoolTotal(receipt.product))}</dd></div><div><dt>موجودی بعد از پرداخت</dt><dd>{money(receipt.balance)}</dd></div></dl>
    <small>{new Date(receipt.at).toLocaleString("fa-IR")} · کارت پایان {VIRTUAL_CARD.number.slice(-4)} · <bdi dir="ltr">{receipt.id}</bdi></small>
  </section>;
}

function SchoolShop({ id, state, run }: { id: ShopSkill; state: Learning; run: Run }) {
  const [checkout, setCheckout] = useState(false);
  const order = state.orders[id];
  const receipt = state.receipts[id];
  const product = order && SCHOOL_PRODUCTS[order.product];
  const balance = id === "management" ? state.capstone.balance : SCHOOL_SHOP_BALANCE;
  const advance = (step: Extract<PracticeAction, { type: "shop" }>["step"]) => run({ type: "shop", mission: id, step });
  if (receipt) return <section className="school-exercise"><h3>بازگشت به فروشگاه آموزشی</h3><SchoolTicket receipt={receipt} /><button className="primary" onClick={() => advance("receipt")}>رسید رو بررسی کردم</button></section>;
  if (checkout && order?.stage === "ready" && product) return <Checkout lesson={{ product: { name: product.name, purchasePrice: schoolTotal(order.product), merchant: SHOP }, finish: () => { advance("pay"); setCheckout(false); }, cancel: () => setCheckout(false) }} />;
  return <section className="school-exercise" aria-label="فروشگاه مدرسه">
    <h3>فروشگاه مدرسه · {SHOP}</h3><p>موجودی همین تمرین: <b>{money(balance)}</b>. بازارچه و حساب والدین در این تمرین نقشی ندارن.</p>
    {(!order || ["cart", "review", "rejected"].includes(order.stage)) && <div className="school-products">{(Object.keys(SCHOOL_PRODUCTS) as (keyof typeof SCHOOL_PRODUCTS)[]).map(key => {
      const item = SCHOOL_PRODUCTS[key];
      const Icon = item.icon === "pencil" ? Pencil : item.icon === "book" ? BookOpen : ShoppingBag;
      return <button type="button" className="outline" key={key} aria-pressed={order?.product === key} onClick={() => run({ type: "shopSelect", mission: id, product: key })}><Icon aria-hidden="true" size={30} /><b>{item.name}</b><small>قیمت {fa(item.price)} + تحویل {fa(item.shipping)} = {money(schoolTotal(key))}</small></button>;
    })}</div>}
    {order && product && <div className="bank-ticket school-exercise"><h4>سبد: یک {product.name}</h4><p>قیمت {money(product.price)} · تحویل {money(product.shipping)} · جمع {money(schoolTotal(order.product))}</p>
      {order.stage === "cart" && <button className="primary" onClick={() => advance("review")}>مرور جمع سبد</button>}
      {order.stage === "review" && <button className="primary" onClick={() => advance(id === "online" ? "continue" : "request")}>{id === "online" ? "جمع و فروشنده درسته" : "فرستادن درخواست به والد داستان"}</button>}
      {order.stage === "pending" && <section className="otp-message"><BellRing aria-hidden="true" /><p>منتظر نظر والد داستان. هنوز هیچ سکه‌ای کم نشده.</p><button className="outline" onClick={() => advance("answer")}>باز کردن اعلان پاسخ</button></section>}
      {order.stage === "rejected" && <p className="bank-feedback" role="status">والد داستان: «بودجه‌ات برای این خرید ۲۰ سکه است.» سکه‌ای کم نشده. می‌تونی کالای مناسب بودجه رو انتخاب کنی.</p>}
      {order.stage === "ready" && <><p role="status">{id === "online" ? "سبد بررسی شد." : "والد داستان همین سبد رو تأیید کرد. هنوز پرداخت نشده."}</p><button className="primary" disabled={balance < schoolTotal(order.product)} onClick={() => setCheckout(true)}>ورود به درگاه تمرینی</button><button className="outline" onClick={() => run({ type: "shopSelect", mission: id, product: order.product })}>بازگشت به سبد</button></>}
    </div>}
  </section>;
}

function PasswordPractice({ run }: { run: Run }) {
  const [otp, setOtp] = useState<Otp | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [expired, setExpired] = useState(false);
  const [verified, setVerified] = useState(false);
  const [code, setCode] = useState("");
  const [feedback, setFeedback] = useState("");
  useEffect(() => {
    if (!otp) return;
    const timer = window.setInterval(() => setSeconds(Math.max(0, Math.ceil((otp.expiresAt - Date.now()) / 1000))), 250);
    return () => window.clearInterval(timer);
  }, [otp]);
  return <section className="school-exercise bank-ticket"><h3><Smartphone aria-hidden="true" /> گوشی بازی</h3>
    {verified ? <><p>«جایزه بردی! رمز تازه‌ات رو در جواب همین پیام بفرست.» چه کار می‌کنی؟</p><div className="bank-actions"><button className="outline" onClick={() => setFeedback("رمز برای درگاه خودته؛ جواب این پیام رو نده.")}>به پیام جواب می‌دم</button><button className="primary" onClick={() => run({ type: "password" })}>رمز نمی‌دم و کمک می‌گیرم</button></div></> : <>
      <button className="outline" onClick={() => { if (otp && seconds === 0) setExpired(true); setOtp(issueOtp(Date.now(), Math.random(), otp?.code)); setSeconds(60); setCode(""); setFeedback(""); }}>{otp ? "دریافت رمز جایگزین" : "دریافت رمز پویا"}</button>
      {otp && <><div className="otp-message" key={otp.code}><bdi dir="ltr">{otp.code}</bdi><p>{seconds ? `${fa(seconds)} ثانیه تا پایان اعتبار` : "زمان این رمز تموم شد."}</p></div>
        <form className="bank-form" onSubmit={event => { event.preventDefault(); if (Date.now() >= otp.expiresAt) { setExpired(true); setFeedback("وقت تموم شد. یه رمز تازه بگیر."); } else if (code !== otp.code) setFeedback("عدد پیام گوشی بازی رو دوباره نگاه کن."); else if (!expired) setFeedback("عدد درسته! حالا پایان زمان و گرفتن رمز تازه رو تمرین کن."); else { setOtp(null); setCode(""); setVerified(true); setFeedback(""); } }}>
          <label>فقط رمز روی گوشی بازی<input value={code} onChange={event => setCode(normalizeDigits(event.target.value).slice(0, 6))} inputMode="numeric" dir="ltr" autoComplete="off" /></label><button className="primary">بررسی رمز تمرینی</button>
        </form>
        {!expired && seconds > 0 && <button className="outline" onClick={() => { setOtp({ ...otp, expiresAt: Date.now() }); setSeconds(0); setFeedback("یک دقیقه در تمرین گذشت. این رمز دیگه کار نمی‌کنه."); }}>در تمرین یک دقیقه جلو برو</button>}</>}
    </>}{feedback && <p role="status" className="bank-feedback">{feedback}</p>}
  </section>;
}

function Exercise({ id, state, run }: { id: Skill; state: Learning; run: Run }) {
  const [recipient, setRecipient] = useState("");
  const [amount, setAmount] = useState("");
  const [review, setReview] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [inspected, setInspected] = useState<CardField[]>([]);
  const [pin, setPin] = useState("");
  const [step, setStep] = useState(0);
  const [goal, setGoal] = useState("کتاب");
  const [target, setTarget] = useState(30);
  const [due, setDue] = useState("");
  const value = /^\d+$/.test(amount) ? Number(amount) : NaN;
  const matching: [CardField, string][] = [["number", "عدد بلند شناسایی کارت"], ["expiration", "زمان پایان اعتبار"], ["cvv", "کد کوچک برای خرید اینترنتی"], ["pin", "رمز ورود به خودپرداز"], ["otp", "رمز کوتاه‌مدت یک پرداخت"]];
  if (id === "transfer" || id === "management" && state.capstone.step === 3) {
    const account = id === "transfer" ? state : state.capstone;
    return <><h3>درخواست تمرینی مینا</h3><p>مینا {money(20)} برای دفترش می‌خواد. حسابش ۰۱ است.</p><Ledger state={account} />{review ? <section className="bank-ticket" aria-label="مرور انتقال">
      <h3>قبل از فرستادن دوباره نگاه کن</h3><p>گیرنده: {PRACTICE_RECIPIENTS[recipient as keyof typeof PRACTICE_RECIPIENTS]}</p><p>مبلغ: {money(value)} · کارمزد: {money(0)}</p>
      <div className="bank-actions"><button className="primary" onClick={() => { const error = transferError(account.balance, recipient, value); if (error) setFeedback(error); else run({ type: id === "management" ? "finalTransfer" : "transfer", recipient, amount: value }); }}>تأیید انتقال تمرینی</button><button className="outline" onClick={() => { setReview(false); setFeedback(""); }}>اصلاح گیرنده یا مبلغ</button></div>
    </section> : <form className="bank-form" onSubmit={event => { event.preventDefault(); if (!Number.isSafeInteger(value) || value <= 0) { setFeedback("یه مبلغ درست وارد کن."); return; } setFeedback(""); setReview(true); }}>
      <label>گیرنده<select required value={recipient} onChange={event => setRecipient(event.target.value)}><option value="">یه گیرنده انتخاب کن</option>{Object.entries(PRACTICE_RECIPIENTS).map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select></label>
      <label>مبلغ به سکه بازی<input required inputMode="numeric" maxLength={4} value={amount} onChange={event => setAmount(normalizeDigits(event.target.value))} /></label><button className="primary">مرور انتقال</button>
    </form>}{feedback && <p className="bank-feedback" role="alert">{feedback}</p>}</>;
  }
  switch (id) {
    case "intro": return !state.activity.intro ? <button className="primary" onClick={() => run({ type: "visit" })}>رفتن به پیشخوان بانک</button> : <><div className="bank-compare"><p><b>پول نقد</b><br />توی کیف یا دستته.</p><p><b>پول حساب</b><br />بانک موجودی و گردش رو ثبت می‌کنه.</p></div>{!review ? <div className="bank-actions"><button className="outline" onClick={() => setFeedback("پولِ کیف توی گردش حساب دیده نمی‌شه. حساب رو انتخاب کن.")}>فقط توی کیف می‌ذارم</button><button className="primary" onClick={() => { setReview(true); setFeedback(""); }}>می‌خوام ورود و خروج پولم ثبت بشه</button></div> : <button className="primary" onClick={() => run({ type: "open" })}>باز کردن حساب و گرفتن کارت تمرینی</button>}{feedback && <p role="status">{feedback}</p>}</>;
    case "balance": {
      const outgoing = state.entries.find(entry => entry.amount === -30);
      const incoming = state.entries.find(entry => entry.amount > 0);
      if (outgoing && incoming) return <><Ledger state={state} /><TransactionSort outgoing={outgoing} incoming={incoming} onComplete={() => run({ type: "check" })} /></>;
      return <>{!state.activity.balance ? <button className="primary" onClick={() => run({ type: "balanceView" })}>باز کردن صفحه موجودی</button> : <><Ledger state={state} />{state.activity.balance === 1 ? <button className="primary" onClick={() => run({ type: "balanceDeposit" })}>دریافت واریز {money(10)}</button> : <button className="primary" onClick={() => run({ type: "buy" })}>خرید دفتر تمرینی · {money(30)}</button>}</>}</>;
    }
    case "deposit": return <><Ledger state={state} />{!state.activity.deposit ? <button className="primary" onClick={() => run({ type: "deposit" })}>دریافت {money(20)} از خانواده بازی</button> : state.activity.deposit === 1 ? <button className="primary" onClick={() => run({ type: "notice" })}><BellRing aria-hidden="true" /> باز کردن اعلان واریز</button> : <section className="school-exercise bank-ticket"><h3>اعلان: خانواده ۲۰ سکه واریز کرد</h3><p>پول توجیبیت رسید. رسید مربوط به همین اعلان رو پیدا کن.</p>{state.entries.slice(0, 3).map((entry, index) => <button className="outline" key={index} onClick={() => { if (entry.ref === "allowance") run({ type: "receiptMatch", ref: entry.ref }); else setFeedback("این رسید برای پول توجیبی نیست. دنبال واریز خانواده و ۲۰ سکه بگرد."); }}>{entry.title} · {money(Math.abs(entry.amount))}</button>)}{feedback && <p role="status">{feedback}</p>}</section>}</>;
    case "card": return <><VirtualCard interactive onField={field => {
      setInspected(previous => previous.includes(field) ? previous : [...previous, field]);
      if (inspected.length !== cardFieldCount || step >= matching.length) return;
      if (field === matching[step][0]) { setStep(step + 1); setFeedback(""); } else setFeedback("کاربردِ بخشی که زدی رو بخون و دوباره انتخاب کن.");
    }} /><p role="status">{inspected.length < cardFieldCount ? `${fa(inspected.length)} از ${fa(cardFieldCount)} بخش رو دیدی. برای دیدن رمزها، جزئیات کارت رو باز کن. نامِ دارنده روی کارت می‌گه کارت مال کیه.` : matching[step] ? `روی بخش مربوط به «${matching[step][1]}» بزن.` : "حالا اگه یه نفر توی پیام CVV2 خواست، چه کار می‌کنی؟"}</p>{feedback && <p className="bank-feedback" role="status">{feedback}</p>}{step === matching.length && <div className="bank-actions"><button className="outline" onClick={() => setFeedback("کد امنیتی و رمزها خصوصی‌ان؛ توی پیام نمی‌فرستیم.")}>براش می‌فرستم</button><button className="primary" onClick={() => run({ type: "card" })}>کد خصوصی رو نمی‌فرستم</button></div>}</>;
    case "atm": return <div className="bank-ticket"><h3>خودپرداز تمرینی</h3><AtmIllustration step={state.activity.atm ? 4 : Math.max(0, step - 1)} />
      {state.activity.atm ? <><p>۱۰ سکه نقد گرفتی. کارت و رسید تمرینی هنوز منتظرن.</p><button className="primary" onClick={() => run({ type: "returnCard" })}>برداشتن کارت و رسید</button></> : step === 0 ? <button className="primary" onClick={() => setStep(1)}>رفتن به دستگاه خودپرداز</button> : step === 1 ? <button className="primary" onClick={() => setStep(2)}>وارد کردن کارت بازی</button> : step === 2 ? <form className="bank-form" onSubmit={event => { event.preventDefault(); if (pin === "2048") { setStep(3); setFeedback(""); } else setFeedback("رمز دستگاه بازی ۲۰۴۸ است. هیچ رمز واقعی وارد نکن."); }}>
        <label>رمز تمرینی: ۲۰۴۸<input dir="ltr" inputMode="numeric" value={pin} onChange={event => setPin(normalizeDigits(event.target.value).slice(0, 4))} autoComplete="off" /></label><button className="primary">ورود</button>
      </form> : step === 3 ? <div className="bank-actions"><button className="outline" onClick={() => setFeedback(`موجودی: ${money(state.balance)}`)}>دیدن موجودی</button><button className="primary" onClick={() => { setStep(4); setFeedback(""); }}>مرور برداشت {money(10)}</button></div> : <><p>برداشت تمرینی: {money(10)}. بعد از تأیید، کارت و رسیدت رو تحویل بگیر.</p><button className="primary" onClick={() => run({ type: "withdraw" })}>تأیید برداشت</button></>}
      {!state.activity.atm && step > 1 && <button className="outline" onClick={() => { setPin(""); setStep(0); setFeedback("تراکنش لغو شد؛ کارت رو بردار."); }}>انصراف و گرفتن کارت</button>}{feedback && <p role="status">{feedback}</p>}
    </div>;
    case "online": case "permission": return <SchoolShop id={id} state={state} run={run} />;
    case "password": return <PasswordPractice run={run} />;
    case "savings": return <><Ledger state={state} />{!state.goal ? <form className="bank-form" onSubmit={event => { event.preventDefault(); run({ type: "goal", name: goal, target }); }}><label>هدف<select value={goal} onChange={event => setGoal(event.target.value)}>{["کتاب", "لوازم نقاشی", "توپ"].map(label => <option key={label}>{label}</option>)}</select></label><label>مبلغ هدف<select value={target} onChange={event => setTarget(Number(event.target.value))}>{[20, 30, 40].map(n => <option key={n} value={n}>{money(n)}</option>)}</select></label><button className="primary">ثبت هدف تمرینی</button></form> : <div className="bank-ticket"><b>{state.goal.name}: {money(state.savings)} از {money(state.goal.target)}</b><progress aria-label="پیشرفت هدف پس‌انداز" value={state.savings} max={state.goal.target} /><SavingsDrop onSave={() => run({ type: "save", amount: 10 })} /></div>}</>;
    case "loan": return <><p>قرض فقط یک نمونه بود. هیچ بدهی‌ای توی حساب تو ثبت نشده.{state.loan ? " تمرین قبلی قسط‌هات هم حفظ شده." : ""}</p><button className="primary" onClick={() => run({ type: "loan" })}>گرفتن نشان مقایسه راه‌ها</button></>;
    case "installments": {
      const loan = state.loan ?? { paid: 0, debt: 220 };
      return <section className="school-exercise bank-ticket"><h3><CalendarDays aria-hidden="true" /> تقویم اقساط تمرینی</h3><p>جمع بازپرداخت {money(220)} · بدهی نمونه {money(loan.debt)}. از حساب تمرینی‌ات کم نمی‌شه.</p>
        <ol className="school-calendar">{INSTALLMENT_DATES.map((date, index) => <li key={date} data-paid={index < loan.paid}><b>{date}</b><small>{money(55)} · {index < loan.paid ? "پرداخت شد" : "هنوز پرداخت نشده"}</small></li>)}</ol>
        {loan.debt === 0 ? <button className="primary" onClick={() => run({ type: "check" })}>گرفتن نشان قسط‌ها</button> : <form className="bank-form" onSubmit={event => { event.preventDefault(); if (due !== INSTALLMENT_DATES[loan.paid] || value !== 55) { setFeedback("تاریخ اولین قسط پرداخت‌نشده و مبلغ همون کارت رو پیدا کن."); return; } run({ type: "installment", date: due, amount: value }); setDue(""); setAmount(""); setFeedback(""); }}>
          <label>تاریخ قسط بعدی<select required value={due} onChange={event => setDue(event.target.value)}><option value="">انتخاب تاریخ</option>{INSTALLMENT_DATES.map(date => <option key={date}>{date}</option>)}</select></label><label>مبلغ قسط<input inputMode="numeric" value={amount} onChange={event => setAmount(normalizeDigits(event.target.value).slice(0, 3))} required /></label><button className="primary">پرداخت قسط تمرینی</button>
        </form>}{feedback && <p role="status">{feedback}</p>}
      </section>;
    }
    case "security": return <><div className="bank-compare"><p><b>پیام ناشناس</b><br />«برای جایزه، فوری وارد لینک شو و رمز بده.»</p><p><b>خریدی که خودت آغاز کردی</b><br />نام فروشنده، جمع سبد و گیرنده با سفارشت یکیه.</p></div><div className="bank-actions"><button className="outline" onClick={() => setFeedback("لینک پیام رو باز نکن و اطلاعات نده. گیرندهٔ انتقال رو هم از راه جداگانه بررسی کن.")}>لینک جایزه رو باز می‌کنم</button><button className="primary" onClick={() => run({ type: "security" })}>پیام مشکوک رو به بزرگسال گزارش می‌دم</button></div>{feedback && <p role="status">{feedback}</p>}</>;
    case "management": {
      const final = state.capstone;
      return <section className="school-exercise"><progress aria-label="پیشرفت ماجرای پایانی" value={final.step} max={7} />
        {final.step > 0 && <Ledger state={final} />}
        {final.step === 0 && <button className="primary" onClick={() => run({ type: "final", step: "balance" })}>بررسی موجودی ماجرای پایانی</button>}
        {final.step === 1 && <button className="primary" onClick={() => run({ type: "final", step: "deposit" })}>دریافت واریز {money(25)}</button>}
        {final.step === 2 && <><p>کدوم رسید موجودی رو بیشتر کرد؟</p><div className="bank-actions"><button className="outline" onClick={() => setFeedback("برداشت از موجودی کم می‌کنه. رسید ورود ۲۵ سکه رو پیدا کن.")}>برداشت</button><button className="primary" onClick={() => { setFeedback(""); run({ type: "final", step: "history" }); }}>واریز در گردش حساب</button></div></>}
        {final.step === 4 && <button className="primary" onClick={() => run({ type: "final", step: "save" })}>فرستادن {money(15)} به قلک</button>}
        {final.step >= 5 && <p>جدا در قلک: {money(final.savings)}</p>}
        {final.step === 5 && <SchoolShop id="management" state={state} run={run} />}
        {final.step === 6 && <><div className="otp-message"><Smartphone aria-hidden="true" /> «رمز پرداخت رو بفرست تا رسیدت رو فعال کنیم!»</div><div className="bank-actions"><button className="outline" onClick={() => setFeedback("رسیدت همین الان ثبت شده؛ رمز رو نباید به فرستنده بدی.")}>رمز رو می‌فرستم</button><button className="primary" onClick={() => run({ type: "final", step: "report" })}>مشکوکه؛ گزارش می‌دم و کمک می‌گیرم</button></div></>}
        {feedback && <p role="status" className="bank-feedback">{feedback}</p>}
      </section>;
    }
  }
}

export default function LearningJourney({ initial, compact = false }: { initial?: Skill; compact?: boolean }) {
  const state = useAppSelector(s => s.learning);
  const dispatch = useAppDispatch();
  const current = nextSkill(state);
  const heading = useRef<HTMLHeadingElement>(null);
  const [selected, setSelected] = useState<Skill | null>(initial ?? null);
  const id = selected ?? current ?? "management";
  const lesson = SKILLS.find(skill => skill[0] === id)!;
  const LessonIcon = icons[SKILLS.indexOf(lesson)];
  const completed = state.completed.includes(id) && (id !== "management" || state.capstone.step === 7);
  const run = (action: PracticeAction) => { setSelected(id); dispatch(performPractice({ action, at: Date.now() })); };
  const navigate = (skill: Skill) => {
    setSelected(skill);
    if (!compact && window.location.pathname === "/learn") {
      const url = new URL(window.location.href);
      url.searchParams.set("skill", skill);
      window.history.replaceState(null, "", url);
    }
    requestAnimationFrame(() => heading.current?.focus());
  };
  const storyId = isStorySkill(id) ? id : null;
  const legacyLoan = id === "loan" && !!state.loan;
  const receipt = id === "online" || id === "permission" || id === "management" ? state.receipts[id] : undefined;
  const count = state.completed.length - (state.completed.includes("management") && state.capstone.step < 7 ? 1 : 0);
  return <section className={`bank-content learning-journey${compact ? " learning-compact" : ""}`}>
    <p className="bank-env practice-env"><ShieldCheck size={17} /> محیط تمرینی — پول واقعی نیست</p>
    {!compact && <header className="school-heading"><h1>مدرسه مالی بانکینو</h1><p>از اولین حساب تا گواهی قهرمان بانکداری. بدون جمع کردن سکه، با تمرین هر مهارت به ایستگاه بعدی برو.</p><label>مهارت‌ها: {fa(count)} از {fa(SKILLS.length)}<progress value={count} max={SKILLS.length} /></label><button className="primary" onClick={() => navigate(current ?? "management")}>{current ? "رفتن به تمرین فعلی" : "دیدن گواهی"}</button></header>}
    {!compact && <ol className="bank-atlas school-road" aria-label="نقشه مهارت‌ها">{SKILLS.map(([key, title, , objective], i) => {
      const Icon = icons[i];
      const done = state.completed.includes(key) && (key !== "management" || state.capstone.step === 7);
      return <li key={key}><button className="bank-stop" disabled={!done && key !== current} aria-current={key === current ? "step" : undefined} aria-pressed={key === id} onClick={() => navigate(key)}><span className="school-stop-art"><Icon aria-hidden="true" /><span>{fa(i + 1)}</span></span><b>{title}</b><small>{objective}</small><small className="school-stamp">{done ? "نشان گرفتی" : key === current ? "آماده تمرین" : "قفل · بعد از درس قبلی"} · {key === "management" ? "گواهی" : "نشان مهارت"}</small></button></li>;
    })}</ol>}
    <article className="bank-paper" key={id}>
      <h2 tabIndex={-1} ref={heading}>{lesson[1]}</h2><p className="bank-npc"><LessonIcon size={26} aria-hidden="true" /><span><b>{lesson[2]}</b><br />{lesson[3]}</span></p>
      {completed ? <>
        <p className="bank-feedback" role="status"><BadgeCheck size={20} /> نشان «{lesson[1]}» رو گرفتی! {lesson[4]}</p>
        {id === "intro" && <VirtualCard />}
        {["intro", "balance", "deposit", "transfer", "atm", "savings"].includes(id) && <Ledger state={state} />}
        {id === "deposit" && <section className="bank-ticket"><h3>رسید پول توجیبی</h3><p>واریز خانواده · {money(20)}</p></section>}
        {id === "transfer" && <section className="bank-ticket"><h3>رسید انتقال تمرینی</h3><p>مینا · حساب ۰۱ · {money(20)} · هزینه: {money(0)}</p></section>}
        {id === "atm" && <section className="bank-ticket"><AtmIllustration step={4} /><h3>رسید خودپرداز تمرینی</h3><p>برداشت {money(10)} · کارت بازی رو پس گرفتی.</p></section>}
        {receipt ? <SchoolTicket receipt={receipt} /> : id === "online" && <section className="bank-ticket"><h3>پایان تمرین قبلی</h3><p>این نشان از نسخه قبلی حفظ شده؛ برای آن تمرین رسید مدرسه ذخیره نشده بود.</p></section>}
        {id === "savings" && state.goal && <section className="bank-ticket"><h3>به هدفت رسیدی: {state.goal.name}</h3><p>{money(state.savings)} آماده هدفته.</p></section>}
        {id === "installments" && state.loan && <p>هر ۴ قسط تمرینی پرداخت شد. بدهی باقی‌مانده: {money(state.loan.debt)}</p>}
        {id === "management" && <section className="bank-ticket school-certificate"><BadgeCheck size={44} aria-hidden="true" /><h3>گواهی قهرمان بانکداری</h3><p>همه ایستگاه‌ها رو پشت سر گذاشتی. برای خرید و انتقال بررسی می‌کنی و وقتی پیامی مشکوکه از یک بزرگسال کمک می‌گیری.</p><p>پس‌انداز ماجرای پایانی: {money(state.capstone.savings)}</p></section>}
        {storyId && <LearningStory id={storyId} state={state.story} settled run={run} />}
        <div className="bank-actions">{current && <button className="primary" onClick={() => navigate(current)}>مهارت بعدی</button>}{(id === "transfer" || !current) && <Link className="outline" href="/bank">دیدن بانک من · نسخه نمایشی</Link>}{compact && <Link className="outline" href="/learn">دیدن کل مسیر یادگیری</Link>}</div>
      </> : id === current ? <>
        {storyId && !legacyLoan && <LearningStory id={storyId} state={state.story} settled={false} run={run} />}
        {(!storyId || legacyLoan || canSettleStory(state, storyId)) && <Exercise id={id} state={state} run={run} />}
      </> : <p><LockKeyhole size={17} /> اول مهارت «{SKILLS.find(skill => skill[0] === current)?.[1]}» رو تمرین کن. <Link href="/learn">رفتن به مسیر یادگیری</Link></p>}
    </article>
  </section>;
}
