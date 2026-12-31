import type { DemoTerms } from "@/server/demo/types";

export const number = (value: number) => value.toLocaleString("fa-IR");
export const money = (value: number) => `${number(value)} تومان نمایشی`;
export const time = (value: number) => new Date(value).toLocaleString("fa-IR", { dateStyle: "short", timeStyle: "short" });
export const requestTitle = (terms: DemoTerms) => terms.kind === "purchaseCart" ? `سفارش ${number(terms.items.reduce((count, line) => count + line.quantity, 0))} کالا`
  : terms.kind === "purchase" ? terms.itemName : `انتقال به ${terms.recipientName}`;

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
