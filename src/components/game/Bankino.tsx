"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { KiteFlight } from "@/components/missions/KiteFlight";
import { ArrowLeft, Backpack, BookOpen, Coins, Flag, LockKeyhole, MapPin, PiggyBank, RotateCcw, Settings, ShieldCheck, Smartphone, Wallet, X } from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { changeArea, finishActivity, placeFurniture, resetGame, saveHomePosition, savePosition, startGame, tickLife, toggleItem } from "@/store/slices/gameSlice";
import { AVATARS, GOAL_PRICE, MISSIONS } from "@/data/missions";
import { ITEMS, type ItemId } from "@/game/items";
import { distance, entrance, NPCS, PLACES, type PlaceId, type Point } from "@/game/city";
import type { Avatar } from "@/types/game";
import MissionPanel from "@/components/missions/MissionPanel";
import Shop from "@/components/missions/Shop";
import type { CityTarget } from "./City";
import LifeWorld, { type Command, type Intent } from "@/components/life/LifeWorld";
import { ACTIVITIES, dim, FURNITURE, GRID, OUTFITS, placementValid, type Furnishing, type FurnitureId, type JobId } from "@/game/life";
import { BankLife, BuildPanel, DailyShop, DeliveryPanel, GoalPanel, JobPanel, LifeHUD, LifeMap, LifePhone } from "@/components/life/LifePanels";
import { orderId } from "@/game/payment";
import BrandLogo from "./BrandLogo";
import MissionMap from "./MissionMap";
import TownPreview from "./TownPreview";
import BikeStation from "@/components/missions/BikeStation";
import { School, Workshop } from "@/components/missions/SideActivities";
import LearningJourney from "@/components/banking/LearningJourney";
import { nextSkill, type Skill } from "@/game/learning";

const fa = (n: number) => n.toLocaleString("fa-IR");
type Panel = "ledger" | "inventory" | "phone" | "settings" | "reset" | "help" | "bank-life" | "atm" | "daily-shop" | "map" | "goals" | "home-objects" | "school-life";
type DialogContent = Panel | CityTarget | { object:string } | { job:JobId } | { lesson: Skill };
type ReturnPlace = "shopping" | "savings";
const maxXP = MISSIONS.reduce((sum, m) => sum + m.xp, 0);

function Welcome() {
  const dispatch = useAppDispatch();
  const [avatar, setAvatar] = useState<Avatar>("fox");
  const [nickname, setNickname] = useState("");
  return <main className="welcome-shell">
    <section className="welcome">
      <div className="welcome-form">
        <BrandLogo size={146} priority />
        <h1>ماجراجویی در شهر بانکینو</h1>
        <p>به شعبه بانکینو برو و با مهتاب یه حساب تمرینی باز کن. لازم نیست اول سکه جمع کنی.</p>
        <h2>شخصیتت رو انتخاب کن</h2>
        <div className="avatar-list">{AVATARS.map(a => <button key={a.id} type="button" aria-label={a.name} aria-pressed={avatar === a.id} className={avatar === a.id ? "selected" : ""} onClick={() => setAvatar(a.id)}>{a.emoji}</button>)}</div>
        <form onSubmit={e => { e.preventDefault(); dispatch(startGame({ nickname, avatar })); }}>
          <label htmlFor="nickname">اسم مستعار (اختیاری)</label>
          <input id="nickname" maxLength={18} value={nickname} onChange={e => setNickname(e.target.value)} placeholder="مثلاً قهرمان کوچک" autoComplete="off" />
          <button className="primary start-btn" type="submit">ورود به شهر <ArrowLeft size={20} /></button>
        </form>
        <small className="privacy"><LockKeyhole size={13} /> همه پول‌ها و کارت‌ها برای بازی‌ان.</small>
      </div>
      <div className="town-preview" aria-hidden="true"><TownPreview avatar={avatar} /><span><MapPin size={16} /> میدان آفتاب</span></div>
    </section>
  </main>;
}

function Inventory() {
  const game = useAppSelector(s => s.game);
  const dispatch = useAppDispatch();
  const [selected, setSelected] = useState<ItemId | null>(null);
  const ids = (Object.keys(ITEMS) as ItemId[]).filter(id => game.inventory[id]);
  const id = selected && ids.includes(selected) ? selected : ids[0];
  const item = id ? ITEMS[id] : null;
  const equipped = !!id && game.equipped.includes(id);
  return <section className="mission-content backpack-scene">
    <h2><Backpack size={23} /> کوله من</h2>
    <div className="inventory-grid">{ids.map(key => <button key={key} type="button" aria-pressed={key === id} onClick={() => setSelected(key)}>
      <span>{ITEMS[key].image}</span><b>{ITEMS[key].name}</b>
      <small>{fa(game.inventory[key] ?? 0)} عدد {game.equipped.includes(key) && "· در حال استفاده"}</small>
    </button>)}
      {Array.from({ length: Math.max(0, 6 - ids.length) }, (_, index) => <span className="empty-slot" key={index} aria-hidden="true" />)}
    </div>
    {!item ? <p className="notice">کوله‌ات خالیه. بعد از خرید، وسیله‌ات اینجا میاد.</p> : <>
      <p>{item.description}</p>
      <small>{item.category}{item.purchasePrice > 0 && ` · ${fa(item.purchasePrice)} سکه`}</small>
      <button className="primary" onClick={() => dispatch(toggleItem(id))}>
        {id === "bicycle" ? (equipped ? "پیاده شو" : "سوار شو") : equipped ? "بردار" : "استفاده کن"}
      </button>
    </>}
  </section>;
}

function Ledger() {
  const game = useAppSelector(s => s.game);
  const [filter, setFilter] = useState<"all" | "deposit" | "withdrawal">("all");
  const transactions = game.transactions.filter(t => filter === "all" || (filter === "deposit" ? t.amount > 0 : t.amount < 0));
  return <section className="ledger account-book"><h2><Wallet size={24} /> حساب من</h2>
    <div className="ledger-balances"><div><Coins size={22} /> موجودی حساب<b>{fa(game.wallet)} سکه</b></div><div><PiggyBank size={22} /> پس‌انداز<b>{fa(game.savings)} سکه</b></div></div>
    <div className="book-goal"><b>🚲 هدف: دوچرخه</b>
      <progress value={game.goalPurchased ? GOAL_PRICE : Math.min(game.savings, GOAL_PRICE)} max={GOAL_PRICE} aria-label="پیشرفت خرید دوچرخه" />
    </div>
    <div className="ledger-filters" aria-label="نمایش تراکنش‌ها">
      {([["all", "همه"], ["deposit", "واریزها"], ["withdrawal", "برداشت‌ها"]] as const).map(([id, label]) =>
        <button key={id} className={filter === id ? "primary" : "outline"} aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}</button>)}
    </div>
    {!transactions.length ? <p>تراکنشی در این بخش نداری.</p> : transactions.map((t, i) => <div className="ledger-row" key={i}>
      <span>{t.title}<small>{t.account === "wallet" ? "حساب" : "قلک"}</small></span>
      <b className={t.amount >= 0 ? "positive" : "negative"} dir="ltr">{t.amount >= 0 ? "+" : ""}{fa(t.amount)}</b>
    </div>)}
  </section>;
}

function Town({ returnPlace }: { returnPlace?: ReturnPlace }) {
  const game = useAppSelector(s => s.game);
  const skill = useAppSelector(s => nextSkill(s.learning));
  const transferScene = useAppSelector(s => s.learning.story.progress.transfer?.scene);
  const sentToMina = useAppSelector(s => s.learning.completed.includes("transfer"));
  const dispatch = useAppDispatch();
  const player = game.player!;
  const [panel, setPanel] = useState<DialogContent | null>(() => {
    const place = PLACES.find(p => p.id === returnPlace);
    return place && distance(game.position, entrance(place)) < 60 && game.completed.includes("budget") ? { id: place.id, name: place.name } : null;
  });
  const life = game.life;
  const [queue,setQueue]=useState<Command[]>([]);
  const counter=useRef(0);
  const completedToken=useRef(0);
  const [speed,setSpeed]=useState(1);
  const [editing,setEditing]=useState(false);
  const [ghost,setGhost]=useState<Furnishing|null>(null);
  const [feedback,setFeedback]=useState("");
  const [buildHint,setBuildHint]=useState(false);
  const activeFurniture=ghost ? life.furniture.find(f=>f.uid===ghost.uid)??null : null;
  const allowed=ghost ? placementValid(ghost,life.furniture,life.homePosition) : false;

  function command(intent:Intent,label:string,icon:string):Command {
    return {token:++counter.current,intent,label,icon};
  }

  function goTo(destination: Command) {
    setPanel(null);
    setEditing(false);
    setGhost(null);
    if(speed===0) setSpeed(1);
    setQueue(life.area==="home"?[command({kind:"exit"},"خروج از خانه","🚪"),destination]:[destination]);
  }

  function travel(id: PlaceId, legacy = false) {
    if(id==="home"&&life.area==="home") {setPanel("home-objects");return;}
    const place=PLACES.find(p=>p.id===id)!;
    goTo({...command({kind:"place",id},place.name,place.icon),legacy});
  }

  const goToATM = () => goTo(command({kind:"atm"},"دستگاه خودپرداز","🏦"));

  function queueActivity(id:keyof typeof ACTIVITIES,furniture?:string) {
    const activity=ACTIVITIES[id];
    setPanel(null);
    if(speed===0)setSpeed(1);
    setQueue(old=>old.length<6?[...old,command({kind:"activity",id,furniture},activity.label,activity.icon)]:old);
  }

  function exitHome() {
    setPanel(null);
    if(speed===0)setSpeed(1);
    setQueue([command({kind:"exit"},"خروج از خانه","🚪")]);
  }

  function enterTarget(intent:Intent, legacy = false) {
    if(intent.kind==="atm") {setPanel(skill === "atm" ? { lesson: "atm" } : "atm");return;}
    if(intent.kind==="npc") {
      const npc=NPCS[intent.index];
      if(intent.index===1 && skill) {setPanel({ lesson: skill });return;}
      if(intent.index===0 && sentToMina) {setPanel({id:"npc-0",name:"مینا، دوستت در شهر",text:"ممنون! قبل از فرستادن، اسم و مبلغ رو چک کردی و سکه‌های تمرینی به مقصد درست رسیدن."});return;}
      if(npc) setPanel({id:`npc-${intent.index}`,name:npc.name,text:npc.text});
      return;
    }
    if(intent.kind!=="place") return;
    const id=intent.id;
    if(id==="home") {dispatch(changeArea("home"));return;}
    if(legacy) {setPanel({id,name:PLACES.find(place=>place.id===id)!.name});return;}
    if(id==="business") setPanel({job:"lemonade"});
    else if(id==="bank") setPanel(skill ? { lesson: skill } : "bank-life");
    else if(id==="shopping" && skill==="online") setPanel({ lesson: skill });
    else if(id==="shopping") setPanel("daily-shop");
    else if((id==="savings" || id==="budget") && skill==="savings") setPanel({ lesson: skill });
    else if(id==="security" && skill==="security") setPanel({ lesson: skill });
    else if(id==="school") setPanel("school-life");
    else {
      const p=PLACES.find(place=>place.id===id)!;
      setPanel({id:p.id,name:p.name});
    }
  }

  function finishWorld(action:Command, success:boolean) {
    if(completedToken.current===action.token) return;
    completedToken.current=action.token;
    setQueue(old=>old.filter(c=>c.token!==action.token));
    if(!success) {setFeedback("راه اینجا بسته‌ست. از یک جای دیگه امتحان کن.");return;}
    if(action.intent.kind==="exit") dispatch(changeArea("town"));
    else if(action.intent.kind==="activity") {
      const id=action.intent.id;
      dispatch(finishActivity(id));
      if(id==="study") setFeedback("یه هدف کوچک انتخاب کن و هر دفعه کمی پول براش کنار بذار.");
      else if(id==="breakfast") setFeedback("صبحانه آماده شد! نوار سیری رو نگاه کن.");
      else if(id==="sleep") setFeedback("با خواب کافی، انرژی‌ات برگشت.");
      else setFeedback(`${ACTIVITIES[id].icon} انجام شد!`);
    } else enterTarget(action.intent, action.legacy);
  }

  function chooseFurniture(kind:FurnitureId,uid?:string) {
    const previous=life.furniture.find(f=>f.uid===uid);
    setGhost(previous??{uid:orderId(),kind,x:10,y:2,rotation:0});
    setBuildHint(false);
  }

  function commitFurniture(candidate:Furnishing) {
    if(!placementValid(candidate,life.furniture,life.homePosition)) {setBuildHint(true);return;}
    dispatch(placeFurniture(candidate));
    setGhost(null);setBuildHint(false);
    setFeedback(`${FURNITURE[candidate.kind].icon} ${FURNITURE[candidate.kind].label} توی خونه جا گرفت.`);
  }

  function grid(point:Point,commit:boolean) {
    if(!ghost) return;
    const {w,h}=dim(ghost);
    const x=Math.floor(point.x/GRID)-Math.floor(w/2),y=Math.floor(point.y/GRID)-Math.floor(h/2);
    const next={...ghost,x,y};
    if(commit) commitFurniture(next);
    else if(x!==ghost.x||y!==ghost.y) setGhost(next);
  }

  function selectObject(uid:string) {
    const object=life.furniture.find(f=>f.uid===uid);
    if(!object) return;
    if(editing) chooseFurniture(object.kind,uid);
    else setPanel({object:uid});
  }

  function openMode(mode:"map"|"build") {
    if(mode==="map") {setPanel("map");return;}
    setQueue([]);setEditing(true);setGhost(null);setBuildHint(false);
  }

  const [reward, setReward] = useState("");
  const ref = useRef<HTMLDialogElement>(null);
  const rewardState = useRef({ wallet: game.wallet, xp: game.xp, bike: game.goalPurchased });
  const paused = panel !== null;
  const next = MISSIONS[game.completed.length];
  const objective = skill === "online" ? "shopping" : skill === "savings" ? "savings" : skill === "security" ? "security" : skill === "loan" ? "future" : skill ? "bank" : null;
  const ride = game.equipped.includes("bicycle");
  const level = Math.floor(game.xp / 20) + 1;
  const close = () => setPanel(null);
  const avatar = AVATARS.find(a => a.id === player.avatar)!;

  useEffect(()=>{
    if(!speed||paused||editing) return;
    const timer=window.setInterval(()=>{
      if(!document.hidden) dispatch(tickLife(speed*3));
    },1000);
    return ()=>window.clearInterval(timer);
  },[speed,paused,editing,dispatch]);

  useEffect(()=>{
    if(!feedback) return;
    const timer=window.setTimeout(()=>setFeedback(""),3400);
    return ()=>window.clearTimeout(timer);
  },[feedback]);

  useEffect(() => {
    const el = ref.current;
    if (paused && !el?.open) el?.showModal();
    if (!paused && el?.open) el.close();
    if (!paused && returnPlace && window.location.search) {
      window.history.replaceState(null, "", "/game");
    }
  }, [paused, returnPlace]);

  useEffect(() => {
    const prev = rewardState.current;
    const value = !prev.bike && game.goalPurchased ? "🏅 دوچرخه‌ات آماده‌ست!" :
      game.wallet > prev.wallet ? `🪙 +${fa(game.wallet - prev.wallet)} سکه${game.xp > prev.xp ? ` · +${fa(game.xp - prev.xp)} امتیاز` : ""}` :
      game.xp > prev.xp ? `★ +${fa(game.xp - prev.xp)} امتیاز` : "";
    rewardState.current = { wallet: game.wallet, xp: game.xp, bike: game.goalPurchased };
    if (!value) return;
    const show = window.setTimeout(() => setReward(value), 0);
    const hide = window.setTimeout(() => setReward(""), 3800);
    return () => { window.clearTimeout(show); window.clearTimeout(hide); };
  }, [game.wallet, game.xp, game.goalPurchased]);

  function building(target: CityTarget) {
    if ("text" in target) return <section className="mission-content"><h2>{target.name}</h2><p className="npc-dialog">{target.text}</p>
      <button className="primary" onClick={()=>queueActivity("chat")}>گپ کوتاه</button>
      {target.id==="npc-1"&&<button className="outline" onClick={()=>setPanel("atm")}>کار با دستگاه بانک</button>}
      <button className="outline" onClick={()=>setPanel("help")}>راهنمای مأموریت</button>
    </section>;
    const mission = MISSIONS.find(m => m.id === target.id);
    if (mission) {
      if (!(next?.id === mission.id || game.completed.includes(mission.id))) return <section className="mission-content">
        <h2>{mission.name}</h2><p>اول سراغ «{next?.name}» برو. ستاره طلایی روی نقشه پیداش می‌کنه.</p><button className="outline" onClick={close}>بازگشت به شهر</button>
      </section>;
      return mission.id === "shopping" ? <Shop close={close} /> : <MissionPanel key={mission.id} id={mission.id} close={close} ledger={() => setPanel("ledger")} />;
    }
    if (target.id === "savings") return <BikeStation openInventory={() => setPanel("inventory")} />;
    if (target.id === "school") return <>
      <section className="mission-content"><h2>مدرسه مالی</h2><p>با کارت، حساب و خدمات بانکی تمرین کن و نشان مهارت بگیر.</p><Link href="/learn" className="primary">نقشه مدرسه مالی</Link></section>
      <School close={close} />
    </>;
    if (target.id === "future") return <>
      {skill === "loan" && <button className="outline" onClick={()=>setPanel({lesson:"loan"})}>تمرین بانکی: بررسی وام</button>}
      <Workshop travel={() => travel("school")} visitPark={() => travel("park")} /><button className="primary side-job-button" onClick={()=>setPanel({job:"delivery"})}>کار پیک شهر</button>
    </>;
    return <section className="mission-content"><h2>{target.name}</h2>
      <p>{target.id === "home" ? `خوش اومدی ${player.nickname}! از خونه می‌تونی کوله‌ات رو برداری.` :
        "یه نفس تازه کن و دور میدان بگرد. اگه دوچرخه داری، اینجا جای خوبی برای امتحانشه!"}</p>
      {target.id === "park" && <KiteFlight />}
      <button className="primary" onClick={()=>setPanel({job:"garden"})}>کار باغبانی</button>
      <button className="outline" onClick={()=>queueActivity("water")}>آب دادن به گل‌ها</button>
      <button className="outline" onClick={close}>ادامه گردش</button>
    </section>;
  }

  return <main className="play-shell">
    <section className="town-viewport" aria-label="دنیای بانکینو">
    <header className="game-hud">
      <div className="player-tag"><span>{avatar.emoji}</span><div><b>{player.nickname}</b><small>سطح {fa(level)} · {fa(game.xp)} XP</small>
        <progress value={game.xp} max={maxXP} aria-label="امتیاز تجربه" /></div></div>
      <div className="game-balances">
        <button onClick={() => setPanel("ledger")} aria-label="موجودی حساب و دفترچه پول"><Coins size={19} /><b>{fa(game.wallet)}</b><span>سکه</span></button>
        <button onClick={() => setPanel("ledger")} aria-label="پس‌انداز و دفترچه پول"><PiggyBank size={20} /><b>{fa(game.savings)}</b><span>قلک</span></button>
      </div>
      <nav className="hud-tools" aria-label="ابزار بازی">
        <button onClick={() => setPanel("inventory")} title="کوله من" aria-label="کوله من"><Backpack size={21} /></button>
        <button onClick={() => setPanel("phone")} title="گوشی مجازی" aria-label="گوشی مجازی"><Smartphone size={21} /></button>
        <Link href="/learn" title="مسیر یادگیری" aria-label="مسیر یادگیری"><Flag size={21} /></Link>
        <button onClick={() => setPanel("settings")} title="تنظیمات" aria-label="تنظیمات"><Settings size={21} /></button>
      </nav>
    </header>

      <LifeWorld key={life.area} life={life} start={life.area==="home"?life.homePosition:game.position}
        avatar={player.avatar} outfit={OUTFITS[life.outfit]} bike={ride} helmet={game.equipped.includes("helmet")} light={game.equipped.includes("light")}
        kite={game.equipped.includes("kite")} carried={game.delivery==="carrying"||life.parcel}
        suspended={paused} editing={editing} speed={speed} objective={skill === "atm" ? "atm" : objective} queue={queue}
        selected={ghost?.uid??null} ghost={ghost} allowed={allowed}
        save={p=>dispatch(life.area==="home"?saveHomePosition(p):savePosition(p))}
        done={finishWorld} clearQueue={()=>setQueue([])} onPlace={travel}
        onNpc={index=>setQueue([command({kind:"npc",index},NPCS[index].name,"💬")])}
        onATM={goToATM}
        onExit={exitHome} onObject={selectObject} onGrid={grid} onNearInteraction={enterTarget}/>
      {!editing && <LifeHUD life={life} speed={speed} setSpeed={setSpeed} queue={queue}
        cancel={token=>setQueue(old=>old.filter(c=>c.token!==token))} openMode={openMode} openGoals={()=>setPanel("goals")} />}
      {!editing && <div className="life-prompt">
        {life.area==="home" ? <>
          <button onClick={skill === "atm" ? goToATM : ()=>travel(objective ?? "bank")}>{skill === "atm" ? "برو به دستگاه خودپرداز" : "برو به شعبه یا درس بعدی"}</button>
          <button onClick={()=>setPanel("home-objects")}>وسایل خانه</button>
        </> : <>
          {objective && <button onClick={skill === "atm" ? goToATM : ()=>travel(objective)}>{skill === "transfer" && (transferScene === "wrongRecipient" || transferScene === "wrongAmount") ? "اصلاح انتقال در شعبه" : `تمرین بعدی: ${skill === "atm" ? "دستگاه خودپرداز" : PLACES.find(p=>p.id===objective)?.name}`}</button>}
          {life.parcel && <button onClick={()=>travel("school")}>تحویل به مدرسه</button>}
        </>}
      </div>}
      {editing&&<BuildPanel active={activeFurniture} ghost={ghost} allowed={allowed} choose={chooseFurniture}
        rotate={()=>setGhost(g=>g?{...g,rotation:((g.rotation+1)%4) as Furnishing["rotation"]}:null)}
        commit={()=>{if(ghost)commitFurniture(ghost);}}
        close={()=>{setEditing(false);setGhost(null);setBuildHint(false);}}/>}
      {editing&&buildHint&&<div className="reward-toast" role="status">این جا راه رو می‌بنده. یه خانه خالی دیگه پیدا کن.</div>}
      {(feedback||reward)&&!paused&&<div className="reward-toast life-toast" role="status">{feedback||reward}</div>}
      <div className="town-strip"><span><ShieldCheck size={15}/> محیط تمرینی · پول واقعی نیست</span><span>{editing?"چیدمان خانه":ride&&life.area==="town"?"🚲 دوچرخه‌سواری":"جهت‌ها / WASD · تعامل با E"}</span></div>
    </section>

    <dialog ref={ref} className="modal town-dialog" aria-label="فضای تعامل بازی"
      onCancel={e => { e.preventDefault(); close(); }} onClick={e => { if (e.currentTarget === e.target) close(); }}>
      <div className="modal-inner">
        <button className="close-btn" type="button" aria-label="بستن" onClick={close}><X size={21} /></button>
        {panel && typeof panel === "object" && "id" in panel && building(panel)}
        {panel && typeof panel === "object" && "lesson" in panel && <><LearningJourney key={panel.lesson} initial={panel.lesson} compact />{panel.lesson === "intro" && <button className="outline" onClick={()=>setPanel("bank-life")}>بانک بازی قدیمی</button>}</>}
        {panel && typeof panel === "object" && "job" in panel && <JobPanel key={panel.job} id={panel.job} close={close}
          oldLesson={panel.job==="lemonade"?()=>setPanel({id:"business",name:"غرفه لیموناد"}):undefined}/>}
        {panel && typeof panel === "object" && "object" in panel && (() => {
          const object=life.furniture.find(f=>f.uid===panel.object);
          if(!object)return null;
          const item=FURNITURE[object.kind];
          return <section className="mission-content"><h2>{item.icon} {item.label}</h2>
            {object.kind==="fridge" && <p>🍎 خوراکی خریده‌شده: {fa(life.groceries)} · صبحانه ساده همیشه آماده‌ست.</p>}
            {item.actions.map(id=><button key={id} className="primary" onClick={()=>queueActivity(id,object.uid)}>{ACTIVITIES[id].icon} {ACTIVITIES[id].label}</button>)}
            {!!queue.length&&<p>کار تازه بعد از کار فعلی انجام می‌شه.</p>}
          </section>;
        })()}
        {panel==="home-objects" && <section className="mission-content">
          <h2>وسایل خانه</h2><p>یه وسیله رو انتخاب کن تا کارهاش رو ببینی.</p>
          <div className="build-owned">{life.furniture.map(f=><button className="outline" key={f.uid} onClick={()=>selectObject(f.uid)}>{FURNITURE[f.kind].icon} {FURNITURE[f.kind].label}</button>)}</div>
          <button className="primary" onClick={exitHome}>خروج به شهر</button>
        </section>}
        {panel === "inventory" && <Inventory />}
        {panel === "ledger" && <Ledger />}
        {panel === "help" && <MissionMap travel={id=>travel(id,true)} />}
        {panel === "map" && <LifeMap position={game.position} objective={objective} travel={travel} close={close}/>}
        {panel === "phone" && <LifePhone bank={()=>travel("bank")} oldShop={()=>travel("shopping",true)}/>}
        {panel === "goals" && <GoalPanel />}
        {(panel === "bank-life" || panel==="atm") && <BankLife express={panel==="atm"} ledger={()=>setPanel("ledger")} lesson={()=>setPanel({id:"bank",name:"بانک شهر"})}/>}
        {panel === "daily-shop" && <DailyShop oldShop={()=>setPanel({id:"shopping",name:"فروشگاه"})} job={()=>setPanel({job:"retail"})}/>}
        {panel === "school-life" && <DeliveryPanel school={()=>setPanel({id:"school",name:"مدرسه مالی"})} bakery={()=>setPanel({job:"bakery"})}/>}
        {panel === "settings" && <section className="mission-content"><h2><Settings size={24} /> تنظیمات</h2>
          <button className="outline" onClick={() => setPanel("help")}><Flag size={18} /> سرگرمی‌ها و مأموریت‌های قدیمی</button>
          <button className="outline" onClick={() => setPanel("bank-life")}>بانک بازی قدیمی</button>
          <button className="outline" onClick={() => setPanel("ledger")}><BookOpen size={18} /> دفترچه پول</button>
          <button className="outline" onClick={() => setPanel("reset")}><RotateCcw size={18} /> شروع دوباره</button>
        </section>}
        {panel === "reset" && <section className="mission-content"><h2>شروع دوباره بازی؟</h2>
          <p>اگه از اول شروع کنی، پیشرفت و وسایلت پاک می‌شن.</p>
          <button className="primary" onClick={() => dispatch(resetGame())}>شروع دوباره</button>
          <button className="outline" onClick={close}>ادامه بازی</button>
        </section>}
      </div>
    </dialog>
  </main>;
}

export default function Bankino({ returnPlace }: { returnPlace?: ReturnPlace }) {
  const player = useAppSelector(s => s.game.player);
  return player ? <Town returnPlace={returnPlace} /> : <Welcome />;
}
