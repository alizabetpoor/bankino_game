import test from "node:test";
import assert from "node:assert/strict";
import { moveAtWork, kneadDough, OVEN_OVER, OVEN_READY, pickAtWork, startWork, tickOven, type WorkState } from "../src/game/workbench.ts";

const move = (s: WorkState, from: string, to: string) => moveAtWork(s, { from, to });
const dough = () => {
  let s = startWork("bakery", 0);
  for (let i = 0; i < 4; i++) s = kneadDough(s);
  return s;
};

test("bread needs kneading, an oven and a ready window", () => {
  const raw = startWork("bakery", 0);
  assert.equal(move(raw, "dough", "oven").step, 0);
  let s = move(dough(), "dough", "oven");
  assert.equal(move(s, "oven", "basket").done, false);
  s = tickOven(s, OVEN_READY);
  assert.equal(move(s, "oven", "basket").done, true);
  const burned = move(tickOven(s, OVEN_OVER), "oven", "basket");
  assert.equal(burned.step, 0);
  assert.equal(burned.done, false);
});

test("lemonade needs its recipe and a served filled glass", () => {
  let s = startWork("lemonade", 0);
  s = pickAtWork(pickAtWork(s, "lemon"), "jug");
  s = move(s, "lemon", "jug");
  assert.equal(move(s, "lemon", "jug").counts.lemon, 2);
  assert.equal(move(s, "glass", "serve").done, false);
  for (let i = 0; i < 3; i++) s = move(s, "water", "jug");
  s = move(s, "sugar", "jug");
  assert.equal(s.step, 1);
  s = move(s, "jug", "glass");
  assert.equal(move(s, "glass", "serve").done, true);
});

test("garden needs the requested pots, watering and actual harvesting", () => {
  let s = startWork("garden", 1);
  s = move(s, "seed", "pot-0");
  assert.equal(s.counts["pot-0"], undefined);
  for (const id of ["pot-1", "pot-2"]) s = move(s, "seed", id);
  assert.equal(move(s, "pot-1", "harvest").done, false);
  for (const id of ["pot-1", "pot-2"]) s = move(s, "water", id);
  for (const id of ["pot-1", "pot-2"]) s = move(s, id, "harvest");
  assert.equal(s.done, true);
});

test("retail checks quantities and parcel sorting checks unique matching labels", () => {
  let retail = startWork("retail", 2);
  retail = move(retail, "bread", "bag");
  retail = move(retail, "jug", "bag");
  retail = move(retail, "pot", "bag");
  assert.equal(move(retail, "bag", "cash").done, false);
  retail = move(retail, "pot", "bag");
  assert.equal(move(retail, "bag", "cash").done, true);

  let delivery = startWork("delivery", 1);
  assert.equal(move(delivery, "parcel-0", "rack-0").counts["parcel-0"], undefined);
  delivery = move(delivery, "parcel-0", "rack-1");
  assert.equal(move(delivery, "parcel-0", "rack-1").counts["rack-1"], 1);
  delivery = move(delivery, "parcel-1", "rack-2");
  delivery = move(delivery, "parcel-2", "rack-0");
  assert.equal(delivery.done, true);
});
