"use client";

import { Check, Flag, LockKeyhole, Star, Trophy } from "lucide-react";
import { MISSIONS } from "@/data/missions";
import { useAppSelector } from "@/store/hooks";
import type { PlaceId } from "@/game/city";
import BrandLogo from "./BrandLogo";

const fa = (n: number) => n.toLocaleString("fa-IR");

export default function MissionMap({ travel }: { travel: (place: PlaceId) => void }) {
  const { completed, xp, goalPurchased } = useAppSelector(s => s.game);
  const maxXp = MISSIONS.reduce((sum, m) => sum + m.xp, 0);
  return <section className="mission-content mission-atlas">
    <h2><Flag size={23} /> مأموریت‌های من</h2>
    <div className="atlas-guide"><span aria-hidden="true">🧭</span><p>من مینا، راهنمای شهرم! یه ایستگاه رو انتخاب کن تا راهش رو نشونت بدم.</p></div>
    <div className="atlas-board">
      <ol className="atlas-route">{MISSIONS.map((m, i) => {
        const done = completed.includes(m.id);
        const active = !done && i === completed.length;
        return <li key={m.id} data-status={done ? "done" : active ? "active" : "locked"}>
          <button type="button" disabled={!done && !active} onClick={() => travel(m.id)} aria-label={`${m.name}، ${done ? "تمرین دوباره" : active ? "مسیریابی مأموریت فعال" : "قفل"}`}>
            <span className="node-icon">{m.emoji}<i>{done ? <Check /> : active ? <Star /> : <LockKeyhole />}</i></span>
            <b>{m.name}</b><small>{m.task}</small>
            <span className="node-award"><Star size={13} /> {fa(m.xp)} امتیاز</span>
          </button>
        </li>;
      })}</ol>
    </div>
    <div className="atlas-progress"><Trophy size={21} /><b>{fa(completed.length)} از {fa(MISSIONS.length)} مأموریت</b>
      <progress value={xp} max={maxXp} aria-label="پیشرفت مأموریت‌ها" />
      <small>{fa(xp)} از {fa(maxXp)} امتیاز</small>
    </div>
    {goalPurchased && <p className="notice atlas-badge"><BrandLogo size={47} /> نشان قهرمان مالی · دوچرخه رؤیایی رو خریدی!</p>}
    <details><summary>کنترل‌های شهر</summary><p>با جهت‌ها، WASD یا دکمه‌های نقشه حرکت کن. نزدیک در که شدی، دکمه ورود یا E رو بزن.</p></details>
  </section>;
}
