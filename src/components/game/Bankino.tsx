"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Backpack, BookOpen, Check, CircleHelp, Coins, LockKeyhole, MapPin, PiggyBank, RotateCcw, Settings, Smartphone, Star, Trophy, Wallet, X } from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { claimGoal, resetGame, savePosition, startGame, toggleItem } from "@/store/slices/gameSlice";
import { AVATARS, GOAL_PRICE, MISSIONS } from "@/data/missions";
import { ITEMS, type ItemId } from "@/game/items";
import { distance, entrance, PLACES } from "@/game/city";
import type { Avatar } from "@/types/game";
import MissionPanel from "@/components/missions/MissionPanel";
import Shop from "@/components/missions/Shop";
import City, { type CityTarget } from "./City";
import TownPreview from "./TownPreview";

const fa = (n: number) => n.toLocaleString("fa-IR");
type Panel = "ledger" | "inventory" | "phone" | "settings" | "reset" | "help";
type DialogContent = Panel | CityTarget;

function Welcome() {
  const dispatch = useAppDispatch();
  const [avatar, setAvatar] = useState<Avatar>("fox");
  const [nickname, setNickname] = useState("");
  return <main className="welcome-shell">
    <header className="landing-brand"><span className="brand-mark">ب</span><strong>دنیای بانکینو</strong></header>
    <section className="welcome">
      <div className="welcome-form">
        <h1>ماجراجویی در <em>شهر بانکینو</em></h1>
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
      <div className="town-preview"><TownPreview avatar={avatar} /><span><MapPin size={16} /> میدان آفتاب</span></div>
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
  return <section className="mission-content">
    <h2><Backpack size={23} /> کوله من</h2>
    {!item ? <p className="notice">کوله‌ات خالیه. بعد از خرید، وسیله‌ات اینجا میاد.</p> : <>
      <div className="inventory-grid">{ids.map(key => <button key={key} type="button" aria-pressed={key === id} onClick={() => setSelected(key)}>
        <span>{ITEMS[key].image}</span><b>{ITEMS[key].name}</b>
        <small>{fa(game.inventory[key] ?? 0)} عدد {game.equipped.includes(key) && "· در حال استفاده"}</small>
      </button>)}</div>
      <p>{item.description}</p>
      <small>{item.category} · {fa(item.purchasePrice)} سکه</small>
      <button className="primary" onClick={() => dispatch(toggleItem(id))}>
        {id === "bicycle" ? (equipped ? "پیاده شو" : "سوار شو") : equipped ? "بردار" : "استفاده کن"}
      </button>
    </>}
  </section>;
}

function Ledger() {
  const game = useAppSelector(s => s.game);
  return <section className="ledger"><h2><Wallet size={24} /> دفترچه پول من</h2>
    <div className="ledger-balances"><div>موجودی حساب<b>{fa(game.wallet)} سکه</b></div><div>پس‌انداز<b>{fa(game.savings)} سکه</b></div></div>
    {!game.transactions.length ? <p>هنوز تراکنشی انجام ندادی.</p> : game.transactions.map((t, i) => <div className="ledger-row" key={i}>
      <span>{t.title}<small>{t.account === "wallet" ? "حساب" : "قلک"}</small></span>
      <b className={t.amount >= 0 ? "positive" : "negative"} dir="ltr">{t.amount >= 0 ? "+" : ""}{fa(t.amount)}</b>
    </div>)}
  </section>;
}

function Journey() {
  const game = useAppSelector(s => s.game);
  return <section className="mission-content">
    <h2><CircleHelp size={24} /> راهنمای شهر</h2>
    <p>با جهت‌ها، WASD یا دکمه‌های روی نقشه حرکت کن. می‌تونی مقصدت رو هم روی شهر لمس کنی. نزدیک در که شدی، دکمه ورود یا E رو بزن.</p>
    <p><Star size={16} /> ستاره طلایی، مقصد بعدی رو نشون می‌ده.</p>
    <h3><Trophy size={20} /> مسیر یادگیری · {fa(game.xp)} امتیاز</h3>
    <ul className="mission-list">{MISSIONS.map(m => <li key={m.id}><span>{m.emoji}</span>{m.task}{game.completed.includes(m.id) ? <Check size={18} aria-label="انجام شد" /> : <LockKeyhole size={16} aria-label="در انتظار" />}</li>)}</ul>
    {game.goalPurchased && <p className="notice">🏅 نشان قهرمان مالی · دوچرخه رؤیایی رو خریدی!</p>}
  </section>;
}

function Town({ returnToShop }: { returnToShop?: boolean }) {
  const game = useAppSelector(s => s.game);
  const dispatch = useAppDispatch();
  const player = game.player!;
  const [panel, setPanel] = useState<DialogContent | null>(() => {
    const shop = PLACES.find(p => p.id === "shopping")!;
    return returnToShop && distance(game.position, entrance(shop)) < 60 && (game.order || game.completed.includes("budget")) ? { id: shop.id, name: shop.name } : null;
  });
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
  }, [paused]);

  useEffect(() => {
    const prev = rewardState.current;
    const value = !prev.bike && game.goalPurchased ? "🏅 دوچرخه‌ات آماده‌ست!" :
      game.wallet > prev.wallet ? `🪙 +${fa(game.wallet - prev.wallet)} سکه · +${fa(game.xp - prev.xp)} امتیاز` :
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
      return mission.id === "shopping" ? <Shop close={close} /> : <MissionPanel id={mission.id} close={close} />;
    }
    const goalReady = !next && game.savings >= GOAL_PRICE;
    if (target.id === "savings") return <section className="mission-content">
      <h2>ایستگاه دوچرخه</h2><div className="bike-hero">🚲</div><h3>دوچرخه رؤیایی · {fa(GOAL_PRICE)} سکه</h3>
      <progress aria-label="پس‌انداز دوچرخه" value={game.goalPurchased ? GOAL_PRICE : Math.min(GOAL_PRICE, game.savings)} max={GOAL_PRICE} />
      {game.goalPurchased ? <><p className="notice">🏅 دوچرخه مال توئه! برو توی کوله و امتحانش کن.</p><button className="primary" onClick={() => setPanel("inventory")}>باز کردن کوله</button></> :
        <><p>{fa(game.savings)} سکه توی قلک داری. {goalReady ? "پول دوچرخه آماده‌ست!" : "مأموریت‌های شهر رو کامل کن تا بتونی دوچرخه‌ات رو بگیری."}</p>
          <button className="primary" disabled={!goalReady} onClick={() => dispatch(claimGoal())}>خرید از قلک</button></>}
    </section>;
    return <section className="mission-content"><h2>{target.name}</h2>
      <p>{target.id === "home" ? `خوش اومدی ${player.nickname}! از خونه می‌تونی کوله‌ات رو برداری.` :
        target.id === "school" ? "امروز درباره فرق چیزهایی که لازم داریم و چیزهایی که دوست داریم حرف می‌زنیم. تو چه مثالی داری؟" :
        target.id === "park" ? "یه نفس تازه کن و دور میدان بگرد. اگه دوچرخه داری، اینجا جای خوبی برای امتحانشه!" :
        "کارگاه هنوز در حال ساخته شدنه. بعداً دوباره سر بزن!"}</p>
      <button className="primary" onClick={target.id === "home" ? () => setPanel("inventory") : close}>{target.id === "home" ? "باز کردن کوله" : "ادامه گردش"}</button>
    </section>;
  }

  return <main className="play-shell">
    <header className="game-hud">
      <div className="player-tag"><span>{avatar.emoji}</span><div><b>{player.nickname}</b><small>سطح {fa(level)} · {fa(game.xp)} XP</small>
        <progress value={game.xp} max={100} aria-label="امتیاز تجربه" /></div></div>
      <div className="game-balances">
        <button onClick={() => setPanel("ledger")} aria-label="موجودی حساب و دفترچه پول"><Coins size={19} /><b>{fa(game.wallet)}</b><span>سکه</span></button>
        <button onClick={() => setPanel("ledger")} aria-label="پس‌انداز و دفترچه پول"><PiggyBank size={20} /><b>{fa(game.savings)}</b><span>قلک</span></button>
      </div>
      <nav className="hud-tools" aria-label="ابزار بازی">
        <button onClick={() => setPanel("inventory")} title="کوله من" aria-label="کوله من"><Backpack size={21} /></button>
        <button onClick={() => setPanel("phone")} title="گوشی مجازی" aria-label="گوشی مجازی"><Smartphone size={21} /></button>
        <button onClick={() => setPanel("help")} title="راهنمای شهر" aria-label="راهنمای شهر"><CircleHelp size={21} /></button>
        <button onClick={() => setPanel("settings")} title="تنظیمات" aria-label="تنظیمات"><Settings size={21} /></button>
      </nav>
    </header>

    <section className="town-viewport" aria-label="دنیای بانکینو">
      <City start={game.position} avatar={player.avatar} bike={ride} helmet={game.equipped.includes("helmet")} light={game.equipped.includes("light")}
        paused={paused} objective={objective} onPosition={p => dispatch(savePosition(p))} onEnter={setPanel} />
      <div className="quest-chip">
        <span>{next?.emoji ?? (game.goalPurchased ? "🏅" : "🚲")}</span>
        <div><small>{objective ? "مقصد بعدی" : "گردش آزاد"}</small><b>{next?.name ?? (game.goalPurchased ? "قهرمان مالی" : "ایستگاه دوچرخه")}</b>
          {next && <small>{next.task}</small>}</div>
      </div>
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
        {panel === "help" && <Journey />}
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

export default function Bankino({ returnToShop }: { returnToShop?: boolean }) {
  const player = useAppSelector(s => s.game.player);
  return player ? <Town returnToShop={returnToShop} /> : <Welcome />;
}
