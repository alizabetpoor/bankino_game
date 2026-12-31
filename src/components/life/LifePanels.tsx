"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CircleDollarSign, Clock3, Coins, Hammer, MapPinned, Pause, Play, RotateCw, Sparkles, Target, X, Zap } from "lucide-react";
import { JOBS, ASPIRATIONS, FURNITURE, GROCERIES_PRICE, NEEDS, WALLS, FLOORS, inGameHour, jobOpen, type Aspiration, type FurnitureId, type Furnishing, type JobId, type LifeState, type Need } from "@/game/life";
import { PLACES, WORLD, type PlaceId, type Point } from "@/game/city";
import { paintTown } from "@/game/cityArt";
import { orderId } from "@/game/payment";
import { useAppDispatch, useAppSelector, useAppStore } from "@/store/hooks";
import { beginOrder, buyFurniture, buyGroceries, chooseAspiration, decorateHome, deliverPackage, finishShift, handOverLifeParcel, openAccount, sellFurniture, transferCoins, upgradeFurniture } from "@/store/slices/gameSlice";
import type { Command } from "./LifeWorld";
import JobWorkbench from "./JobWorkbench";

export const fa = (n:number) => n.toLocaleString("fa-IR");
const pad = (n:number) => String(n).padStart(2,"0").replace(/\d/g,d=>"۰۱۲۳۴۵۶۷۸۹"[+d]);

export function LifeHUD({life,speed,setSpeed,queue,cancel,openMode,openGoals}:{life:LifeState;speed:number;setSpeed:(n:number)=>void;queue:Command[];cancel:(token:number)=>void;openMode:(m:"map"|"build")=>void;openGoals:()=>void}) {
  const hour=inGameHour(life.minutes);
  return <>
    <div className="daily-panel">
      <div className="life-time"><Clock3 size={17}/><b>روز {fa(Math.floor(life.minutes/1440)+1)} · <bdi>{pad(hour)}:{pad(life.minutes%60)}</bdi></b>
        <div className="life-speeds">
          <button aria-label="توقف زمان" aria-pressed={speed===0} onClick={()=>setSpeed(0)}><Pause size={15}/></button>
          <button aria-label="سرعت عادی" aria-pressed={speed===1} onClick={()=>setSpeed(1)}><Play size={15}/></button>
          <button aria-label="زمان سریع" aria-pressed={speed===4} onClick={()=>setSpeed(4)}><Zap size={15}/></button>
        </div></div>
      <div className="life-needs">{(Object.keys(NEEDS) as Need[]).map(need=><label key={need} title={NEEDS[need].label}>
        <span aria-hidden="true">{NEEDS[need].icon}</span>
        <progress value={Math.round(life.needs[need])} max={100} aria-label={NEEDS[need].label} />
      </label>)}</div>
    </div>
    <div className="life-modebar">
      <button onClick={()=>openMode("map")}><MapPinned size={18}/><span>نقشه شهر</span></button>
      {life.area==="home"&&<button onClick={()=>openMode("build")}><Hammer size={18}/><span>چیدمان خانه</span></button>}
      <button onClick={openGoals}><Target size={18}/><span>هدف من</span></button>
    </div>
    {queue.length>0&&<ol className="life-queue" aria-label="صف کارها">
      {queue.map((action,i)=><li data-active={i===0} key={action.token}>
        <span>{action.icon}</span><b>{action.label}</b><button aria-label={`لغو ${action.label}`} onClick={()=>cancel(action.token)}><X size={14}/></button>
      </li>)}
    </ol>}
  </>;
}

export function LifeMap({position,objective,travel,close}:{position:Point;objective:PlaceId|null;travel:(id:PlaceId)=>void;close:()=>void}) {
  const canvas=useRef<HTMLCanvasElement>(null);
  const life=useAppSelector(s=>s.game.life);
  useEffect(()=>{
    const c=canvas.current?.getContext("2d");if(!c)return;
    c.setTransform(.5,0,0,.5,0,0);paintTown(c);
  },[]);
  const jobs=Object.entries(JOBS) as [JobId,(typeof JOBS)[JobId]][];
  return <section className="mission-content life-map-panel">
    <h2><MapPinned/> نقشه شهر</h2>
    <div className="life-map-art">
      <canvas ref={canvas} width={760} height={480} aria-hidden="true"/>
      <span className="life-map-player" aria-hidden="true" style={{left:`${position.x/WORLD.w*100}%`,top:`${position.y/WORLD.h*100}%`}}>●</span>
      {PLACES.map(p=><button key={p.id} title={p.name} aria-label={`رفتن به ${p.name}`} className={p.id===objective?"next-stop":""}
        style={{left:`${(p.x+p.w/2)/WORLD.w*100}%`,top:`${(p.y+p.h/2)/WORLD.h*100}%`}} onClick={()=>travel(p.id)}>{p.icon}</button>)}
    </div>
    <div className="life-map-jobs">
      {jobs.map(([id,job])=><button className="outline" key={id} onClick={()=>travel(job.place)}>
        {job.icon} {job.name}<small>{jobOpen(id,life.minutes)?"باز":`${fa(job.opens)} تا ${fa(job.closes)}`}</small>
      </button>)}
    </div>
    <div className="life-map-special"><button className="outline" onClick={()=>travel("bank")}>🏦 بانک شهر</button>
      <button className="outline" onClick={()=>travel("shopping")}>🛍️ فروشگاه</button><button className="outline" onClick={()=>travel("home")}>🏠 خانه من</button>
      <button className="outline" onClick={close}>بستن نقشه</button></div>
  </section>;
}

export function JobPanel({ id, oldLesson, close }: { id: JobId; oldLesson?: () => void; close: () => void }) {
  const store = useAppStore();
  const life = useAppSelector(s => s.game.life);
  const job = JOBS[id];
  const [previous] = useState(life.jobs[id] ?? 0);
  const [result, setResult] = useState<"paid" | "unavailable" | null>(null);
  const premium = Math.min(10, Math.floor(previous / 3) * 5);
  const open = jobOpen(id, life.minutes);

  function complete() {
    const before = store.getState().game.life;
    store.dispatch(finishShift(id));
    const after = store.getState().game.life;
    const accepted = id === "delivery"
      ? !before.parcel && after.parcel
      : (after.jobs[id] ?? 0) > (before.jobs[id] ?? 0);
    setResult(accepted ? "paid" : "unavailable");
  }

  return <section className="mission-content life-job">
    <header className="work-title">
      <h2>{job.icon} {job.name}</h2>
      <small>مهارت {fa(1 + Math.floor((life.jobs[id] ?? 0) / 3))} · {fa(life.jobs[id] ?? 0)} نوبت</small>
    </header>
    {result === "paid" ? <div className="work-result">
      <h3>{id === "delivery" ? "بسته آماده‌ست!" : "خسته نباشی!"}</h3>
      <p className="notice">{id === "delivery"
        ? "بسته رو به مدرسه مالی برسون تا دستمزد بگیری."
        : `این نوبت ${fa(job.revenue + premium)} سکه درآمد و ${fa(job.cost)} سکه هزینه داشت. ${fa(job.revenue + premium - job.cost)} سکه برات موند.`}</p>
      <button className="primary" onClick={close}>برگشت به شهر</button>
    </div> : result === "unavailable" ? <p className="notice warn">ثبت دستمزد ممکن نشد. دوباره ساعت کار و وضعیت این شغل رو بررسی کن.</p>
      : id === "delivery" && life.parcel ? <p className="notice">بسته‌ات همراهته. کار بعدی، تحویلش به مدرسه است.</p>
      : open ? <JobWorkbench id={id} previous={previous} onComplete={complete} />
      : <p className="notice">امروز از ساعت {fa(job.opens)} تا {fa(job.closes)} کار می‌کنیم. فعلاً می‌تونی به جای دیگه‌ای سر بزنی.</p>}
    {oldLesson && <button className="outline" onClick={oldLesson}>درس شهر</button>}
  </section>;
}

export function BankLife({ledger,lesson,express=false}:{ledger:()=>void;lesson:()=>void;express?:boolean}) {
  const game=useAppSelector(s=>s.game), dispatch=useAppDispatch();
  const [amount,setAmount]=useState(10),[message,setMessage]=useState("");
  return <section className="mission-content">
    <h2>{express?"دستگاه بانک شهر":"بانک شهر"}</h2>
    <div className="bank-life-balances">
      <span><Coins size={19}/> کیف پول <b>{fa(game.wallet)} سکه</b></span>
      <span>🐷 قلک <b>{fa(game.savings)} سکه</b></span>
    </div>
    {!game.card ? <><p>یه حساب بازی باز کن تا بتونی پول کنار بذاری. بانک ۱۰۰ سکه هدیه می‌ده.</p>
      <button className="primary" onClick={()=>dispatch(openAccount())}>افتتاح حساب بازی</button></> :
      <>
        <label className="bank-transfer-amount">چند سکه؟ <input aria-label="مقدار انتقال" type="number" min={1} value={amount||""} onChange={e=>setAmount(+e.target.value)}/></label>
        <div className="life-inline">
          <button className="primary" disabled={!Number.isSafeInteger(amount)||amount<=0||game.wallet<amount} onClick={()=>{dispatch(transferCoins(amount));setMessage(`${fa(amount)} سکه رفت توی قلک.`);}}>انتقال به قلک</button>
          <button className="outline" disabled={!Number.isSafeInteger(amount)||amount<=0||game.savings<amount} onClick={()=>{dispatch(transferCoins(-amount));setMessage(`${fa(amount)} سکه برگشت توی کیف.`);}}>برداشت از قلک</button>
        </div>
      </>}
    {message&&<p className="notice" role="status">{message}</p>}
    <div className="life-inline"><button className="outline" onClick={ledger}>دفترچه پول</button><button className="outline" onClick={lesson}>درس بانکداری</button></div>
  </section>;
}

export function DailyShop({oldShop,job}:{oldShop:()=>void;job:()=>void}) {
  const {wallet,life}=useAppSelector(s=>s.game), dispatch=useAppDispatch();
  const hour=inGameHour(life.minutes), open=hour>=8&&hour<22;
  const [notice,setNotice]=useState("");
  const offers=[{label:"خوراکی", icon:"🍎",price:GROCERIES_PRICE,id:null},{label:FURNITURE.plant.label, icon:"🪴",price:FURNITURE.plant.price,id:"plant"},{label:FURNITURE.lamp.label, icon:"💡",price:FURNITURE.lamp.price,id:"lamp"}] as const;
  return <section className="mission-content">
    <h2>فروشگاه محله</h2>
    {!open&&<p className="notice">فروشگاه از ساعت ۸ تا ۲۲ بازه.</p>}
    <div className="daily-catalog">{offers.map(item=><article key={item.label}>
      <span>{item.icon}</span><b>{item.label}</b><small>{fa(item.price)} سکه</small>
      <button className="primary" disabled={!open||wallet<item.price} onClick={()=>{
        if(item.id) dispatch(buyFurniture(item.id));else dispatch(buyGroceries());
        setNotice(item.id?`${item.label} آماده‌ست. توی حالت چیدمان خانه پیداش می‌کنی.`:"خوراکی آماده‌ست. سرِ وعده بعدی توی خونه می‌خوریش.");
      }}>خرید {item.label}</button>
    </article>)}</div>
    {notice&&<p className="notice" role="status">{notice}</p>}
    <div className="life-inline"><button className="outline" onClick={oldShop}>مأموریت خرید امن</button><button className="outline" onClick={job}>کار فروشگاه</button></div>
  </section>;
}

export function LifePhone({oldShop,bank}:{oldShop:()=>void;bank:()=>void}) {
  const store=useAppStore(), game=useAppSelector(s=>s.game),router=useRouter();
  function order() {
    const id=orderId();
    store.dispatch(beginOrder({id,product:"lamp",practice:false}));
    if(store.getState().game.order?.id===id) router.push("/payment");
  }
  return <section className="mission-content"><h2>گوشی بازی</h2>
    <div className="daily-catalog">
      <article><span>💡</span><b>چراغ مطالعه</b><small>{fa(FURNITURE.lamp.price)} سکه</small>
        {game.order ? <button className="primary" onClick={()=>router.push("/payment")}>ادامه سفارش</button>:
          <button className="primary" disabled={!game.card||game.wallet<FURNITURE.lamp.price} onClick={order}>خرید آنلاین چراغ</button>}</article>
    </div>
    <p>{game.card?"رمز پویا توی گوشیِ داخل درگاه بازی میاد.":"برای خرید آنلاین، اول در بانک حساب باز کن."}</p>
    <div className="life-inline"><button className="outline" onClick={oldShop}>مأموریت خرید امن</button><button className="outline" onClick={bank}>راه بانک</button></div>
  </section>;
}

export function GoalPanel() {
  const game=useAppSelector(s=>s.game), dispatch=useAppDispatch();
  const life=game.life,key=life.aspiration;
  const measured= { bicycle:Number(game.goalPurchased),savings:game.savings,home:life.furniture.filter(f=>!f.starter).length,
    business:life.jobs.lemonade??0,payment:Number(game.completed.includes("shopping")||game.receipt?.product==="lamp") };
  return <section className="mission-content">
    <h2><Sparkles/> هدف من</h2>
    <div className="options">{(Object.keys(ASPIRATIONS) as Aspiration[]).map(id=><button key={id} className={key===id?"selected":""}
      aria-pressed={key===id} onClick={()=>dispatch(chooseAspiration(id))}>{ASPIRATIONS[id].label}</button>)}</div>
    <label className="goal-progress"><b>{ASPIRATIONS[key].label}</b>
      <progress value={Math.min(measured[key],ASPIRATIONS[key].goal)} max={ASPIRATIONS[key].goal} aria-label="پیشرفت هدف" />
      {fa(Math.min(measured[key],ASPIRATIONS[key].goal))} از {fa(ASPIRATIONS[key].goal)}</label>
  </section>;
}

export function FinancialSchool({ bakery, close }: { bakery: () => void; close: () => void }) {
  const store = useAppStore();
  const { life, delivery } = useAppSelector(s => s.game);
  const [reward, setReward] = useState(0);

  function handOver(action: ReturnType<typeof handOverLifeParcel> | ReturnType<typeof deliverPackage>) {
    const before = store.getState().game.wallet;
    store.dispatch(action);
    setReward(store.getState().game.wallet - before);
  }

  return <section className="mission-content">
    <h2>مدرسه مالی</h2>
    <p>روی نقشه، تمرین بانکی بعدی و نشان‌هات رو پیدا کن.</p>
    <Link href="/learn" className="primary"><MapPinned size={18} aria-hidden="true" /> نقشه مدرسه مالی</Link>
    {life.parcel && <button className="outline" onClick={() => handOver(handOverLifeParcel())}>تحویل بستهٔ کاری</button>}
    {delivery === "carrying" && <button className="outline" onClick={() => handOver(deliverPackage())}>تحویل بستهٔ کارگاه</button>}
    {reward > 0 && <p className="notice" role="status">بسته رسید! {fa(reward)} سکه به کیف پولت اضافه شد.</p>}
    <div className="life-inline">
      <button className="outline" onClick={bakery}>کار نانوایی</button>
      <button className="outline" onClick={close}>بازگشت به شهر</button>
    </div>
  </section>;
}

export function BuildPanel({ active, ghost,allowed,choose,rotate,commit,close }:{
  active:Furnishing|null;ghost:Furnishing|null;allowed:boolean;choose:(kind:FurnitureId,uid?:string)=>void;rotate:()=>void;commit:()=>void;close:()=>void;
}) {
  const game=useAppSelector(s=>s.game),dispatch=useAppDispatch();
  const life=game.life;
  const [category,setCategory]=useState("همه");
  const [tab,setTab]=useState<"catalog"|"home"|"surfaces">("catalog");
  const ids=Object.keys(FURNITURE) as FurnitureId[];
  const categories=["همه",...new Set(ids.map(id=>FURNITURE[id].category))];
  return <aside className="life-build" aria-label="چیدمان خانه">
    <header><h2><Hammer size={20}/> چیدمان خانه</h2><button className="life-round" aria-label="خروج از چیدمان" onClick={close}><X size={20}/></button></header>
    <nav className="life-inline">
      <button aria-pressed={tab==="catalog"} onClick={()=>setTab("catalog")}>فروشگاه و وسایل</button>
      <button aria-pressed={tab==="home"} onClick={()=>setTab("home")}>وسایل چیده‌شده</button>
      <button aria-pressed={tab==="surfaces"} onClick={()=>setTab("surfaces")}>دیوار و کف</button>
    </nav>
    {tab==="catalog"&&<>
      <label className="build-category">دسته <select value={category} onChange={e=>setCategory(e.target.value)}>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
      <div className="build-grid">
        {ids.filter(id=>category==="همه"||FURNITURE[id].category===category).map(id=>{
          const item=FURNITURE[id], stock=life.stock[id]??0;
          return <article key={id}><span>{item.icon}</span><b>{item.label}</b><small>{stock ? `${fa(stock)} آمادهٔ چیدن` : `${fa(item.price)} سکه`}</small>
            {stock>0 ? <button className="primary" onClick={()=>choose(id)}>چیدن {item.label}</button> :
              <button className="outline" disabled={game.wallet<item.price} onClick={()=>dispatch(buyFurniture(id))}>خرید {item.label}</button>}
          </article>;
        })}
      </div>
    </>}
    {tab==="home"&&<div className="build-owned">{life.furniture.map(f=><button className="outline" key={f.uid} onClick={()=>choose(f.kind,f.uid)}>{FURNITURE[f.kind].icon} {FURNITURE[f.kind].label}</button>)}</div>}
    {tab==="surfaces"&&<div className="build-colors">{(["wall","floor"] as const).map(surface=><div key={surface}><b>{surface==="wall"?"رنگ دیوار":"رنگ کف"}</b>
      {(surface==="wall"?WALLS:FLOORS).map((tone,i)=><button key={tone} aria-label={`${surface==="wall"?"دیوار":"کف"} ${fa(i+1)}`} aria-pressed={life[surface]===i} style={{background:tone}}
        onClick={()=>dispatch(decorateHome({surface,index:i}))}/>)}</div>)}</div>}
    {ghost&&<div className="build-placement">
      <p>{FURNITURE[ghost.kind].label} · {allowed?"جای مناسب":"روی یک خانهٔ خالی از کف بزن"}</p>
      <div className="life-inline">
        <button className="outline" aria-label="چرخاندن وسیله" onClick={rotate}><RotateCw size={17}/> چرخاندن</button>
        <button className="primary" disabled={!allowed} onClick={commit}>تأیید چیدمان</button>
        {active&&<button className="outline" disabled={active.upgraded||game.wallet<6} onClick={()=>dispatch(upgradeFurniture(active.uid))}>بهسازی · ۶</button>}
        {active&&!active.starter&&<button className="outline" onClick={()=>dispatch(sellFurniture(active.uid))}><CircleDollarSign size={17}/> فروش · {fa(Math.floor(FURNITURE[active.kind].price/2))}</button>}
      </div>
    </div>}
  </aside>;
}
