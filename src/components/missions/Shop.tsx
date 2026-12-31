"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ShoppingBasket, Store } from "lucide-react";
import { GOAL_PRICE, PRODUCTS } from "@/data/missions";
import { beginOrder } from "@/store/slices/gameSlice";
import { useAppStore } from "@/store/hooks";
import type { ProductId } from "@/game/payment";

const fa = (value: number) => value.toLocaleString("fa-IR");

export default function Shop({ close }: { close: () => void }) {
  const store = useAppStore();
  const game = store.getState().game;
  const practice = game.completed.includes("shopping");
  const router = useRouter();
  const [product, setProduct] = useState<ProductId>("helmet");
  const [stage, setStage] = useState<"catalog" | "verify" | "basket">("catalog");
  const [feedback, setFeedback] = useState("");
  const item = PRODUCTS.find(p => p.id === product)!;
  const saved = game.goalPurchased ? GOAL_PRICE : Math.min(GOAL_PRICE, game.savings);

  function checkout() {
    const id = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    store.dispatch(beginOrder({ id, product, practice }));
    if (store.getState().game.order?.id !== id) {
      setFeedback("سفارش باز نشد. موجودی یا سفارش قبلی‌ات رو بررسی کن.");
      return;
    }
    router.push("/payment");
  }

  return <section className="mission-content shop">
    <h2><Store size={23} /> فروشگاه شهر</h2>
    {game.order ? <>
      <p>یه سفارش منتظر پرداخت توئه.</p>
      <button className="primary" onClick={() => router.push("/payment")}>ادامه سفارش</button>
    </> : stage === "catalog" ? <>
      <p>{practice ? "می‌تونی پرداخت رو دوباره تمرین کنی. سکه‌ای کم نمی‌شه." : "برای دوچرخه‌ات یه وسیله انتخاب کن."}</p>
      <div className="product-grid">
        {PRODUCTS.map(p => <button key={p.id} className={product === p.id ? "selected" : ""} aria-pressed={product === p.id} onClick={() => setProduct(p.id)}>
          <span>{p.emoji}</span><b>{p.name}</b><small>{fa(p.price)} سکه</small>
        </button>)}
      </div>
      <div className="bike-preview"><span>🚲</span><div><b>دوچرخه رؤیایی · {fa(GOAL_PRICE)} سکه</b>
        <progress value={saved} max={GOAL_PRICE} aria-label="پیشرفت پس‌انداز دوچرخه" />
        <small>{game.goalPurchased ? "توی کوله‌ته!" : `پس‌انداز تو: ${fa(saved)} سکه · دریافت از ایستگاه دوچرخه`}</small>
      </div></div>
      <button className="primary" onClick={() => setStage("verify")}><ShoppingBasket size={19} /> افزودن به سبد</button>
    </> : stage === "verify" ? <>
      <p>برای رفتن به سبد، مسیر امن رو پیدا کن.</p>
      <div className="options">
        <button onClick={() => { setFeedback(""); setStage("basket"); }}>فروشگاه شناخته‌شده بازی؛ آدرس رو با بزرگ‌تر چک می‌کنم</button>
        <button onClick={() => setFeedback("لینک ناشناس می‌تونه خطرناک باشه. از فروشگاهی استفاده کن که می‌شناسی.")}>لینک ناشناس با تخفیف عجیب</button>
      </div>
      <button className="outline" onClick={() => { setFeedback(""); setStage("catalog"); }}>برگشت</button>
    </> : <>
      <h3>سبد خرید</h3>
      <div className="order-line"><span>{item.emoji} {item.name} × ۱</span><b>{fa(item.price)} سکه</b></div>
      <div className="order-line"><b>مبلغ نهایی</b><b>{fa(item.price)} سکه</b></div>
      <button className="primary" onClick={checkout}>تأیید سفارش و رفتن به درگاه <ArrowLeft size={18} /></button>
      <button className="outline" onClick={() => { setFeedback(""); setStage("catalog"); }}>تغییر سبد</button>
    </>}
    {feedback && <p role="alert" className="notice warn">{feedback}</p>}
    <button className="outline" onClick={close}>بازگشت به شهر</button>
  </section>;
}
