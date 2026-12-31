import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, ListChecks, Minus, Plus, ShoppingBag, ShoppingBasket } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { DemoAction, DemoCatalogItem, DemoResponse, DemoSession } from "@/server/demo/types";
import { marketCategories, money, number, Terms } from "./demoPresentation";

export type DemoExchange = (action?: DemoAction, success?: string) => Promise<{ data: DemoResponse } | { error: string }>;

type CartLine = Extract<DemoAction, { action: "quoteCart" }>["items"][number];
type CartIntent = Extract<DemoAction, { action: "requestCart" }>;
type Draft = { items: CartLine[]; intent: CartIntent | null };
type View = "shelf" | "detail" | "cart" | "review" | "status";

const maxQuantity = 5;
const maxLines = 8;

function loadDraft(key: string): Draft {
  const empty: Draft = { items: [], intent: null };
  const validLines = (value: unknown): value is CartLine[] => Array.isArray(value) && value.length <= maxLines &&
    value.every(line => line && typeof line.itemId === "string" && /^[\w-]{1,64}$/.test(line.itemId) &&
      Number.isInteger(line.quantity) && line.quantity >= 1 && line.quantity <= maxQuantity) &&
    new Set(value.map(line => line.itemId)).size === value.length;
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "null") as Partial<Draft> | null;
    if (!saved || !validLines(saved.items)) return empty;
    const intent = saved.intent;
    return { items: saved.items, intent: intent?.action === "requestCart" &&
      validLines(intent.items) && intent.items.length > 0 && JSON.stringify(saved.items) === JSON.stringify(intent.items) &&
      /^[\w-]{8,100}$/.test(intent.idempotencyKey) && /^[a-f0-9]{64}$/.test(intent.termsDigest) ? intent : null };
  } catch { return empty; }
}

function ProductArt({ item, eager = false, closeUp = false }: { item: DemoCatalogItem; eager?: boolean; closeUp?: boolean }) {
  return <div className="market-art" data-close-up={closeUp || undefined}>
    <Image src={item.imagePath} width={400} height={240} alt="" loading={eager ? "eager" : "lazy"} unoptimized />
  </div>;
}

export default function Marketplace({ session, busy, exchange, focusRequestId, renderStatus }: {
  session: DemoSession; busy: boolean; exchange: DemoExchange; focusRequestId?: string; renderStatus: (requestId?: string) => ReactNode;
}) {
  const router = useRouter();
  const storageKey = `bankino-market-cart-v1:${session.familyCode}`;
  const [draft, setDraft] = useState(() => loadDraft(storageKey));
  const [localView, setView] = useState<{ focus?: string; name: View }>({ focus: focusRequestId, name: focusRequestId ? "status" : draft.intent ? "review" : "shelf" });
  const view = localView.focus === focusRequestId ? localView.name : focusRequestId ? "status" : draft.intent ? "review" : "shelf";
  const [selected, setSelected] = useState("");
  const [closeUp, setCloseUp] = useState(false);
  const [detailQuantity, setDetailQuantity] = useState(1);
  const [category, setCategory] = useState<DemoCatalogItem["category"] | "all">("all");
  const [quote, setQuote] = useState<DemoResponse["quote"]>();
  const [message, setMessage] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const requestedFocus = useRef(false);
  const submitting = useRef(false);
  const unread = session.notifications.filter(entry => !entry.readAt).length;
  const catalog = new Map(session.catalog.map(item => [item.id, item]));
  const detail = catalog.get(selected);
  const count = draft.items.reduce((total, line) => total + line.quantity, 0);
  const estimated = draft.items.reduce((amount, line) => amount + (catalog.get(line.itemId)?.amount ?? 0) * line.quantity, 0);
  const unavailable = draft.items.some(line => !catalog.get(line.itemId)?.available);
  const products = session.catalog.filter(item => category === "all" || item.category === category);
  const { limits } = session;
  const restricted = draft.items.some(line => {
    const item = catalog.get(line.itemId);
    return item && !limits.allowedCategories.includes(item.category);
  });

  useEffect(() => {
    if (requestedFocus.current) {
      heading.current?.focus();
      requestedFocus.current = false;
    }
  }, [view, selected]);

  function navigate(next: View) {
    if (next !== view) requestedFocus.current = true;
    if (focusRequestId && next !== "status") {
      setView({ name: next });
      router.replace("/marketplace", { scroll: false });
    } else setView({ focus: focusRequestId, name: next });
  }

  function save(next: Draft) {
    try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* The current tab still retains the draft. */ }
    setDraft(next);
  }

  function quantity(itemId: string) {
    return draft.items.find(line => line.itemId === itemId)?.quantity ?? 0;
  }

  function update(itemId: string, amount: number, feedback = "") {
    if (draft.intent || amount > maxQuantity || (draft.items.length >= maxLines && !quantity(itemId))) return;
    setQuote(undefined);
    save({ intent: null, items: amount === 0 ? draft.items.filter(line => line.itemId !== itemId) : quantity(itemId) > 0
      ? draft.items.map(line => line.itemId === itemId ? { itemId, quantity: amount } : line)
      : [...draft.items, { itemId, quantity: amount }] });
    setMessage(feedback);
  }

  async function review() {
    if (draft.intent) { navigate("review"); return; }
    const result = await exchange({ action: "quoteCart", items: draft.items });
    if ("data" in result && result.data.quote) {
      setQuote(result.data.quote);
      navigate("review");
    }
  }

  async function submit() {
    if (submitting.current) return;
    const existing = loadDraft(storageKey).intent;
    const sameDraft = existing && JSON.stringify(existing.items) === JSON.stringify(draft.items);
    const intent = draft.intent ?? (quote ? (sameDraft && existing.termsDigest === quote.termsDigest ? existing
      : { action: "requestCart" as const, items: draft.items, termsDigest: quote.termsDigest, idempotencyKey: crypto.randomUUID() }) : null);
    if (!intent) return;
    submitting.current = true;
    save({ ...draft, intent });
    const result = await exchange(intent, "درخواست سفارش ثبت شد؛ هنوز پولی از حساب کم نشده.");
    submitting.current = false;
    if ("data" in result) {
      save({ items: [], intent: null });
      setQuote(undefined);
      navigate("status");
      if (result.data.requestId) {
        const id = encodeURIComponent(result.data.requestId);
        router.push(`/marketplace?request=${id}#order-${id}`, { scroll: false });
      }
    } else if (["quote_changed", "invalid_input", "catalog_changed", "unknown_item", "request_limit", "idempotency_conflict"].includes(result.error)) {
      save({ ...draft, intent: null });
      setQuote(undefined);
      navigate("cart");
    }
  }

  function addButton(item: DemoCatalogItem) {
    return <button type="button" className="primary" aria-label={`افزودن ${item.name} به سبد`}
      disabled={busy || !item.available || !limits.marketplaceEnabled || !limits.allowedCategories.includes(item.category) || Boolean(draft.intent) || quantity(item.id) >= maxQuantity || (draft.items.length >= maxLines && quantity(item.id) === 0)}
      onClick={() => update(item.id, quantity(item.id) + 1, `${item.name} به سبد اضافه شد.`)}>افزودن به سبد{quantity(item.id) > 0 && ` (${number(quantity(item.id))})`}</button>;
  }

  return <>
    <section className="market-hero" aria-label="حساب خرید نمایشی">
      <div><small>پول، کالا و ارسال همگی خیالی‌اند</small><strong>موجودی قابل خرج: {money(session.balance)}</strong></div>
      <div className="bank-actions"><Link className="outline" href="/bank">بانک من</Link><Link className="outline" href="/profile">پروفایل من</Link></div>
    </section>
    <nav className="bank-actions market-tabs" aria-label="بخش‌های بازار">
      <button type="button" className="outline" disabled={busy} aria-pressed={view === "shelf" || view === "detail"} onClick={() => navigate("shelf")}><ShoppingBag size={18} /> قفسه کالاها</button>
      <button type="button" className="outline" disabled={busy} aria-pressed={view === "cart" || view === "review"} onClick={() => navigate(draft.intent ? "review" : "cart")}><ShoppingBasket size={18} /> سبد خرید ({number(count)})</button>
      <button type="button" className="outline" disabled={busy} aria-pressed={view === "status"} onClick={() => navigate("status")}><ListChecks size={18} /> پیگیری سفارش‌ها</button>
      {unread > 0 && <Link className="outline market-unread" href="/bank#demo-notifications"><Bell size={18} aria-hidden="true" /> {number(unread)} اعلان جدید</Link>}
    </nav>
    <p className="market-live" role="status">{message}</p>
    {draft.intent && view !== "review" && <p className="bank-feedback">برای اینکه درخواست تکراری نشه، اول نتیجه ارسال قبلی رو در سبد بررسی کن.</p>}
    {!limits.marketplaceEnabled && <p className="bank-feedback">والد فعلاً خرید از بازار رو غیرفعال کرده. می‌تونی کالاها و وضعیت سفارش‌های قبلی رو ببینی.</p>}

    {view === "shelf" && <section className="market-section">
      <h2 ref={heading} tabIndex={-1} className="market-heading">قفسه کالاهای خیالی</h2>
      {session.catalog.length > 0 && <label className="market-filter">دسته کالا<select value={category} onChange={event => setCategory(event.target.value as typeof category)}>
        <option value="all">همه دسته‌ها</option>{[...new Set(session.catalog.map(item => item.category))].map(id => <option key={id} value={id}>{marketCategories[id]}</option>)}
      </select></label>}
      {products.length === 0 ? <p>کالایی در این قفسه نیست.</p> : <div className="bank-grid market-grid">{products.map((item, index) => <article className="bank-paper market-product" key={item.id}>
        <ProductArt item={item} eager={index === 0} />
        <small>{marketCategories[item.category]} · از {number(item.ageFrom)} سال · {item.available ? "موجود در نمایش" : "ناموجود"}</small>
        {!limits.allowedCategories.includes(item.category) && <p className="market-restriction">فعلاً خرید از این دسته مجاز نیست.</p>}
        <h3>{item.name}</h3><p>{item.description}</p><strong className="market-price">{money(item.amount)}</strong>
        <div className="bank-actions">
          <button type="button" className="outline" aria-label={`جزئیات ${item.name}`} disabled={busy} onClick={() => { setSelected(item.id); setCloseUp(false); setDetailQuantity(1); navigate("detail"); }}>جزئیات کالا</button>
          {addButton(item)}
        </div>
      </article>)}</div>}
    </section>}

    {view === "detail" && <section className="bank-paper">
      <h2 ref={heading} tabIndex={-1} className="market-heading">{detail?.name ?? "این کالا دیگه در قفسه نیست"}</h2>
      {detail && <div className="market-detail">
        <div className="market-gallery"><ProductArt item={detail} eager closeUp={closeUp} /><div className="bank-actions" aria-label="نمای کالا"><button className="outline" type="button" aria-pressed={!closeUp} onClick={() => setCloseUp(false)}>نمای کامل</button><button className="outline" type="button" aria-pressed={closeUp} onClick={() => setCloseUp(true)}>نمای نزدیک</button></div></div>
        <div className="market-detail-copy">
          <strong className="market-price">{money(detail.amount)}</strong><p>{detail.description}</p>
          <dl className="demo-account">
            <div><dt>فروشنده خیالی</dt><dd>{detail.merchant}</dd></div>
            <div><dt>گروه و سن پیشنهادی</dt><dd>{marketCategories[detail.category]} · از {number(detail.ageFrom)} سال</dd></div>
            <div><dt>وضعیت</dt><dd>{detail.available ? "موجود در نمایش" : "ناموجود"}</dd></div>
          </dl>
          <p>ارسال نمایشی به شهر بانکینو، بدون دریافت آدرس یا اطلاعات کارت. هیچ بسته‌ای فرستاده نمی‌شه.</p>
          {!limits.allowedCategories.includes(detail.category) && <p className="market-restriction">فعلاً خرید از این دسته مجاز نیست.</p>}
          <div className="bank-actions">
            <label className="market-filter">تعداد برای افزودن<select value={detailQuantity} onChange={event => setDetailQuantity(Number(event.target.value))} disabled={busy || quantity(detail.id) >= maxQuantity}>
              {Array.from({ length: Math.max(1, maxQuantity - quantity(detail.id)) }, (_, index) => <option key={index + 1} value={index + 1}>{number(index + 1)}</option>)}
            </select></label>
            <button className="primary" type="button" disabled={busy || !detail.available || !limits.marketplaceEnabled || !limits.allowedCategories.includes(detail.category) || Boolean(draft.intent) || quantity(detail.id) + detailQuantity > maxQuantity || (draft.items.length >= maxLines && !quantity(detail.id))} onClick={() => { update(detail.id, quantity(detail.id) + detailQuantity, `${detail.name} به سبد اضافه شد.`); setDetailQuantity(1); }}>افزودن به سبد</button>
          </div>
        </div>
      </div>}
      <button type="button" className="outline" onClick={() => navigate("shelf")}>برگشت به قفسه</button>
    </section>}

    {view === "cart" && <section className="bank-paper">
      <h2 ref={heading} tabIndex={-1} className="market-heading">سبد خرید</h2>
      {!count ? <><p>سبدت خالیه. از قفسه یه کالای خیالی انتخاب کن.</p><button type="button" className="outline" onClick={() => navigate("shelf")}>دیدن قفسه</button></> : <div className="bank-grid market-checkout">
        <ul className="bank-list" aria-label="کالاهای سبد">{draft.items.map(line => {
          const item = catalog.get(line.itemId);
          const name = item?.name ?? "کالای خارج از قفسه";
          return <li className="market-line" key={line.itemId}>
            <span><strong>{name}</strong><small>{item?.available ? `${money(item.amount)} برای هر عدد` : "ناموجود؛ از سبد بردار"}</small></span>
            <div className="market-quantity">
              <button type="button" className="outline" aria-label={`کم کردن تعداد ${name}`} disabled={busy || line.quantity <= 1} onClick={() => update(line.itemId, line.quantity - 1)}><Minus size={16} /></button>
              <output aria-label={`تعداد ${name}`}>{number(line.quantity)}</output>
              <button type="button" className="outline" aria-label={`زیاد کردن تعداد ${name}`} disabled={busy || line.quantity >= maxQuantity || !item?.available || !limits.marketplaceEnabled || !limits.allowedCategories.includes(item.category)} onClick={() => update(line.itemId, line.quantity + 1)}><Plus size={16} /></button>
              <button type="button" className="market-remove" aria-label={`حذف ${name} از سبد`} disabled={busy} onClick={() => update(line.itemId, 0, `${name} از سبد برداشته شد.`)}>حذف</button>
            </div>
          </li>;
        })}</ul>
        <div className="bank-ticket">
          <h3>خلاصه سبد</h3>
          <dl className="demo-summary"><div><dt>تعداد</dt><dd>{number(count)}</dd></div><div><dt>جمع تقریبی کالاها</dt><dd>{money(estimated)}</dd></div></dl>
          <p>جمع نهایی و هزینه ارسال در گام بعد از سرور میاد. مرور سبد به معنی خرید نیست.</p>
          {unavailable && <p>پیش از ادامه، کالاهای ناموجود رو بردار.</p>}
          {restricted && <p className="market-restriction">کالاهای دسته‌های غیرمجاز رو از سبد بردار.</p>}
          <button type="button" className="primary" disabled={busy || unavailable || restricted || !limits.marketplaceEnabled} onClick={() => void review()}>مرور نهایی سفارش</button>
        </div>
      </div>}
    </section>}

    {view === "review" && (quote || draft.intent) && <section className="bank-paper">
      <h2 ref={heading} tabIndex={-1} className="market-heading">{quote ? "مرور نهایی سفارش خیالی" : "بررسی ارسال قبلی"}</h2>
      {quote ? <div className="bank-ticket"><Terms terms={quote.terms} /></div> : <p>نتیجه ارسال قبلی در این مرورگر ثبت نشده. «بررسی دوباره» همون درخواست رو با همون شناسه پیگیری می‌کنه، نه یه سفارش تازه.</p>}
      <p>با فرستادن درخواست پولی کم نمی‌شه. والد جزئیات همین سفارش رو بررسی می‌کنه. فقط بعد از تأیید والد می‌تونی پرداخت نمایشی رو جداگانه از بخش پیگیری انجام بدی.</p>
      {quote && quote.terms.total > session.balance && <p className="bank-feedback">موجودی فعلی کافی نیست. پرداخت فقط با موجودی کافی انجام می‌شه.</p>}
      <div className="bank-actions">
        <button type="button" className="primary" disabled={busy || (!draft.intent && (!limits.marketplaceEnabled || restricted || unavailable))} onClick={() => void submit()}>{draft.intent ? "بررسی دوباره همان درخواست" : "فرستادن درخواست سفارش برای والد"}</button>
        {!draft.intent && <button type="button" className="outline" disabled={busy} onClick={() => { setQuote(undefined); navigate("cart"); }}>برگشت و ویرایش سبد</button>}
      </div>
    </section>}

    {view === "status" && <section className="market-section">
      <h2 ref={heading} tabIndex={-1} className="market-heading">وضعیت سفارش‌های من</h2>
      <div className="bank-actions"><button type="button" className="outline" disabled={busy} onClick={() => void exchange()}>به‌روزرسانی وضعیت سفارش‌ها</button></div>
      {renderStatus(focusRequestId)}
    </section>}
  </>;
}
