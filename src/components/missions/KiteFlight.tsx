import { useEffect, useRef, useState } from "react";
import { useAppSelector } from "@/store/hooks";
import { FLIGHT_GOAL, FLIGHT_START, FLIGHT_WIND, KITE_SHAPES, steerKite } from "@/game/kites";
import { KitePreview } from "./KitePreview";
import styles from "./KiteWorkbench.module.scss";

export function KiteFlight() {
  const kites = useAppSelector(s => s.game.kiteWorkshop.kites).filter(kite => !kite.sale);
  const [selected, select] = useState<number>();
  const [flight, setFlight] = useState<typeof FLIGHT_START>();
  const steadyButton = useRef<HTMLButtonElement>(null);
  const flying = !!flight && flight.steady < FLIGHT_GOAL;
  useEffect(() => { if (flying) steadyButton.current?.focus({ preventScroll: true }); }, [flying]);
  const kite = kites.find(item => item.id === selected) ?? kites.at(-1);
  if (!kite) return <p>برای امتحان بادبادک در پارک، اول یکی در کارگاه بساز و نگهش دار.</p>;
  const wind = FLIGHT_WIND[(flight?.gust ?? 0) % FLIGHT_WIND.length];
  const complete = (flight?.steady ?? 0) >= FLIGHT_GOAL;
  const guide = (input: -1 | 0 | 1) => setFlight(current => current && steerKite(current, input));
  return <section className={styles.workbench} aria-label="پرواز آزمایشی بادبادک" onKeyDown={e => {
    if (!flying || e.target instanceof HTMLSelectElement) return;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight" || e.key === "ArrowDown") {
      e.preventDefault();
      guide(e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0);
    }
  }}>
    <h3>پرواز آزمایشی بادبادک</h3>
    <label className={styles.field}>بادبادک<select value={kite.id} onChange={e => { select(Number(e.target.value)); setFlight(undefined); }}>
      {kites.map(item => <option key={item.id} value={item.id}>{KITE_SHAPES[item.design.shape].label} {item.id.toLocaleString("fa-IR")}</option>)}
    </select></label>
    <div className={styles.flightSky} aria-hidden="true">
      <div className={styles.windStreak} data-left={wind < 0} />
      <div className={styles.flyingKite} style={{ transform: `translateX(${(flight?.position ?? 0) * 26}px) translateY(${flight ? -13 : 28}px) rotate(${(flight?.position ?? 0) * 7}deg)` }}>
        <KitePreview design={kite.design} />
      </div>
    </div>
    {!flight || complete ? <>
      {complete && <p role="status" className="notice">آفرین! بادبادکت رو وسط آسمون نگه داشتی.</p>}
      <button className="primary" onClick={() => setFlight(FLIGHT_START)}>{complete ? "دوباره پرواز کن" : "بادبادک رو هوا کن"}</button>
      <small>بدون هزینه و جریمه. دکمه‌ها یا کلیدهای چپ، راست و پایین رو بزن.</small>
    </> : <>
      <p role="status">باد به {wind < 0 ? "چپ" : "راست"} می‌وزه. بادبادک {flight.position < 0 ? "سمت چپه" : flight.position > 0 ? "سمت راسته" : "در مرکز آسمونه"}.</p>
      <progress aria-label="پرواز باثبات" value={flight.steady} max={FLIGHT_GOAL} />
      <div className={styles.flightControls} dir="ltr">
        <button className="outline" onClick={() => guide(-1)}>← چپ</button>
        <button className="outline" ref={steadyButton} onClick={() => guide(0)}>ثابت</button>
        <button className="outline" onClick={() => guide(1)}>راست →</button>
      </div>
    </>}
  </section>;
}
