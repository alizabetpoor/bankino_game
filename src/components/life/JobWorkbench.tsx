"use client";

import { Component, useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { Hand, RotateCcw, Timer } from "lucide-react";
import type { JobId } from "@/game/life";
import { kneadDough, moveAtWork, OVEN_OVER, OVEN_READY, pickAtWork, startWork, tickOven, workOrder, workstation, type WorkState } from "@/game/workbench";
import WorkbenchScene, { workCell } from "./WorkbenchScene";

const fa = (n: number) => n.toLocaleString("fa-IR");
const FALLBACK_ICONS = {
  dough: "🥣", oven: "♨️", basket: "🧺", lemon: "🍋", water: "💧", sugar: "🫙", jug: "🫗",
  glass: "🥤", seed: "🌰", pot: "🪴", parcel: "📦", box: "🗃️", bread: "🥖", bag: "🛍️",
};

class WorkGraphics extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? null : this.props.children; }
}

type Gesture = { id: string; pointer: number; x: number; y: number; kneadX: number; moved: boolean };

export default function JobWorkbench({ id, previous, onComplete }: { id: JobId; previous: number; onComplete: () => void }) {
  const [work, setWork] = useState(() => startWork(id, previous));
  const [drag, setDrag] = useState<string | null>(null);
  const local = useRef(work);
  const gesture = useRef<Gesture | null>(null);
  const suppress = useRef(false);
  const board = useRef<HTMLDivElement>(null);
  const baking = work.ovenMs !== null && work.step === 2 && work.ovenMs < OVEN_OVER;
  const slots = workstation(work);

  const update = useCallback((transform: (state: WorkState) => WorkState) => {
    const current = local.current;
    const updated = transform(current);
    if (updated === current) return;
    local.current = updated;
    setWork(updated);
    if (!current.done && updated.done) onComplete();
  }, [onComplete]);

  useEffect(() => {
    if (!baking) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) update(s => tickOven(s, 100));
    }, 100);
    return () => window.clearInterval(timer);
  }, [baking, update]);

  function begin(event: PointerEvent<HTMLButtonElement>, slotId: string) {
    if (event.button !== 0 || !event.isPrimary) return;
    gesture.current = { id: slotId, pointer: event.pointerId, x: event.clientX, y: event.clientY, kneadX: event.clientX, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function pointerMove(event: PointerEvent<HTMLDivElement>) {
    const moving = gesture.current;
    if (!moving || event.pointerId !== moving.pointer) return;
    if (!moving.moved && Math.hypot(event.clientX - moving.x, event.clientY - moving.y) > 10) {
      moving.moved = true;
      setDrag(moving.id);
    }
    if (moving.moved && board.current) {
      const area = board.current.getBoundingClientRect();
      board.current.style.setProperty("--work-drag-x", `${event.clientX - area.left}px`);
      board.current.style.setProperty("--work-drag-y", `${event.clientY - area.top}px`);
    }
    if (id === "bakery" && local.current.step === 0 && moving.id === "dough" && Math.abs(event.clientX - moving.kneadX) >= 29) {
      moving.kneadX = event.clientX;
      update(kneadDough);
    }
  }

  function release(event: PointerEvent<HTMLDivElement>, cancelled = false) {
    const moving = gesture.current;
    if (!moving || event.pointerId !== moving.pointer) return;
    gesture.current = null;
    setDrag(null);
    if (!moving.moved) return;
    suppress.current = true;
    window.setTimeout(() => { suppress.current = false; }, 0);
    if (cancelled) return;
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-work-slot]");
    if (target && board.current?.contains(target) && target.dataset.workSlot) {
      const to = target.dataset.workSlot;
      update(s => moveAtWork(s, { from: moving.id, to }));
    }
  }

  const dragged = drag && !(id === "bakery" && work.step === 0) ? slots.find(slot => slot.id === drag) : null;
  const order = workOrder(work);
  const oven = work.ovenMs ?? 0;
  const heat = oven >= OVEN_OVER ? "این نان زیاد پخت" : oven >= OVEN_READY ? "وقت برداشتن نان!" : "نان داره می‌پزه";
  return <section className="job-workbench" aria-label="میز بازی">
    <div className="workbrief">
      <div className="work-hint" role="status"><Hand size={19} /><p>{work.note}</p></div>
      {order.length > 0 && <ul className="work-order" aria-label="فهرست کار">{order.map(item => <li key={item}>{item}</li>)}</ul>}
    </div>
    <div ref={board} className={`work-surface ${slots.length > 3 ? "work-surface-double" : ""}`}
      onPointerMove={pointerMove} onPointerUp={release} onPointerCancel={e => release(e, true)}>
      <div className="work-surface-art" aria-hidden="true"><WorkGraphics><WorkbenchScene slots={slots} work={work} /></WorkGraphics></div>
      {slots.map((slot, i) => {
        const { x, y } = workCell(i, slots.length);
        const selected = work.selection === slot.id || drag === slot.id;
        return <button key={slot.id} type="button" className="work-slot" data-work-slot={slot.id}
          data-empty={slot.prop === "parcel" && slot.amount === 0} data-active={!!slot.active} data-drag={drag === slot.id}
          style={{ left: `${x * 100}%`, top: `${y * 100}%` }}
          aria-label={slot.label} aria-pressed={selected}
          onClick={() => { if (!suppress.current) update(s => pickAtWork(s, slot.id)); }}
          onPointerDown={e => begin(e, slot.id)}>
          <span className="work-slot-icon" aria-hidden="true">{FALLBACK_ICONS[slot.prop]}</span>
          <span className="work-slot-caption">{slot.tag && <i style={{ background: slot.tone }}>{slot.tag}</i>}{slot.label}</span>
        </button>;
      })}
      {dragged && <span className="work-ghost" aria-hidden="true">{FALLBACK_ICONS[dragged.prop]} {dragged.label}</span>}
    </div>
    {baking && <div className="work-heat">
      <b><Timer size={17} /> {heat}</b>
      <div className="work-meter" role="meter" aria-label="زمان پخت" aria-valuemin={0} aria-valuemax={OVEN_OVER}
        aria-valuenow={oven} aria-valuetext={heat}>
        <i style={{ left: `${Math.min(99, oven / OVEN_OVER * 100)}%` }} />
      </div>
    </div>}
    <div className="work-footer">
      <small>{id === "bakery" && work.step === 0 ? `روی خمیر دست بکش یا چند بار بزن · ${fa(work.counts.dough ?? 0)} از ۴` : "ابزار رو بکش یا اول ابزار و بعد مقصد رو بزن."}</small>
      <button className="outline" type="button" onClick={() => update(() => startWork(id, previous))}><RotateCcw size={15} /> از اول این نوبت</button>
    </div>
  </section>;
}
