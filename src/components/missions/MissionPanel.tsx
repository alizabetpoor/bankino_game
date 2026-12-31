"use client";
import {useState} from "react";
import {Check, ArrowLeft, ShieldCheck, CreditCard, Store, LockKeyhole} from "lucide-react";
import {useAppDispatch,useAppSelector} from "@/store/hooks";
import {openAccount,runBusiness,allocateBudget,buyProduct,answerSecurity} from "@/store/slices/gameSlice";
import {PRODUCTS,MISSIONS} from "@/data/missions";
import type {MissionId} from "@/types/game";
const fa=(value:number)=>value.toLocaleString("fa-IR");
export default function MissionPanel({id,close}:{id:MissionId;close:()=>void}){
  const game=useAppSelector(s=>s.game), dispatch=useAppDispatch();
  const [choice,setChoice]=useState<number|null>(null),[feedback,setFeedback]=useState("");
  const [opened,setOpened]=useState(false),[fun,setFun]=useState(10),[saving,setSaving]=useState(100);
  const [product,setProduct]=useState<"helmet"|"light">("helmet"),[shopStep,setShopStep]=useState(0);
  const earned=game.completed.includes(id);
  const mission=MISSIONS.find(m=>m.id===id)!;
  const safeBudget=game.wallet-40-fun-saving;
  const respond=(correct:boolean,action:()=>void,hint:string)=>{if(correct){setFeedback("");action();}else setFeedback(hint);};
  return <section className="mission-content">
    <div className="mission-heading"><span className="mission-emoji" style={{background:mission.color}}>{mission.emoji}</span><div><p className="eyebrow">{mission.name}</p><h2>{mission.task}</h2></div></div>
    {earned ? <div className="success-panel"><span className="success-icon"><Check size={42}/></span><h2>آفرین، مأموریت کامل شد!</h2><p>۲۰ امتیاز یادگیری به دست آوردی. حالا آماده‌ای برای ماجراجویی بعدی.</p><button className="primary" onClick={close}>بازگشت به شهر <ArrowLeft size={18}/></button></div> :
    <>
    {id==="bank"&&<>
      <p>برای نگه‌داری و مدیریت پول‌هایت در بازی، یک حساب مجازی باز کن. حساب بانکی مثل یک خانه امن برای پول توست.</p>
      <div className="virtual-card"><div><b>bankino.</b><CreditCard size={22}/></div><span className="chip">▤</span><strong dir="ltr">DEMO •••• 2048</strong><div><span>{game.player?.nickname}</span><small>فقط برای بازی</small></div></div>
      <div className="notice"><ShieldCheck size={20}/> این حساب و کارت ساختگی هستند؛ هیچ اطلاعات واقعی وارد نکن.</div>
      {!opened?<button className="primary" onClick={()=>setOpened(true)}>درخواست افتتاح حساب</button>:<><p className="inline-good">حساب به نام شخصیت بازی آماده است! ۱۰۰ سکه هدیه شروع داری.</p><button className="primary" onClick={()=>dispatch(openAccount())}>دریافت کارت و واریز سکه <ArrowLeft size={18}/></button></>}
    </>}
    {id==="business"&&<>
      <p>غرفه لیموناد آماده است! با ۶۰ سکه مواد اولیه می‌خری و ۱۵۰ سکه از فروش به دست می‌آوری. سودت چقدر می‌شود؟</p>
      <div className="equation"><span>🍋<b>۶۰</b><small>هزینه</small></span><span>→</span><span>🥤<b>۱۵۰</b><small>درآمد</small></span></div>
      <div className="options">{[60,90,150].map(n=><button key={n} className={choice===n?"selected":""} onClick={()=>setChoice(n)}>{fa(n)} سکه</button>)}</div>
      <button className="primary" disabled={choice===null} onClick={()=>respond(choice===90,()=>dispatch(runBusiness()),"سود برابر است با درآمد منهای هزینه؛ دوباره حساب کن.")}>ثبت جواب و شروع فروش</button>
    </>}
    {id==="budget"&&<>
      <p>برای دوچرخه ۱۰۰ سکه لازم داری. ۴۰ سکه برای نیازهای این مأموریت و حداقل ۳۰ سکه برای خرید بعدی نگه دار؛ بقیه را تقسیم کن.</p>
      <div className="budget-grid"><div><span>🏠</span><b>۴۰</b><small>نیازهای ضروری</small></div><div><span>🎮</span><b>{fa(fun)}</b><small>تفریح</small></div><div><span>🐷</span><b>{fa(saving)}</b><small>پس‌انداز</small></div></div>
      <label className="range-label">تفریح <b>{fa(fun)} سکه</b><input type="range" min={0} max={40} step={5} value={fun} onChange={e=>setFun(+e.target.value)}/></label>
      <label className="range-label">پس‌انداز <b>{fa(saving)} سکه</b><input type="range" min={0} max={140} step={10} value={saving} onChange={e=>setSaving(+e.target.value)}/></label>
      <div className={safeBudget>=30&&saving>=100?"notice":"notice warn"}>موجودی باقی‌مانده: {fa(safeBudget)} سکه. {saving<100?"هنوز پول دوچرخه کامل نشده.":safeBudget<30?"برای خرید بعدی پول کافی نمانده.":"برنامه‌ات آماده است!"}</div>
      <button className="primary" disabled={safeBudget<30||saving<100} onClick={()=>dispatch(allocateBudget({fun,saving}))}>ثبت برنامه مالی</button>
    </>}
    {id==="shopping"&&<>
      {shopStep===0?<><p>برای دوچرخه‌ات یک وسیله انتخاب کن.</p><div className="product-grid">{PRODUCTS.map(p=><button key={p.id} className={product===p.id?"selected":""} onClick={()=>setProduct(p.id)}><span>{p.emoji}</span><b>{p.name}</b><small>۳۰ سکه</small></button>)}</div><button className="primary" onClick={()=>setShopStep(1)}>بررسی فروشگاه <ArrowLeft size={18}/></button></>:
      shopStep===1?<><p>قبل از پرداخت باید مطمئن شوی که فروشگاه معتبر است. کدام مسیر امن‌تر است؟</p><div className="options"><button onClick={()=>{setFeedback("");setShopStep(2);}}><Store size={21}/> فروشگاه شناخته‌شده بازی؛ بررسی آدرس با بزرگسال</button><button onClick={()=>setFeedback("لینک ناشناس می‌تواند خطرناک باشد. فقط از مسیر رسمی و با کمک بزرگسال خرید کن.")}>🎁 لینک ناشناس با وعده تخفیف عجیب</button></div></>:<>
      <div className="payment"><LockKeyhole/><h3>درگاه آزمایشی بانکینو</h3><p>مبلغ خرید: ۳۰ سکه</p><div className="fake-input" dir="ltr">DEMO •••• 2048</div><div className="fake-input">رمز نمایشی: DEMO</div><small>این درگاه واقعی نیست و هیچ اطلاعاتی دریافت نمی‌کند.</small></div><button className="primary" onClick={()=>dispatch(buyProduct(product))}>پرداخت آزمایشی و دریافت رسید</button></>}
    </>}
    {id==="security"&&<>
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
