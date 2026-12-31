import Link from "next/link";
import BrandLogo from "@/components/game/BrandLogo";

const links = [
  ["/game", "دنیای بازی"], ["/bank", "بانک من"], ["/learn", "مسیر یادگیری"],
  ["/marketplace", "فروشگاه"], ["/learn?skill=savings", "هدف‌های پس‌انداز"], ["/messages", "پیام‌ها"], ["/profile", "پروفایل من"],
];

export function ChildNav({ active }: { active?: string }) {
  return <header className="bank-nav"><Link href="/" className="bank-brand"><BrandLogo size={46} /><strong>بانکینو</strong></Link>
    <nav aria-label="بخش‌های بانکینو">{links.map(([href, title]) => <Link key={href} href={href} aria-current={active === href ? "page" : undefined}>{title}</Link>)}</nav>
  </header>;
}
