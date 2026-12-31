"use client";

import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, Bell, CircleHelp, Clock3, CreditCard, GraduationCap, PiggyBank, ShieldCheck, ShoppingBag, Wallet } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import BrandLogo from "@/components/game/BrandLogo";
import VirtualCard from "@/components/missions/VirtualCard";
import { SKILLS } from "@/game/learning";
import { normalizeDigits } from "@/game/payment";
import type { DemoAction, DemoErrorResponse, DemoLimits, DemoRequest, DemoResponse, DemoSession, DemoTerms } from "@/server/demo/types";
import { useAppSelector } from "@/store/hooks";
import { marketCategories, money, number, OrderProgress, requestStatus, requestTitle, Terms, time, tracking } from "./demoPresentation";
import Marketplace, { type DemoExchange } from "./Marketplace";
import { PurchaseReceipt } from "./MarketplaceCheckout";

type Mode = "bank" | "marketplace" | "parents";
type Send = (action?: DemoAction, success?: string) => Promise<boolean>;
type RequestAction = "approve" | "reject" | "execute" | "advanceFulfillment" | "cancelRequest";

const titles = { bank: "بانک من", marketplace: "بازار خیالی بانکینو", parents: "پنل والد نمایشی" };
const actionLabels = { approve: "تأیید درخواست", reject: "رد درخواست", execute: "انجام انتقال نمایشی", advanceFulfillment: "ثبت مرحله بعدی سفارش", cancelRequest: "لغو درخواست" };
const actionMessages = {
  approve: "درخواست تأیید شد. موجودی هنوز تغییر نکرده است.",
  reject: "درخواست رد شد. موجودی تغییر نکرده است.",
  execute: "انتقال نمایشی انجام شد. رسید در همین درخواست ثبت شد.",
  advanceFulfillment: "وضعیت شبیه‌سازی به‌روز شد. کالای واقعی ارسال نمی‌شود.",
  cancelRequest: "درخواست لغو شد. چیزی از حساب کم نشد.",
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
  limit_exceeded: "قانون‌های خرج این حساب فعلاً اجازه این کار را نمی‌دهند. سقف مبلغ، دسته‌های مجاز و توقف موقت را بررسی کنید.",
};

function orderHref(session: DemoSession, request: DemoRequest) {
  const id = encodeURIComponent(request.id);
  if (session.role === "parent") return `#order-${id}`;
  if (request.terms.kind === "transfer") return `/bank#order-${id}`;
  return `/marketplace?request=${id}#order-${id}`;
}

function RequestDetailLink({ session, request, children, className }: { session: DemoSession; request: DemoRequest; children: ReactNode; className?: string }) {
  const href = orderHref(session, request);
  return session.role === "parent" || request.terms.kind === "transfer" ? <a className={className} href={href}>{children}</a> : <Link className={className} href={href}>{children}</Link>;
}

function subscribeHash(listener: () => void) {
  window.addEventListener("hashchange", listener);
  return () => window.removeEventListener("hashchange", listener);
}

const currentHash = () => window.location.hash;
const emptyHash = () => "";

function Ledger({ session }: { session: DemoSession }) {
  const [filter, setFilter] = useState<"all" | "in" | "out">("all");
  const requests = new Map(session.requests.map(request => [request.id, request]));
  const entries = session.ledger.filter(entry => filter === "all" || (filter === "in" ? entry.amount > 0 : entry.amount < 0));
  return <section id="demo-ledger" className="bank-paper demo-section">
    <h2>گردش حساب نمایشی</h2>
    <div className="bank-actions demo-ledger-filter" aria-label="نمایش تراکنش‌ها">
      <button type="button" className="outline" aria-pressed={filter === "all"} onClick={() => setFilter("all")}>همه</button>
      <button type="button" className="outline" aria-pressed={filter === "in"} onClick={() => setFilter("in")}>ورودی‌ها</button>
      <button type="button" className="outline" aria-pressed={filter === "out"} onClick={() => setFilter("out")}>خروجی‌ها</button>
    </div>
    {entries.length ? <ul className="bank-list">{entries.map(entry => {
      const request = entry.requestId ? requests.get(entry.requestId) : undefined;
      return <li key={entry.id}>
        <span>{request ? <RequestDetailLink session={session} request={request}>{requestTitle(request.terms)}</RequestDetailLink> : entry.kind === "allowance" ? "پول توجیبی نمایشی" : "موجودی آغاز حساب"}<small>{time(entry.createdAt)}</small>{entry.description && <small>{entry.description}</small>}</span>
        <span><b>{entry.amount < 0 ? <><ArrowUpRight size={15} aria-hidden="true" /> خروج</> : <><ArrowDownLeft size={15} aria-hidden="true" /> ورود</>} · {money(Math.abs(entry.amount))}</b><small>مانده: {money(entry.balance)}</small></span>
      </li>;
    })}</ul> : <p>{filter === "out" ? "هنوز برداشتی ثبت نشده." : filter === "in" ? "هنوز ورودی‌ای ثبت نشده." : "هنوز تراکنشی ثبت نشده."}</p>}
  </section>;
}

function Requests({ session, marketplace = false, focusRequestId, receiptId, busy, send }: { session: DemoSession; marketplace?: boolean; focusRequestId?: string; receiptId?: string; busy: boolean; send: Send }) {
  const [decision, setDecision] = useState<{ request: DemoRequest; action: RequestAction; key: string; reason: string } | null>(null);
  const [statusFilter, setStatusFilter] = useState<DemoRequest["status"] | "all">("all");
  const [kindFilter, setKindFilter] = useState<"all" | "purchase" | "transfer">("all");
  const hash = useSyncExternalStore(subscribeHash, currentHash, emptyHash);
  const selectedId = focusRequestId ?? (hash.startsWith("#order-") ? hash.slice(7) : undefined);
  const focusedCard = useRef<HTMLElement>(null);
  const parent = session.role === "parent";
  const scoped = marketplace ? session.requests.filter(({ terms }) => terms.kind !== "transfer") : session.requests;
  const focused = scoped.find(request => request.id === selectedId);
  const filtered = scoped.filter(({ status, terms }) => (statusFilter === "all" || statusFilter === status) &&
    (kindFilter === "all" || (kindFilter === "transfer" ? terms.kind === "transfer" : terms.kind !== "transfer")));
  const requests = focused ? [focused, ...filtered.filter(request => request.id !== focused.id)] : filtered;
  const receipts = new Map(session.ledger.map(entry => [entry.requestId, entry]));
  const focusedId = focused?.id;

  useEffect(() => { focusedCard.current?.focus(); }, [focusedId]);

  return <section id="demo-requests" className="bank-paper demo-section">
    <h2>{marketplace ? "فهرست سفارش‌های خیالی" : "درخواست‌ها و رسیدها"}</h2>
    {parent && <div className="demo-request-filters bank-form">
      <label>وضعیت<select value={statusFilter} onChange={event => setStatusFilter(event.target.value as typeof statusFilter)}>
        <option value="all">همه وضعیت‌ها</option>{Object.entries(requestStatus).map(([id, label]) => <option value={id} key={id}>{label}</option>)}
      </select></label>
      <label>نوع درخواست<select value={kindFilter} onChange={event => setKindFilter(event.target.value as typeof kindFilter)}>
        <option value="all">همه درخواست‌ها</option><option value="purchase">خرید از بازار</option><option value="transfer">انتقال نمایشی</option>
      </select></label>
    </div>}
    {selectedId && !focused && <p className="bank-feedback">این درخواست در فهرست این حساب پیدا نشد.</p>}
    {!requests.length ? <p>{scoped.length ? "درخواستی با این فیلترها نیست." : "هنوز درخواستی ثبت نشده است."}</p> : <div className="demo-request-grid">{requests.map(request => {
      const { id, revision, terms, status, fulfillmentStatus, expiresAt, executedAt } = request;
      const ledgerEntry = receipts.get(id);
      const purchase = terms.kind !== "transfer";
      const awaiting = status === "pending" || status === "approved";
      const stage = tracking.findIndex(step => step.id === fulfillmentStatus);
      const actions: RequestAction[] = !parent ? awaiting ? ["cancelRequest"] : []
        : status === "pending" ? ["approve", "reject"]
        : status === "approved" && !purchase ? ["execute"]
        : purchase && request.paymentStatus === "paid" && stage >= 0 && stage < tracking.length - 1 ? ["advanceFulfillment"] : [];
      const review = decision?.request.id === id && decision.request.revision === revision &&
        decision.request.termsDigest === request.termsDigest && decision.request.status === status &&
        decision.request.fulfillmentStatus === fulfillmentStatus && actions.includes(decision.action) ? decision : null;
      const payment = request.paymentStatus;
      const unpaidApproval = purchase && status === "approved" && payment !== "paid";
      const paymentStopped = unpaidApproval && (payment === "cancelled" || payment === "failed");
      const statusLabel = paymentStopped ? "پرداخت انجام نشد" : purchase && payment === "paid" ? "پرداخت شد"
        : unpaidApproval && payment === "pending" ? "پرداخت در جریان است" : requestStatus[status];
      return <article id={`order-${id}`} aria-labelledby={`order-title-${id}`} className="bank-ticket demo-request" tabIndex={-1} data-focused={focusedId === id || undefined} ref={focusedId === id ? focusedCard : undefined} key={id}>
        <header className="demo-request-header"><h3 id={`order-title-${id}`}>{requestTitle(terms)}</h3>
          <strong className="demo-status" data-status={paymentStopped ? "cancelled" : status}>{status === "executed" ? <ShieldCheck size={16} aria-hidden="true" /> : <Clock3 size={16} aria-hidden="true" />}{statusLabel}</strong>
        </header>
        <small>شناسه درخواست: <bdi>{id}</bdi></small>
        <p>ثبت: {time(request.createdAt)}{awaiting ? ` · مهلت: ${time(expiresAt)}` : ""}{request.decidedAt ? ` · تصمیم: ${time(request.decidedAt)}` : ""}</p>
        {purchase && <OrderProgress request={request} />}
        <Terms terms={terms} />
        {status === "pending" && !parent && <p className="demo-request-note"><Clock3 size={18} aria-hidden="true" /> لازم نیست این صفحه باز بمونه. تصمیم والد در اعلان‌ها میاد و فعلاً پولی کم نشده.</p>}
        {status === "approved" && !paymentStopped && <p>{purchase ? parent ? "کودک باید پرداخت را جداگانه انجام دهد. تأیید شما پولی از حساب کم نکرده است." : "والد همین سفارش رو تأیید کرده. اگر هنوز می‌خوای بخری، پرداخت رو جداگانه مرور کن." : "تا والد انتقال رو جداگانه انجام نده، چیزی از حساب کم نمی‌شه."}</p>}
        {paymentStopped && <p className="bank-feedback">{payment === "cancelled" ? "پرداخت لغو شد و از حساب پولی کم نشد." : "پرداخت ناموفق بود و از حساب پولی کم نشد."}</p>}
        {request.rejectionReason && <p className="demo-request-note"><strong>دلیل رد:</strong> {request.rejectionReason}</p>}
        {!parent && unpaidApproval && <Link className="primary demo-pay-link" prefetch={false} href={`/marketplace/pay/${encodeURIComponent(id)}`}><CreditCard size={18} aria-hidden="true" /> {paymentStopped ? "تلاش دوباره برای پرداخت" : "رفتن به پرداخت نمایشی"}</Link>}
        {request.paymentStatus === "paid" && request.receipt ? <>
          {receiptId === id ? <PurchaseReceipt request={request} session={session} />
            : !parent ? <Link className="outline" href={`/marketplace?receipt=${encodeURIComponent(id)}`}>دیدن رسید خرید</Link>
            : <details><summary>رسید خرید نمایشی</summary><dl className="demo-summary">
              <div><dt>شناسه رسید</dt><dd><bdi>{request.receipt.id}</bdi></dd></div>
              <div><dt>پرداخت ثبت شد</dt><dd>{time(request.receipt.paidAt)}</dd></div>
              <div><dt>مبلغ پرداختی</dt><dd>{money(request.receipt.amount)}</dd></div>
              <div><dt>مانده پس از پرداخت</dt><dd>{money(request.receipt.balance)}</dd></div>
              <div><dt>چهار رقم پایانی کارت آموزشی</dt><dd><bdi>{request.receipt.cardLast4}</bdi></dd></div>
            </dl></details>}
        </> : ledgerEntry && executedAt !== null && <details>
          <summary>رسید تراکنش نمایشی</summary>
          <p>پرداخت ثبت شد: {time(executedAt)}</p>
          <p>برداشت: {money(-ledgerEntry.amount)} · مانده پس از پرداخت: {money(ledgerEntry.balance)}</p>
          <p>شناسه رسید: <bdi>{ledgerEntry.id}</bdi></p>
        </details>}
        {stage >= 0 && <p>مرحله فعلی: <strong>{tracking[stage].label}</strong>. هیچ بسته‌ای ارسال نمی‌شود.</p>}
        {review ? <form aria-label="مرور تصمیم" className="bank-form demo-decision" onSubmit={async event => {
          event.preventDefault();
          const attempt = { requestId: id, idempotencyKey: review.key };
          const exact = { ...attempt, revision, termsDigest: request.termsDigest };
          const action: DemoAction = review.action === "cancelRequest" ? { action: "cancelRequest", requestId: id }
            : review.action === "advanceFulfillment" ? { action: "advanceFulfillment", ...attempt }
            : review.action === "reject" ? { action: "reject", ...exact, reason: review.reason.replace(/\s+/g, " ").trim() || undefined }
            : { action: review.action, ...exact };
          if (await send(action, actionMessages[review.action])) setDecision(null);
        }}>
          <p><strong>{actionLabels[review.action]}</strong> · {money(terms.total)}</p>
          <p>{review.action === "execute" ? "در صورت کافی بودن موجودی و سقف مجاز، این مبلغ از حساب نمایشی کم می‌شود."
            : review.action === "approve" ? "فقط همین جزئیات، مبلغ و هزینه تأیید می‌شوند. تأیید به‌تنهایی پولی کم نمی‌کند."
            : review.action === "reject" || review.action === "cancelRequest" ? "دیگر نمی‌شود این درخواست را انجام داد و موجودی تغییر نمی‌کند."
            : `مرحله بعد: ${tracking[stage + 1]?.label}. ارسال واقعی انجام نمی‌شود.`}</p>
          {review.action === "reject" && <label>دلیل رد (اختیاری)<textarea rows={2} maxLength={200} value={review.reason} disabled={busy} onChange={event => setDecision({ ...review, reason: event.target.value, key: crypto.randomUUID() })} /></label>}
          <div className="bank-actions">
            <button className="primary" disabled={busy}>{actionLabels[review.action]}</button>
            <button type="button" className="outline" disabled={busy} onClick={() => setDecision(null)}>بازگشت</button>
          </div>
        </form> : actions.length > 0 && <div className="bank-actions">{actions.map(action => <button key={action} type="button" className="outline" disabled={busy}
          onClick={() => setDecision({ request, action, key: crypto.randomUUID(), reason: "" })}>{actionLabels[action]}</button>)}</div>}
      </article>;
    })}</div>}
  </section>;
}

function ChildRequest({ session, busy, send }: { session: DemoSession; busy: boolean; send: Send }) {
  const [recipientId, setRecipient] = useState("");
  const [amount, setAmount] = useState("");
  const [validation, setValidation] = useState("");
  const [preview, setPreview] = useState<{ terms: Extract<DemoTerms, { kind: "transfer" }>; key: string } | null>(null);
  const disabled = busy || !session.limits.transferEnabled;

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
    {!session.limits.transferEnabled && <p className="bank-feedback">والد فعلاً درخواست انتقال را غیرفعال کرده است.</p>}
    <p>سقف هر انتقال با هزینه: {money(session.limits.transferLimit)}</p>
    {preview ? <div className="bank-ticket">
      <h3>قبل از فرستادن، دوباره نگاه کن</h3>
      <Terms terms={preview.terms} />
      <p>این فقط یه درخواست برای والده. تا والد جداگانه تأیید و تراکنش رو انجام نده، از حساب چیزی کم نمی‌شه.</p>
      {preview.terms.total > session.balance && <p>الان موجودی از جمع پرداخت کمتره. تا موجودی کافی نباشه، انجامش ممکن نیست.</p>}
      {preview.terms.total > session.limits.transferLimit && <p className="bank-feedback">جمع این انتقال از سقف فعلی بیشتره. تا وقتی سقف تغییر نکنه، انجامش ممکن نیست.</p>}
      <div className="bank-actions">
        <button type="button" className="primary" disabled={disabled} onClick={async () => {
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
      <label>گیرنده خیالی<select value={recipientId} onChange={event => setRecipient(event.target.value)} required disabled={disabled}>
        <option value="">یه گیرنده انتخاب کن</option>{session.recipients.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
      </select></label>
      <label>مبلغ به تومان نمایشی<input value={amount} onChange={event => setAmount(normalizeDigits(event.target.value))} inputMode="numeric" maxLength={3} required disabled={disabled} aria-describedby="demo-transfer-fee" /></label>
      <p id="demo-transfer-fee">هزینه هر انتقال: {money(session.transferFee)}</p>
      {validation && <p role="alert" className="bank-feedback">{validation}</p>}
      <button className="primary" disabled={disabled}>مرور انتقال</button>
    </form>}
  </section>;
}

function ParentLogin({ busy, send }: { busy: boolean; send: Send }) {
  const [validation, setValidation] = useState("");
  return <section className="bank-paper">
    <h2>ورود والد به محیط نمایشی</h2>
    <p>در یک نمایه جدا یا پنجره خصوصی مرورگر وارد شوید. کد خانواده را از صفحه بانک کودک و کلید نمایشی را از برگزارکننده بگیرید.</p>
    <p>شماره تلفن، رمز بانکی یا اطلاعات شخصی وارد نکنید. این ورود هویت واقعی کسی را تأیید نمی‌کند.</p>
    <form className="bank-form" onChange={() => setValidation("")} onSubmit={(event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      const familyCode = String(data.get("familyCode")).trim().toUpperCase();
      const parentKey = String(data.get("parentKey")).trim();
      if (!/^[0-9A-F]{16}$/.test(familyCode)) {
        setValidation("کد ۱۶ کاراکتری خانواده را از بخش «اطلاعات حساب نمایشی من» در بانک کودک کپی کنید.");
        return;
      }
      if (!/^[\x21-\x7e]{24,256}$/.test(parentKey)) {
        setValidation("فقط خود کلید را از ترمینال یا محتوای فایل کلید کپی کنید.");
        return;
      }
      void send({ action: "parentLogin", familyCode, parentKey }, "وارد پنل والد نمایشی شدید.");
    }}>
      <label>کد خانواده نمایشی<input name="familyCode" dir="ltr" autoComplete="off" autoCapitalize="characters" spellCheck={false} required disabled={busy} /></label>
      <label>کلید نمایشی ارائه‌دهنده<input name="parentKey" type="password" dir="ltr" autoComplete="off" required disabled={busy} /></label>
      {validation && <p className="bank-feedback" role="alert">{validation}</p>}
      <button className="primary" disabled={busy}>ورود به پنل والد نمایشی</button>
    </form>
  </section>;
}

function BankNotifications({ session, busy, send }: { session: DemoSession; busy: boolean; send: Send }) {
  const panel = useRef<HTMLElement>(null);
  const requests = new Map(session.requests.map(request => [request.id, request]));
  const entries = session.notifications;
  const unread = entries.filter(entry => !entry.readAt).length;
  useEffect(() => {
    if (window.location.hash === "#demo-notifications") panel.current?.focus();
  }, []);
  return <section id="demo-notifications" aria-labelledby="demo-notifications-heading" tabIndex={-1} ref={panel} className="bank-paper demo-section">
    <header className="demo-panel-heading"><h2 id="demo-notifications-heading"><Bell size={22} aria-hidden="true" /> اعلان‌های حساب نمایشی</h2>
      <span className="demo-count">{number(unread)} خوانده‌نشده</span></header>
    <p>این اعلان‌ها از وضعیت حساب نمایشی می‌آیند. پیامک یا ایمیل فرستاده نمی‌شود.</p>
    {unread > 0 && <button type="button" className="outline" disabled={busy} onClick={() => void send({ action: "readAllNotifications" }, "همه اعلان‌ها خوانده شدند.")}>خوانده‌شده کردن همه</button>}
    {entries.length ? <ul className="bank-list demo-notification-list">{entries.map(entry => {
      const request = entry.requestId ? requests.get(entry.requestId) : undefined;
      return <li key={entry.id} data-unread={!entry.readAt || undefined}>
        <div>{request && <strong>{requestTitle(request.terms)}</strong>}<p>{entry.message}</p><small>{time(entry.createdAt)}{entry.readAt ? " · خوانده شده" : " · جدید"}</small></div>
        <div className="bank-actions">
          {request && <RequestDetailLink className="outline" session={session} request={request}>جزئیات درخواست</RequestDetailLink>}
          {!entry.readAt && <button type="button" className="outline" disabled={busy} onClick={() => void send({ action: "readNotification", notificationId: entry.id }, "اعلان خوانده شد.")}>علامت خوانده‌شده</button>}
        </div>
      </li>;
    })}</ul> : <p>هنوز اعلانی ثبت نشده است.</p>}
  </section>;
}

function ParentOverview({ session }: { session: DemoSession }) {
  const pendingCount = session.requests.filter(request => request.status === "pending").length;
  const { summary, limits } = session;
  const capCards = [
    { label: "سقف روزانه", spent: summary.spentToday, limit: limits.dailyLimit },
    { label: "سقف ماهانه", spent: summary.spentThisMonth, limit: limits.monthlyLimit },
  ];
  return <section id="demo-overview" className="bank-paper demo-section demo-parent-overview">
    <header className="demo-panel-heading"><h2><Wallet size={24} aria-hidden="true" /> نمای کلی حساب {session.childAlias}</h2><a className="outline" href="#demo-requests">{number(pendingCount)} درخواست در انتظار</a></header>
    <dl className="demo-metrics">
      <div><dt>موجودی قابل خرج</dt><dd>{money(session.balance)}</dd></div>
      <div><dt>خرج ثبت‌شده</dt><dd>{money(summary.totalSpent)}</dd></div>
      <div><dt>پول توجیبی ثبت‌شده</dt><dd>{money(summary.totalAllowance)}</dd></div>
      <div><dt>خرید / انتقال انجام‌شده</dt><dd>{number(summary.purchaseCount)} / {number(summary.transferCount)}</dd></div>
    </dl>
    <div className="bank-grid demo-caps">{capCards.map(({ label, spent, limit }) => <div key={label}>
      <strong>{label}</strong><p>{money(spent)} از {money(limit)} · مانده مجاز: {money(Math.max(0, limit - spent))}</p>
      {limit > 0 && <progress aria-label={`${label}: ${money(spent)} مصرف شده`} value={Math.min(spent, limit)} max={limit} />}
    </div>)}</div>
  </section>;
}

function ParentAllowance({ childAlias, busy, send }: { childAlias: string; busy: boolean; send: Send }) {
  const [allowance, setAllowance] = useState<{ amount: number; description?: string; idempotencyKey: string } | null>(null);
  return <section id="demo-allowance" className="bank-paper demo-section">
    <h2><PiggyBank size={22} aria-hidden="true" /> پول توجیبی نمایشی</h2>
    <p>این مبلغ فقط به موجودی نمایشی اضافه می‌شود و به حساب واقعی وصل نیست.</p>
    {allowance ? <form className="bank-form demo-decision" onSubmit={async event => {
      event.preventDefault();
      if (await send({ action: "giveAllowance", ...allowance }, "پول توجیبی به حساب نمایشی اضافه شد.")) setAllowance(null);
    }}>
      <p>افزودن <strong>{money(allowance.amount)}</strong> به حساب نمایشی {childAlias}{allowance.description && ` · ${allowance.description}`}</p>
      <div className="bank-actions"><button className="primary" disabled={busy}>ثبت پول توجیبی</button><button className="outline" type="button" disabled={busy} onClick={() => setAllowance(null)}>بازگشت</button></div>
    </form> : <form className="bank-form" onSubmit={event => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      setAllowance({ amount: Number(data.get("amount")), description: String(data.get("description")).trim() || undefined, idempotencyKey: crypto.randomUUID() });
    }}>
      <label>مبلغ به تومان نمایشی<input name="amount" type="number" min={1} max={10000} required disabled={busy} /></label>
      <label>توضیح کوتاه (اختیاری)<input name="description" maxLength={100} disabled={busy} /></label>
      <button className="outline" disabled={busy}>مرور افزایش موجودی</button>
    </form>}
  </section>;
}

const limitFields = { dailyLimit: "سقف روزانه", monthlyLimit: "سقف ماهانه", purchaseLimit: "سقف هر خرید", transferLimit: "سقف هر انتقال" } as const;
const limitKeys = Object.keys(limitFields) as (keyof typeof limitFields)[];
const categories = Object.keys(marketCategories) as DemoLimits["allowedCategories"];

function ParentLimits({ limits, busy, send }: { limits: DemoLimits; busy: boolean; send: Send }) {
  const [validation, setValidation] = useState("");
  return <section id="demo-limits" className="bank-paper demo-section">
    <h2><ShieldCheck size={22} aria-hidden="true" /> سقف‌ها و دسترسی‌ها</h2>
    <p>سقف‌ها به تومان نمایشی‌اند و مبلغ و هزینه را با هم حساب می‌کنند. روز و ماه حساب بر مبنای زمان UTC است.</p>
    <form className="bank-form" onSubmit={event => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      const pause = data.get("pause");
      const outgoingBlockedUntil = pause === "keep" ? limits.outgoingBlockedUntil : pause === "clear" ? null : Date.now() + Number(pause) * 60 * 60 * 1000;
      const included = data.getAll("category");
      const allowedCategories = categories.filter(category => included.includes(category));
      const marketplaceEnabled = data.has("marketplaceEnabled");
      if (marketplaceEnabled && !allowedCategories.length) {
        setValidation("برای بازار فعال، دست‌کم یک دسته کالا انتخاب کنید.");
        return;
      }
      setValidation("");
      void send({ action: "updateLimits", dailyLimit: Number(data.get("dailyLimit")), monthlyLimit: Number(data.get("monthlyLimit")),
        purchaseLimit: Number(data.get("purchaseLimit")), transferLimit: Number(data.get("transferLimit")),
        marketplaceEnabled, transferEnabled: data.has("transferEnabled"), allowedCategories, outgoingBlockedUntil }, "سقف‌ها و دسترسی‌های نمایشی ذخیره شدند.");
    }}>
      <div className="demo-limit-fields">{limitKeys.map(key => <label key={key}>{limitFields[key]}<input name={key} type="number" defaultValue={limits[key]} min={0} max={100000} required disabled={busy} /></label>)}</div>
      <label className="demo-checkbox"><input name="marketplaceEnabled" type="checkbox" defaultChecked={limits.marketplaceEnabled} disabled={busy} /> بازار خیالی فعال باشد</label>
      <label className="demo-checkbox"><input name="transferEnabled" type="checkbox" defaultChecked={limits.transferEnabled} disabled={busy} /> انتقال نمایشی فعال باشد</label>
      <fieldset className="demo-category-options"><legend>دسته‌های مجاز برای خرید</legend>{categories.map(category => <label className="demo-checkbox" key={category}>
        <input name="category" value={category} type="checkbox" defaultChecked={limits.allowedCategories.includes(category)} disabled={busy} /> {marketCategories[category]}
      </label>)}</fieldset>
      <label>توقف موقت برداشت<select name="pause" disabled={busy}>
        <option value="keep">تغییر نکند</option><option value="1">توقف به مدت یک ساعت</option><option value="24">توقف به مدت یک روز</option><option value="clear">رفع توقف</option>
      </select></label>
      {limits.outgoingBlockedUntil && <p>زمان پایان توقف ثبت‌شده: {time(limits.outgoingBlockedUntil)}</p>}
      {validation && <p role="alert" className="bank-feedback">{validation}</p>}
      <button className="primary" disabled={busy}>ذخیره سقف‌ها و دسترسی‌ها</button>
    </form>
  </section>;
}

function AccountSettings({ session, busy, send }: { session: DemoSession; busy: boolean; send: Send }) {
  const [alias, setAlias] = useState(session.childAlias);
  return <section id="demo-settings" className="bank-paper demo-section">
    <h2>تنظیمات حساب نمایشی</h2>
    <form className="bank-form" onSubmit={event => {
      event.preventDefault();
      void send({ action: "updateChildAlias", alias: alias.trim() }, "نام نمایشی ذخیره شد.");
    }}>
      <label>نام مستعار کودک<input value={alias} onChange={event => setAlias(event.target.value)} maxLength={32} autoComplete="off" required disabled={busy} aria-describedby="demo-alias-hint" /></label>
      <p id="demo-alias-hint">به جای نام واقعی، از یک نام خیالی با حرف و عدد استفاده کنید.</p>
      <button className="outline" disabled={busy || !alias.trim() || alias.trim() === session.childAlias}>ذخیره نام نمایشی</button>
    </form>
  </section>;
}

const auditLabels: Record<DemoSession["audit"][number]["action"], string> = {
  started: "حساب نمایشی باز شد", parent_linked: "والد به حساب نمایشی پیوست", requested: "درخواست ثبت شد",
  approved: "درخواست تأیید شد", declined: "درخواست رد شد", executed: "تراکنش انجام شد", expired: "مهلت درخواست تمام شد",
  shipped: "ارسال خیالی ثبت شد", delivered: "تحویل خیالی ثبت شد", skills_synced: "نشان‌های یادگیری هم‌رسانی شدند",
  cancelled: "درخواست یا پرداخت لغو شد", allowance: "پول توجیبی ثبت شد", limits_updated: "سقف‌ها به‌روز شدند", alias_updated: "نام نمایشی به‌روز شد",
};

function ParentActivity({ session }: { session: DemoSession }) {
  const requests = new Map(session.requests.map(request => [request.id, request]));
  const actor = { child: "کودک", parent: "والد", system: "سامانه" };
  return <section id="demo-activity" className="bank-paper demo-section">
    <h2>فعالیت اخیر حساب نمایشی</h2>
    {!session.audit.length ? <p>هنوز فعالیتی ثبت نشده است.</p> : <ul className="bank-list">{session.audit.slice(0, 12).map(entry => {
      const request = entry.requestId ? requests.get(entry.requestId) : undefined;
      return <li key={entry.id}><span><strong>{auditLabels[entry.action]}</strong><small>{actor[entry.actor]} · {time(entry.createdAt)}</small></span>
        {request && <RequestDetailLink session={session} request={request}>{requestTitle(request.terms)}</RequestDetailLink>}</li>;
    })}</ul>}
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
    <details><summary>کدوم خدمات اینجا در دسترس نیستن؟</summary><p>درگاه و انتقال اینجا فقط نمایشی هستن. کارت و حساب واقعی، انتقال پول واقعی، ارسال کالا یا پشتیبانی آنلاین نداریم. شماره کارت، رمز، شماره تلفن یا نشانی واقعی وارد نکن.</p></details>
    <nav className="bank-actions demo-shortcuts" aria-label="تمرین‌های مرتبط در مدرسه بانکداری">
      <Link className="outline" href="/learn?skill=card">تمرین کارت</Link><Link className="outline" href="/learn?skill=balance">تمرین موجودی</Link>
      <Link className="outline" href="/learn?skill=transfer">تمرین انتقال</Link><Link className="outline" href="/learn?skill=online">تمرین پرداخت آنلاین</Link><Link className="outline" href="/learn?skill=savings">تمرین پس‌انداز</Link>
    </nav>
    <p>اگه چیزی برات نامفهوم یا مشکوکه، از یه بزرگسال مورداعتماد کمک بگیر.</p>
  </section>;
}

function useDemoDashboard(role: DemoSession["role"]) {
  const [response, setResponse] = useState<DemoResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const pending = useRef(false);
  const polling = useRef<AbortController | null>(null);
  const compatible = response?.session?.role === role;
  const session = compatible ? response?.session : null;
  const activeRole = session?.role;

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

  useEffect(() => {
    if (!activeRole) return;
    async function refresh() {
      if (document.hidden || pending.current || polling.current) return;
      const controller = new AbortController();
      polling.current = controller;
      try {
        const result = await fetch("/api/demo", { cache: "no-store", signal: controller.signal });
        if (result.ok) {
          const data = await result.json() as DemoResponse;
          if (!controller.signal.aborted) setResponse(data);
        }
      } catch { /* Manual refresh remains available after a failed background request. */ }
      finally { if (polling.current === controller) polling.current = null; }
    }
    const timer = window.setInterval(() => void refresh(), 8000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
      polling.current?.abort();
      polling.current = null;
    };
  }, [activeRole]);

  const exchange: DemoExchange = async (action, success) => {
    if (pending.current) return { error: "busy" };
    pending.current = true;
    polling.current?.abort();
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
  return { response, session, busy, error, notice, exchange, send };
}

export function ChildAccountStatus({ view }: { view: "messages" | "profile" }) {
  const { response, session, busy, error, notice, send } = useDemoDashboard("child");
  return <>
    {!response && !error && <p role="status">در حال گرفتن وضعیت حساب نمایشی…</p>}
    {error && <p className="bank-feedback" role="alert">{error}</p>}
    {notice && <p role="status">{notice}</p>}
    {session && view === "messages" ? <BankNotifications session={session} busy={busy} send={send} /> : <section className="bank-paper">
      <h2>حساب و خریدهای نمایشی</h2>
      {session ? <>
        <dl className="demo-summary"><div><dt>نام نمایشی روی کارت</dt><dd>{session.childAlias}</dd></div>
          <div><dt>موجودی نمایشی</dt><dd>{money(session.balance)}</dd></div>
          <div><dt>درخواست در انتظار والد</dt><dd>{number(session.requests.filter(request => request.status === "pending").length)}</dd></div>
          <div><dt>اعلان خوانده‌نشده</dt><dd>{number(session.notifications.filter(entry => !entry.readAt).length)}</dd></div>
        </dl>
      </> : <p>{response?.session ? "این مرورگر برای نقش والد وارد شده است. حساب کودک در نمایه جدا باز می‌شود."
        : response?.enabled === false ? "حساب نمایشی روی این میزبان فعال نیست."
        : response ? "برای دیدن وضعیت سفارش و پیام‌های نمایشی، اول در بانک من حساب باز کن." : "موجودی نمایشی از سکه‌های تمرین جداست."}</p>}
      <div className="bank-actions"><Link className="outline" href="/bank">بانک من</Link><Link className="outline" href="/marketplace">بازار خیالی</Link>
        {session && <Link className="outline" href="/messages#demo-notifications">پیام‌های حساب</Link>}
        {!response && error && <button className="outline" disabled={busy} onClick={() => void send()}>تلاش دوباره</button>}
      </div>
    </section>}
  </>;
}

export default function DemoDashboard({ mode, navigation, receiptId, returnRequestId, focusRequestId }: { mode: Mode; navigation?: ReactNode; receiptId?: string; returnRequestId?: string; focusRequestId?: string }) {
  const completed = useAppSelector(state => state.learning.completed);
  const parent = mode === "parents";
  const marketplace = mode === "marketplace";
  const { response, session, busy, error, notice, exchange, send } = useDemoDashboard(parent ? "parent" : "child");
  const receiptRequest = session?.requests.find(request => request.id === receiptId && request.terms.kind !== "transfer" && request.status === "executed" && request.paymentStatus === "paid" && request.receipt);
  const returnedRequest = session?.requests.find(request => request.id === returnRequestId && request.terms.kind !== "transfer");
  const cancelledPayment = returnedRequest?.status === "approved" && returnedRequest.paymentStatus === "cancelled";
  const unread = session?.notifications.filter(entry => !entry.readAt).length ?? 0;
  const synced = SKILLS.filter(([id]) => session?.skillIds.includes(id));
  const nextSkill = SKILLS.find(([id]) => !session?.skillIds.includes(id));

  return <main className="bank-page" dir="rtl">
    {parent ? <header className="bank-nav"><Link href="/" className="bank-brand"><BrandLogo size={46} /><strong>بانکینو</strong></Link></header> : navigation}
    <section className="bank-content">
      <p className="bank-env demo-env">حساب نمایشی — بدون جابه‌جایی پول واقعی</p>
      <header><h1>{titles[mode]}</h1><p>{parent ? "فقط درخواست‌های این خانواده را در محیط شبیه‌سازی بررسی می‌کنید."
        : marketplace ? "اینجا کالاها و فروشنده‌ها خیالی‌ان. آدرس و اطلاعات پرداخت نمی‌گیریم و چیزی ارسال نمی‌شه."
        : "موجودی این حساب به تومان نمایشی است؛ با سکه بازی فرق داره و به پول واقعی تبدیل نمی‌شه."}</p></header>
      <div className="market-live" role="status">{busy ? "در حال دریافت پاسخ…" : notice || (!response && !error ? "در حال گرفتن وضعیت نمایش…" : "")}</div>
      {error && <p className="bank-feedback" role="alert">{error}</p>}
      {!response ? error && <button type="button" className="outline" onClick={() => void send()} disabled={busy}>تلاش دوباره</button>
        : !response.enabled ? <section className="bank-paper"><h2>این میزبان به حساب نمایشی وصل نیست</h2><p>در نسخه عمومی، برگزارکننده باید ورود جداگانه والد رو روی سرور تنظیم کنه. بانک تمرینی بازی همچنان در دسترسه.</p>{!parent && <Link className="outline" href="/learn">رفتن به مسیر یادگیری</Link>}</section>
        : session ? marketplace ? <Marketplace key={session.familyCode} session={session} busy={busy} exchange={exchange}
          focusRequestId={receiptRequest?.id ?? returnedRequest?.id ?? focusRequestId}
          renderStatus={requestId => <>
            {cancelledPayment && <p className="bank-feedback">از پرداخت برگشتی. این سفارش هنوز پرداخت نشده و پولی کم نشده.</p>}
            <Requests session={session} marketplace focusRequestId={requestId} receiptId={receiptRequest?.id} busy={busy} send={send} />
            <BankNotifications session={session} busy={busy} send={send} />
          </>} /> : <>
          {parent && <>
            <nav className="bank-actions demo-shortcuts" aria-label="بخش‌های پنل والد">
              <a className="outline" href="#demo-overview">نمای کلی</a><a className="outline" href="#demo-requests">درخواست‌ها</a>
              <a className="outline" href="#demo-notifications">اعلان‌ها ({number(unread)})</a><a className="outline" href="#demo-limits">سقف‌ها</a>
              <a className="outline" href="#demo-allowance">پول توجیبی</a><a className="outline" href="#demo-activity">فعالیت</a>
              <a className="outline" href="#demo-education">یادگیری</a><a className="outline" href="#demo-settings">تنظیمات</a>
            </nav>
            <ParentOverview session={session} />
          </>}
          <div className={parent ? undefined : "bank-grid demo-overview"}>
            <section className="bank-paper">
              <h2>{parent ? "حساب نمایشی خانواده" : "اطلاعات حساب نمایشی من"}</h2>
              {!parent && <div className="bank-balance"><span>موجودی قابل خرج</span><strong>{money(session.balance)}</strong></div>}
              <dl className="demo-account"><div><dt>نام نمایشی حساب</dt><dd>{session.childAlias}</dd></div><div><dt>کد خانواده نمایشی</dt><dd><bdi>{session.familyCode}</bdi></dd></div></dl>
              {!parent && <p>این کد رو فقط به بزرگسال مورداعتمادت بده. اون باید در مرورگر جدا یا پنجره خصوصی، نشانی <bdi>/parents</bdi> رو باز کنه.</p>}
              <div className="bank-actions">
                <button type="button" className="outline" disabled={busy} onClick={() => void send()}>به‌روزرسانی وضعیت</button>
                <button type="button" className="outline" disabled={busy} onClick={() => {
                  if (parent || window.confirm("با خروج، دوباره نمی‌تونی در نقش کودک به این حساب نمایشی برگردی. خارج بشی؟")) void send({ action: "logout" }, "از حساب نمایشی خارج شدید.");
                }}>خروج از حساب نمایشی</button>
              </div>
            </section>
            {!parent && <section className="bank-paper demo-card-panel"><h2>کارت آموزشی من</h2><VirtualCard interactive cardholder={session.childAlias} /><p>این کارت برای یادگیریه و به حساب یا پرداخت واقعی وصل نیست.</p></section>}
          </div>
          {!parent && <>
            <nav className="bank-actions demo-shortcuts" aria-label="دسترسی‌های بانک من">
              <a className="outline" href="#demo-transfer">درخواست انتقال</a><a className="outline" href="#demo-ledger">گردش حساب</a>
              <a className="outline" href="#demo-notifications"><Bell size={18} aria-hidden="true" /> اعلان‌ها ({number(unread)})</a><a className="outline" href="#demo-savings">پس‌انداز آموزشی</a>
              <Link className="outline" href="/marketplace"><ShoppingBag size={18} aria-hidden="true" /> بازار خیالی</Link><Link className="outline" href="/profile">پروفایل من</Link><a className="outline" href="#demo-help">راهنما</a>
            </nav>
            <ChildRequest key={`new:${session.familyCode}`} session={session} busy={busy} send={send} />
          </>}
          <Requests key={`history:${session.familyCode}:${mode}`} session={session} busy={busy} send={send} />
          <BankNotifications session={session} busy={busy} send={send} />
          {parent && <div className="bank-grid demo-overview">
            <ParentLimits key={JSON.stringify(session.limits)} limits={session.limits} busy={busy} send={send} />
            <ParentAllowance key={session.familyCode} childAlias={session.childAlias} busy={busy} send={send} />
          </div>}
          <Ledger session={session} />
          {parent && <ParentActivity session={session} />}
            <section id="demo-education" className="bank-paper demo-section demo-savings">
              <h2><GraduationCap size={22} aria-hidden="true" /> مسیر یادگیری و نشان‌ها</h2>
              <p>{number(synced.length)} از {number(SKILLS.length)} فصل هم‌رسانی شده · {nextSkill ? `نخستین فصل هم‌رسانی‌نشده: ${nextSkill[1]}` : "همه فصل‌ها کامل‌اند"}</p>
              <progress aria-label="پیشرفت هم‌رسانی‌شده یادگیری" value={synced.length} max={SKILLS.length} />
              {synced.length ? <ul className="bank-list">{synced.map(([id, title]) => <li key={id}>{title}</li>)}</ul>
                : <p>هنوز نشانی برای این حساب فرستاده نشده است.</p>}
              <p>این نشان‌ها از مرورگر کودک می‌آیند و فقط برای نمایش‌اند؛ مدرک یادگیری یا شرط تراکنش نیستند.</p>
              {!parent && <><p>نشان‌های این مرورگر: {completed.length.toLocaleString("fa-IR")} از {SKILLS.length.toLocaleString("fa-IR")}</p>
                <div className="bank-actions">
                  <button type="button" className="outline" disabled={busy || (completed.length === session.skillIds.length && completed.every(id => session.skillIds.includes(id)))} onClick={() => void send({ action: "syncSkills", skillIds: completed }, "فهرست نشان‌های نمایشی به‌روز شد.")}>هم‌رسانی نشان‌ها با والد</button>
                  <Link className="outline" href="/learn">رفتن به مسیر یادگیری</Link>
                </div>
              </>}
            </section>
          {parent && <AccountSettings key={`${session.familyCode}:${session.childAlias}`} session={session} busy={busy} send={send} />}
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
