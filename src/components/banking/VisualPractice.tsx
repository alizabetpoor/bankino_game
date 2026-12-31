"use client";

import { ArrowDownLeft, ArrowUpRight, Coins, CreditCard, PiggyBank, ReceiptText } from "lucide-react";
import { useState } from "react";

import type { LessonEntry } from "@/game/learning";

export function TransactionSort({ outgoing, incoming, onComplete }: { outgoing: LessonEntry; incoming: LessonEntry; onComplete: () => void }) {
  const examples = [{ id: "incoming", entry: incoming, direction: "in" }, { id: "outgoing", entry: outgoing, direction: "out" }] as const;
  const [active, setActive] = useState<string | null>(null);
  const [sorted, setSorted] = useState<string[]>([]);
  const [feedback, setFeedback] = useState("");
  function move(id: string | null, direction: "in" | "out") {
    const item = examples.find(example => example.id === id);
    if (!item || sorted.includes(item.id)) return;
    if (item.direction !== direction) { setFeedback("ببین این رسید می‌گه پول به حساب اضافه شد یا از حساب رفت."); return; }
    setSorted([...sorted, item.id]);
    setActive(null);
    setFeedback(direction === "in" ? "درسته؛ این پول وارد حساب شد." : "درسته؛ پول دفتر از حساب خارج شد.");
  }
  return <section className="bank-ticket bank-visual-practice"><h3>رسیدها رو دسته‌بندی کن</h3><p>هر رسید رو بگیر و جابه‌جا کن، یا اول رسید و بعد مقصد رو بزن.</p>
    <div className="bank-actions">{examples.filter(item => !sorted.includes(item.id)).map(item => <button className="outline" type="button" key={item.id} aria-pressed={active === item.id} draggable
      onDragStart={event => { event.dataTransfer.setData("text/plain", item.id); event.dataTransfer.effectAllowed = "move"; setActive(item.id); }} onClick={() => setActive(item.id)}><ReceiptText size={18} aria-hidden="true" /> {item.entry.title} · {Math.abs(item.entry.amount).toLocaleString("fa-IR")} سکه بازی</button>)}</div>
    <div className="bank-compare">{(["in", "out"] as const).map(direction => {
      const Icon = direction === "in" ? ArrowDownLeft : ArrowUpRight;
      const item = examples.find(item => item.direction === direction && sorted.includes(item.id));
      return <button className="outline visual-drop" type="button" key={direction} onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); move(event.dataTransfer.getData("text/plain"), direction); }} onClick={() => move(active, direction)}><Icon size={21} aria-hidden="true" /> {direction === "in" ? "پول وارد شده" : "پول خارج شده"}{item && <small>{item.entry.title}</small>}</button>;
    })}</div>
    <p role="status">{feedback}</p>
    {sorted.length === examples.length && <button className="primary" type="button" onClick={onComplete}>هر دو رسید درستن؛ گرفتن نشان</button>}
  </section>;
}

export function SavingsDrop({ onSave }: { onSave: () => void }) {
  return <div className="bank-actions visual-savings"><button className="outline" type="button" draggable onDragStart={event => { event.dataTransfer.setData("application/x-bankino-savings", "10"); event.dataTransfer.effectAllowed = "move"; }} onClick={onSave}><Coins size={22} aria-hidden="true" /> کنار گذاشتن ۱۰ سکه بازی</button>
    <button className="outline visual-drop" type="button" onDragOver={event => { if (event.dataTransfer.types.includes("application/x-bankino-savings")) event.preventDefault(); }} onDrop={event => { event.preventDefault(); if (event.dataTransfer.getData("application/x-bankino-savings") === "10") onSave(); }} onClick={onSave}><PiggyBank size={24} aria-hidden="true" /> گذاشتن سکه در قلک</button></div>;
}

export function AtmIllustration({ step }: { step: number }) {
  return <div className="practice-atm" aria-hidden="true">
    <div className="practice-atm-screen">{step < 2 ? <CreditCard /> : <Coins />}</div>
    <div className="practice-atm-slot" />
    {step === 1 && <CreditCard className="practice-atm-insert" />}
    {step === 4 && <ReceiptText className="practice-atm-print" />}
  </div>;
}
