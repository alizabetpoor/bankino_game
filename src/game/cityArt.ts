import { entrance, PLACES, WORLD, type Place, type Point } from "./city.ts";
import type { Avatar } from "../types/game.ts";

type Ctx = CanvasRenderingContext2D;
type Palette = { roof: string; upper: string; wall: string; trim: string; door: string };
const PALETTES: Record<string, Palette> = {
  home: { roof: "#903f2b", upper: "#d97b4e", wall: "#f6d5aa", trim: "#fff1c8", door: "#287580" },
  bank: { roof: "#9a5031", upper: "#e09058", wall: "#eddbb6", trim: "#fcf2dc", door: "#147b84" },
  school: { roof: "#97462c", upper: "#e38c57", wall: "#f5d6a0", trim: "#fdf1c8", door: "#287d78" },
  business: { roof: "#925421", upper: "#e7a349", wall: "#f7e3ab", trim: "#fff4d0", door: "#875934" },
  budget: { roof: "#9d3e2d", upper: "#db8059", wall: "#f1cf9f", trim: "#fff0d6", door: "#107480" },
  shopping: { roof: "#1d5f66", upper: "#359da0", wall: "#f6dda9", trim: "#ffeed0", door: "#14646b" },
  security: { roof: "#174e67", upper: "#408e96", wall: "#dfd9c0", trim: "#f5efd8", door: "#245f6b" },
  savings: { roof: "#885032", upper: "#bf7143", wall: "#e9c391", trim: "#f9e8ba", door: "#356f68" },
  future: { roof: "#724226", upper: "#a5683f", wall: "#e4c18d", trim: "#f4dfb6", door: "#406766" },
};

function box(c: Ctx, x: number, y: number, w: number, h: number, r: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
}

function orb(c: Ctx, x: number, y: number, rx: number, ry: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
}

function line(c: Ctx, points: number[], color: string, width: number) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineCap = "round";
  c.lineJoin = "round";
  c.beginPath();
  c.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  c.stroke();
}

function polygon(c: Ctx, points: number[], color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  c.closePath();
  c.fill();
}

function label(c: Ctx, text: string, x: number, y: number, size: number, color: string) {
  c.fillStyle = color;
  c.font = `bold ${size}px Tahoma, Arial, sans-serif`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(text, x, y);
}

function tree(c: Ctx, x: number, y: number, size: number, variant: number) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  orb(c, 12, 0, 30, 11, "#41664b42");
  box(c, -5, -31, 11, 33, 4, "#865b43");
  const dark = variant ? "#397046" : "#2b6b56";
  const mid = variant ? "#649b46" : "#418e62";
  const light = variant ? "#a7bd4c" : "#80ad66";
  orb(c, 0, -30, 26, 22, dark);
  orb(c, -18, -38, 17, 18, mid);
  orb(c, 17, -40, 17, 19, dark);
  orb(c, 0, -53, 24, 21, mid);
  orb(c, -8, -58, 15, 9, light);
  orb(c, -23, -42, 7, 5, light);
  if (variant) for (const [px, py] of [[-19,-41], [3,-63], [16,-50], [10,-35], [-9,-29]]) {
    orb(c, px, py, 4.7, 4.7, "#b36b28");
    orb(c, px - 1, py - 1, 3.6, 3.6, "#f5ad3b");
  }
  c.restore();
}

function flower(c: Ctx, x: number, y: number, color: string) {
  line(c, [x, y + 6, x, y], "#6e9a61", 1.5);
  orb(c, x - 2, y - 1, 2.4, 2.4, color);
  orb(c, x + 2, y - 1, 2.4, 2.4, color);
  orb(c, x, y - 3, 2.4, 2.4, color);
  orb(c, x, y - 1, 1.1, 1.1, "#f7cc63");
}

function lamp(c: Ctx, x: number, y: number) {
  orb(c, x + 8, y + 1, 12, 4, "#54705b55");
  line(c, [x, y, x, y - 36, x + 8, y - 39], "#495c56", 3);
  orb(c, x + 8, y - 36, 6, 6, "#fff4bb");
  line(c, [x + 2, y - 41, x + 14, y - 41], "#495c56", 3);
}

function bench(c: Ctx, x: number, y: number) {
  box(c, x - 22, y - 1, 46, 9, 3, "#54705b42");
  line(c, [x - 16, y + 4, x - 16, y - 12], "#586061", 4);
  line(c, [x + 16, y + 4, x + 16, y - 12], "#586061", 4);
  box(c, x - 21, y - 15, 42, 7, 2, "#b67c56");
  box(c, x - 22, y - 6, 44, 7, 2, "#d29a6e");
}

function windowArt(c: Ctx, x: number, y: number, trim: string) {
  box(c, x - 3, y - 3, 36, 42, 5, trim);
  box(c, x, y, 30, 35, 3, "#558292");
  polygon(c, [x + 2, y + 2, x + 25, y + 2, x + 2, y + 26], "#a1c0c2");
  line(c, [x + 15, y + 1, x + 15, y + 34], trim, 2);
  line(c, [x, y + 18, x + 30, y + 18], trim, 2);
  box(c, x - 5, y + 34, 40, 6, 3, "#a98472");
}

function door(c: Ctx, p: Place, open: boolean) {
  const x = p.x + p.w / 2;
  const y = p.y + p.h;
  const colors = PALETTES[p.id];
  box(c, x - 26, y - 42, 52, 48, 7, colors.trim);
  box(c, x - 20, y - 37, 40, 41, 5, open ? "#3d384a" : colors.door);
  if (open) polygon(c, [x - 20, y - 36, x - 8, y - 31, x - 8, y + 10, x - 20, y + 4], colors.door);
  else {
    box(c, x - 12, y - 31, 24, 12, 3, "#9dc0bd");
    orb(c, x + 12, y - 10, 2, 2, "#f5d78d");
  }
  box(c, x - 29, y + 4, 58, 7, 3, "#b29980");
  box(c, x - 31, y + 10, 62, 5, 2, "#ded0ad");
}

function building(c: Ctx, p: Place) {
  const { x, y, w, h } = p;
  const palette = PALETTES[p.id];
  const front = y + h * .49;
  const bottom = y + h;
  const gable = p.id === "home" || p.id === "school" || p.id === "bank" || p.id === "security";
  box(c, x + 11, y + 21, w + 14, h + 1, 16, "#54745b49");
  box(c, x - 6, front, w + 12, bottom - front + 4, 8, palette.wall);
  box(c, x + 1, bottom - 9, w - 2, 11, 4, "#a88a7760");
  if (gable) {
    polygon(c, [x - 12, front + 7, x + 27, y + 20, x + w / 2, y - 10, x + w - 22, y + 19, x + w + 14, front + 7], palette.roof);
    polygon(c, [x - 5, front, x + 31, y + 24, x + w / 2, y - 2, x + w - 26, y + 25, x + w + 7, front], palette.upper);
    line(c, [x + 28, y + 26, x + w / 2, y - 1, x + w - 26, y + 26], palette.trim, 3);
  } else {
    box(c, x - 11, y + 6, w + 22, front - y + 12, 8, palette.roof);
    box(c, x, y, w, front - y + 1, 9, palette.upper);
    box(c, x + 13, y + 7, w - 26, 6, 3, "#fff5d85c");
  }
  if (p.id === "home" || p.id === "future") {
    box(c, x + w - 44, y + 4, 19, 28, 4, palette.wall);
    box(c, x + w - 47, y, 25, 8, 3, palette.trim);
  }
  c.save();
  c.beginPath();
  if (gable) {
    c.moveTo(x - 5, front); c.lineTo(x + 31, y + 24); c.lineTo(x + w / 2, y - 2);
    c.lineTo(x + w - 26, y + 25); c.lineTo(x + w + 7, front); c.closePath();
  } else c.roundRect(x, y, w, front - y, 9);
  c.clip();
  for (let row = y + 11; row < front; row += 11) {
    line(c, [x, row, x + w, row], "#5c30263e", 1.4);
    for (let tile = x + (row % 13); tile < x + w; tile += 16) {
      line(c, [tile, row, tile - 4, row - 10], "#5c30264d", 1.2);
    }
  }
  c.restore();
  if (p.id === "bank") {
    orb(c, x + w / 2, y + 20, 17, 16, "#9a5d19");
    orb(c, x + w / 2, y + 19, 13, 12, "#ffd269");
    label(c, "★", x + w / 2, y + 19, 14, "#9b5b28");
  }
  box(c, x - 10, front - 2, w + 20, 10, 4, palette.roof);
  if (p.id === "shopping" || p.id === "business" || p.id === "savings") {
    for (let i = 0; i < 9; i++) {
      const strip = (w + 10) / 9;
      box(c, x - 5 + i * strip, front - 5, strip, 19, 4, i % 2 ? palette.trim : palette.upper);
    }
  }
  const signWidth = p.id === "security" ? 132 : 122;
  box(c, x + (w - signWidth) / 2, front - 30, signWidth, 24, 7, palette.trim);
  label(c, p.name, x + w / 2, front - 17, 14, "#40394c");
  windowArt(c, x + 24, front + 19, palette.trim);
  windowArt(c, x + w - 54, front + 19, palette.trim);
  door(c, p, false);
  if (p.id === "bank") for (const offset of [7, 61, w - 68, w - 14]) {
    box(c, x + offset, front + 10, 8, bottom - front - 7, 3, palette.trim);
  }
}

export function paintTown(c: Ctx) {
  c.fillStyle = "#b5d18c";
  c.fillRect(0, 0, WORLD.w, WORLD.h);
  for (const x of [0, 1062]) {
    const w = x ? WORLD.w - x : 348;
    box(c, x, 0, w, 18, 0, "#278bba");
    line(c, [x, 17, x + w, 17], "#e1c79a", 3);
    for (let j = x + 13; j < x + w - 11; j += 31) line(c, [j, 6 + j % 4, j + 12, 6 + j % 4], "#82d7db", 1.5);
  }
  for (let y = 17; y < WORLD.h; y += 24) for (let x = 14; x < WORLD.w; x += 24) {
    const n = (x * 173 + y * 317 + x * y) % 97;
    if (n < 37) {
      const offset = n % 13;
      line(c, [x + offset - 3, y + 1, x + offset, y + 4, x + offset + 3, y], n < 20 ? "#a5c584" : "#cbdea5", 1.5);
    }
  }

  for (const y of [318, 650, 912]) {
    box(c, 0, y - 41, WORLD.w, 82, 0, "#e1cfa0");
    box(c, 0, y - 34, WORLD.w, 68, 0, "#ede1b5");
    box(c, 0, y - 25, WORLD.w, 50, 0, "#c8ada0");
    box(c, 0, y - 21, WORLD.w, 42, 0, "#dbb49b");
    for (let row = y - 17; row < y + 22; row += 10) {
      line(c, [0, row, WORLD.w, row], "#936b572c", 1);
      for (let tile = row % 29; tile < WORLD.w; tile += 32) line(c, [tile, row - 8, tile, row], "#936b5744", 1);
    }
    for (let x = 18; x < WORLD.w; x += 46) line(c, [x, y, x + 16, y], "#f4e3bf", 2);
  }
  for (const x of [365, 750, 1128]) {
    box(c, x - 39, 38, 78, 900, 20, "#e5d4aa");
    box(c, x - 27, 38, 54, 900, 18, "#d8bdb0");
    for (let y = 61; y < 934; y += 51) line(c, [x, y, x, y + 15], "#f4e3bf", 2);
  }
  for (const p of PLACES.filter(p => p.h)) {
    const d = entrance(p);
    const street = d.y < 300 ? 318 : d.y < 600 ? 650 : 912;
    box(c, d.x - 26, p.y + p.h, 52, street - p.y - p.h, 9, "#eddcb1");
    const gardenY = p.y + p.h + 16;
    for (const dx of [-60, 59]) {
      box(c, d.x + dx - 22, gardenY - 5, 44, 13, 6, "#84ad69");
      for (let i = -15; i < 19; i += 8) flower(c, d.x + dx + i, gardenY + i % 3, dx < 0 ? "#f8c46b" : "#f1a4a8");
    }
  }

  box(c, 435, 385, 632, 201, 49, "#a5c684");
  box(c, 459, 404, 586, 164, 40, "#aecf8a");
  box(c, 469, 463, 563, 45, 22, "#f0ddb0");
  orb(c, 750, 474, 127, 123, "#d9c595");
  orb(c, 750, 474, 116, 113, "#ebd9b2");
  orb(c, 750, 474, 79, 78, "#e3cda2");
  for (let i = 0; i < 30; i++) {
    const a = i * Math.PI / 15;
    flower(c, 750 + Math.cos(a) * 55, 444 + Math.sin(a) * 43, i % 2 ? "#ea7890" : "#e4bd49");
  }
  orb(c, 750, 449, 44, 36, "#ad9d88");
  orb(c, 750, 443, 42, 33, "#fcedd1");
  orb(c, 750, 441, 35, 26, "#81bec5");
  orb(c, 750, 441, 22, 16, "#9dd2ce");
  box(c, 744, 411, 12, 30, 5, "#a2b9a2");
  orb(c, 750, 415, 14, 8, "#eae8cf");
  box(c, 683, 497, 134, 27, 13, "#fff1cf");
  label(c, "میدان آفتاب", 750, 511, 15, "#695b4d");

  for (const [x, y] of [[519,425],[597,422],[965,422],[1004,555],[519,557],[587,562],[926,566],[630,559],[875,561]]) {
    tree(c, x, y, .76 + (x % 6) / 20, x % 2);
  }
  for (const [x, y] of [[485,520],[553,520],[600,474],[900,473],[963,524],[612,536],[902,542]]) bench(c, x, y);
  for (const [x, y] of [[404,299],[681,291],[824,290],[1091,298],[350,387],[1148,399],[690,560],[810,560],[350,599],[1170,605],[405,681],[680,677],[824,694],[1088,691],[350,889],[698,897],[1092,896]]) lamp(c, x, y);

  for (const [x, y, size] of [
    [52,101,.97],[53,177,1.04],[315,140,.9],[668,134,1.1],[809,133,1],[1084,156,.95],[1450,153,1.16],
    [1478,234,.83],[64,259,.88],[660,237,.68],[1110,247,.7],[49,427,1.16],[64,492,.91],[84,553,.71],
    [406,461,.98],[1091,473,.87],[1447,427,1.16],[1477,495,.84],[1449,550,.74],
    [61,744,.9],[54,842,1.1],[411,762,.78],[699,760,.89],[825,756,.98],[877,802,.96],
    [961,801,1.08],[1022,773,.84],[1091,844,1.02],[1443,768,1.03],[1475,843,.78],
  ]) tree(c, x, y, size, x % 2);
  for (let i = 0; i < 23; i++) flower(c, 838 + (i * 34 % 255), 819 + (i * 17 % 57), i % 2 ? "#fcde80" : "#e99ca2");
  for (const p of PLACES) if (p.h) building(c, p);
}

export function paintTownEffects(c: Ctx, t: number, nearby?: Place) {
  if (nearby?.h) door(c, nearby, true);
  const water = 1 + Math.sin(t * 3) * .2;
  orb(c, 750, 407, 3, 5 * water, "#effaf0");
  orb(c, 742, 416 + 3 * water, 2, 2, "#e4f6e8");
  orb(c, 757, 416 - 3 * water, 2, 2, "#e4f6e8");
  for (const [x, y] of [[595,410],[974,413],[107,234],[1417,564],[968,813]]) {
    orb(c, x + Math.sin(t * 1.1 + x) * 9, y + Math.cos(t * 1.5 + y) * 5, 3, 1.9, "#e7e9ae");
  }
  for (const x of [180, 680, 1200]) {
    const drift = ((x + t * 9) % 1570) - 25;
    orb(c, drift, 65 + x % 64, 51, 15, "#fffce526");
    orb(c, drift + 20, 58 + x % 64, 28, 14, "#fffce526");
  }
}

type Character = { at: Point; color: string; avatar?: Avatar; angle: number; moving: boolean; bike?: boolean; helmet?: boolean; light?: boolean; kite?: boolean; packageHeld?: boolean };
const ANGLES = [-Math.PI / 2, 0, Math.PI / 2, Math.PI];

export function person(c: Ctx, actor: Character, time: number) {
  const { at, avatar, bike, helmet, light, moving, color, kite, packageHeld } = actor;
  const t = time * (bike ? 17 : 12);
  const face = ANGLES.reduce((a, b) => Math.cos(b - actor.angle) > Math.cos(a - actor.angle) ? b : a);
  const side = Math.abs(Math.cos(face)) > .5;
  const left = Math.cos(face) < -.5;
  const back = Math.sin(face) < -.5;
  const bob = moving ? Math.sin(t * 2) * 1.8 : Math.sin(time * 2) * .8;
  c.save();
  c.translate(at.x, at.y);
  orb(c, 3, 1, bike ? 30 : 17, 7, "#344c4f53");
  if (kite) {
    const sway = Math.sin(time * 2.4) * 8;
    const kx = 40 + sway, ky = -83 + sway / 3;
    line(c, [10, -12, 21, -48, kx, ky + 12], "#7a503c", 1.4);
    polygon(c, [kx, ky - 16, kx + 14, ky, kx, ky + 16, kx - 14, ky], "#4f453e");
    polygon(c, [kx, ky - 13, kx + 11, ky, kx, ky + 13, kx - 11, ky], "#eb735b");
    polygon(c, [kx, ky - 13, kx, ky + 13, kx - 11, ky], "#ffca62");
  }
  if (light) {
    c.save();
    c.rotate(actor.angle);
    const beam = c.createLinearGradient(0, 0, 108, 0);
    beam.addColorStop(0, "#fff7a4aa");
    beam.addColorStop(1, "#fff7a410");
    c.beginPath(); c.moveTo(6, 0); c.lineTo(108, -30); c.lineTo(108, 30); c.closePath();
    c.fillStyle = beam; c.fill(); c.restore();
  }
  if (bike) {
    const wheel = side ? 18 : 8;
    for (const x of [-wheel, wheel]) {
      orb(c, x, -9, side ? 10 : 6, 10, "#343c49");
      orb(c, x, -9, side ? 7 : 3.8, 7, "#d4d7bf");
      line(c, [x - Math.cos(t) * 6, -9 - Math.sin(t) * 6, x + Math.cos(t) * 6, -9 + Math.sin(t) * 6], "#626c76", 1);
    }
    line(c, [-wheel, -9, -6, -24, 9, -12, wheel, -9, 12, -24, -6, -24], "#d67c45", 3);
    line(c, [left ? -12 : 12, -24, left ? -17 : 17, -30], "#4b5363", 3);
    c.translate(0, -12);
  }
  c.translate(0, bob);
  const stride = moving ? Math.sin(t) * 5 : 0;
  orb(c, -6, -3 + stride * .52, 5, 5, "#434454");
  orb(c, 6, -3 - stride * .52, 5, 5, "#434454");
  box(c, -11, -23, 22, 18, 8, color);
  box(c, back ? -6 : -2, -20, back ? 12 : 4, 10, 3, back ? "#e1a563" : "#fff0bd");
  const fur = avatar === "fox" ? "#d97f4f" : avatar === "panda" ? "#f4efdd" : avatar === "cat" ? "#e1a760" : avatar === "bear" ? "#9d7055" : "#e5ae81";
  const ear = avatar === "panda" ? "#4c465a" : fur;
  if (avatar === "fox" || avatar === "cat") {
    polygon(c, [-15,-34,-15,-50,-3,-40, 3,-40,15,-50,15,-34], "#694856");
    polygon(c, [-13,-35,-13,-47,-3,-38,3,-38,13,-47,13,-35], ear);
  } else if (avatar) {
    orb(c, -10, -41, 7, 7, ear);
    orb(c, 10, -41, 7, 7, ear);
  }
  orb(c, 0, -31, 15, 13, avatar ? "#79556a" : "#996646");
  orb(c, 0, -31, 13.6, 11.6, fur);
  if (!avatar) orb(c, 0, back ? -35 : -40, 13.9, back ? 9 : 6, color);
  if (!back) {
    const shift = side ? (left ? -6 : 6) : 0;
    orb(c, shift, -27, 8, 5, "#f9e7ce");
    if (avatar === "panda") {
      orb(c, shift - 4, -33, 4, 4, ear); orb(c, shift + 4, -33, 4, 4, ear);
    }
    orb(c, shift - 4, -33, 1.8, 2.4, "#342f41");
    if (!side) orb(c, shift + 4, -33, 1.8, 2.4, "#342f41");
    orb(c, shift, -28, 2.2, 1.4, "#6a4350");
  }
  if (packageHeld) {
    box(c, 8, -20, 15, 13, 2, "#7b4b2f");
    box(c, 9, -19, 13, 10, 1, "#dda862");
    box(c, 14, -19, 3, 10, 1, "#ffe4a8");
  }
  if (helmet) {
    orb(c, 0, -41, 14.5, 6.2, "#e6b24c");
    box(c, -16, -41, 32, 4, 2, "#f4ce69");
  }
  c.restore();
}

export function pin(c: Ctx, p: Point, glyph: string, color: string, time: number) {
  const y = p.y + Math.sin(time * 4) * 4;
  polygon(c, [p.x - 7, y + 9, p.x + 7, y + 9, p.x, y + 20], "#fff3c9");
  orb(c, p.x, y, 15, 15, "#fff3c9");
  orb(c, p.x, y, 12.5, 12.5, color);
  label(c, glyph, p.x, y + 1, 16, "#fff9e6");
}
