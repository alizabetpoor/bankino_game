"use client";

import { useEffect, useRef } from "react";
import { person } from "@/game/cityArt";
import type { Avatar } from "@/types/game";

export default function TownPreview({ avatar }: { avatar: Avatar }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = canvas.current?.getContext("2d");
    if (!c) return;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, 128, 128);
    c.scale(2, 2);
    person(c, { at: { x: 32, y: 58 }, angle: Math.PI / 2, color: "#c44f46", moving: false, avatar }, 0);
  }, [avatar]);
  return <canvas className="welcome-avatar" width={128} height={128} ref={canvas} />;
}
