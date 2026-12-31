import { CreditCard } from "lucide-react";
import { VIRTUAL_CARD } from "@/game/payment";

export default function VirtualCard({ nickname }: { nickname?: string }) {
  return <div className="virtual-card">
    <div><b>کارت بازی بانکینو</b><CreditCard size={22} /></div>
    <span className="card-medal" aria-hidden="true">✦</span>
    <span className="chip" aria-hidden="true">▤</span>
    <strong dir="ltr">{VIRTUAL_CARD.number.match(/.{4}/g)?.join(" ")}</strong>
    <div>
      <span>{nickname}</span>
      <span dir="ltr">CVV2 {VIRTUAL_CARD.cvv}</span>
      <span dir="ltr">{VIRTUAL_CARD.month} / {VIRTUAL_CARD.year}</span>
    </div>
    <small>فقط برای بازی</small>
  </div>;
}

