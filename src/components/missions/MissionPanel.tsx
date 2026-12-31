"use client";

import { useState } from "react";
import { ArrowLeft, Coins, ShieldCheck, Star, Trophy } from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { answerSecurity, openAccount, runBusiness } from "@/store/slices/gameSlice";
import { MISSIONS, PRODUCTS, STARTING_COINS } from "@/data/missions";
import type { MissionId } from "@/types/game";
import BudgetLesson from "./BudgetLesson";
import VirtualCard from "./VirtualCard";

const fa = (value: number) => value.toLocaleString("fa-IR");
const ORDER_PRICE = PRODUCTS[0].price;
const DISPLAYED_PRICE = ORDER_PRICE + 20;

export default function MissionPanel({ id, close, ledger }: { id: MissionId; close: () => void; ledger: () => void }) {
  const game = useAppSelector(s => s.game);
  const dispatch = useAppDispatch();
  const [choice, setChoice] = useState<number | null>(null);
  const [feedback, setFeedback] = useState("");
  const [opened, setOpened] = useState(false);
  const [amountChecked, setAmountChecked] = useState(false);
  const [practice, setPractice] = useState(false);
  const [practiceDone, setPracticeDone] = useState(false);
  const earned = game.completed.includes(id);
  const mission = MISSIONS.find(m => m.id === id)!;

  function finish(action: () => void) {
    setFeedback("");
    if (practice) setPracticeDone(true);
    else action();
  }

  function rehearse() {
    setChoice(null);
    setFeedback("");
    setOpened(false);
    setAmountChecked(false);
    setPracticeDone(false);
    setPractice(true);
  }

  return <section className={`mission-content mission-${id}`}>
    <div className="mission-heading"><span className="mission-emoji">{mission.emoji}</span>
      <div><p className="eyebrow">{mission.name}</p><h2>{mission.task}</h2></div>
      {!practice && <span className="mission-xp"><Star size={15} /> {fa(mission.xp)} امتیاز</span>}
    </div>
    {(earned && !practice) || practiceDone ? <div className="success-panel">
      <span className="success-icon"><Trophy size={38} /></span>
      <h2>{practiceDone ? "آفرین، تمرین کامل شد!" : "آفرین، مأموریت کامل شد!"}</h2>
      <p>{practiceDone ? "مهارتت رو دوباره تمرین کردی." : `${fa(mission.xp)} امتیاز یادگیری به دست آوردی.`}</p>
      {id === "bank" && <button className="outline" onClick={ledger}>حساب من</button>}
      <button className="outline" onClick={rehearse}>تمرین دوباره</button>
      <button className="primary" onClick={close}>بازگشت به شهر <ArrowLeft size={18} /></button>
    </div> : <>
      {practice && <p className="notice">این بار تمرینه. سکه‌ها و امتیازت تغییر نمی‌کنن.</p>}
      {id === "bank" && <>
        <p>توی بانک شهر برای سکه‌هات حساب باز کن.</p>
        <VirtualCard nickname={game.player?.nickname} />
        <div className="notice"><ShieldCheck size={20} /> برای بازی فقط از همین کارت استفاده کن.</div>
        {!opened ? <button className="primary" onClick={() => setOpened(true)}>درخواست افتتاح حساب</button> : <>
          <p className="notice"><Coins size={19} /> {fa(STARTING_COINS)} سکه هدیه شروع!</p>
          <button className="primary" onClick={() => finish(() => dispatch(openAccount()))}>دریافت کارت و واریز سکه <ArrowLeft size={18} /></button>
        </>}
      </>}
      {id === "business" && <>
        <div className="lemonade-awning"><span aria-hidden="true">🍋</span><strong>غرفه لیموناد</strong><span aria-hidden="true">🥤</span></div>
        <p>مواد اولیه ۶۰ سکه شد. از فروش هم ۱۵۰ سکه گرفتی. چند سکه برات می‌مونه؟</p>
        <div className="equation"><span>🍋<b>۶۰</b><small>خرج</small></span><span>←</span><span>🥤<b>۱۵۰</b><small>فروش</small></span></div>
        <div className="options amount-options">{[60, 90, 150].map(n => <button key={n} className={choice === n ? "selected" : ""} onClick={() => setChoice(n)}>{fa(n)} سکه</button>)}</div>
        <button className="primary" disabled={choice === null} onClick={() => {
          if (choice === 90) finish(() => dispatch(runBusiness()));
          else setFeedback("از پول فروش، هزینه مواد اولیه رو کم کن.");
        }}>ثبت جواب و شروع فروش</button>
      </>}
      {id === "budget" && <BudgetLesson practice={practice} finishPractice={() => setPracticeDone(true)} />}
      {id === "security" && !amountChecked && <>
        <div className="security-vault">
          <h3>فرقش رو پیدا کن</h3>
          <div className="equation">
            <span>🛒<b>{fa(ORDER_PRICE)} سکه</b><small>سفارش</small></span><span>≠</span>
            <span>💳<b>{fa(DISPLAYED_PRICE)} سکه</b><small>درگاه</small></span>
          </div>
        </div>
        <p>مبلغ‌ها یکی نیستن. چیکار می‌کنی؟</p>
        <div className="options amount-options">
          <button onClick={() => {
            if (!practice) dispatch(answerSecurity(false));
            setFeedback("مبلغ با سفارشت یکی نیست. پرداخت رو متوقف کن و به یه بزرگ‌تر خبر بده.");
          }}>پرداخت می‌کنم</button>
          <button onClick={() => { setFeedback(""); setAmountChecked(true); }}>پرداخت نمی‌کنم و مبلغ رو بررسی می‌کنم</button>
        </div>
      </>}
      {id === "security" && amountChecked && <>
        <p>یه پیام غیرمنتظره اومده. چیکار می‌کنی؟</p>
        <div className="message"><div><span>👤</span><b>فرستنده ناشناس</b><small>همین حالا</small></div>
          <p>🎉 برنده شدی! برای دریافت جایزه، اطلاعات بانکی‌ات رو بفرست.</p><span className="fake-link">لینک ناشناس (غیرفعال)</span></div>
        <div className="options">{["روی لینک بزنم", "رمزم را برای فرستنده بفرستم", "پیام را باز نکنم و به بزرگسال قابل اعتماد خبر بدهم"].map((item, i) =>
          <button key={item} className={choice === i ? "selected" : ""} onClick={() => setChoice(i)}>{item}</button>)}</div>
        <button className="primary" disabled={choice === null} onClick={() => {
          if (choice === 2) finish(() => dispatch(answerSecurity(true)));
          else {
            if (!practice) dispatch(answerSecurity(false));
            setFeedback("فرستنده ناشناسه و ازت رمز خواسته. رمزت رو به کسی نده.");
          }
        }}>ثبت تصمیم</button>
      </>}
      {feedback && <div role="alert" className="notice warn">{feedback}</div>}
    </>}
  </section>;
}
