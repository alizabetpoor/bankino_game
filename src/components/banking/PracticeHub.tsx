"use client";

import Link from "next/link";
import { BadgeCheck, Mail, ShieldCheck, UserRound } from "lucide-react";
import { SKILLS } from "@/game/learning";
import { useAppSelector } from "@/store/hooks";
import VirtualCard from "@/components/missions/VirtualCard";

export default function PracticeHub({ view }: { view: "messages" | "profile" }) {
  const player = useAppSelector(s => s.game.player);
  const completed = useAppSelector(s => s.learning.completed);
  return <main className="bank-content"><p className="bank-env practice-env"><ShieldCheck size={17} /> محیط تمرینی — پول واقعی نیست</p>
    {view === "messages" ? <>
      <h1>پیام‌ها</h1><section className="bank-paper"><h2><Mail size={20} /> پیام مهتاب از شعبه بانکینو</h2><p>سلام! وقتی پولی می‌فرستی، اول اسم گیرنده و مبلغ رو نگاه کن. اگه چیزی جور نبود، تأیید نکن.</p><Link className="outline" href="/learn?skill=security">رفتن به تمرین امنیت</Link></section>
      <section className="bank-paper"><h2>خبر درخواست‌های نمایشی</h2><p>برای دیدن نتیجه درخواست خرید یا انتقال نمایشی به بانک من برو.</p><Link className="outline" href="/bank">بانک من · نسخه نمایشی</Link></section>
    </> : <>
      <h1>پروفایل من</h1><section className="bank-paper"><h2><UserRound size={20} /> {player?.nickname ?? "بانکدار تازه‌کار"}</h2><p>اسم بازی و نشان‌های تمرینی فقط توی این مرورگر ذخیره می‌شن.</p></section>
      <section className="bank-paper"><h2>کارت بانکی من</h2><p>این کارت فقط برای تمرینه و به حساب واقعی وصل نیست.</p>{!player && <Link className="outline" href="/game">ساخت پروفایل بازی برای ثبت اسم</Link>}<VirtualCard interactive /></section>
      <section className="bank-paper"><h2><BadgeCheck size={20} /> نشان‌های بانکی من</h2>{completed.length ? <ul className="bank-list">{SKILLS.filter(([id]) => completed.includes(id)).map(([id, title]) => <li key={id}><BadgeCheck size={18} /> {title}</li>)}</ul> : <p>هنوز نشانی نگرفتی. اولین تمرین توی شعبه منتظرته.</p>}<Link className="outline" href="/learn">رفتن به مسیر یادگیری</Link></section>
    </>}
  </main>;
}
