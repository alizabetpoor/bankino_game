import { useId } from "react";
import { KITE_COLORS, KITE_FRAMES, KITE_SHAPES, KITE_STICKERS, KITE_STRINGS, type KiteDesign } from "@/game/kites";

const tailAnchor: Partial<Record<KiteDesign["shape"], number>> = { fish: 86, rainbow: 89, dragon: 106, butterfly: 87 };

export function KitePreview({ design, compact = false, build = "finished" }: {
  design: KiteDesign; compact?: boolean; build?: "finished" | "frame" | "layout" | "measured" | "traced" | "cut";
}) {
  const id = useId();
  const shape = KITE_SHAPES[design.shape];
  const a = KITE_COLORS[design.primary].color;
  const b = KITE_COLORS[design.secondary].color;
  const tail = KITE_COLORS[design.tail].color;
  const frame = KITE_FRAMES[design.frame];
  const string = KITE_STRINGS[design.string];
  const fabric = design.surface === "fabric" || design.surface === "floral";
  const base = tailAnchor[design.shape] ?? 123;
  const long = design.tailLength === "long";
  const hasSurface = build === "finished";
  const layout = build === "layout" || build === "measured";
  return <svg className="kite-drawing" viewBox={compact ? "0 0 160 145" : "0 0 160 200"} aria-hidden="true" focusable="false">
    <defs>
      <clipPath id={`${id}-shape`}><path d={shape.path} /></clipPath>
      <pattern id={`${id}-pattern`} width="27" height="25" patternUnits="userSpaceOnUse">
        {design.pattern === "stars" && <path d="M13 4l2.3 6.2 6.7.3-5.2 4.2 1.8 6.3-5.6-3.4-5.6 3.4 1.8-6.3-5.2-4.2 6.7-.3Z" fill="#fff6c9" />}
        {design.pattern === "dots" && <circle cx="13" cy="12.5" r="4.5" fill="#fff9df" />}
        {design.pattern === "stripes" && <path d="M-8 10 10-8M-6 33 33-6M17 35 35 17" stroke="#fff9df" strokeWidth="5" />}
        {design.pattern === "flowers" && <g fill="#fff9df"><circle cx="13" cy="8" r="3" /><circle cx="17" cy="12" r="3" /><circle cx="13" cy="16" r="3" /><circle cx="9" cy="12" r="3" /><circle cx="13" cy="12" r="2" fill="#e7a943" /></g>}
      </pattern>
      <pattern id={`${id}-weave`} width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 2h5M2 0v5" stroke="#fffaf0" strokeWidth=".75" opacity=".45" /></pattern>
    </defs>
    {!compact && hasSurface && <>
      <path d={design.string === "long" ? "M81 65Q0 99 34 181T119 185" : "M81 65Q34 120 113 187"} fill="none" stroke={string.color} strokeWidth={string.width} strokeDasharray={string.dash || undefined} />
      {(design.string === "reel" || design.string === "colorReel") && <path d="M102 182h28v8h-28ZM110 180v13m12-13v13" fill={design.string === "reel" ? "#edbf78" : "#f499c1"} stroke={string.color} strokeWidth="2" />}
      <path d={long ? `M80 ${base}Q111 141 84 158T87 195` : `M80 ${base}Q110 139 85 158`} fill="none" stroke={tail} strokeWidth="4" strokeLinecap="round" />
      {design.ribbon !== "none" && (long ? [[92, 144], [81, 164], [85, 184]] : [[91, 152]]).map(([x, y]) => design.ribbon === "bows"
        ? <path key={y} transform={`translate(${x} ${y})`} d="M0 0-10-5v10ZM0 0 10-5v10Z" fill={b} stroke="#534345" strokeWidth="1" />
        : <path key={y} transform={`translate(${x} ${y})`} d={design.ribbon === "streamers" ? "M0 0Q13-8 15 1T27 3" : "M-9 4 0-4 9 4M-6 8 0 0 6 8"} stroke={b} strokeWidth="2.5" strokeLinecap="round" fill="none" />)}
    </>}
    {build === "traced" && <rect x="4" y="5" width="152" height="138" rx="7" fill={a} opacity=".55" />}
    <path d={shape.path} fill={hasSurface || build === "cut" ? a : "#f6e0ac"} stroke="#3f554c" strokeWidth="3" strokeLinejoin="round" strokeDasharray={layout || build === "traced" ? "5 4" : undefined} />
    {hasSurface && <g clipPath={`url(#${id}-shape)`}>
      <path d="M80 0H160V145H80L105 74Z" fill={b} />
      {design.pattern === "rainbow" && Object.values(KITE_COLORS).map(({ color }, i) => <path key={color} d={`M0 ${i * 24}h160v13H0Z`} fill={color} opacity=".72" />)}
      <path d={shape.path} fill={`url(#${id}-pattern)`} opacity=".78" />
      {fabric && <path d={shape.path} fill={`url(#${id}-weave)`} />}
    </g>}
    {!layout && build !== "cut" && <path d={shape.detail} stroke={hasSurface ? "#3f554c" : frame.color} strokeWidth={hasSurface ? "2.5" : "5"} strokeDasharray={hasSurface ? undefined : frame.dash} opacity={hasSurface ? ".8" : 1} fill="none" strokeLinecap="round" />}
    {build === "measured" && <path d="M24 145H136V160H24ZM34 145v8m10-8v6m10-6v8m10-8v6m10-6v8m10-8v6m10-6v8m10-8v6m10-6v8m10-8v6" stroke="#9c6028" strokeWidth="2" fill="#ffdb82" />}
    {!compact && hasSurface && design.sticker !== "none" && <text x="80" y={design.shape === "rainbow" ? 47 : 77} fontSize="19" textAnchor="middle" fill="#fff5c5" stroke="#433d56" strokeWidth=".4">{KITE_STICKERS[design.sticker].icon}</text>}
  </svg>;
}
