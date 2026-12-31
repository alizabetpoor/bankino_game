import type { MissionId } from "../types/game.ts";

export type Point = { x: number; y: number };
export type PlaceId = MissionId | "home" | "school" | "savings" | "park" | "future";
export type Place = { id: PlaceId; name: string; icon: string; color: string; x: number; y: number; w: number; h: number };
export const WORLD = { w: 1520, h: 960 };
export const SPAWN: Point = { x: 750, y: 510 };
export const PLACES: Place[] = [
  { id: "home", name: "خانه من", icon: "⌂", color: "#e88868", x: 95, y: 91, w: 185, h: 145 },
  { id: "bank", name: "شعبه بانکینو", icon: "★", color: "#8773c5", x: 413, y: 79, w: 223, h: 157 },
  { id: "school", name: "مدرسه مالی", icon: "✎", color: "#459b92", x: 850, y: 87, w: 209, h: 149 },
  { id: "business", name: "غرفه لیموناد", icon: "🍋", color: "#deaa47", x: 1200, y: 116, w: 195, h: 120 },
  { id: "budget", name: "خانه قلک‌ها", icon: "🐷", color: "#d47699", x: 113, y: 390, w: 205, h: 153 },
  { id: "park", name: "پارک آفتاب", icon: "✿", color: "#428355", x: 482, y: 480, w: 90, h: 0 },
  { id: "shopping", name: "فروشگاه", icon: "✦", color: "#508eae", x: 1183, y: 399, w: 223, h: 144 },
  { id: "security", name: "مرکز کارآگاهی", icon: "◆", color: "#6278ac", x: 100, y: 731, w: 210, h: 137 },
  { id: "savings", name: "ایستگاه دوچرخه", icon: "🚲", color: "#d58950", x: 437, y: 728, w: 221, h: 140 },
  { id: "future", name: "کارگاه بادبادک", icon: "⚒", color: "#8d856e", x: 1197, y: 738, w: 210, h: 130 },
];

export const NPCS = [
  { name: "مینا، راهنمای شهر", at: { x: 810, y: 540 }, color: "#a16ed4", text: "سلام! اول به بانک شهر برو. ستاره طلایی راه رو نشونت می‌ده." },
  { name: "مهتاب، کارمند بانک", at: { x: 593, y: 279 }, color: "#d37780", text: "درِ بانک اونجاست! نزدیک در شو تا حساب بازی‌ات رو باز کنیم." },
  { name: "سام، مربی مدرسه", at: { x: 1055, y: 281 }, color: "#55a79d", text: "می‌خوای پولت تا فردا بمونه؟ یه قسمتش رو برای بعد کنار بذار!" },
  { name: "آوا، فروشنده", at: { x: 1365, y: 596 }, color: "#e69c56", text: "قبل از پرداخت، اسم فروشگاه و مبلغ سفارش رو چک کن." },
  { name: "مانی، دوچرخه‌سوار", at: { x: 916, y: 655 }, color: "#658ccc", text: "توی ایستگاه می‌تونی دوچرخه‌ات رو بگیری و از کوله روی زین بپری!" },
];
export const entrance = (place: Place): Point => ({ x: place.x + place.w / 2, y: place.y + place.h + 24 });
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export const ATM = { x: 650, y: 272 };
export const SPEED = { foot: 179, bicycle: 283 };

export function walkable({ x, y }: Point) {
  return Number.isFinite(x) && Number.isFinite(y) && x >= 18 && y >= 18 && x <= WORLD.w - 18 && y <= WORLD.h - 18 &&
    !PLACES.some(p => p.h && x > p.x - 13 && x < p.x + p.w + 13 && y > p.y - 13 && y < p.y + p.h + 9) &&
    !(x > 719 && x < 781 && y > 409 && y < 470);
}

export function move(point: Point, vector: Point, length: number): Point {
  const size = Math.hypot(vector.x, vector.y);
  if (!size) return point;
  const dx = vector.x / size * length;
  const dy = vector.y / size * length;
  const x = walkable({ x: point.x + dx, y: point.y }) ? point.x + dx : point.x;
  const y = walkable({ x, y: point.y + dy }) ? point.y + dy : point.y;
  return { x, y };
}

const CELL = 20;
const COLS = Math.floor(WORLD.w / CELL);
const ROWS = Math.floor(WORLD.h / CELL);
const center = (i: number): Point => ({ x: (i % COLS + .5) * CELL, y: (Math.floor(i / COLS) + .5) * CELL });
const passable = Array.from({ length: COLS * ROWS }, (_, i) => walkable(center(i)));

function clearSegment(a: Point, b: Point) {
  const steps = Math.max(1, Math.ceil(distance(a, b) / 4));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    if (!walkable({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })) return false;
  }
  return true;
}

function nearestCell(p: Point, reachable: boolean) {
  let nearest = -1;
  let best = Infinity;
  for (let i = 0; i < passable.length; i++) {
    if (!passable[i]) continue;
    const at = center(i);
    const d = distance(p, at);
    if (d >= best || (reachable && !clearSegment(p, at))) continue;
    nearest = i;
    best = d;
  }
  return nearest;
}

export function route(start: Point, end: Point): Point[] {
  if (clearSegment(start, end)) return [end];
  const from = nearestCell(start, true);
  const to = nearestCell(end, false);
  if (from < 0 || to < 0) return [];
  const previous = new Int32Array(passable.length).fill(-1);
  const queue = [from];
  previous[from] = from;
  for (let head = 0; head < queue.length && previous[to] < 0; head++) {
    const i = queue[head];
    const neighbors = [
      i % COLS ? i - 1 : -1,
      i % COLS < COLS - 1 ? i + 1 : -1,
      i - COLS,
      i + COLS,
    ];
    for (const n of neighbors) {
      if (!passable[n] || previous[n] >= 0 || !clearSegment(center(i), center(n))) continue;
      previous[n] = i;
      queue.push(n);
    }
  }
  if (previous[to] < 0) return [];
  const points = [center(to)];
  for (let i = to; i !== from; i = previous[i]) points.push(center(previous[i]));
  points.reverse();
  if (clearSegment(points[points.length - 1], end)) points.push(end);
  const waypoints: Point[] = [];
  let anchor = start;
  for (let i = 0; i < points.length; i++) {
    if (i + 1 < points.length && clearSegment(anchor, points[i + 1])) continue;
    anchor = points[i];
    waypoints.push(anchor);
  }
  return waypoints;
}

export function cameraTarget(point: Point, width: number, height: number, scale: number): Point {
  return {
    x: Math.max(0, Math.min(point.x - width / scale / 2, WORLD.w - width / scale)),
    y: Math.max(0, Math.min(point.y - height / scale / 2, WORLD.h - height / scale)),
  };
}
