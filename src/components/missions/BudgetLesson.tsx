"use client";

import { useState } from "react";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { allocateBudget } from "@/store/slices/gameSlice";
import { GOAL_PRICE } from "@/data/missions";

const fa = (n: number) => n.toLocaleString("fa-IR");
const intro = [
  ["🪙", "این ۱۰۰ سکه تمرینی مال توئه!"],
  ["🍞 ✏️", "بعضی چیزها رو لازم داریم، مثل غذا و مداد."],
  ["🍦 🧸", "بعضی چیزها رو دوست داریم، مثل بستنی و اسباب‌بازی."],
  ["🐷 🚲", "اگه پول کنار بذاری، بعداً می‌تونی چیز بزرگ‌تری بخری!"],
  ["📦", "حالا تو تصمیم بگیر چطور سکه‌هات رو تقسیم کنی."],
];
const boxes = [
  { title: "چیزهایی که لازم دارم", image: "🍞 ✏️" },
  { title: "چیزهایی که دوست دارم", image: "🍦 🧸" },
  { title: "پولی که برای بعد نگه می‌دارم", image: "🐷 🚲" },
];

export default function BudgetLesson({ practice, finishPractice }: { practice: boolean; finishPractice: () => void }) {
  const wallet = useAppSelector(s => s.game.wallet);
  const dispatch = useAppDispatch();
  const [step, setStep] = useState(0);
  const [coins, setCoins] = useState([0, 0, 0]);
  const [feedback, setFeedback] = useState("");
  const [reviewed, setReviewed] = useState(false);
  const [fun, setFun] = useState(0);
  const [saving, setSaving] = useState(0);
  const remaining = 100 - coins.reduce((a, b) => a + b, 0);
  const left = wallet - 40 - fun - saving;

  if (step < 4) return <div className="lesson-step">
    <span className="lesson-picture">{intro[step][0]}</span>
    <h3>{intro[step][1]}</h3>
    <div className="lesson-dots" aria-label={`گام ${fa(step + 1)} از ۵`}>{intro.map((_, i) => <i key={i} className={i <= step ? "lit" : ""} />)}</div>
    <button className="primary" onClick={() => setStep(step + 1)}>بعدی</button>
    {step > 0 && <button className="outline" onClick={() => setStep(step - 1)}>قبلی</button>}
  </div>;

  if (step === 4) return <>
    <p>{intro[4][1]}</p>
    <div className="coin-tray" aria-live="polite">
      <b>{fa(remaining)} سکه برای تقسیم</b>
      <span aria-hidden="true">{Array.from({ length: remaining / 10 }, (_, i) => <i key={i}>✦</i>)}</span>
    </div>
    <div className="money-boxes">{boxes.map((box, i) => <section key={box.title}>
      <span aria-hidden="true">{box.image}</span><b>{box.title}</b><strong>{fa(coins[i])}</strong>
      <div className="coin-controls">
        <button aria-label={`افزودن به ${box.title}`} disabled={remaining === 0} onClick={() => {
          setCoins(coins.map((n, k) => k === i ? n + 10 : n)); setFeedback(""); setReviewed(false);
        }}>＋</button>
        <button aria-label={`برداشتن از ${box.title}`} disabled={coins[i] === 0} onClick={() => {
          setCoins(coins.map((n, k) => k === i ? n - 10 : n)); setFeedback(""); setReviewed(false);
        }}>−</button>
      </div>
    </section>)}</div>
    {feedback && <p className="notice" role="status">{feedback}</p>}
    <button className="primary" disabled={!coins.some(Boolean)} onClick={() => {
      setFeedback(!coins[0] ? "قبل از تفریح، برای چیزهایی که لازم داری هم پول کنار بذار."
        : !coins[2] ? "خرید خوش می‌گذره! اگه برای دوچرخه پول کنار بذاری، بهش نزدیک‌تر می‌شی."
        : "آفرین! برای وسایل لازم و دوچرخه‌ات پول کنار گذاشتی.");
      setReviewed(true);
    }}>ببینم چه شد</button>
    {reviewed && <button className="outline" onClick={practice ? finishPractice : () => setStep(5)}>{practice ? "پایان تمرین" : "حالا با سکه‌های شهر"}</button>}
  </>;

  return <>
    <p>توی شهر {fa(wallet)} سکه داری. وسایل لازم {fa(40)} سکه‌ان. برای خرید بعدی {fa(30)} سکه توی کیف بذار.</p>
    <div className="money-boxes">{boxes.map((box, i) => <section key={box.title}>
      <span aria-hidden="true">{box.image}</span><b>{box.title}</b><strong>{fa([40, fun, saving][i])}</strong>
    </section>)}</div>
    <label className="range-label">تفریح <b>{fa(fun)} سکه</b>
      <input type="range" min={0} max={Math.max(0, wallet - 70)} step={5} value={fun} onChange={e => setFun(+e.target.value)} />
    </label>
    <label className="range-label">پس‌انداز <b>{fa(saving)} سکه</b>
      <input type="range" min={0} max={Math.max(0, wallet - 70)} step={5} value={saving} onChange={e => setSaving(+e.target.value)} />
    </label>
    <div className="coin-tray" aria-live="polite"><b>{fa(Math.max(0, left))} سکه توی کیف</b>
      <progress aria-label="پیشرفت پس‌انداز دوچرخه" value={Math.min(saving, GOAL_PRICE)} max={GOAL_PRICE} />
    </div>
    <p className={left < 30 || saving < GOAL_PRICE ? "notice warn" : "notice"}>
      {left < 30 ? "برای خرید بعدی جا بذار. مقدار تفریح یا پس‌انداز رو کمتر کن."
        : saving < GOAL_PRICE ? "برای دوچرخه، ۱۰۰ سکه توی قلک لازم داری."
        : "آفرین! پول دوچرخه و خرید بعدی آماده‌ست."}
    </p>
    <button className="primary" disabled={left < 30 || saving < GOAL_PRICE} onClick={() => dispatch(allocateBudget({ fun, saving }))}>سکه‌ها رو تقسیم کن</button>
  </>;
}
