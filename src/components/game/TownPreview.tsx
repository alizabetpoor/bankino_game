"use client";

import { useEffect, useRef } from "react";
import { paintTown, person, pin } from "@/game/cityArt";
import type { Avatar } from "@/types/game";

export default function TownPreview({ avatar }: { avatar: Avatar }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = canvas.current?.getContext("2d");
    if (!c) return;
    c.setTransform(1, 0, 0, 1, -253, -37);
    paintTown(c);
    person(c, { at: { x: 804, y: 538 }, angle: Math.PI / 2, color: "#7860a9", moving: false, avatar }, 0);
    pin(c, { x: 524, y: 62 }, "★", "#b47736", 0);
  }, [avatar]);
  return <canvas width={1000} height={780} ref={canvas} aria-label="نمایی از شهر بانکینو" />;
}
