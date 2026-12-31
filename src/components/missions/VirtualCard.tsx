"use client";

import { useState, type ReactNode } from "react";
import { CreditCard, RotateCw } from "lucide-react";
import BrandLogo from "@/components/game/BrandLogo";
import { expirationDisplay, VIRTUAL_CARD } from "@/game/payment";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { chooseCardDesign } from "@/store/slices/gameSlice";
import type { CardDesign } from "@/types/game";

export type CardField = "number" | "expiration" | "cvv" | "pin" | "otp";
const details: Record<CardField, [string, string]> = {
  number: ["شماره کارت", "این شماره مخصوص کارت تمرینی توئه. شماره کارت واقعی رو اینجا وارد نکن."],
  expiration: ["تاریخ انقضا", "این تاریخ نشون می‌ده کارت تا کی اعتبار داره. سال سمت چپ و ماه سمت راسته."],
  cvv: ["CVV2", "این کد برای بعضی خریدهای اینترنتی به کار می‌ره. اون رو به آدم‌های ناشناس نده."],
  pin: ["رمز اول", "رمز اول برای کارهایی مثل ورود به خودپردازه. رمز واقعی رو به کسی نگو."],
  otp: ["رمز پویا", "رمز پویا برای یک پرداخت و مدت کوتاهه. هیچ‌وقت اون رو توی پیام نفرست."],
};
const designs: [CardDesign, string][] = [["coast", "ساحل فیروزه‌ای"], ["sunset", "غروب مرجانی"], ["night", "شب ستاره‌ای"]];

export default function VirtualCard({ interactive = false, onField, cardholder }: { interactive?: boolean; onField?: (field: CardField) => void; cardholder?: string }) {
  const player = useAppSelector(state => state.game.player);
  const dispatch = useAppDispatch();
  const [back, setBack] = useState(false);
  const [field, setField] = useState<CardField | null>(null);
  const [open, setOpen] = useState(false);
  const selected = player?.cardDesign ?? "coast";
  const pick = (key: CardField) => { setField(key); onField?.(key); };
  function spot(key: CardField, value: ReactNode) {
    return interactive || onField ? <button className="card-spot" type="button" aria-label={details[key][0]} aria-pressed={field === key} onClick={() => pick(key)}>{value}</button> : value;
  }
  const number = <bdi dir="ltr" className="card-number">{VIRTUAL_CARD.number.match(/.{4}/g)?.join(" ")}</bdi>;
  const expiry = <bdi dir="ltr" data-card-expiry aria-label={`سال ${VIRTUAL_CARD.expirationYear}، ماه ${VIRTUAL_CARD.expirationMonth}`}>{expirationDisplay(VIRTUAL_CARD)}</bdi>;
  const cvv = <bdi dir="ltr">CVV2 {VIRTUAL_CARD.cvv}</bdi>;
  return <div className="card-widget">
    <article key={back ? "back" : "front"} className="virtual-card" data-card-design={selected} data-card-back={back || undefined} aria-label={back ? "پشت کارت تمرینی بانکینو" : "روی کارت تمرینی بانکینو"}>
      <header><BrandLogo size={36} /><div><b>بانکینو</b><small>کارت بانکی تمرینی</small></div><CreditCard aria-hidden="true" size={23} /></header>
      {back ? <><div className="card-stripe" aria-hidden="true" /><div className="card-meta">{spot("cvv", cvv)}<span>فقط برای آموزش</span></div></> : <>
        <span className="bank-card-chip" aria-hidden="true" />
        {spot("number", number)}
        <div className="card-meta"><span className="card-holder"><small>دارنده کارت</small><bdi>{player?.nickname || cardholder || "نام پروفایل ثبت نشده"}</bdi></span><span><small>انقضا · سال / ماه</small>{spot("expiration", expiry)}</span></div>
        <div className="card-meta"><small>وضعیت: آماده تمرین</small>{spot("cvv", cvv)}</div>
      </>}
    </article>
    {(interactive || onField) && <div className="card-tools">
      <div className="bank-actions"><button className="outline" type="button" onClick={() => setBack(!back)}><RotateCw size={15} /> {back ? "روی کارت" : "پشت کارت"}</button>
        {interactive && <button className="outline" type="button" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "بستن جزئیات" : "جزئیات و طرح کارت"}</button>}</div>
      {open && <><div className="bank-actions">{(Object.keys(details) as CardField[]).map(key => <button className="outline" type="button" key={key} aria-pressed={field === key} onClick={() => pick(key)}>{details[key][0]}</button>)}</div>
        {player && <div className="bank-actions" aria-label="طرح کارت">{designs.map(([id, label]) => <button className="outline" type="button" key={id} aria-pressed={selected === id} onClick={() => dispatch(chooseCardDesign(id))}>{label}</button>)}</div>}</>}
      {field && <p className="bank-feedback" role="status">{details[field][1]}</p>}
    </div>}
  </div>;
}
