"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, LockKeyhole } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import BrandLogo from "@/components/game/BrandLogo";
import { Checkout } from "@/components/missions/PaymentGateway";
import type { DemoAction, DemoErrorResponse, DemoRequest, DemoResponse, DemoSession } from "@/server/demo/types";
import { money, time, Terms } from "./demoPresentation";

const errors: Record<string, string> = {
  session_required: "اول با حساب کودک نمایشی وارد شو.", wrong_role: "درگاه فقط برای حساب کودک این خرید باز می‌شه.",
  invalid_state: "این سفارش هنوز اجازه پرداخت نداره یا قبلاً پرداخت شده.", not_found: "این سفارش پیدا نشد.",
  expired: "مهلت اجازه خرید تموم شده. به بازار برگرد و یه درخواست تازه بفرست.",
  catalog_changed: "جزئیات کالا تغییر کرده. به بازار برگرد و درخواست تازه بفرست.",
  insufficient_funds: "موجودی نمایشی برای این خرید کافی نیست.",
  invalid_otp: "رمز درست نیست یا زمانش تموم شده. پیام گوشی رو چک کن یا یه رمز تازه بگیر.",
  invalid_card: "شماره، CVV2، ماه و سال کارت بازی رو دوباره بررسی کن.",
  payment_required: "نشست پرداخت دیگه فعال نیست. به بازار برگرد و دوباره وارد درگاه شو.",
  limit_exceeded: "این خرید با محدودیت‌های تعیین‌شده توسط والد امکان‌پذیر نیست.",
  rate_limited: "یه دقیقه صبر کن و دوباره امتحان کن.",
};

async function exchange(action: DemoAction, signal?: AbortSignal): Promise<DemoResponse> {
  const result = await fetch("/api/demo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(action), signal });
  if (!result.ok) {
    const { error } = await result.json() as DemoErrorResponse;
    throw new Error(errors[error.code] ?? "این کار ممکن نیست. وضعیت سفارش رو توی بازار بررسی کن.");
  }
  return result.json() as Promise<DemoResponse>;
}

function products(request: DemoRequest) {
  const terms = request.terms;
  return terms.kind === "purchaseCart" ? terms.items : terms.kind === "purchase" ? [terms] : [];
}

export function PurchaseReceipt({ request, session }: { request: DemoRequest; session: DemoSession }) {
  const receipt = request.receipt;
  const entry = session.ledger.find(row => row.requestId === request.id && row.kind === "purchase");
  if (!receipt || request.paymentStatus !== "paid") return null;
  return <section className="receipt paper-ticket market-paid-receipt" aria-labelledby="payment-success">
    <BrandLogo size={72} /><CheckCircle2 size={54} aria-hidden="true" />
    <p className="bank-env">رسید نمایشی · بدون جابه‌جایی پول واقعی</p>
    <h2 id="payment-success">پرداخت با موفقیت انجام شد!</h2>
    <p>{session.role === "child" ? "آفرین! خریدت رو با اجازه والدین و به‌صورت امن انجام دادی." : "خرید با اجازه شما و پس از پرداخت کودک ثبت شد."}</p>
    <div className="bank-grid">{products(request).map(line => {
      const art = session.catalog.find(item => item.id === line.itemId);
      return <div className="ticket-product" key={line.itemId}>
        {art && <Image src={art.imagePath} alt="" width={100} height={60} unoptimized />}
        <div><b>{line.itemName}</b><small>{line.merchant}</small></div>
      </div>;
    })}</div>
    <Terms terms={request.terms} />
    <dl className="demo-summary">
      <div><dt>زمان پرداخت</dt><dd>{time(receipt.paidAt)}</dd></div>
      <div><dt>شناسه تراکنش</dt><dd><bdi>{entry?.id ?? receipt.id}</bdi></dd></div>
      <div><dt>کد رسید</dt><dd><bdi>{receipt.id}</bdi></dd></div>
      <div><dt>شماره سفارش و پیگیری</dt><dd><bdi>{request.id}</bdi></dd></div>
      <div><dt>کارت آموزشی</dt><dd><bdi dir="ltr">•••• •••• •••• {receipt.cardLast4}</bdi></dd></div>
      <div><dt>مانده بعد از پرداخت</dt><dd>{money(receipt.balance)}</dd></div>
    </dl>
    {session.role === "child" && <div className="bank-actions">
      <Link className="primary" href={`/marketplace?request=${request.id}#order-${request.id}`}>پیگیری سفارش</Link>
      <Link className="outline" href="/marketplace">بازگشت به فروشگاه</Link>
      <Link className="outline" href="/game">بازگشت به بازی</Link>
    </div>}
  </section>;
}

export default function MarketplaceCheckout({ requestId }: { requestId: string }) {
  const router = useRouter();
  const [response, setResponse] = useState<DemoResponse>();
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const intent = useRef<{ key: string; fingerprint: string } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void exchange({ action: "openPayment", requestId }, controller.signal).then(data => {
      if (!controller.signal.aborted) setResponse(data);
    }).catch(cause => {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "ارتباط قطع شد. دوباره امتحان کن.");
    });
    return () => controller.abort();
  }, [requestId, attempt]);

  const session = response?.session;
  const request = session?.role === "child" ? session.requests.find(row => row.id === requestId) : undefined;
  const payment = response?.payment;
  const lines = request ? products(request) : [];
  return <main className="gateway-shell" dir="rtl">
    <header className="gateway-heading"><BrandLogo size={58} /><LockKeyhole aria-hidden="true" /><div>
      <h1>درگاه پرداخت نمایشی — بدون جابه‌جایی پول واقعی</h1>
      <p>فقط از کارت و گوشی بازی استفاده کن. اطلاعات بانکی واقعی وارد نکن.</p>
    </div></header>
    {session && request && payment?.requestId === request.id && lines.length > 0 ? <Checkout key={payment.id} supervised={{
      name: lines.map(line => line.itemName).join("، "),
      merchant: [...new Set(lines.map(line => line.merchant))].join("، "),
      amount: money(request.terms.total), cardholder: session.childAlias,
      issue: async () => {
        const { otp } = await exchange({ action: "issuePaymentOtp", requestId });
        if (!otp) throw new Error("دوباره تلاش کن.");
        return otp;
      },
      pay: async fields => {
        const fingerprint = JSON.stringify(fields);
        if (intent.current?.fingerprint !== fingerprint) intent.current = { fingerprint, key: crypto.randomUUID() };
        const result = await exchange({ action: "payCart", requestId, revision: request.revision, termsDigest: request.termsDigest,
          paymentSessionId: payment.id, fields, idempotencyKey: intent.current.key });
        if (!result.session?.requests.some(row => row.id === requestId && row.paymentStatus === "paid" && row.receipt)) {
          throw new Error("رسید رو نگرفتیم. دوباره تلاش کن یا وضعیت رو توی بازار ببین.");
        }
        router.replace(`/marketplace?receipt=${requestId}`);
      },
      cancel: async () => {
        await exchange({ action: "cancelPayment", requestId });
        router.replace(`/marketplace?cancelled=${requestId}`);
      },
    }} /> : <section className="receipt">
      <p role={error ? "alert" : "status"}>{error || "داریم اجازه پرداخت رو بررسی می‌کنیم…"}</p>
      {error && <button className="outline" type="button" onClick={() => { setError(""); setAttempt(n => n + 1); }}>تلاش دوباره</button>}
      <Link href="/marketplace" className="primary">بازگشت به بازار</Link>
    </section>}
    {request && payment && <Link href={`/marketplace?request=${request.id}`} className="outline">بازگشت به وضعیت سفارش</Link>}
  </main>;
}
