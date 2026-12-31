"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Backpack, BookOpen, Coins, Flag, LockKeyhole, MapPin, PiggyBank, RotateCcw, Settings, Smartphone, Wallet, X } from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { resetGame, savePosition, startGame, toggleItem } from "@/store/slices/gameSlice";
import { AVATARS, GOAL_PRICE, MISSIONS } from "@/data/missions";
import { ITEMS, type ItemId } from "@/game/items";
import { distance, entrance, PLACES, type PlaceId } from "@/game/city";
import type { Avatar } from "@/types/game";
import MissionPanel from "@/components/missions/MissionPanel";
import Shop from "@/components/missions/Shop";
import City, { type CityTarget } from "./City";
import BrandLogo from "./BrandLogo";
import MissionMap from "./MissionMap";
import TownPreview from "./TownPreview";
import BikeStation from "@/components/missions/BikeStation";
import { School, Workshop } from "@/components/missions/SideActivities";

const fa = (n: number) => n.toLocaleString("fa-IR");
type Panel = "ledger" | "inventory" | "phone" | "settings" | "reset" | "help";
type DialogContent = Panel | CityTarget;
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
        <p>توی شهر بگرد، سکه دربیار و با پس‌اندازت دوچرخه بخر!</p>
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
  const dispatch = useAppDispatch();
  const player = game.player!;
  const [panel, setPanel] = useState<DialogContent | null>(() => {
    const place = PLACES.find(p => p.id === returnPlace);
    return place && distance(game.position, entrance(place)) < 60 && game.completed.includes("budget") ? { id: place.id, name: place.name } : null;
  });
  const [destination, setDestination] = useState<{ id: PlaceId } | null>(null);
  function travel(id: PlaceId) {
    setPanel(null);
    setDestination({ id });
  }

  const [reward, setReward] = useState("");
  const ref = useRef<HTMLDialogElement>(null);
  const rewardState = useRef({ wallet: game.wallet, xp: game.xp, bike: game.goalPurchased });
  const paused = panel !== null;
  const next = MISSIONS[game.completed.length];
  const objective = next?.id ?? (game.goalPurchased ? null : "savings");
  const ride = game.equipped.includes("bicycle");
  const level = Math.floor(game.xp / 20) + 1;
  const close = () => setPanel(null);
  const avatar = AVATARS.find(a => a.id === player.avatar)!;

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
    if ("text" in target) return <section className="mission-content"><h2>{target.name}</h2><p className="npc-dialog">{target.text}</p><button className="primary" onClick={close}>باشه!</button></section>;
    const mission = MISSIONS.find(m => m.id === target.id);
    if (mission) {
      if (!(next?.id === mission.id || game.completed.includes(mission.id))) return <section className="mission-content">
        <h2>{mission.name}</h2><p>اول سراغ «{next?.name}» برو. ستاره طلایی روی نقشه پیداش می‌کنه.</p><button className="outline" onClick={close}>بازگشت به شهر</button>
      </section>;
      return mission.id === "shopping" ? <Shop close={close} /> : <MissionPanel key={mission.id} id={mission.id} close={close} ledger={() => setPanel("ledger")} />;
    }
    if (target.id === "savings") return <BikeStation openInventory={() => setPanel("inventory")} />;
    if (target.id === "school") return <School close={close} />;
    if (target.id === "future") return <Workshop travel={() => travel("school")} />;
    return <section className="mission-content"><h2>{target.name}</h2>
      <p>{target.id === "home" ? `خوش اومدی ${player.nickname}! از خونه می‌تونی کوله‌ات رو برداری.` :
        "یه نفس تازه کن و دور میدان بگرد. اگه دوچرخه داری، اینجا جای خوبی برای امتحانشه!"}</p>
      <button className="primary" onClick={target.id === "home" ? () => setPanel("inventory") : close}>{target.id === "home" ? "باز کردن کوله" : "ادامه گردش"}</button>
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
        <button onClick={() => setPanel("help")} title="مأموریت‌های من" aria-label="مأموریت‌های من"><Flag size={21} /></button>
        <button onClick={() => setPanel("settings")} title="تنظیمات" aria-label="تنظیمات"><Settings size={21} /></button>
      </nav>
    </header>

      <City start={game.position} avatar={player.avatar} bike={ride} helmet={game.equipped.includes("helmet")} light={game.equipped.includes("light")}
        kite={game.equipped.includes("kite")} packageHeld={game.delivery === "carrying"}
        paused={paused} objective={objective} destination={destination} onPosition={p => dispatch(savePosition(p))} onEnter={setPanel} />
      <button className="quest-chip" onClick={() => objective ? travel(objective) : setPanel("help")}>
        <Flag size={22} /><span>{next ? `به ${next.name} برو` : objective ? "به ایستگاه دوچرخه برو" : "قهرمان مالی"}</span><ArrowLeft size={18} />
      </button>
      {reward && <div className="reward-toast" role="status">{reward}</div>}
      <div className="town-strip"><span><MapPin size={15} /> شهر بانکینو</span><span>{ride ? "🚲 دوچرخه‌سواری" : "جهت‌ها / WASD · ورود با E"}</span></div>
    </section>

    <dialog ref={ref} className="modal town-dialog" aria-label="فضای تعامل بازی"
      onCancel={e => { e.preventDefault(); close(); }} onClick={e => { if (e.currentTarget === e.target) close(); }}>
      <div className="modal-inner">
        <button className="close-btn" type="button" aria-label="بستن" onClick={close}><X size={21} /></button>
        {panel && typeof panel === "object" && building(panel)}
        {panel === "inventory" && <Inventory />}
        {panel === "ledger" && <Ledger />}
        {panel === "help" && <MissionMap travel={travel} />}
        {panel === "phone" && <section className="mission-content"><h2><Smartphone size={24} /> گوشی مجازی</h2>
          <p>وقتی توی درگاه رمز بگیری، پیامک تمرینی اینجا روی گوشی بازی ظاهر می‌شه.</p>
          {game.completed.includes("security") && <p className="notice">یادآوری کارآگاه شهر: رمزت رو برای کسی نفرست.</p>}
        </section>}
        {panel === "settings" && <section className="mission-content"><h2><Settings size={24} /> تنظیمات</h2>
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
