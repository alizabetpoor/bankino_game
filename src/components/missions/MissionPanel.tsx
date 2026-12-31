"use client";
import {useState} from "react";
import {Check, ArrowLeft, ShieldCheck, CreditCard} from "lucide-react";
import {useAppDispatch,useAppSelector} from "@/store/hooks";
import {openAccount,runBusiness,answerSecurity} from "@/store/slices/gameSlice";
import {MISSIONS} from "@/data/missions";
import BudgetLesson from "./BudgetLesson";
import {VIRTUAL_CARD} from "@/game/payment";
import type {MissionId} from "@/types/game";
const fa=(value:number)=>value.toLocaleString("fa-IR");
export default function MissionPanel({id,close}:{id:MissionId;close:()=>void}){
  const game=useAppSelector(s=>s.game), dispatch=useAppDispatch();
  const [choice,setChoice]=useState<number|null>(null),[feedback,setFeedback]=useState("");
  const [opened,setOpened]=useState(false),[amountChecked,setAmountChecked]=useState(false);
  const earned=game.completed.includes(id);
  const mission=MISSIONS.find(m=>m.id===id)!;
  const respond=(correct:boolean,action:()=>void,hint:string)=>{if(correct){setFeedback("");action();}else setFeedback(hint);};
  return <section className="mission-content">
    <div className="mission-heading"><span className="mission-emoji" style={{background:mission.color}}>{mission.emoji}</span><div><p className="eyebrow">{mission.name}</p><h2>{mission.task}</h2></div></div>
    {earned ? <div className="success-panel"><span className="success-icon"><Check size={42}/></span><h2>آفرین، مأموریت کامل شد!</h2><p>۲۰ امتیاز یادگیری به دست آوردی. حالا آماده‌ای برای ماجراجویی بعدی.</p><button className="primary" onClick={close}>بازگشت به شهر <ArrowLeft size={18}/></button></div> :
    <>
    {id==="bank"&&<>
      <p>برای نگه‌داری و مدیریت پول‌هایت در بازی، یک حساب مجازی باز کن. حساب بانکی مثل یک خانه امن برای پول توست.</p>
      <div className="virtual-card"><div><b>bankino.</b><CreditCard size={22}/></div><span className="chip">▤</span><strong dir="ltr">{VIRTUAL_CARD.number.match(/.{4}/g)?.join(" ")}</strong><div><span>{game.player?.nickname}</span><small>فقط برای بازی</small></div></div>
      <div className="notice"><ShieldCheck size={20}/> این حساب و کارت ساختگی هستند؛ هیچ اطلاعات واقعی وارد نکن.</div>
      {!opened?<button className="primary" onClick={()=>setOpened(true)}>درخواست افتتاح حساب</button>:<><p className="inline-good">حساب به نام شخصیت بازی آماده است! ۱۰۰ سکه هدیه شروع داری.</p><button className="primary" onClick={()=>dispatch(openAccount())}>دریافت کارت و واریز سکه <ArrowLeft size={18}/></button></>}
    </>}
    {id==="business"&&<>
      <p>غرفه لیموناد آماده است! با ۶۰ سکه مواد اولیه می‌خری و ۱۵۰ سکه از فروش به دست می‌آوری. سودت چقدر می‌شود؟</p>
      <div className="equation"><span>🍋<b>۶۰</b><small>هزینه</small></span><span>→</span><span>🥤<b>۱۵۰</b><small>درآمد</small></span></div>
      <div className="options">{[60,90,150].map(n=><button key={n} className={choice===n?"selected":""} onClick={()=>setChoice(n)}>{fa(n)} سکه</button>)}</div>
      <button className="primary" disabled={choice===null} onClick={()=>respond(choice===90,()=>dispatch(runBusiness()),"سود برابر است با درآمد منهای هزینه؛ دوباره حساب کن.")}>ثبت جواب و شروع فروش</button>
    </>}
    {id==="budget"&&<BudgetLesson />}
    {id==="security"&&!amountChecked&&<>
      <p>سفارشت ۳۰ سکه بود. درگاه حالا ۵۰ سکه نشون می‌ده. چیکار می‌کنی؟</p>
      <div className="equation"><span>🛒<b>۳۰</b><small>سفارش</small></span><span>≠</span><span>💳<b>۵۰</b><small>درگاه</small></span></div>
      <div className="options">
        <button onClick={()=>{dispatch(answerSecurity(false));setFeedback("مبلغ با سفارشت یکی نیست. پرداخت رو متوقف کن و به یه بزرگ‌تر خبر بده.");}}>پرداخت می‌کنم</button>
        <button onClick={()=>{setFeedback("");setAmountChecked(true);}}>پرداخت نمی‌کنم و مبلغ رو بررسی می‌کنم</button>
      </div>
    </>}
    {id==="security"&&amountChecked&&<>
      <p>یک پیام غیرمنتظره دریافت کردی! کارآگاه بانکینو، چه تصمیمی می‌گیری؟</p>
      <div className="message"><div><span>👤</span><b>فرستنده ناشناس</b><small>همین حالا</small></div><p>🎉 یک جایزه برنده شدی! برای دریافت آن اطلاعات بانکی‌ات را ارسال کن.</p><span className="fake-link">لینک ناشناس (غیرفعال)</span></div>
      <div className="options">{["روی لینک بزنم","رمزم را برای فرستنده بفرستم","پیام را باز نکنم و به بزرگسال قابل اعتماد خبر بدهم"].map((item,i)=><button key={item} className={choice===i?"selected":""} onClick={()=>setChoice(i)}>{item}</button>)}</div>
      <button className="primary" disabled={choice===null} onClick={()=>{dispatch(answerSecurity(choice===2));if(choice!==2)setFeedback("سرنخ‌ها: فرستنده ناشناس، جایزه ناگهانی و درخواست رمز. هیچ‌وقت رمز را به دیگران نده؛ دوباره امتحان کن.");}}>ثبت تصمیم</button>
      {game.securityAttempts>0&&<small>اشتباه یعنی فرصت یادگیری؛ می‌توانی دوباره تلاش کنی.</small>}
    </>}
    {feedback&&<div role="alert" className="notice warn">{feedback}</div>}
    </>
    }
  </section>;
}
