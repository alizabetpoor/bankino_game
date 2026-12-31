import Link from "next/link";
import { BookOpen, Gamepad2, Landmark, ShieldCheck } from "lucide-react";
import { ChildNav } from "@/components/banking/PlatformShell";

export default function Home() {
  return <div className="bank-page"><ChildNav /><main className="bank-content">
    <section className="bank-hero"><div><p className="bank-kicker">شهر یادگیری بانکینو</p><h1>بانکداری رو<br />با بازی یاد بگیر</h1><p>تو شهر راه بیفت، یه حساب تمرینی باز کن و یاد بگیر چطور پول بفرستی، خرید کنی یا برای هدفت پس‌انداز کنی.</p><Link href="/game" className="primary">بریم شعبه بانکینو</Link></div><div className="bank-hero-art" aria-hidden="true" /></section>
    <section className="bank-grid bank-portal" aria-label="سه قدم برای یادگیری">
      <Link href="/game" className="bank-paper"><Gamepad2 /><h2>دنیای بازی</h2><p>به شعبه برو و با مهتاب آشنا شو.</p><small>محیط تمرینی · سکه بازی</small></Link>
      <Link href="/learn" className="bank-paper"><BookOpen /><h2>مسیر یادگیری</h2><p>تمرین کن و برای هر مهارت یه نشان بگیر.</p><small>بدون کار کردن یا جمع کردن سکه</small></Link>
      <Link href="/bank" className="bank-paper"><Landmark /><h2>بانک من</h2><p>با خانواده، درخواست بانکی یا خرید نمایشی رو امتحان کن.</p><small>نسخه نمایشی · بدون پول واقعی</small></Link>
    </section>
    <footer className="bank-parent-entry"><ShieldCheck size={18} /><Link href="/parents">ورود جداگانه والدین و ارائه‌دهندگان</Link></footer>
  </main></div>;
}
