"use client";

import Link from "next/link";
import { Bike, NotebookPen, Wind } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import BrandLogo from "@/components/game/BrandLogo";
import { SKILLS } from "@/game/learning";
import { normalizeDigits } from "@/game/payment";
import type { DemoAction, DemoErrorResponse, DemoRequest, DemoResponse, DemoSession, DemoTerms } from "@/server/demo/types";
import { useAppSelector } from "@/store/hooks";

type Mode = "bank" | "marketplace" | "parents";
type Send = (action?: DemoAction, success?: string) => Promise<boolean>;
type ParentAction = "approve" | "decline" | "execute" | "advanceFulfillment";

const titles = { bank: "بانک من", marketplace: "بازار خیالی بانکینو", parents: "پنل والد نمایشی" };
const money = (value: number) => `${value.toLocaleString("fa-IR")} تومان نمایشی`;
const time = (value: number) => new Date(value).toLocaleString("fa-IR", { dateStyle: "short", timeStyle: "short" });
const requestTitle = (terms: DemoTerms) => terms.kind === "purchase" ? terms.itemName : `انتقال به ${terms.recipientName}`;
const productIcons = { school: NotebookPen, play: Wind, sports: Bike };

const statusText = {
  pending: "منتظر تصمیم والد",
  approved: "تأیید شده؛ هنوز از حساب کم نشده",
  declined: "رد شده؛ از حساب کم نشده",
  executed: "انجام شد",
  expired: "مهلت تمام شد؛ از حساب کم نشده",
};
const tracking = [
  ["processing", "در حال آماده‌سازی (شبیه‌سازی)"],
  ["shipped", "ارسال شد (شبیه‌سازی)"],
  ["delivered", "تحویل شد (شبیه‌سازی)"],
] as const;
const parentLabels = { approve: "تأیید همین درخواست", decline: "رد درخواست", execute: "انجام تراکنش نمایشی", advanceFulfillment: "ثبت مرحله بعدی شبیه‌سازی" };
const parentMessages = {
  approve: "درخواست تأیید شد. موجودی هنوز تغییر نکرده است.",
  decline: "درخواست رد شد. موجودی تغییر نکرده است.",
  execute: "تراکنش نمایشی انجام شد. رسید در همین درخواست ثبت شد.",
  advanceFulfillment: "وضعیت شبیه‌سازی به‌روز شد. کالای واقعی ارسال نمی‌شود.",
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
};

function Terms({ terms }: { terms: DemoTerms }) {
  return <dl className="bank-grid">
    {terms.kind === "purchase" ? <>
      <div><dt>کالا</dt><dd>{terms.itemName}</dd></div>
      <div><dt>فروشنده خیالی</dt><dd>{terms.merchant}</dd></div>
    </> : <div><dt>گیرنده خیالی</dt><dd>{terms.recipientName}</dd></div>}
    <div><dt>مبلغ</dt><dd>{money(terms.amount)}</dd></div>
    <div><dt>هزینه</dt><dd>{money(terms.fee)}</dd></div>
    <div><dt>جمع پرداخت</dt><dd><strong>{money(terms.total)}</strong></dd></div>
  </dl>;
}

function Ledger({ session }: { session: DemoSession }) {
  const requests = new Map(session.requests.map(request => [request.id, request.terms]));
  return <section className="bank-paper">
    <h2>گردش حساب نمایشی</h2>
    <ul className="bank-list">{session.ledger.map(entry => {
      const terms = entry.requestId ? requests.get(entry.requestId) : undefined;
      return <li key={entry.id}>
        <span>{terms ? requestTitle(terms) : "موجودی آغاز حساب"}<small>{time(entry.createdAt)}</small></span>
        <span><b>{entry.amount < 0 ? "خروج" : "ورود"} · {money(Math.abs(entry.amount))}</b><small>مانده: {money(entry.balance)}</small></span>
      </li>;
    })}</ul>
  </section>;
}

function Requests({ session, marketplace, busy, send }: { session: DemoSession; marketplace: boolean; busy: boolean; send: Send }) {
  const [decision, setDecision] = useState<{ request: DemoRequest; action: ParentAction; key: string } | null>(null);
  const parent = session.role === "parent";
  const requests = marketplace ? session.requests.filter(({ terms }) => terms.kind === "purchase") : session.requests;
  const receipts = new Map(session.ledger.map(entry => [entry.requestId, entry]));
  return <section className="bank-paper">
    <h2>{marketplace ? "پیگیری سفارش‌های خیالی" : "درخواست‌ها و رسیدها"}</h2>
    {!requests.length ? <p>هنوز درخواستی ثبت نشده است.</p> : <div className="bank-grid">{requests.map(request => {
      const { id, revision, terms, status, fulfillmentStatus, expiresAt, executedAt } = request;
      const receipt = receipts.get(id);
      const awaiting = status === "pending" || status === "approved";
      const stage = tracking.findIndex(([step]) => step === fulfillmentStatus);
      const actions: ParentAction[] = !parent ? [] : status === "pending" ? ["approve", "decline"]
        : status === "approved" ? ["execute"] : stage >= 0 && stage < tracking.length - 1 ? ["advanceFulfillment"] : [];
      const review = decision?.request.id === id && decision.request.revision === revision &&
        decision.request.termsDigest === request.termsDigest && decision.request.status === status &&
        decision.request.fulfillmentStatus === fulfillmentStatus && actions.includes(decision.action) ? decision : null;
      return <article className="bank-ticket" key={id}>
        <h3>{requestTitle(terms)}</h3>
        <p><strong>{statusText[status]}</strong></p>
        <p>ثبت: {time(request.createdAt)}{awaiting ? ` · مهلت: ${time(expiresAt)}` : ""}</p>
        <Terms terms={terms} />
        {receipt && executedAt !== null && <details>
          <summary>رسید تراکنش نمایشی</summary>
          <p>پرداخت ثبت شد: {time(executedAt)}</p>
          <p>برداشت: {money(-receipt.amount)} · مانده پس از پرداخت: {money(receipt.balance)}</p>
          <p>شناسه رسید: <bdi>{receipt.id}</bdi></p>
        </details>}
        {stage >= 0 && <>
          <p><strong>وضعیت سفارش خیالی</strong></p>
          <ol>{tracking.map(([step, label], index) => <li key={step} aria-current={index === stage ? "step" : undefined}>
            {index === stage ? <strong>{label} · مرحله فعلی</strong> : index > stage ? `${label} · هنوز نه` : label}
          </li>)}</ol>
          <p>این فقط نمایش مراحل سفارش است؛ هیچ بسته‌ای ارسال نمی‌شود.</p>
        </>}
        {review ? <div aria-label="مرور تصمیم" className="bank-form">
          <p><strong>{parentLabels[review.action]}</strong>{review.action !== "advanceFulfillment" && ` · نسخه ${revision.toLocaleString("fa-IR")}`}</p>
          <p>{review.action === "execute" ? `اگر موجودی کافی باشد، همین جمع یعنی ${money(terms.total)} از حساب نمایشی کم می‌شود.`
            : review.action === "approve" ? "فقط همین کالا یا گیرنده و همین مبلغ و هزینه تأیید می‌شود. تأیید به‌تنهایی پولی کم نمی‌کند."
            : review.action === "decline" ? "این درخواست دیگر قابل انجام نیست و موجودی تغییر نمی‌کند."
            : `مرحله بعد: ${tracking[stage + 1][1]}. ارسال واقعی انجام نمی‌شود.`}</p>
          <div className="bank-actions">
            <button type="button" className="primary" disabled={busy} onClick={async () => {
              const action: DemoAction = review.action === "advanceFulfillment" ? { action: review.action, requestId: id, idempotencyKey: review.key }
                : { action: review.action, requestId: id, revision, termsDigest: review.request.termsDigest, idempotencyKey: review.key };
              if (await send(action, parentMessages[review.action])) setDecision(null);
            }}>ثبت تصمیم: {parentLabels[review.action]}</button>
            <button type="button" className="outline" disabled={busy} onClick={() => setDecision(null)}>انصراف</button>
          </div>
        </div> : actions.length > 0 && <div className="bank-actions">{actions.map(action => <button key={action} type="button" className="outline" disabled={busy}
          onClick={() => setDecision({ request, action, key: crypto.randomUUID() })}>مرور: {parentLabels[action]}</button>)}</div>}
      </article>;
    })}</div>}
  </section>;
}

function ChildRequest({ session, marketplace, busy, send }: { session: DemoSession; marketplace: boolean; busy: boolean; send: Send }) {
  const [recipientId, setRecipient] = useState("");
  const [amount, setAmount] = useState("");
  const [validation, setValidation] = useState("");
  const [preview, setPreview] = useState<{ terms: DemoTerms; key: string } | null>(null);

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

  return <section className="bank-paper">
    <h2>{marketplace ? "قفسه کالاهای خیالی" : "درخواست انتقال نمایشی"}</h2>
    {preview ? <div className="bank-ticket">
      <h3>قبل از فرستادن، دوباره نگاه کن</h3>
      <Terms terms={preview.terms} />
      <p>این فقط یه درخواست برای والده. تا والد جداگانه تأیید و تراکنش رو انجام نده، از حساب چیزی کم نمی‌شه.</p>
      {preview.terms.total > session.balance && <p>الان موجودی از جمع پرداخت کمتره. تا موجودی کافی نباشه، انجامش ممکن نیست.</p>}
      <div className="bank-actions">
        <button type="button" className="primary" disabled={busy} onClick={async () => {
          const { terms, key: idempotencyKey } = preview;
          const action: DemoAction = terms.kind === "purchase" ? { action: "requestPurchase", itemId: terms.itemId, idempotencyKey }
            : { action: "requestTransfer", recipientId: terms.recipientId, amount: terms.amount, idempotencyKey };
          if (await send(action, "درخواست ثبت شد و منتظر تصمیم والده. موجودی تغییر نکرده.")) {
            setPreview(null);
            setRecipient("");
            setAmount("");
          }
        }}>فرستادن درخواست برای والد</button>
        <button type="button" className="outline" disabled={busy} onClick={() => setPreview(null)}>{marketplace ? "برگشت به قفسه" : "برگشت و ویرایش"}</button>
      </div>
    </div> : marketplace ? <div className="bank-grid">{session.catalog.map(item => {
      const Icon = productIcons[item.category];
      return <article className="bank-ticket" key={item.id}>
        <Icon size={32} aria-hidden="true" /><h3>{item.name}</h3><p>{item.description}</p><p>{item.merchant}</p><strong>{money(item.amount)}</strong>
        <small>از {item.ageFrom.toLocaleString("fa-IR")} سال · {item.available ? "موجود در نمایش" : "ناموجود"} · هزینه ارسال نمایشی: صفر</small>
        <div className="bank-actions"><button type="button" className="outline" disabled={busy || !item.available} onClick={() => setPreview({
          terms: { kind: "purchase", itemId: item.id, itemName: item.name, merchant: item.merchant, merchantId: item.merchantId, amount: item.amount, fee: 0, total: item.amount }, key: crypto.randomUUID(),
        })}>مرور خرید {item.name}</button></div>
      </article>;
    })}</div> : <form className="bank-form" onSubmit={previewTransfer}>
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

  const send: Send = async (action, success) => {
    if (pending.current) return false;
    pending.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await fetch("/api/demo", action ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(action) } : { cache: "no-store" });
      if (!result.ok) {
        const data = await result.json() as DemoErrorResponse;
        setError(errors[data.error.code] ?? "این کار انجام نشد. وضعیت را به‌روز کنید و دوباره امتحان کنید.");
        return false;
      }
      setResponse(await result.json() as DemoResponse);
      setNotice(success ?? "وضعیت نمایشی به‌روز شد.");
      return true;
    } catch {
      setError("پاسخی نگرفتیم. دوباره همان گزینه را بزنید یا وضعیت را به‌روز کنید.");
      return false;
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };

  return <main className="bank-page" dir="rtl">
    {parent ? <header className="bank-nav"><Link href="/" className="bank-brand"><BrandLogo size={46} /><strong>بانکینو</strong></Link></header> : navigation}
    <section className="bank-content">
      <p className="bank-env demo-env">نسخه نمایشی — بدون جابه‌جایی پول واقعی</p>
      <header><h1>{titles[mode]}</h1><p>{parent ? "فقط درخواست‌های این خانواده را در محیط شبیه‌سازی بررسی می‌کنید."
        : marketplace ? "اینجا کالاها و فروشنده‌ها خیالی‌ان. آدرس و اطلاعات پرداخت نمی‌گیریم و چیزی ارسال نمی‌شه."
        : "موجودی این حساب به تومان نمایشی است؛ با سکه بازی فرق داره و به پول واقعی تبدیل نمی‌شه."}</p></header>
      <div role="status">{busy ? "در حال دریافت پاسخ…" : notice || (!response && !error ? "در حال گرفتن وضعیت نمایش…" : "")}</div>
      {error && <p className="bank-feedback" role="alert">{error}</p>}
      {!response ? error && <button type="button" className="outline" onClick={() => void send()} disabled={busy}>تلاش دوباره</button>
        : !response.enabled ? <section className="bank-paper"><h2>نسخه نمایشی فعال نیست</h2><p>بدون نسخه نمایشی هم مسیر یادگیری در دسترسه.</p>{!parent && <Link className="outline" href="/learn">رفتن به مسیر یادگیری</Link>}</section>
        : session ? <>
          <section className="bank-paper">
            <h2>{parent ? "حساب نمایشی خانواده" : "حساب نمایشی من"}</h2>
            <div className="bank-balance"><span>موجودی قابل خرج</span><strong>{money(session.balance)}</strong></div>
            {!marketplace && <>
              <p>کد خانواده: <strong><bdi>{session.familyCode}</bdi></strong></p>
              {!parent && <p>این کد رو فقط به بزرگسال مورداعتمادت بده. اون باید در مرورگر جدا یا پنجره خصوصی، نشانی <bdi>/parents</bdi> رو باز کنه.</p>}
            </>}
            <div className="bank-actions">
              <button type="button" className="outline" disabled={busy} onClick={() => void send()}>به‌روزرسانی وضعیت</button>
              {(parent || !marketplace) && <button type="button" className="outline" disabled={busy} onClick={() => {
                if (parent || window.confirm("با خروج، دوباره نمی‌تونی در نقش کودک به این حساب نمایشی برگردی. خارج بشی؟")) void send({ action: "logout" }, "از حساب نمایشی خارج شدید.");
              }}>خروج از حساب نمایشی</button>}
              {!parent && (marketplace ? <Link className="outline" href="/bank">رفتن به بانک من</Link> : <Link className="outline" href="/marketplace">دیدن بازار خیالی</Link>)}
            </div>
          </section>
          {!parent && <ChildRequest key={`new:${session.familyCode}:${mode}`} session={session} marketplace={marketplace} busy={busy} send={send} />}
          <Requests key={`history:${session.familyCode}:${mode}`} session={session} marketplace={marketplace} busy={busy} send={send} />
          {!marketplace && <>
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
          </>}
        </> : response.session ? <section className="bank-paper">
          <h2>این مرورگر برای نقش دیگری وارد شده است</h2>
          <p>برای باز کردن این بخش، از نمایه جدا یا پنجره خصوصی مرورگر استفاده کنید. اینجا نمی‌شود نقش را عوض کرد.</p>
          <button type="button" className="outline" onClick={() => void send()} disabled={busy}>به‌روزرسانی وضعیت</button>
        </section> : parent ? <ParentLogin busy={busy} send={send} /> : <section className="bank-paper">
          <h2>{marketplace ? "اول یه حساب نمایشی باز کن" : "حساب نمایشی باز کن"}</h2>
          <p>به اطلاعات بانکی یا شخصی نیاز نیست. برای خرید و انتقال خیالی، یک بزرگسال مورداعتماد درخواست‌هات رو جداگانه بررسی می‌کنه.</p>
          {marketplace ? <Link className="primary" href="/bank">رفتن به بانک من</Link> : <button type="button" className="primary" disabled={busy} onClick={() => void send({ action: "start" }, "حساب نمایشی باز شد.")}>شروع نمایش</button>}
        </section>}
    </section>
  </main>;
}
