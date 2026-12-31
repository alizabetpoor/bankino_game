import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { finishWorkshopKite, sellKite } from "@/store/slices/gameSlice";
import {
  DEFAULT_KITE, KITE_COLORS, KITE_FRAMES, KITE_PATTERNS, KITE_RIBBONS, KITE_SHAPES, KITE_STEPS, KITE_STICKERS,
  KITE_STRINGS, KITE_SURFACES, KITE_TOOLS, KITE_TOOL_STEPS, WORKSHOP_LIMIT, WORKSHOP_START_BALANCE,
  materialCost, workshopStatement, type KiteDesign,
} from "@/game/kites";
import { KitePreview } from "./KitePreview";
import styles from "./KiteWorkbench.module.scss";

const fa = (n: number) => n.toLocaleString("fa-IR");
const stepLabel = {
  shape: "شکل بادبادکت رو انتخاب کن", surface: "روکش رو انتخاب کن", frame: "جنس قاب رو انتخاب کن",
  assemble: "قاب رو سرهم کن", attach: "روکش رو برش بزن و بچسبون", string: "نخ رو انتخاب کن",
  decorate: "دُم و تزئینات رو اضافه کن", paint: "بادبادکت رو رنگ کن", review: "خرید مواد رو بررسی کن",
};
const toolInstructions = {
  ruler: "با خط‌کش اندازه بگیر.", tape: "با نوار چسب میله‌ها رو به هم وصل کن.",
  pencil: "با مداد دور قاب خط بکش.", scissors: "با قیچی از روی خط ببر.", glue: "با چسب روکش رو به قاب بچسبون.",
};

function choices<T extends string, V>(catalog: Record<T, V>) {
  return Object.entries(catalog) as [T, V][];
}

function PickList<T extends string>({ label, value, options, onPick }: {
  label: string; value: T; options: [T, string][]; onPick: (id: T) => void;
}) {
  return <label className={styles.field}>{label}<select value={value} onChange={e => onPick(e.currentTarget.value as T)}>
    {options.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
  </select></label>;
}

function Tile({ children, selected, onClick }: { children: ReactNode; selected?: boolean; onClick: () => void }) {
  return <button type="button" className={styles.tile} aria-pressed={selected} onClick={onClick}>{children}</button>;
}

export function KiteWorkbench({ view, setView, visitPark }: {
  view: "build" | "gallery"; setView: (value: "build" | "gallery") => void; visitPark?: () => void;
}) {
  const workshop = useAppSelector(s => s.game.kiteWorkshop);
  const dispatch = useAppDispatch();
  const [design, setDesign] = useState(DEFAULT_KITE);
  const [stepIndex, setStepIndex] = useState(0);
  const [toolIndex, setToolIndex] = useState(0);
  const [toolFeedback, setToolFeedback] = useState("");
  const [selected, selectKite] = useState<number>();
  const [notice, setNotice] = useState("");
  const [showStatement, setShowStatement] = useState(false);
  const [saleId, confirmSale] = useState<number>();
  const [reserve, setReserve] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const step = KITE_STEPS[stepIndex];
  const toolSequence = step === "assemble" || step === "attach" ? KITE_TOOL_STEPS[step] : null;
  const expected = toolSequence?.[toolIndex];
  const { balance, entries } = workshopStatement(workshop);
  const cost = materialCost(design);
  const inspected = workshop.kites.find(kite => kite.id === selected) ?? workshop.kites.at(-1);
  const canCraft = balance - cost >= (reserve ? 10 : 0) && workshop.kites.length < WORKSHOP_LIMIT;
  const colors = choices(KITE_COLORS).map(([id, color]): [typeof id, string] => [id, color.label]);

  useEffect(() => {
    if (view === "build" && stepIndex > 0) headingRef.current?.focus();
  }, [stepIndex, view]);

  function update<K extends keyof KiteDesign>(key: K, value: KiteDesign[K]) {
    setDesign(current => ({ ...current, [key]: value }));
  }

  function go(index: number) {
    setStepIndex(index);
    setToolIndex(0);
    setToolFeedback("");
  }

  function finish() {
    if (!canCraft) return;
    const id = workshop.kites.length + 1;
    dispatch(finishWorkshopKite({ id, design }));
    selectKite(id);
    confirmSale(undefined);
    setNotice(`بادبادکت ذخیره شد. ${fa(cost)} سکه تمرینی بابت مواد پرداخت کردی.`);
    go(0);
    setView("gallery");
  }

  return <div className={styles.workbench}>
    <div className={styles.account}><span>حساب تمرینی کارگاه <strong>{fa(balance)} سکه</strong></span><small>جدا از حساب بازی و فروشگاه</small></div>
    {view === "build" ? <>
      <div className={styles.bench}>
        <div className={styles.mat}>
          <span>{step === "assemble" ? "قاب روی زیرانداز" : step === "attach" ? "نمای برش و چسباندن" : "پیش‌نمایش زنده"}</span>
          <KitePreview design={design} build={step === "assemble" ? expected === "ruler" ? "layout" : expected ? "measured" : "frame" :
            step === "attach" && expected ? expected === "pencil" ? "frame" : expected === "scissors" ? "traced" : "cut" : "finished"} />
          <small>{KITE_SHAPES[design.shape].label} · {KITE_SURFACES[design.surface].label}</small>
        </div>
        <div className={styles.progress}>
          <span>مرحله {fa(stepIndex + 1)} از {fa(KITE_STEPS.length)}</span>
          <progress aria-label="پیشرفت ساخت بادبادک" max={KITE_STEPS.length} value={stepIndex + 1} />
          <strong>هزینه مواد: {fa(cost)} سکه</strong>
        </div>
      </div>
      <h3 key={step} ref={headingRef} tabIndex={-1}>{stepLabel[step]}</h3>
      {step === "shape" && <div className={styles.shelf}>
        {choices(KITE_SHAPES).map(([id, shape]) => <Tile key={id} selected={design.shape === id} onClick={() => update("shape", id)}>
          <KitePreview design={{ ...design, shape: id }} compact />{shape.label}</Tile>)}
      </div>}
      {step === "surface" && <div className={styles.shelf}>
        {choices(KITE_SURFACES).map(([id, surface]) => <Tile key={id} selected={id === design.surface} onClick={() =>
          setDesign(current => ({ ...current, surface: id, primary: surface.color, pattern: surface.pattern }))}>
          <span aria-hidden="true" className={styles.swatch} data-pattern={surface.pattern} data-fabric={id === "floral" || id === "fabric"}
            style={{ "--swatch": KITE_COLORS[surface.color].color } as CSSProperties}>{surface.pattern === "stars" ? "★" : surface.pattern === "flowers" ? "✿" : ""}</span>
          {surface.label}<small>{fa(surface.price)} سکه</small></Tile>)}
      </div>}
      {step === "frame" && <div className={styles.shelf}>
        {choices(KITE_FRAMES).map(([id, frame]) => <Tile key={id} selected={id === design.frame} onClick={() => update("frame", id)}>
          <svg aria-hidden="true" viewBox="0 0 50 30"><path d={id === "flexible" ? "M7 24Q20 4 41 6 M14 5L42 26" : "M8 24L41 6M14 5L42 26"} fill="none" stroke={frame.color} strokeWidth="5" strokeDasharray={frame.dash} strokeLinecap="round" /></svg>
          {frame.label}<small>{fa(frame.price)} سکه</small></Tile>)}
      </div>}
      {toolSequence && <>
        <p>{expected ? toolInstructions[expected] : "این مرحله کامل شد!"}</p>
        <div className={styles.shelf}>
          {(["mat", ...toolSequence] as const).map(id => <Tile key={id} onClick={() => {
            if (!expected) return;
            if (id === expected) { setToolIndex(toolIndex + 1); setToolFeedback("درست بود!"); }
            else setToolFeedback(`این ابزار برای این کار نیست. «${KITE_TOOLS[expected].label}» رو امتحان کن.`);
          }}><span aria-hidden="true" className={styles.symbol}>{KITE_TOOLS[id].icon}</span>{KITE_TOOLS[id].label}</Tile>)}
        </div>
        {toolFeedback && <p role="status">{toolFeedback}</p>}
      </>}
      {step === "string" && <div className={styles.shelf}>
        {choices(KITE_STRINGS).map(([id, string]) => <Tile key={id} selected={id === design.string} onClick={() => update("string", id)}>
          <svg aria-hidden="true" viewBox="0 0 50 30"><path d={id === "long" ? "M4 7Q0 29 22 21T46 27" : "M7 8Q15 26 41 14"} fill="none" stroke={string.color} strokeWidth={string.width} strokeDasharray={string.dash} />
            <path d={id === "reel" || id === "colorReel" ? "M33 10h11v10H33m3-13v16m5-16v16" : "M34 11h10v6H34Z"} fill={id === "colorReel" ? "#f499c1" : "#e2ac72"} stroke={string.color} strokeWidth="1.5" /></svg>
          {string.label}<small>{fa(string.price)} سکه</small></Tile>)}
      </div>}
      {step === "decorate" && <>
        <label className={styles.reserve}><input type="checkbox" checked={reserve} onChange={e => setReserve(e.target.checked)} />۱۰ سکه برای ساخت بعدی نگه دار</label>
        {reserve && <p>قیمت تزئینات رو مقایسه کن. اگر کمتر از ۱۰ سکه بمونه، خرید انجام نمی‌شه.</p>}
        <div className={styles.fields}>
          <PickList label="رنگ دُم" value={design.tail} options={colors} onPick={value => update("tail", value)} />
          <PickList label="اندازه دُم" value={design.tailLength} options={[["short", "کوتاه"], ["long", "بلند"]]} onPick={value => update("tailLength", value)} />
        </div>
        <p>برچسب</p><div className={styles.shelf}>
          {choices(KITE_STICKERS).map(([id, item]) => <Tile key={id} selected={id === design.sticker} onClick={() => update("sticker", id)}>
            <span aria-hidden="true" className={styles.symbol}>{item.icon}</span>{item.label}<small>{fa(item.price)} سکه</small></Tile>)}
        </div>
        <p>تزئین دُم</p><div className={styles.shelf}>
          {choices(KITE_RIBBONS).map(([id, item]) => <Tile key={id} selected={id === design.ribbon} onClick={() => update("ribbon", id)}>
            <span aria-hidden="true" className={styles.symbol}>{item.icon}</span>{item.label}<small>{fa(item.price)} سکه</small></Tile>)}
        </div>
      </>}
      {step === "paint" && <>
        <p>{KITE_TOOLS.brush.icon} {KITE_TOOLS.palette.icon} رنگ‌ها رو از پالت بردار. رنگ و نقش هزینه اضافه ندارن.</p>
        <div className={styles.fields}>
          <PickList label="رنگ اصلی" value={design.primary} options={colors} onPick={value => update("primary", value)} />
          <PickList label="رنگ دوم" value={design.secondary} options={colors} onPick={value => update("secondary", value)} />
          <PickList label="نقش روکش" value={design.pattern} options={choices(KITE_PATTERNS)} onPick={value => update("pattern", value)} />
        </div>
      </>}
      {step === "review" && <>
        <dl className={styles.receipt}>
          {[KITE_SURFACES[design.surface], KITE_FRAMES[design.frame], KITE_STRINGS[design.string], KITE_STICKERS[design.sticker], KITE_RIBBONS[design.ribbon]].map(item =>
            <div key={item.label}><dt>{item.label}</dt><dd>{fa(item.price)} سکه</dd></div>)}
          <div><dt>جمع هزینه</dt><dd>{fa(cost)} سکه</dd></div>
          {balance >= cost && <div><dt>موجودی بعد از خرید</dt><dd>{fa(balance - cost)} سکه</dd></div>}
        </dl>
        {!canCraft && <p role="status" className="notice warn">{balance < cost ? "موجودی کمه. می‌تونی مواد ارزون‌تر برداری یا در مجموعه یک فروش تمرینی انجام بدی." :
          balance - cost < 10 && reserve ? "بعد از خرید کمتر از ۱۰ سکه می‌مونه. در مرحله تزئینات می‌تونی هزینه‌ها و هدف پس‌اندازت رو بررسی کنی." :
          "مجموعه پر شده؛ هنوز می‌تونی طرح‌ها رو پیش‌نمایش کنی."}</p>}
      </>}
      <div className={styles.actions}>
        {stepIndex > 0 && <button className="outline" onClick={() => go(stepIndex - 1)}>مرحله قبل</button>}
        {step === "review" ? <button className="primary" disabled={!canCraft} onClick={finish}>پرداخت تمرینی و ذخیره بادبادک</button>
          : <button className="primary" disabled={!!expected} onClick={() => go(stepIndex + 1)}>مرحله بعد</button>}
      </div>
    </> : <>
      <h3>بادبادک‌های من</h3>
      {notice && <p role="status" className="notice">{notice}</p>}
      {!inspected ? <p>هنوز بادبادکی نساختی.</p> : <>
        <div className={styles.shelf}>
          {[...workshop.kites].reverse().map(kite => <Tile key={kite.id} selected={inspected.id === kite.id} onClick={() => { selectKite(kite.id); confirmSale(undefined); setNotice(""); }}>
            <KitePreview design={kite.design} compact />{KITE_SHAPES[kite.design.shape].label} {fa(kite.id)}{kite.sale && <small>فروش تمرینی</small>}</Tile>)}
        </div>
        <div className={`${styles.bench} ${styles.inspection}`}>
          <div className={styles.mat}><KitePreview design={inspected.design} /></div>
          <div><h4>{KITE_SHAPES[inspected.design.shape].label} {fa(inspected.id)}</h4>
            <p>{KITE_SURFACES[inspected.design.surface].label}، {KITE_FRAMES[inspected.design.frame].label} و {KITE_STRINGS[inspected.design.string].label}</p>
            <p>{KITE_PATTERNS[inspected.design.pattern]} · {KITE_COLORS[inspected.design.primary].label} و {KITE_COLORS[inspected.design.secondary].label} · دُم {KITE_COLORS[inspected.design.tail].label} {inspected.design.tailLength === "long" ? "بلند" : "کوتاه"}</p>
            <p>هزینه ساخت: {fa(materialCost(inspected.design))} سکه</p>
            {inspected.sale ? <p>فروخته شد؛ طرحش در مجموعه می‌مونه.</p> : saleId === inspected.id ? <>
              <p>آوا، مشتری خیالی کارگاه، {fa(materialCost(inspected.design) + 4)} سکه می‌پردازه. فروش واقعی نیست.</p>
              <button className="primary" onClick={() => { dispatch(sellKite(inspected.id)); confirmSale(undefined); setShowStatement(true); setNotice("سکه‌های فروش تمرینی به حساب کارگاه اضافه شد."); }}>تأیید فروش تمرینی</button>{" "}
              <button className="outline" onClick={() => confirmSale(undefined)}>انصراف</button>
            </> : <div className={styles.actions}>
              <button className="outline" onClick={() => { confirmSale(inspected.id); setNotice(""); }}>پیشنهاد فروش خیالی</button>
              {visitPark && <button className="outline" onClick={visitPark}>آزمایش در پارک آفتاب</button>}
            </div>}
          </div>
        </div>
      </>}
    </>}
    <div className={styles.statement}>
      <button className="outline" aria-expanded={showStatement} onClick={() => setShowStatement(!showStatement)}>گردش حساب تمرینی</button>
      {showStatement && <>
        <p>با خرید، موجودی کم می‌شه. با فروش تمرینی، موجودی زیاد می‌شه.</p>
        <p>موجودی آغازین: {fa(WORKSHOP_START_BALANCE)} سکه تمرینی</p>
        {!entries.length && <p>هنوز پرداخت یا دریافتی نداری.</p>}
        <ol>{[...entries].reverse().map(entry => <li key={`${entry.id}-${entry.amount}`}>
          <strong>{entry.amount < 0 ? "خرید مواد" : "درآمد فروش"} · {KITE_SHAPES[entry.shape].label} {fa(entry.id)}</strong>
          <span data-incoming={entry.amount > 0}><bdi dir="ltr">{entry.amount < 0 ? "−" : "+"}{fa(Math.abs(entry.amount))}</bdi> سکه</span>
          <small>قبل: {fa(entry.before)} · بعد: {fa(entry.after)} سکه</small>
        </li>)}</ol>
      </>}
    </div>
  </div>;
}
