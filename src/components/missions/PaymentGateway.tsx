"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import VirtualCard from "./VirtualCard";
import { useRouter } from "next/navigation";
import { CheckCircle2, HelpCircle, LockKeyhole, Smartphone } from "lucide-react";
import { FURNITURE } from "@/game/life";
import { ITEMS } from "@/game/items";
import { issueOtp, normalizeDigits, orderReturn, paymentError, SHOP, VIRTUAL_CARD, type Otp, type Order, type PaymentFields } from "@/game/payment";
import { useAppSelector, useAppStore } from "@/store/hooks";
import { cancelOrder, settleOrder } from "@/store/slices/gameSlice";

const fa = (n: number) => n.toLocaleString("fa-IR");
const hints = [
  "شماره کارت اون عدد بلند روی کارتته. پیداش کن و اینجا بنویس.",
  "CVV2 عدد کوچیکی روی کارتته که به بررسی اطلاعات کارت کمک می‌کنه.",
  "هر کارت تا یه تاریخ اعتبار داره. ماه و سال رو از روی کارت بنویس.",
  "روی «دریافت رمز پویا» بزن تا رمز یک‌بارمصرف به گوشی بازی برسه.",
  "رمز گوشی بازی رو قبل از تموم شدن وقت وارد کن. رمزش رو به هیچ‌کس نده.",
  "یه بار دیگه مبلغ و اسم فروشگاه رو نگاه کن. اگه درستن، پرداخت کن!",
];

export function Checkout({ order, lesson }: { order: Order; lesson?: { product?: { name: string; purchasePrice: number; merchant?: string }; finish: () => void; cancel: () => void } }) {
  const store = useAppStore();
  const router = useRouter();
  const legacyRuns = useAppSelector(s => s.game.paymentRuns);
  const runs = lesson ? 0 : legacyRuns;
  const [guided, setGuided] = useState(runs === 0);
  const [step, setStep] = useState(0);
  const [fields, setFields] = useState<PaymentFields>({ number: "", cvv: "", expirationMonth: "", expirationYear: "", otp: "" });
  const [otp, setOtp] = useState<Otp | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [phone, setPhone] = useState(false);
  const [error, setError] = useState("");
  const focusArea = useRef<HTMLFormElement>(null);
  const product = lesson?.product ?? (order.product === "lamp" ? {name:FURNITURE.lamp.label, purchasePrice:FURNITURE.lamp.price} : ITEMS[order.product]);
  const merchant = lesson?.product?.merchant ?? SHOP;

  useEffect(() => {
    if (!otp) return;
    const update = () => setSeconds(Math.max(0, Math.ceil((otp.expiresAt - Date.now()) / 1000)));
    const timer = window.setInterval(update, 250);
    return () => window.clearInterval(timer);
  }, [otp]);

  useEffect(() => {
    if (!guided) return;
    focusArea.current?.querySelector<HTMLElement>(".field-current input, .field-current button")?.focus({ preventScroll: true });
  }, [step, guided]);

  function requestCode() {
    setOtp(issueOtp(Date.now(), Math.random(), otp?.code));
    setFields(f => ({ ...f, otp: "" }));
    setSeconds(60);
    setError("");
    setPhone(true);
    if (guided) setStep(4);
  }

  function enableGuide() {
    if (guided) {
      if (runs > 0) setGuided(false);
      return;
    }
    const first = fields.number !== VIRTUAL_CARD.number ? 0 : fields.cvv !== VIRTUAL_CARD.cvv ? 1 :
      fields.expirationMonth !== VIRTUAL_CARD.expirationMonth || fields.expirationYear !== VIRTUAL_CARD.expirationYear ? 2 : otp ? 4 : 3;
    setStep(first);
    setGuided(true);
    setError("");
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (guided && step < 5) {
      if (step === 3) { requestCode(); return; }
      const invalid = [
        fields.number !== VIRTUAL_CARD.number,
        fields.cvv !== VIRTUAL_CARD.cvv,
        fields.expirationMonth !== VIRTUAL_CARD.expirationMonth || fields.expirationYear !== VIRTUAL_CARD.expirationYear,
        false,
        !otp || Date.now() >= otp.expiresAt || fields.otp !== otp.code,
      ][step];
      if (invalid) {
        setError(step === 4 && otp && Date.now() >= otp.expiresAt ? "وقت این رمز تموم شد. یه رمز تازه بگیر." : "عدد رو از کارت یا گوشی بازی دوباره نگاه کن.");
        return;
      }
      setError("");
      setStep(step + 1);
      return;
    }
    const failure = paymentError(fields, otp, Date.now());
    if (failure) { setError(failure); return; }
    if (lesson) { lesson.finish(); return; }
    store.dispatch(settleOrder(order.id));
    if (store.getState().game.receipt?.id !== order.id) {
      setError("پرداخت انجام نشد. موجودی یا وضعیت سفارش رو بررسی کن.");
    }
  }

  function field(key: keyof PaymentFields, label: string, digits: number) {
    return <label htmlFor={key}>{label}<input id={key} type="text" dir="ltr" inputMode="numeric"
      autoComplete="off" spellCheck={false} value={fields[key]} maxLength={digits}
      onPaste={e => {
        const input = e.currentTarget;
        const pasted = normalizeDigits(e.clipboardData.getData("text"));
        e.preventDefault();
        const value = (input.value.slice(0, input.selectionStart ?? 0) + pasted + input.value.slice(input.selectionEnd ?? input.value.length)).slice(0, digits);
        setFields(previous => ({ ...previous, [key]: value }));
      }}
      onChange={e => setFields({ ...fields, [key]: normalizeDigits(e.target.value).slice(0, digits) })} /></label>;
  }
  const current = (index: number) => guided ? step === index ? "field-current" : "field-muted" : "";

  return <>
    <div className="gateway-summary">
      <div><small>فروشگاه</small><b>{merchant}</b></div>
      {lesson?.product && <div><small>کالا</small><b>{product.name}</b></div>}
      <div><small>{order.product === "bicycle" ? "مبلغ سفارش از قلک" : "مبلغ سفارش"}</small><b>{fa(product.purchasePrice)} سکه</b></div>
      <button className="outline" type="button" onClick={enableGuide} aria-pressed={guided} disabled={guided && runs === 0}><HelpCircle size={18} /> راهنما</button>
    </div>
    {order.practice && <p className="notice">تمرین پرداخت · موجودی و کوله تغییر نمی‌کنن.</p>}
    <div className="gateway-grid">
      <form className="gateway-form" ref={focusArea} onSubmit={submit} autoComplete="off">
        {guided && <div className="gateway-guide" role="status"><span>🦊</span><div><b>گام {fa(step + 1)} از ۶</b><p>{hints[step]}</p></div></div>}
        <fieldset disabled={guided && step !== 0} className={current(0)}>{field("number", "شماره کارت مجازی", 16)}</fieldset>
        <fieldset disabled={guided && step !== 1} className={current(1)}>{field("cvv", "CVV2", 4)}</fieldset>
        <fieldset disabled={guided && step !== 2} className={`date-fields ${current(2)}`}>
          {field("expirationMonth", "ماه انقضا", 2)}{field("expirationYear", "سال انقضا", 2)}
        </fieldset>
        <fieldset className={current(3)} disabled={guided && step !== 3 && step !== 4 && step !== 5}>
          <button type="button" className="outline" onClick={requestCode}>{otp ? "دریافت رمز جدید" : "دریافت رمز پویا"}</button>
          {otp && <button type="button" className="outline" onClick={() => setPhone(!phone)}><Smartphone size={17} /> گوشی مجازی</button>}
        </fieldset>
        <fieldset disabled={guided && step !== 4} className={current(4)}>
          {field("otp", "رمز پویا", 6)}
          {otp && <small>{seconds ? `${fa(seconds)} ثانیه تا پایان اعتبار` : "وقت این رمز تموم شده"}</small>}
        </fieldset>
        {error && <p className="notice warn" role="alert">{error}</p>}
        <div className={`gateway-buttons ${step === 5 && guided ? "field-current" : ""}`}>
          {(!guided || step !== 3) && <button className="primary" type="submit">{guided && step < 5 ? "گام بعد" : "پرداخت"}</button>}
          <button className="outline" type="button" onClick={() => { if (lesson) { lesson.cancel(); return; } store.dispatch(cancelOrder()); router.replace(orderReturn(order.product)); }}>انصراف</button>
        </div>
      </form>
      <aside className="gateway-aside">
        <VirtualCard />
        {phone && otp && <div className="otp-phone">
          <div className="phone-top"><b><Smartphone size={18} /> گوشی بازی</b><button type="button" onClick={() => setPhone(false)} aria-label="بستن گوشی">×</button></div>
          <div className="otp-message"><small>پیامک آموزشی بانکینو</small>
            <p>{merchant} · {fa(product.purchasePrice)} سکه</p>
            <strong dir="ltr" aria-label="کد پیامک"><bdi dir="ltr">{otp.code}</bdi></strong>
            <p>{seconds ? `زمان باقی‌مانده: ${fa(seconds)} ثانیه` : "این رمز منقضی شده."}</p>
            <small>این رمز فقط برای توئه. به هیچ‌کس نده.</small>
          </div>
        </div>}
      </aside>
    </div>
  </>;
}

export default function PaymentGateway() {
  const order = useAppSelector(s => s.game.order);
  const receipt = useAppSelector(s => s.game.receipt);
  const item = receipt?.product === "lamp" ? {name:FURNITURE.lamp.label, purchasePrice:FURNITURE.lamp.price, image:FURNITURE.lamp.icon} : receipt ? ITEMS[receipt.product] : null;
  return <main className="gateway-shell">
    <header className="gateway-heading"><LockKeyhole /><div>
      <h1>درگاه پرداخت آموزشی بانکینو — بدون پول واقعی</h1>
      <p>فقط عددهای روی کارت بازی رو وارد کن.</p>
    </div></header>
    {order ? <Checkout key={order.id} order={order} /> : receipt && item ? <section className="receipt paper-ticket">
      <CheckCircle2 size={54} />
      <h2>آفرین! {receipt.practice ? "تمرین پرداخت کامل شد." : "خرید اینترنتی‌ات انجام شد."}</h2>
      <div className="ticket-product"><span>{item.image}</span><b>{item.name}</b></div><div className="order-line"><span>مبلغ پرداخت</span><b>{fa(item.purchasePrice)} سکه</b></div>
      <div className="order-line"><span>{SHOP}</span><small dir="ltr">{receipt.id.slice(0, 8).toUpperCase()}</small></div>
      {!receipt.practice && <p>{receipt.product === "lamp" ? "چراغت توی چیدمان خانه آماده‌ست!" : "وسیله‌ات توی کوله منتظرته!"}</p>}
      <Link href={orderReturn(receipt.product)} replace className="primary">{receipt.product === "bicycle" ? "بازگشت به ایستگاه" : receipt.product === "lamp" ? "برگشت به بازی" : "بازگشت به فروشگاه"}</Link>
      <Link href="/game" replace className="outline">بازگشت به شهر</Link>
    </section> : <section className="receipt"><p>هنوز سفارشی برای پرداخت نداری.</p><Link href="/game" className="primary">بازگشت به شهر</Link></section>}
  </main>;
}
