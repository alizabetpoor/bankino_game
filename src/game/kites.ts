export const KITE_SHAPES = {
  diamond: { label: "لوزی کلاسیک", path: "M80 12 133 62 80 128 27 62Z", detail: "M80 14V124M30 63Q80 45 130 63" },
  butterfly: { label: "پروانه", path: "M80 49C55 4 13 7 14 48Q16 74 37 74C8 105 55 131 80 88 105 131 152 105 123 74Q144 74 146 48C147 7 105 4 80 49Z", detail: "M80 48V90M77 67 31 29M83 67 129 29" },
  dragon: { label: "اژدها", path: "M12 79 25 42 11 24 49 37 61 18 71 37 84 23 94 45 146 32 134 56 151 66 130 77 146 93 106 89 91 117 76 101 64 123 50 94 25 107 31 77Z", detail: "M28 66Q73 55 114 75M50 92 48 46M100 87 118 53M33 57h8" },
  star: { label: "ستاره", path: "M80 7 99 46 143 51 111 82 119 126 80 105 41 126 49 82 17 51 61 46Z", detail: "M80 12V103M22 53 109 82M138 53 51 82" },
  fish: { label: "ماهی", path: "M10 65Q50 12 104 56L147 30 135 65 149 100 104 77Q48 115 10 65Z", detail: "M36 45Q56 65 36 85M47 65H134M26 62h4" },
  rocket: { label: "موشک", path: "M80 8Q113 38 106 80L130 112 100 104 91 113 80 134 69 113 60 104 30 112 54 80Q47 38 80 8Z", detail: "M61 95H99M80 122V104M80 39a11 11 0 1 1 0 22 11 11 0 1 1 0-22Z" },
  rainbow: { label: "رنگین‌کمان", path: "M8 90A72 72 0 0 1 152 90H113A33 33 0 0 0 47 90Z", detail: "M21 88A59 59 0 0 1 139 88M34 88A46 46 0 0 1 126 88" },
  bird: { label: "پرنده", path: "M13 31 62 62 75 43 93 41 106 52 95 57 147 31 125 77 98 86 98 117 80 103 61 117 63 86 35 77Z", detail: "M24 47 80 84 136 47M80 83V103M86 49h3" },
  heart: { label: "قلب", path: "M80 36C47-3 8 23 19 63 25 85 63 110 80 128 97 110 135 85 141 63 152 23 113-3 80 36Z", detail: "M80 37V122M25 61Q80 43 135 61" },
  octopus: { label: "هشت‌پا", path: "M33 69C20 4 140 4 127 69Q149 71 150 94 148 110 133 106 142 97 121 92 142 126 119 133 117 109 106 101 113 142 95 137 102 118 88 102 92 140 76 140 80 124 73 104 68 139 54 131 68 114 56 101 47 134 32 122 48 112 43 94 24 113 16 101 32 98 29 84 17 93 8 77 27 79 33 69Z", detail: "M58 55h5m33 0h5M71 72q9 9 18 0" },
} as const;

export const KITE_COLORS = {
  red: { label: "قرمز", color: "#dc554d" }, blue: { label: "آبی", color: "#3b91d4" },
  yellow: { label: "زرد", color: "#ffd469" }, green: { label: "سبز", color: "#55b17d" },
  purple: { label: "بنفش", color: "#a478ce" }, orange: { label: "نارنجی", color: "#ee995b" },
} as const;

export const KITE_PATTERNS = {
  plain: "ساده", rainbow: "رنگین‌کمانی", stars: "ستاره‌دار", dots: "خال‌خالی", stripes: "راه‌راه", flowers: "گل‌دار",
} as const;

const coloredPaper = (color: keyof typeof KITE_COLORS) => ({ label: `کاغذ ${KITE_COLORS[color].label}`, price: 3, color, pattern: "plain" as const });
export const KITE_SURFACES = {
  red: coloredPaper("red"), blue: coloredPaper("blue"), yellow: coloredPaper("yellow"),
  green: coloredPaper("green"), purple: coloredPaper("purple"), orange: coloredPaper("orange"),
  rainbow: { label: "کاغذ رنگین‌کمانی", price: 6, color: "red", pattern: "rainbow" },
  stars: { label: "کاغذ ستاره‌دار", price: 5, color: "purple", pattern: "stars" },
  dots: { label: "کاغذ خال‌خالی", price: 4, color: "orange", pattern: "dots" },
  stripes: { label: "کاغذ راه‌راه", price: 4, color: "blue", pattern: "stripes" },
  fabric: { label: "پارچه سبک", price: 7, color: "green", pattern: "plain" },
  floral: { label: "پارچه گل‌دار", price: 8, color: "purple", pattern: "flowers" },
} as const satisfies Record<string, { label: string; price: number; color: keyof typeof KITE_COLORS; pattern: keyof typeof KITE_PATTERNS }>;

export const KITE_FRAMES = {
  wood: { label: "چوب سبک", price: 2, color: "#a46438", dash: "" },
  bamboo: { label: "بامبو", price: 4, color: "#548d58", dash: "7 2" },
  flexible: { label: "میله انعطاف‌پذیر", price: 5, color: "#5986ac", dash: "3 1" },
} as const;
export const KITE_STRINGS = {
  basic: { label: "نخ ساده", price: 1, color: "#5d574e", width: 1.6, dash: "" },
  colorful: { label: "نخ رنگی", price: 2, color: "#a94282", width: 2.5, dash: "4 3" },
  long: { label: "نخ بلند", price: 3, color: "#2f77b8", width: 1.6, dash: "" },
  strong: { label: "نخ محکم", price: 4, color: "#294c48", width: 3.5, dash: "" },
  reel: { label: "قرقره چوبی", price: 5, color: "#b3622f", width: 2.4, dash: "2 2" },
  colorReel: { label: "قرقره رنگی", price: 5, color: "#496ab6", width: 2.8, dash: "3 2" },
} as const;
export const KITE_STICKERS = {
  none: { label: "بدون برچسب", icon: "–", price: 0 }, star: { label: "ستاره", icon: "★", price: 1 },
  heart: { label: "قلب", icon: "♥", price: 1 },
  cloud: { label: "ابر", icon: "☁", price: 1 }, rainbow: { label: "رنگین‌کمان", icon: "🌈", price: 1 },
  animal: { label: "پنجه", icon: "🐾", price: 1 }, eyes: { label: "چشم کارتونی", icon: "👀", price: 1 },
} as const;
export const KITE_RIBBONS = {
  none: { label: "بدون روبان", icon: "–", price: 0 }, bows: { label: "روبان پاپیونی", icon: "🎀", price: 1 },
  streamers: { label: "دنباله روبانی", icon: "〰", price: 1 },
  tassels: { label: "منگوله رنگی", icon: "✺", price: 2 },
} as const;

const designOptions = {
  shape: KITE_SHAPES, surface: KITE_SURFACES, frame: KITE_FRAMES, string: KITE_STRINGS, primary: KITE_COLORS,
  secondary: KITE_COLORS, pattern: KITE_PATTERNS, tail: KITE_COLORS, tailLength: { short: "کوتاه", long: "بلند" },
  sticker: KITE_STICKERS, ribbon: KITE_RIBBONS,
};
export type KiteDesign = { [K in keyof typeof designOptions]: keyof (typeof designOptions)[K] };
export const DEFAULT_KITE: KiteDesign = {
  shape: "diamond", surface: "red", frame: "wood", string: "basic", primary: "red", secondary: "yellow",
  pattern: "plain", tail: "blue", tailLength: "short", sticker: "none", ribbon: "none",
};

export const KITE_STEPS = ["shape", "surface", "frame", "assemble", "attach", "string", "decorate", "paint", "review"] as const;
export const KITE_TOOLS = {
  mat: { label: "زیرانداز برش", icon: "▦" }, ruler: { label: "خط‌کش", icon: "📏" }, pencil: { label: "مداد", icon: "✏️" },
  scissors: { label: "قیچی", icon: "✂️" }, glue: { label: "چسب", icon: "🧴" }, tape: { label: "نوار چسب", icon: "▣" },
  brush: { label: "قلم‌مو", icon: "🖌️" }, palette: { label: "پالت رنگ", icon: "🎨" },
} as const;
export const KITE_TOOL_STEPS = { assemble: ["ruler", "tape"], attach: ["pencil", "scissors", "glue"] } as const;

export const WORKSHOP_START_BALANCE = 60;
export const WORKSHOP_LIMIT = 60;
export type WorkshopKite = { id: number; design: KiteDesign; sale?: { after: number; order: number } };
export type KiteWorkshopState = { kites: WorkshopKite[] };

export function materialCost(design: KiteDesign) {
  return KITE_SURFACES[design.surface].price + KITE_FRAMES[design.frame].price + KITE_STRINGS[design.string].price
    + KITE_STICKERS[design.sticker].price + KITE_RIBBONS[design.ribbon].price;
}

export function workshopStatement({ kites }: KiteWorkshopState) {
  let balance = WORKSHOP_START_BALANCE;
  const entries = kites.flatMap(({ id, design }, index) => {
    const purchase = { id, shape: design.shape, amount: -materialCost(design), before: balance, after: balance - materialCost(design) };
    balance = purchase.after;
    const sales = kites.filter(kite => kite.sale?.after === index + 1).sort((a, b) => a.sale!.order - b.sale!.order).map(kite => {
      const amount = materialCost(kite.design) + 4;
      const entry = { id: kite.id, shape: kite.design.shape, amount, before: balance, after: balance + amount };
      balance = entry.after;
      return entry;
    });
    return [purchase, ...sales];
  });
  return { entries, balance };
}

function readDesign(value: unknown): KiteDesign | null {
  if (!value || typeof value !== "object") return null;
  const result = { ...DEFAULT_KITE };
  for (const key of Object.keys(designOptions) as (keyof KiteDesign)[]) {
    const id = (value as Record<string, unknown>)[key];
    if (typeof id !== "string" || !Object.hasOwn(designOptions[key], id)) return null;
    Object.assign(result, { [key]: id });
  }
  return result;
}

export function restoreKiteWorkshop(value: unknown): KiteWorkshopState {
  const kites: WorkshopKite[] = [];
  if (!value || typeof value !== "object" || !("kites" in value) || !Array.isArray(value.kites)) return { kites };
  for (const candidate of value.kites.slice(0, WORKSHOP_LIMIT)) {
    const design = readDesign(candidate?.design);
    const id = kites.length + 1;
    if (candidate?.id !== id || !design) break;
    const sale = candidate.sale;
    const kite: WorkshopKite = { id, design };
    if (Number.isSafeInteger(sale?.after) && sale.after >= id && sale.after <= WORKSHOP_LIMIT &&
        Number.isSafeInteger(sale.order) && sale.order >= 1 && sale.order <= sale.after) {
      kite.sale = { after: sale.after, order: sale.order };
    }
    kites.push(kite);
  }
  for (const kite of kites) {
    if (kite.sale && kite.sale.after > kites.length) delete kite.sale;
  }
  const { entries } = workshopStatement({ kites });
  const unaffordable = entries.find(entry => entry.after < 0);
  if (unaffordable) {
    kites.length = unaffordable.id - 1;
    for (const kite of kites) {
      if (kite.sale && kite.sale.after > kites.length) delete kite.sale;
    }
  }
  return { kites };
}

export function buyKiteMaterials(state: KiteWorkshopState, id: number, input: KiteDesign) {
  const design = readDesign(input);
  if (!design || id !== state.kites.length + 1 || state.kites.length >= WORKSHOP_LIMIT || materialCost(design) > workshopStatement(state).balance) return;
  state.kites.push({ id, design });
}

export function sellWorkshopKite(state: KiteWorkshopState, id: number) {
  const kite = state.kites.find(item => item.id === id);
  if (!kite || kite.sale) return;
  const after = state.kites.length;
  // A sale only needs its order among other sales between the same two purchases.
  const prior = state.kites.filter(item => item.sale?.after === after).sort((a, b) => a.sale!.order - b.sale!.order);
  prior.forEach((item, index) => { item.sale!.order = index + 1; });
  kite.sale = { after, order: prior.length + 1 };
}

export const FLIGHT_GOAL = 6;
export const FLIGHT_WIND = [1, 1, -1, 1, -1, -1, 1, -1] as const;
export const FLIGHT_START = { position: 0, steady: 0, gust: 0 };

export function steerKite(flight: typeof FLIGHT_START, input: -1 | 0 | 1) {
  if (flight.steady >= FLIGHT_GOAL) return flight;
  const wind = FLIGHT_WIND[flight.gust % FLIGHT_WIND.length];
  const position = Math.min(3, Math.max(-3, flight.position + wind + 2 * input));
  return { position, steady: flight.steady + Number(Math.abs(position) <= 1), gust: flight.gust + 1 };
}
