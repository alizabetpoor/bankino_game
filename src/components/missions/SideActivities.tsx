"use client";

import { useState } from "react";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { craftKite, deliverPackage, DELIVERY_REWARD, takeDelivery } from "@/store/slices/gameSlice";
import { KiteWorkbench } from "./KiteWorkbench";

const fa = (n: number) => n.toLocaleString("fa-IR");

export function School({ close }: { close: () => void }) {
  const { delivery } = useAppSelector(s => s.game);
  const dispatch = useAppDispatch();
  const [answer, setAnswer] = useState<"notebook" | "ice" | null>(null);
  return <section className="mission-content school-scene">
    <h2>مدرسه مالی</h2>
    {delivery === "carrying" && <div className="notice">
      <span>📦 این بسته برای کلاس ماست!</span><button className="primary" onClick={() => dispatch(deliverPackage())}>تحویل بسته</button>
    </div>}
    {delivery === "delivered" && <p className="notice">📦 بسته به مدرسه رسید.</p>}
    <div className="chalkboard">
      <h3>نیاز یا خواسته؟</h3><p>برای نوشتن تکلیف مدرسه، کدوم رو لازم داری؟</p>
      <div className="picture-options">
        <button className="primary" onClick={() => setAnswer("notebook")}><span aria-hidden="true">📒</span>دفتر</button>
        <button className="primary" onClick={() => setAnswer("ice")}><span aria-hidden="true">🍦</span>بستنی</button>
      </div>
    </div>
    {answer && <p role="status" className={answer === "notebook" ? "notice" : "notice warn"}>{answer === "notebook" ? "آره! دفتر برای نوشتن تکلیف لازمه." : "بستنی خوشمزه‌ست، ولی برای نوشتن تکلیف چی لازم داری؟"}</p>}
    <button className="outline" onClick={close}>بازگشت به شهر</button>
  </section>;
}

export function Workshop({ travel, visitPark }: { travel: () => void; visitPark?: () => void }) {
  const { delivery, inventory, card } = useAppSelector(s => s.game);
  const dispatch = useAppDispatch();
  const [lesson, setLesson] = useState<"build" | "gallery" | "legacy" | "grow">("build");
  const [choice, setChoice] = useState<boolean | null>(null);
  return <section className="mission-content workshop-scene">
    <h2>کارگاه بادبادک</h2>
    <nav className="picture-options" aria-label="فعالیت‌های کارگاه">
      <button className={lesson === "build" ? "primary" : "outline"} aria-pressed={lesson === "build"} onClick={() => setLesson("build")}>ساخت بادبادک</button>
      <button className={lesson === "gallery" ? "primary" : "outline"} aria-pressed={lesson === "gallery"} onClick={() => setLesson("gallery")}>بادبادک‌های من</button>
      <button className={lesson === "legacy" ? "primary" : "outline"} aria-pressed={lesson === "legacy"} onClick={() => setLesson("legacy")}>بادبادک رایگان</button>
      <button className={lesson === "grow" ? "primary" : "outline"} aria-pressed={lesson === "grow"} onClick={() => { setLesson("grow"); setChoice(null); }}>سرمایه‌گذاری</button>
    </nav>
    {(lesson === "build" || lesson === "gallery") && <KiteWorkbench view={lesson} setView={setLesson} visitPark={visitPark} />}
    {lesson === "legacy" && <>
      <p>کاغذ، نخ و چوب آماده‌ست. حالا بادبادک رو بساز و توی کوله بذار.</p>
      <button className="outline" disabled={!!inventory.kite} onClick={() => dispatch(craftKite())}>{inventory.kite ? "بادبادک توی کوله‌ته!" : "ساختن و گذاشتن در کوله"}</button>
    </>}
    {lesson === "grow" && <>
      <p>از ۱۰ سکه تمرینی می‌تونی برای ساخت بادبادک استفاده کنی و بعد بفروشیش. اگه مشتری نیاد چی می‌شه؟</p>
      <div className="options"><button onClick={() => setChoice(false)}>حتماً سود می‌کنم</button><button onClick={() => setChoice(true)}>ممکنه پولم برنگرده</button></div>
      {choice !== null && <p role="status" className={choice ? "notice" : "notice warn"}>{choice ? "درسته! فروش بیشتر می‌تونه سود بده، ولی سود هیچ‌وقت قطعی نیست." : "یک بار دیگه فکر کن. اگه کسی نخره، پول ساخت بادبادک چی می‌شه؟"}</p>}
    </>}
    <div className="delivery-card">
      <h3>📦 تحویل بسته</h3>
      {delivery === "available" && <><p>{card ? `بسته رو به مدرسه ببر و ${fa(DELIVERY_REWARD)} سکه دستمزد بگیر.` : "اول در بانک شهر حساب باز کن تا بتونی دستمزد بگیری."}</p>
        <button className="outline" disabled={!card} onClick={() => dispatch(takeDelivery())}>گرفتن بسته</button></>}
      {delivery === "carrying" && <><p>بسته همراهته. ببرش مدرسه مالی.</p><button className="primary" onClick={travel}>راه مدرسه رو نشون بده</button></>}
      {delivery === "delivered" && <p>آفرین! {fa(DELIVERY_REWARD)} سکه دستمزد به حسابت رسید.</p>}
    </div>
  </section>;
}
