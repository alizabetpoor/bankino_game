"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bike, Coins, ShoppingBasket } from "lucide-react";
import { GOAL_PRICE, MISSIONS } from "@/data/missions";
import { orderId } from "@/game/payment";
import { useAppSelector, useAppStore } from "@/store/hooks";
import { beginOrder } from "@/store/slices/gameSlice";

const fa = (n: number) => n.toLocaleString("fa-IR");

export default function BikeStation({ openInventory }: { openInventory: () => void }) {
  const { completed, goalPurchased, savings, order } = useAppSelector(s => s.game);
  const store = useAppStore();
  const router = useRouter();
  const [basket, setBasket] = useState(false);
  const [error, setError] = useState(false);
  const ready = completed.length === MISSIONS.length && savings >= GOAL_PRICE;

  function checkout() {
    const id = orderId();
    store.dispatch(beginOrder({ id, product: "bicycle", practice: false }));
    if (store.getState().game.order?.id !== id) { setError(true); return; }
    router.push("/payment");
  }

  return <section className="mission-content bike-station">
    <h2><Bike size={26} /> {basket ? "سبد خرید" : "ایستگاه دوچرخه"}</h2>
    <div className="bike-hero"><Bike aria-hidden="true" size={120} strokeWidth={1.5} />
      <span className="price-plaque"><Coins size={18} /> {fa(GOAL_PRICE)} سکه</span>
    </div>
    <h3>دوچرخه رؤیایی</h3>
    <progress aria-label="پس‌انداز دوچرخه" value={goalPurchased ? GOAL_PRICE : Math.min(GOAL_PRICE, savings)} max={GOAL_PRICE} />
    {goalPurchased ? <><p className="notice">🏅 دوچرخه مال توئه! برو توی کوله و امتحانش کن.</p>
      <button className="primary" onClick={openInventory}>باز کردن کوله</button></> :
      order ? <button className="primary" onClick={() => router.push("/payment")}>ادامه سفارش</button> :
      basket ? <>
        <div className="paper-ticket"><div className="order-line"><b>مبلغ نهایی از قلک</b><b>{fa(GOAL_PRICE)} سکه</b></div></div>
        <button className="primary" onClick={checkout}>تأیید سفارش دوچرخه</button>
        <button className="outline" onClick={() => { setError(false); setBasket(false); }}>برگشت</button>
      </> : <>
        <p>{fa(savings)} سکه توی قلک داری. {ready ? "پول دوچرخه آماده‌ست!" : "مأموریت‌های شهر رو کامل کن تا بتونی دوچرخه‌ات رو بگیری."}</p>
        <button className="primary" disabled={!ready} onClick={() => setBasket(true)}><ShoppingBasket size={19} /> افزودن دوچرخه به سبد</button>
      </>}
    {error && <p className="notice warn" role="alert">سفارش باز نشد. قلک یا سفارش قبلی‌ات رو بررسی کن.</p>}
  </section>;
}
