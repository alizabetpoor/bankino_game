"use client";

import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, Bell, CircleHelp, PiggyBank, ShoppingBag } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import BrandLogo from "@/components/game/BrandLogo";
import VirtualCard from "@/components/missions/VirtualCard";
import { SKILLS } from "@/game/learning";
import { normalizeDigits } from "@/game/payment";
import type { DemoAction, DemoErrorResponse, DemoRequest, DemoResponse, DemoSession, DemoTerms } from "@/server/demo/types";
import { useAppSelector } from "@/store/hooks";
import { money, number, requestTitle, Terms, time } from "./demoPresentation";
import Marketplace, { type DemoExchange } from "./Marketplace";

type Mode = "bank" | "marketplace" | "parents";
type Send = (action?: DemoAction, success?: string) => Promise<boolean>;
type RequestAction = "approve" | "decline" | "execute" | "advanceFulfillment" | "payCart";

const titles = { bank: "بانک من", marketplace: "بازار خیالی بانکینو", parents: "پنل والد نمایشی" };
const statusText = {
  pending: "منتظر تصمیم والد",
  approved: "تأیید شده؛ منتظر پرداخت جداگانه",
  declined: "رد شده؛ از حساب کم نشده",
  executed: "انجام شد",
  expired: "مهلت تمام شد؛ از حساب کم نشده",
};
const tracking = [
  ["processing", "در حال آماده‌سازی (شبیه‌سازی)"],
  ["shipped", "ارسال شد (شبیه‌سازی)"],
  ["delivered", "تحویل شد (شبیه‌سازی)"],
] as const;
const actionLabels = { approve: "تأیید همین درخواست", decline: "رد درخواست", execute: "انجام تراکنش نمایشی", advanceFulfillment: "ثبت مرحله بعدی شبیه‌سازی", payCart: "پرداخت نمایشی سفارش" };
const actionMessages = {
  approve: "درخواست تأیید شد. موجودی هنوز تغییر نکرده است.",
  decline: "درخواست رد شد. موجودی تغییر نکرده است.",
  execute: "تراکنش نمایشی انجام شد. رسید در همین درخواست ثبت شد.",
  advanceFulfillment: "وضعیت شبیه‌سازی به‌روز شد. کالای واقعی ارسال نمی‌شود.",
  payCart: "پرداخت نمایشی انجام شد. رسید در همین سفارش ثبت شد.",
};
const errors: Record<string, string> = {
  active_session: "این مرورگر از قبل وارد شده است. برای نقش دیگر از مرورگر یا نمایه جدا استفاده کنید.",
  invalid_credentials: "کد خانواده یا کلید ارائه‌دهنده درست نیست، یا مهلت کد تمام شده است.",
  rate_limited: "تعداد تلاش‌ها زیاد بود. یک دقیقه صبر کنید و دوباره امتحان کنید.",
  insufficient_funds: "موجودی نمایشی برای پرداخت مبلغ و هزینه کافی نیست.",
  session_required: "نشست نمایشی پایان یافته است. صفحه را به‌روز کنید.",
  wrong_role: "این کار برای نقش فعلی مجاز نیست.",
  expired: "مهلت این درخواست تمام شده است. وضعیت را به‌روز کنید.",
  terms_mismatch: "جزئیات درخواست تغییر کرده است. وضعیت را به‌روز کنید و دوباره بررسی کنید.",
  invalid_state: "این کار دیگر برای درخواست ممکن نیست. وضعیت را به‌روز کنید.",
  request_limit: "این حساب به سقف تعداد درخواست‌های نمایشی رسیده است.",
  catalog_changed: "کالا یا قیمت از زمان تأیید تغییر کرده است. یه درخواست تازه ثبت کنید.",
  invalid_input: "جزئیات واردشده درست نیست. دوباره بررسی کن.",
  unknown_item: "این کالا دیگه موجود نیست. وضعیت رو به‌روز کن و سبدت رو دوباره نگاه کن.",
  quote_changed: "قیمت یا موجودی کالاها تغییر کرده. دوباره سبدت رو مرور کن.",
  idempotency_conflict: "شناسه ارسال با درخواست دیگری یکسان بود. وضعیت سفارش‌ها رو بررسی کن و دوباره سبدت رو مرور کن.",
};

function Ledger({ session }: { session: DemoSession }) {
  const [filter, setFilter] = useState<"all" | "in" | "out">("all");
  const requests = new Map(session.requests.map(request => [request.id, request.terms]));
  const entries = session.ledger.filter(entry => filter === "all" || (filter === "in" ? entry.amount > 0 : entry.amount < 0));
  return <section id="demo-ledger" className="bank-paper demo-section">
    <h2>گردش حساب نمایشی</h2>
    <div className="bank-actions demo-ledger-filter" aria-label="نمایش تراکنش‌ها">
      <button type="button" className="outline" aria-pressed={filter === "all"} onClick={() => setFilter("all")}>همه</button>
      <button type="button" className="outline" aria-pressed={filter === "in"} onClick={() => setFilter("in")}>ورودی‌ها</button>
      <button type="button" className="outline" aria-pressed={filter === "out"} onClick={() => setFilter("out")}>خروجی‌ها</button>
    </div>
    {entries.length ? <ul className="bank-list">{entries.map(entry => {
      const terms = entry.requestId ? requests.get(entry.requestId) : undefined;
      return <li key={entry.id}>
        <span>{terms ? requestTitle(terms) : "موجودی آغاز حساب"}<small>{time(entry.createdAt)}</small></span>
        <span><b>{entry.amount < 0 ? <><ArrowUpRight size={15} aria-hidden="true" /> خروج</> : <><ArrowDownLeft size={15} aria-hidden="true" /> ورود</>} · {money(Math.abs(entry.amount))}</b><small>مانده: {money(entry.balance)}</small></span>
      </li>;
    })}</ul> : <p>{filter === "out" ? "هنوز برداشتی ثبت نشده." : filter === "in" ? "هنوز ورودی‌ای ثبت نشده." : "هنوز تراکنشی ثبت نشده."}</p>}
  </section>;
}

function Requests({ session, marketplace = false, focusRequestId, busy, send }: { session: DemoSession; marketplace?: boolean; focusRequestId?: string; busy: boolean; send: Send }) {
  const [decision, setDecision] = useState<{ request: DemoRequest; action: RequestAction; key: string } | null>(null);
  const parent = session.role === "parent";
  const purchases = marketplace ? session.requests.filter(({ terms }) => terms.kind !== "transfer") : session.requests;
  const focused = purchases.find(request => request.id === focusRequestId);
  const requests = focused ? [focused, ...purchases.filter(request => request.id !== focused.id)] : purchases;
  const receipts = new Map(session.ledger.map(entry => [entry.requestId, entry]));
  return <section id="demo-requests" className="bank-paper demo-section">
    <h2>{marketplace ? "فهرست سفارش‌های خیالی" : "درخواست‌ها و رسیدها"}</h2>
    {!requests.length ? <p>هنوز درخواستی ثبت نشده است.</p> : <div className="bank-grid">{requests.map(request => {
      const { id, revision, terms, status, fulfillmentStatus, expiresAt, executedAt } = request;
      const receipt = receipts.get(id);
      const awaiting = status === "pending" || status === "approved";
      const stage = tracking.findIndex(([step]) => step === fulfillmentStatus);
      const actions: RequestAction[] = !parent ? status === "approved" && terms.kind === "purchaseCart" ? ["payCart"] : [] : status === "pending" ? ["approve", "decline"]
        : status === "approved" ? ["execute"] : stage >= 0 && stage < tracking.length - 1 ? ["advanceFulfillment"] : [];
      const review = decision?.request.id === id && decision.request.revision === revision &&
        decision.request.termsDigest === request.termsDigest && decision.request.status === status &&
        decision.request.fulfillmentStatus === fulfillmentStatus && actions.includes(decision.action) ? decision : null;
      return <article className="bank-ticket" key={id}>
        <h3>{requestTitle(terms)}</h3>
        <p><strong>{focused?.id === id && "آخرین درخواست این سبد · "}{statusText[status]}</strong></p>
        <small>شناسه درخواست: <bdi>{id}</bdi></small>
        <p>ثبت: {time(request.createdAt)}{awaiting ? ` · مهلت: ${time(expiresAt)}` : ""}</p>
        <Terms terms={terms} />
        {!parent && status === "approved" && <p>{terms.kind === "purchaseCart" ? "والد همین سفارش رو تأیید کرده. اگر هنوز می‌خوای بخری، پرداخت رو جداگانه مرور کن." : "تا والد تراکنش رو جداگانه انجام نده، چیزی از حساب کم نمی‌شه."}</p>}
        {receipt && executedAt !== null && <details>
          <summary>رسید تراکنش نمایشی</summary>
          <p>پرداخت ثبت شد: {time(executedAt)}</p>
          <p>برداشت: {money(-receipt.amount)} · مانده پس از پرداخت: {money(receipt.balance)}</p>
          <p>شناسه رسید: <bdi>{receipt.id}</bdi></p>
        </details>}
        {stage >= 0 && <>
          <p><strong>وضعیت سفارش خیالی</strong></p>
          <ol className="demo-order-progress">{tracking.map(([step, label], index) => <li key={step} aria-current={index === stage ? "step" : undefined}>
            {index === stage ? <strong>{label} · مرحله فعلی</strong> : index > stage ? `${label} · هنوز نه` : label}
          </li>)}</ol>
          <p>این فقط نمایش مراحل سفارش است؛ هیچ بسته‌ای ارسال نمی‌شود.</p>
        </>}
        {review ? <div aria-label="مرور تصمیم" className="bank-form">
          <p><strong>{actionLabels[review.action]}</strong>{review.action !== "advanceFulfillment" && ` · نسخه ${number(revision)}`}</p>
          <p>{review.action === "execute" || review.action === "payCart" ? `اگر موجودی کافی باشد، همین جمع یعنی ${money(terms.total)} از حساب نمایشی کم می‌شود.`
            : review.action === "approve" ? "فقط همین جزئیات، مبلغ و هزینه تأیید می‌شود. تأیید به‌تنهایی پولی کم نمی‌کند."
            : review.action === "decline" ? "این درخواست دیگر قابل انجام نیست و موجودی تغییر نمی‌کند."
            : `مرحله بعد: ${tracking[stage + 1][1]}. ارسال واقعی انجام نمی‌شود.`}</p>
          <div className="bank-actions">
            <button type="button" className="primary" disabled={busy} onClick={async () => {
              const action: DemoAction = review.action === "advanceFulfillment" ? { action: review.action, requestId: id, idempotencyKey: review.key }
                : { action: review.action, requestId: id, revision, termsDigest: review.request.termsDigest, idempotencyKey: review.key };
              if (await send(action, actionMessages[review.action])) setDecision(null);
            }}>{review.action === "payCart" ? "پرداخت همین سفارش" : `ثبت تصمیم: ${actionLabels[review.action]}`}</button>
            <button type="button" className="outline" disabled={busy} onClick={() => setDecision(null)}>انصراف</button>
          </div>
        </div> : actions.length > 0 && <div className="bank-actions">{actions.map(action => <button key={action} type="button" className="outline" disabled={busy}
          onClick={() => setDecision({ request, action, key: crypto.randomUUID() })}>مرور: {actionLabels[action]}</button>)}</div>}
      </article>;
    })}</div>}
  </section>;
}

function ChildRequest({ session, busy, send }: { session: DemoSession; busy: boolean; send: Send }) {
  const [recipientId, setRecipient] = useState("");
  const [amount, setAmount] = useState("");
  const [validation, setValidation] = useState("");
  const [preview, setPreview] = useState<{ terms: Extract<DemoTerms, { kind: "transfer" }>; key: string } | null>(null);

  function previewTransfer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const recipient = session.recipients.find(({ id }) => id === recipientId);
    const value = Number(amount);
    if (!recipient || !/^\d{1,3}$/.test(amount) || value < 1 || value > 300) {
      setValidation("یه گیرنده از فهرست و یه مبلغ درست بین ۱ تا ۳۰۰ وارد کن.");
      return;
    }
    setValidation("");
    setPreview({ terms: { kind: "transfer", recipientId, recipientName: recipient.name, amount: value, fee: session.transferFee, total: value + session.transferFee }, key: crypto.randomUUID() });
  }

  return <section id="demo-transfer" className="bank-paper demo-section">
    <h2>درخواست انتقال نمایشی</h2>
    {preview ? <div className="bank-ticket">
      <h3>قبل از فرستادن، دوباره نگاه کن</h3>
      <Terms terms={preview.terms} />
      <p>این فقط یه درخواست برای والده. تا والد جداگانه تأیید و تراکنش رو انجام نده، از حساب چیزی کم نمی‌شه.</p>
      {preview.terms.total > session.balance && <p>الان موجودی از جمع پرداخت کمتره. تا موجودی کافی نباشه، انجامش ممکن نیست.</p>}
      <div className="bank-actions">
        <button type="button" className="primary" disabled={busy} onClick={async () => {
          const { terms, key: idempotencyKey } = preview;
          const action: DemoAction = { action: "requestTransfer", recipientId: terms.recipientId, amount: terms.amount, idempotencyKey };
          if (await send(action, "درخواست ثبت شد و منتظر تصمیم والده. موجودی تغییر نکرده.")) {
            setPreview(null);
            setRecipient("");
            setAmount("");
          }
        }}>فرستادن درخواست برای والد</button>
        <button type="button" className="outline" disabled={busy} onClick={() => setPreview(null)}>برگشت و ویرایش</button>
      </div>
    </div> : <form className="bank-form" onSubmit={previewTransfer}>
      <label>گیرنده خیالی<select value={recipientId} onChange={event => setRecipient(event.target.value)} required disabled={busy}>
        <option value="">یه گیرنده انتخاب کن</option>{session.recipients.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
      </select></label>
      <label>مبلغ به تومان نمایشی<input value={amount} onChange={event => setAmount(normalizeDigits(event.target.value))} inputMode="numeric" maxLength={3} required disabled={busy} aria-describedby="demo-transfer-fee" /></label>
      <p id="demo-transfer-fee">هزینه هر انتقال: {money(session.transferFee)}</p>
      {validation && <p role="alert" className="bank-feedback">{validation}</p>}
      <button className="primary" disabled={busy}>مرور انتقال</button>
    </form>}
  </section>;
}

function ParentLogin({ busy, send }: { busy: boolean; send: Send }) {
  return <section className="bank-paper">
    <h2>ورود والد به محیط نمایشی</h2>
    <p>در یک نمایه جدا یا پنجره خصوصی مرورگر وارد شوید. کد خانواده را از صفحه بانک کودک و کلید نمایشی را از برگزارکننده بگیرید.</p>
    <p>شماره تلفن، رمز بانکی یا اطلاعات شخصی وارد نکنید. این ورود هویت واقعی کسی را تأیید نمی‌کند.</p>
    <form className="bank-form" onSubmit={(event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const form = event.currentTarget;
      const data = new FormData(form);
      const familyCode = String(data.get("familyCode")).trim().toUpperCase();
      const parentKey = String(data.get("parentKey"));
      form.reset();
      void send({ action: "parentLogin", familyCode, parentKey }, "وارد پنل والد نمایشی شدید.");
    }}>
      <label>کد خانواده نمایشی<input name="familyCode" dir="ltr" autoComplete="off" autoCapitalize="characters" spellCheck={false} required disabled={busy} /></label>
      <label>کلید نمایشی ارائه‌دهنده<input name="parentKey" type="password" dir="ltr" autoComplete="off" required disabled={busy} /></label>
      <button className="primary" disabled={busy}>ورود به پنل والد نمایشی</button>
    </form>
  </section>;
}

const notifications = {
  requested: "درخواست برای بررسی ثبت شد.", approved: "والد تأیید کرد؛ هنوز پرداخت انجام نشده.",
  declined: "والد درخواست را رد کرد.", executed: "تراکنش نمایشی انجام شد و رسید دارد.",
  expired: "مهلت درخواست تمام شد.", shipped: "سفارش در نمایش ارسال شد.", delivered: "سفارش در نمایش تحویل شد.",
} satisfies Partial<Record<DemoSession["audit"][number]["action"], string>>;

function BankNotifications({ session }: { session: DemoSession }) {
  const requests = new Map(session.requests.map(request => [request.id, request.terms]));
  const entries = session.audit.flatMap(entry => {
    const terms = entry.requestId ? requests.get(entry.requestId) : undefined;
    return terms && Object.hasOwn(notifications, entry.action) ? [{ ...entry, terms, message: notifications[entry.action as keyof typeof notifications] }] : [];
  }).slice(0, 8);
  return <section id="demo-notifications" className="bank-paper demo-section">
    <h2><Bell size={22} aria-hidden="true" /> اعلان‌های داخل بانک</h2>
    <p>این اعلان‌ها از وضعیت حساب نمایشی می‌آیند. پیامک یا ایمیل فرستاده نمی‌شود.</p>
    {entries.length ? <ul className="bank-list">{entries.map(entry => <li key={entry.id}>
      <span><strong>{requestTitle(entry.terms)}</strong><small>{entry.message}</small></span><small>{time(entry.createdAt)}</small>
    </li>)}</ul> : <p>هنوز اعلانی برای درخواست‌هات ثبت نشده.</p>}
    <a className="outline" href="#demo-requests">دیدن درخواست‌ها و رسیدها</a>
  </section>;
}

function LearningSavings() {
  const { goal, savings } = useAppSelector(state => state.learning);
  return <section id="demo-savings" className="bank-paper demo-section demo-savings">
    <h2><PiggyBank size={22} aria-hidden="true" /> هدف پس‌انداز آموزشی</h2>
    <p>این بخش از مسیر یادگیری میاد و با سکه آموزشی کار می‌کنه. به تومان نمایشی حساب یا بازار وصل نیست.</p>
    {goal ? <>
      <p><strong>{goal.name}</strong> · {number(savings)} از {number(goal.target)} سکه آموزشی</p>
      <progress aria-label={`پیشرفت هدف آموزشی ${goal.name}`} value={savings} max={goal.target} />
    </> : <p>هنوز هدف آموزشی انتخاب نکردی. توی درس پس‌انداز می‌تونی یه هدف بسازی.</p>}
    <Link className="outline" href="/learn?skill=savings">دیدن تمرین پس‌انداز</Link>
  </section>;
}

function BankHelp() {
  return <section id="demo-help" className="bank-paper demo-section">
    <h2><CircleHelp size={22} aria-hidden="true" /> راهنمای بانک من</h2>
    <details><summary>تأیید و پرداخت چه فرقی دارن؟</summary><p>اول درخواست رو می‌فرستی. والد جزئیات رو مرور می‌کنه و می‌تونه تأیید یا رد کنه. بعد از تأیید یک سفارش بازار می‌تونی پرداختش رو جداگانه انجام بدی. انتقال فقط به دست والد انجام می‌شه. تأیید به‌تنهایی چیزی از حساب کم نمی‌کنه.</p></details>
    <details><summary>والد چطور وارد می‌شه؟</summary><p>کد خانواده‌ات رو فقط به بزرگسال مورداعتماد بده. اون در یک نمایه جدا یا پنجره خصوصی به <Link href="/parents">پنل والد</Link> می‌ره و با کد خانواده و کلید ارائه‌دهنده وارد می‌شه.</p></details>
    <details><summary>کدوم خدمات اینجا در دسترس نیستن؟</summary><p>این بانک به کارت یا حساب واقعی، شارژ حساب، انتقال بانکی واقعی، درگاه پرداخت، ارسال کالا یا پشتیبانی آنلاین وصل نیست. شماره کارت، رمز، شماره تلفن یا نشانی واقعی وارد نکن.</p></details>
    <p>اگه چیزی برات نامفهوم یا مشکوکه، از یه بزرگسال مورداعتماد کمک بگیر.</p>
  </section>;
}

export default function DemoDashboard({ mode, navigation }: { mode: Mode; navigation?: ReactNode }) {
  const completed = useAppSelector(state => state.learning.completed);
  const [response, setResponse] = useState<DemoResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const pending = useRef(false);
  const parent = mode === "parents";
  const marketplace = mode === "marketplace";
  const compatible = response?.session?.role === (parent ? "parent" : "child");
  const session = compatible ? response?.session : null;

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/demo", { cache: "no-store", signal: controller.signal }).then(async result => {
      if (!result.ok) throw Error();
      setResponse(await result.json() as DemoResponse);
    }).catch(() => {
      if (!controller.signal.aborted) setError("نتونستیم وضعیت نمایش رو بگیریم. دوباره امتحان کن.");
    });
    return () => controller.abort();
  }, []);

  const exchange: DemoExchange = async (action, success) => {
    if (pending.current) return { error: "busy" };
    pending.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await fetch("/api/demo", action ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(action) } : { cache: "no-store" });
      if (!result.ok) {
        const data = await result.json() as DemoErrorResponse;
        setError(errors[data.error.code] ?? "این کار انجام نشد. وضعیت را به‌روز کنید و دوباره امتحان کنید.");
        return { error: data.error.code };
      }
      const data = await result.json() as DemoResponse;
      setResponse(data);
      if (action?.action !== "quoteCart") setNotice(success ?? "وضعیت نمایشی به‌روز شد.");
      return { data };
    } catch {
      setError("پاسخی نگرفتیم. دوباره همان گزینه را بزنید یا وضعیت را به‌روز کنید.");
      return { error: "network" };
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };
  const send: Send = async (action, success) => "data" in await exchange(action, success);

  return <main className="bank-page" dir="rtl">
    {parent ? <header className="bank-nav"><Link href="/" className="bank-brand"><BrandLogo size={46} /><strong>بانکینو</strong></Link></header> : navigation}
    <section className="bank-content">
      <p className="bank-env demo-env">حساب نمایشی — بدون جابه‌جایی پول واقعی</p>
      <header><h1>{titles[mode]}</h1><p>{parent ? "فقط درخواست‌های این خانواده را در محیط شبیه‌سازی بررسی می‌کنید."
        : marketplace ? "اینجا کالاها و فروشنده‌ها خیالی‌ان. آدرس و اطلاعات پرداخت نمی‌گیریم و چیزی ارسال نمی‌شه."
        : "موجودی این حساب به تومان نمایشی است؛ با سکه بازی فرق داره و به پول واقعی تبدیل نمی‌شه."}</p></header>
      <div role="status">{busy ? "در حال دریافت پاسخ…" : notice || (!response && !error ? "در حال گرفتن وضعیت نمایش…" : "")}</div>
      {error && <p className="bank-feedback" role="alert">{error}</p>}
      {!response ? error && <button type="button" className="outline" onClick={() => void send()} disabled={busy}>تلاش دوباره</button>
        : !response.enabled ? <section className="bank-paper"><h2>این میزبان به حساب نمایشی وصل نیست</h2><p>در نسخه عمومی، برگزارکننده باید ورود جداگانه والد رو روی سرور تنظیم کنه. بانک تمرینی بازی همچنان در دسترسه.</p>{!parent && <Link className="outline" href="/learn">رفتن به مسیر یادگیری</Link>}</section>
        : session ? marketplace ? <Marketplace key={session.familyCode} session={session} busy={busy} exchange={exchange}
          renderStatus={requestId => <Requests session={session} marketplace focusRequestId={requestId} busy={busy} send={send} />} /> : <>
          <div className={parent ? undefined : "bank-grid demo-overview"}>
            <section className="bank-paper">
              <h2>{parent ? "حساب نمایشی خانواده" : "اطلاعات حساب نمایشی من"}</h2>
              <div className="bank-balance"><span>موجودی قابل خرج</span><strong>{money(session.balance)}</strong></div>
              <dl className="demo-account"><div><dt>کد خانواده نمایشی</dt><dd><bdi>{session.familyCode}</bdi></dd></div></dl>
              {!parent && <p>این کد رو فقط به بزرگسال مورداعتمادت بده. اون باید در مرورگر جدا یا پنجره خصوصی، نشانی <bdi>/parents</bdi> رو باز کنه.</p>}
              <div className="bank-actions">
                <button type="button" className="outline" disabled={busy} onClick={() => void send()}>به‌روزرسانی وضعیت</button>
                <button type="button" className="outline" disabled={busy} onClick={() => {
                  if (parent || window.confirm("با خروج، دوباره نمی‌تونی در نقش کودک به این حساب نمایشی برگردی. خارج بشی؟")) void send({ action: "logout" }, "از حساب نمایشی خارج شدید.");
                }}>خروج از حساب نمایشی</button>
              </div>
            </section>
            {!parent && <section className="bank-paper demo-card-panel"><h2>کارت آموزشی من</h2><VirtualCard interactive /><p>این کارت برای یادگیریه و به حساب یا پرداخت واقعی وصل نیست.</p></section>}
          </div>
          {!parent && <>
            <nav className="bank-actions demo-shortcuts" aria-label="دسترسی‌های بانک من">
              <a className="outline" href="#demo-transfer">درخواست انتقال</a><a className="outline" href="#demo-ledger">گردش حساب</a>
              <a className="outline" href="#demo-notifications"><Bell size={18} aria-hidden="true" /> اعلان‌ها</a><a className="outline" href="#demo-savings">پس‌انداز آموزشی</a>
              <Link className="outline" href="/marketplace"><ShoppingBag size={18} aria-hidden="true" /> بازار خیالی</Link><a className="outline" href="#demo-help">راهنما</a>
            </nav>
            <ChildRequest key={`new:${session.familyCode}`} session={session} busy={busy} send={send} />
            <BankNotifications session={session} />
          </>}
          <Requests key={`history:${session.familyCode}:${mode}`} session={session} busy={busy} send={send} />
          <Ledger session={session} />
            <section className="bank-paper">
              <h2>نشان‌های یادگیری</h2>
              {session.skillIds.length ? <ul className="bank-list">{SKILLS.filter(([id]) => session.skillIds.includes(id)).map(([id, title]) => <li key={id}>{title}</li>)}</ul>
                : <p>هنوز نشانی برای این حساب فرستاده نشده است.</p>}
              <p>این نشان‌ها از مرورگر کودک می‌آیند و فقط برای نمایش‌اند؛ مدرک یادگیری یا شرط تراکنش نیستند.</p>
              {!parent && <><p>نشان‌های این مرورگر: {completed.length.toLocaleString("fa-IR")} از {SKILLS.length.toLocaleString("fa-IR")}</p>
                <div className="bank-actions">
                  <button type="button" className="outline" disabled={busy || completed.join() === session.skillIds.join()} onClick={() => void send({ action: "syncSkills", skillIds: completed }, "فهرست نشان‌های نمایشی به‌روز شد.")}>هم‌رسانی نشان‌ها با والد</button>
                  <Link className="outline" href="/learn">رفتن به مسیر یادگیری</Link>
                </div>
              </>}
            </section>
        </> : response.session ? <section className="bank-paper">
          <h2>این مرورگر برای نقش دیگری وارد شده است</h2>
          <p>برای باز کردن این بخش، از نمایه جدا یا پنجره خصوصی مرورگر استفاده کنید. اینجا نمی‌شود نقش را عوض کرد.</p>
          <button type="button" className="outline" onClick={() => void send()} disabled={busy}>به‌روزرسانی وضعیت</button>
        </section> : parent ? <ParentLogin busy={busy} send={send} /> : <section className="bank-paper">
          <h2>{marketplace ? "اول یه حساب نمایشی باز کن" : "حساب نمایشی باز کن"}</h2>
          <p>به اطلاعات بانکی یا شخصی نیاز نیست. برای خرید و انتقال خیالی، یک بزرگسال مورداعتماد درخواست‌هات رو جداگانه بررسی می‌کنه.</p>
          {marketplace ? <Link className="primary" href="/bank">رفتن به بانک من</Link> : <button type="button" className="primary" disabled={busy} onClick={() => void send({ action: "start" }, "حساب نمایشی باز شد.")}>شروع نمایش</button>}
        </section>}
      {mode === "bank" && (!response?.session || session) && <><LearningSavings /><BankHelp /></>}
    </section>
  </main>;
}
