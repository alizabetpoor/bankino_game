"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Maximize, Minimize } from "lucide-react";
import { cameraTarget, distance, entrance, move, NPCS, PLACES, route, SPEED, WORLD, type PlaceId, type Point } from "@/game/city";
import { paintTown, paintTownEffects, person, pin } from "@/game/cityArt";
import type { Avatar } from "@/types/game";

export type CityTarget = { id: PlaceId; name: string } | { id: `npc-${number}`; name: string; text: string };
type Props = {
  start: Point; avatar: Avatar; bike: boolean; helmet: boolean; light: boolean; kite: boolean; packageHeld: boolean; paused: boolean;
  objective: PlaceId | null; destination: { id: PlaceId } | null; onPosition: (p: Point) => void; onEnter: (target: CityTarget) => void;
};

const DIRECTIONS: Record<string, Point> = {
  arrowup: { x: 0, y: -1 }, arrowdown: { x: 0, y: 1 }, arrowleft: { x: -1, y: 0 }, arrowright: { x: 1, y: 0 },
  w: { x: 0, y: -1 }, s: { x: 0, y: 1 }, a: { x: -1, y: 0 }, d: { x: 1, y: 0 },
};
const CONTROLS = [
  { key: "arrowup", title: "بالا", Icon: ArrowUp },
  { key: "arrowleft", title: "چپ", Icon: ArrowLeft },
  { key: "arrowdown", title: "پایین", Icon: ArrowDown },
  { key: "arrowright", title: "راست", Icon: ArrowRight },
];

function drawMini(ctx: CanvasRenderingContext2D, art: HTMLCanvasElement, point: Point, camera: Point, view: Point, objective?: Point) {
  const x = ctx.canvas.width / WORLD.w, y = ctx.canvas.height / WORLD.h;
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.drawImage(art, 0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.strokeStyle = "#fff8db";
  ctx.lineWidth = 2;
  ctx.strokeRect(camera.x * x, camera.y * y, Math.min(view.x, WORLD.w) * x, Math.min(view.y, WORLD.h) * y);
  if (objective) {
    ctx.fillStyle = "#f4b740";
    ctx.beginPath(); ctx.arc(objective.x * x, objective.y * y, 5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = "#fff8db";
  ctx.beginPath(); ctx.arc(point.x * x, point.y * y, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#564587";
  ctx.beginPath(); ctx.arc(point.x * x, point.y * y, 4, 0, Math.PI * 2); ctx.fill();
}

export default function City(props: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const mini = useRef<HTMLCanvasElement>(null);
  const live = useRef(props);
  const control = useRef(new Set<string>());
  const enter = useRef(() => {});
  const tap = useRef<(p: Point) => void>(() => {});
  const guide = useRef<(id: PlaceId) => void>(() => {});
  const nudge = useRef<(direction: Point) => void>(() => {});
  const [target, setTarget] = useState<CityTarget | null>(null);
  const [zoomedOut, setZoomedOut] = useState(false);
  const zoom = useRef(false);
  const pressedAt = useRef(0);

  useEffect(() => { live.current = props; }, [props]);
  useEffect(() => { if (props.destination) guide.current(props.destination.id); }, [props.destination]);

  useEffect(() => {
    const node = canvas.current;
    const c = node?.getContext("2d", { alpha: false });
    const map = mini.current?.getContext("2d");
    if (!node || !c || !map) return;
    const terrain = document.createElement("canvas");
    terrain.width = WORLD.w;
    terrain.height = WORLD.h;
    const terrainContext = terrain.getContext("2d");
    if (!terrainContext) return;
    paintTown(terrainContext);

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const keys = control.current;
    let x = 1, y = 1, dpr = 1;
    let point = live.current.start;
    let scale = 1;
    let camera = { x: 0, y: 0 };
    let inset = { x: 0, y: 0 };
    let path: Point[] = [];
    let lastSaved = point;
    let lastSync = 0;
    let previous = 0;
    let lastMini = -100;
    let angle = Math.PI / 2;
    let nearby: CityTarget | null = null;
    let moving = false;
    let frame = 0;

    function sync() {
      if (distance(point, lastSaved) < .02) return;
      lastSaved = point;
      live.current.onPosition(point);
    }
    function clear() { keys.clear(); path = []; sync(); }
    function resize() {
      if (!node) return;
      x = node.clientWidth;
      y = node.clientHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      node.width = Math.max(1, Math.round(x * dpr));
      node.height = Math.max(1, Math.round(y * dpr));
    }
    const observer = new ResizeObserver(resize);
    observer.observe(node);
    resize();
    const overviewScale = () => Math.min(x / WORLD.w, y / WORLD.h);
    const normalScale = () => Math.max(x / WORLD.w, y / WORLD.h, x < 640 ? .81 : 1.13);
    scale = normalScale();
    camera = cameraTarget(point, x, y, scale);

    enter.current = () => {
      if (!nearby || live.current.paused) return;
      const place = PLACES.find(p => p.id === nearby?.id);
      if (place) point = entrance(place);
      clear();
      live.current.onEnter(nearby);
    };
    tap.current = p => {
      if (live.current.paused) return;
      const world = { x: camera.x + (p.x - inset.x) / scale, y: camera.y + (p.y - inset.y) / scale };
      if (world.x < 0 || world.x > WORLD.w || world.y < 0 || world.y > WORLD.h) return;
      const building = PLACES.find(place => place.h && world.x >= place.x && world.x <= place.x + place.w && world.y >= place.y && world.y <= place.y + place.h);
      path = route(point, building ? entrance(building) : world);
    };
    guide.current = id => {
      const p = PLACES.find(place => place.id === id);
      if (p) path = route(point, entrance(p));
    };
    nudge.current = d => { path = route(point, { x: point.x + d.x * 32, y: point.y + d.y * 32 }); };

    function input(event: KeyboardEvent) {
      if (live.current.paused || event.altKey || event.metaKey || event.ctrlKey ||
          (event.target instanceof HTMLElement && (event.target.matches("input,textarea,select") || event.target.isContentEditable))) return;
      const key = event.key.toLowerCase();
      if (key === "e" || event.code === "KeyE") {
        if (nearby && !event.repeat) { event.preventDefault(); enter.current(); }
        return;
      }
      const normalized = key in DIRECTIONS ? key : event.code.startsWith("Key") ? event.code.slice(3).toLowerCase() : "";
      if (!(normalized in DIRECTIONS)) return;
      event.preventDefault();
      keys.add(normalized);
    }
    function release(event: KeyboardEvent) {
      keys.delete(event.key.toLowerCase());
      if (event.code.startsWith("Key")) keys.delete(event.code.slice(3).toLowerCase());
    }

    function tick(now: number) {
      if (!c || !map) return;
      const delta = previous ? Math.min((now - previous) / 1000, .034) : 0;
      previous = now;
      const state = live.current;
      const t = reduced.matches ? 0 : now / 1000;
      const npcPoints = NPCS.map((npc, i) => ({ x: npc.at.x + Math.sin(t * .7 + i) * 11, y: npc.at.y }));
      const start = point;
      if (state.paused) {
        if (keys.size || path.length || moving) clear();
      } else {
        const input = { x: 0, y: 0 };
        for (const key of keys) {
          input.x += DIRECTIONS[key].x;
          input.y += DIRECTIONS[key].y;
        }
        input.x = Math.sign(input.x);
        input.y = Math.sign(input.y);
        const speed = (state.bike ? SPEED.bicycle : SPEED.foot) * delta;
        if (input.x || input.y) {
          path = [];
          point = move(point, input, speed);
        } else if (path.length) {
          const waypoint = path[0];
          const d = distance(point, waypoint);
          point = move(point, { x: waypoint.x - point.x, y: waypoint.y - point.y }, Math.min(d, speed));
          if (distance(point, waypoint) < .12) path.shift();
        }
      }
      const moved = distance(point, start) > .02;
      if (moved) angle = Math.atan2(point.y - start.y, point.x - start.x);
      if ((moving && !moved) || now - lastSync > 720) {
        sync();
        lastSync = now;
      }
      moving = moved;
      const place = PLACES.find(p => distance(point, entrance(p)) < 58);
      const npc = npcPoints.findIndex(at => distance(point, at) < 38);
      const talk = npc >= 0 ? NPCS[npc] : null;
      const target: CityTarget | null = place ? { id: place.id, name: place.name } :
        talk ? { id: `npc-${npc}`, name: talk.name, text: talk.text } : null;
      if (target?.id !== nearby?.id) { nearby = target; setTarget(target); }

      const ease = reduced.matches ? 1 : 1 - Math.exp(-delta * 9);
      scale += ((zoom.current ? overviewScale() : normalScale()) - scale) * ease;
      inset = { x: Math.max(0, (x - WORLD.w * scale) / 2), y: Math.max(0, (y - WORLD.h * scale) / 2) };
      const wanted = cameraTarget(point, x, y, scale);
      camera = {
        x: Math.max(0, Math.min(camera.x + (wanted.x - camera.x) * ease, WORLD.w - x / scale)),
        y: Math.max(0, Math.min(camera.y + (wanted.y - camera.y) * ease, WORLD.h - y / scale)),
      };

      if (inset.x > .1 || inset.y > .1) {
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        c.fillStyle = "#63765e";
        c.fillRect(0, 0, x, y);
      }
      c.setTransform(dpr * scale, 0, 0, dpr * scale, (inset.x - camera.x * scale) * dpr, (inset.y - camera.y * scale) * dpr);
      c.drawImage(terrain, 0, 0);
      paintTownEffects(c, t, place);
      const actors: Parameters<typeof person>[1][] = NPCS.map((n, i) => ({
        at: npcPoints[i], color: n.color, angle: Math.cos(t * .7 + i) > 0 ? 0 : Math.PI, moving: !reduced.matches,
      }));
      actors.push({ at: point, avatar: state.avatar, color: "#c44f46", angle, moving, bike: state.bike, helmet: state.helmet, light: state.light, kite: state.kite, packageHeld: state.packageHeld });
      for (const actor of actors.sort((a, b) => a.at.y - b.at.y)) person(c, actor, t);
      const objective = PLACES.find(p => p.id === state.objective);
      if (objective) {
        const marker = { x: objective.x + objective.w / 2, y: objective.y - 17 };
        const activeWidth = x - 2 * inset.x, activeHeight = y - 2 * inset.y;
        const left = camera.x + 23 / scale, right = camera.x + (activeWidth - 23) / scale;
        const top = camera.y + 24 / scale, bottom = camera.y + (activeHeight - Math.min(130, activeHeight * .24)) / scale;
        if (marker.x >= left && marker.x <= right && marker.y >= top && marker.y <= bottom) {
          pin(c, marker, "★", "#b47736", t);
        } else {
          const glyph = marker.x < left ? "←" : marker.x > right ? "→" : marker.y < top ? "↑" : "↓";
          pin(c, {
            x: Math.max(camera.x + activeWidth * .29 / scale, Math.min(marker.x, camera.x + activeWidth * .71 / scale)),
            y: Math.max(top, Math.min(marker.y, bottom)),
          }, glyph, "#b47736", t);
        }
      }
      for (let i = 0; i < npcPoints.length; i++) pin(c, { x: npcPoints[i].x, y: npcPoints[i].y - 63 }, "؟", "#6f6499", t);
      if (place) pin(c, { x: entrance(place).x, y: entrance(place).y - 69 }, "↵", "#557e63", t);
      if (path.length) {
        c.beginPath();
        c.moveTo(point.x, point.y);
        for (const step of path) c.lineTo(step.x, step.y);
        c.strokeStyle = "#ffcc55";
        c.lineWidth = 4;
        c.setLineDash([6, 12]);
        c.stroke();
        c.setLineDash([]);
      }
      if (now - lastMini > 85) {
        lastMini = now;
        drawMini(map, terrain, point, camera, { x: x / scale, y: y / scale }, objective ? entrance(objective) : undefined);
      }
      frame = requestAnimationFrame(tick);
    }

    window.addEventListener("keydown", input);
    window.addEventListener("keyup", release);
    window.addEventListener("blur", clear);
    window.addEventListener("pagehide", sync);
    document.addEventListener("visibilitychange", sync);
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("keydown", input);
      window.removeEventListener("keyup", release);
      window.removeEventListener("blur", clear);
      window.removeEventListener("pagehide", sync);
      document.removeEventListener("visibilitychange", sync);
      clear();
    };
  }, []);

  return <>
    <canvas className="town-canvas" ref={canvas} aria-label="شهر قابل گردش بانکینو" onPointerDown={e => {
      if (e.button !== 0) return;
      const rect = e.currentTarget.getBoundingClientRect();
      tap.current({ x: e.clientX - rect.left, y: e.clientY - rect.top });
    }} />
    <div className="minimap">
      <canvas ref={mini} width={244} height={154} aria-label="نقشه کوچک شهر" />
      <button type="button" aria-label={zoomedOut ? "نمای نزدیک شهر" : "نمای بزرگ‌تر شهر"} onClick={() => {
        zoom.current = !zoom.current; setZoomedOut(zoom.current);
      }}>{zoomedOut ? <Minimize size={17} /> : <Maximize size={17} />}</button>
    </div>
    <div className="city-controls" dir="ltr" aria-label="کنترل حرکت">
      {CONTROLS.map(({ key, title, Icon }) => <button key={key} type="button" aria-label={`حرکت به ${title}`}
        className={key} onPointerDown={e => {
          pressedAt.current = e.timeStamp;
          e.currentTarget.setPointerCapture(e.pointerId);
          control.current.add(key);
        }}
        onLostPointerCapture={() => control.current.delete(key)}
        onPointerUp={e => {
          control.current.delete(key);
          if (e.timeStamp - pressedAt.current < 80) nudge.current(DIRECTIONS[key]);
        }} onPointerCancel={() => control.current.delete(key)}
        onClick={e => { if (!e.detail) nudge.current(DIRECTIONS[key]); }}><Icon size={20} /></button>)}
    </div>
    {target && <button className="enter-place" onClick={() => enter.current()}>
      <b>{target.name}</b><span>{"text" in target ? "برای گفتگو کلیک کن" : "برای ورود کلیک کن"}</span><kbd>E</kbd>
    </button>}
  </>;
}
