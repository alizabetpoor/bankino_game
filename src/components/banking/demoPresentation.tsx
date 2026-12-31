import { Check, Clock3, CreditCard, PackageCheck, ShieldCheck, Truck } from "lucide-react";
import type { DemoCatalogItem, DemoRequest, DemoTerms } from "@/server/demo/types";

export const number = (value: number) => value.toLocaleString("fa-IR");
export const money = (value: number) => `${number(value)} تومان نمایشی`;
export const time = (value: number) => new Date(value).toLocaleString("fa-IR", { dateStyle: "short", timeStyle: "short" });
export const requestTitle = (terms: DemoTerms) => terms.kind === "purchaseCart" ? `سفارش ${number(terms.items.reduce((count, line) => count + line.quantity, 0))} کالا`
  : terms.kind === "purchase" ? terms.itemName : `انتقال به ${terms.recipientName}`;

export const marketCategories: Record<DemoCatalogItem["category"], string> = {
  school: "لوازم مدرسه", play: "اسباب‌بازی آموزشی", sports: "ورزش", books: "کتاب",
  puzzles: "بازی رومیزی و پازل", art: "هنر", technology: "لوازم فناوری",
};

export const requestStatus: Record<DemoRequest["status"], string> = {
  pending: "منتظر تصمیم والد",
  approved: "تأیید شده؛ هنوز پرداخت نشده",
  declined: "رد شده؛ از حساب کم نشده",
  executed: "انجام شد",
  expired: "مهلت تمام شد؛ از حساب کم نشده",
  cancelled: "لغو شده؛ از حساب کم نشده",
};

export const tracking = [
  { id: "processing", label: "آماده‌سازی", icon: PackageCheck },
  { id: "shipped", label: "ارسال نمایشی", icon: Truck },
  { id: "delivered", label: "تحویل نمایشی", icon: Check },
] as const;

const purchaseSteps = [
  { id: "requested", label: "درخواست", icon: Clock3 },
  { id: "approved", label: "تأیید والد", icon: ShieldCheck },
  { id: "paid", label: "پرداخت", icon: CreditCard },
];

export function OrderProgress({ request }: { request: DemoRequest }) {
  const stage = tracking.findIndex(step => step.id === request.fulfillmentStatus);
  const fulfilled = stage >= 0 && request.status === "executed";
  const active = request.status === "pending" || request.status === "approved" || request.status === "executed";
  const paying = request.status === "approved" && request.paymentStatus === "pending";
  const current = fulfilled ? purchaseSteps.length + stage : request.status === "executed" || paying ? 2 : request.status === "approved" ? 1 : active ? 0 : -1;
  return <ol className="demo-order-progress" aria-label="مسیر سفارش خیالی">
    {[...purchaseSteps, ...tracking].map(({ id, label, icon: Icon }, index) => <li key={id} aria-current={index === current ? "step" : undefined} data-done={index < current || undefined}>
      <span className="demo-step-icon"><Icon size={18} aria-hidden="true" /></span>
      <span>{label}{index < current && <span className="sr-only">، انجام شد</span>}</span>
    </li>)}
  </ol>;
}

export function Terms({ terms }: { terms: DemoTerms }) {
  return <div className="demo-terms">
    {terms.kind === "purchaseCart" && <ul className="bank-list demo-order-lines" aria-label="کالاهای سفارش">{terms.items.map(line => <li key={line.itemId}>
      <span><strong>{line.itemName}</strong><small>{line.merchant}</small></span>
      <span>{number(line.quantity)} عدد × {money(line.unitAmount)}<small>جمع: {money(line.lineAmount)}</small></span>
    </li>)}</ul>}
    <dl className="bank-grid">
      {terms.kind === "purchase" && <>
        <div><dt>کالا</dt><dd>{terms.itemName}</dd></div>
        <div><dt>فروشنده خیالی</dt><dd>{terms.merchant}</dd></div>
      </>}
      {terms.kind === "transfer" && <div><dt>گیرنده خیالی</dt><dd>{terms.recipientName}</dd></div>}
      <div><dt>مبلغ</dt><dd>{money(terms.amount)}</dd></div>
      <div><dt>{terms.kind === "transfer" ? "هزینه انتقال" : "هزینه ارسال نمایشی"}</dt><dd>{money(terms.fee)}</dd></div>
      <div><dt>جمع پرداخت</dt><dd><strong>{money(terms.total)}</strong></dd></div>
    </dl>
  </div>;
}
