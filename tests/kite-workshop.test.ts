import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_KITE, KITE_SHAPES, KITE_STEPS, KITE_STRINGS, KITE_SURFACES, KITE_TOOLS, KITE_TOOL_STEPS, WORKSHOP_START_BALANCE,
  FLIGHT_GOAL, FLIGHT_START, materialCost, restoreKiteWorkshop, steerKite, workshopStatement, type KiteDesign,
} from "../src/game/kites.ts";
import { restoreSave } from "../src/store/restoreSave.ts";
import reducer, {
  craftKite, deliverPackage, finishWorkshopKite, openAccount, resetGame, sellKite, startGame, takeDelivery, toggleItem,
} from "../src/store/slices/gameSlice.ts";

const start = () => reducer(undefined, startGame({ nickname: "آوا", avatar: "fox" }));
const deluxe: KiteDesign = { ...DEFAULT_KITE, shape: "octopus", surface: "floral", frame: "flexible", string: "colorReel",
  primary: "green", secondary: "orange", pattern: "dots", tail: "purple", tailLength: "long", sticker: "heart", ribbon: "tassels" };

test("the workshop catalog has all ten different silhouettes, a complete material shelf and ordered tool steps", () => {
  assert.deepEqual(Object.keys(KITE_SHAPES), ["diamond", "butterfly", "dragon", "star", "fish", "rocket", "rainbow", "bird", "heart", "octopus"]);
  assert.equal(new Set(Object.values(KITE_SHAPES).map(shape => shape.path)).size, 10);
  assert.equal(Object.keys(KITE_SURFACES).length, 12);
  assert.equal(Object.keys(KITE_STRINGS).length, 6);
  assert.equal(new Set(Object.values(KITE_TOOLS).map(tool => tool.icon)).size, 8);
  assert.deepEqual(KITE_STEPS.slice(2, 6), ["frame", "assemble", "attach", "string"]);
  assert.deepEqual(KITE_TOOL_STEPS, { assemble: ["ruler", "tape"], attach: ["pencil", "scissors", "glue"] });
});

test("a confirmed craft charges the configured practice price once and never touches wallet or lessons", () => {
  const state = reducer(start(), openAccount());
  const action = finishWorkshopKite({ id: 1, design: deluxe });
  const completed = reducer(state, action);
  assert.equal(materialCost(deluxe), 21);
  assert.equal(reducer(completed, action), completed);
  assert.deepEqual(completed.kiteWorkshop.kites, [{ id: 1, design: deluxe }]);
  assert.deepEqual(workshopStatement(completed.kiteWorkshop), { balance: 39,
    entries: [{ id: 1, shape: "octopus", amount: -21, before: 60, after: 39 }] });
  assert.equal(completed.wallet, state.wallet);
  assert.equal(completed.savings, state.savings);
  assert.equal(completed.transactions, state.transactions);
  assert.equal(completed.completed, state.completed);
  assert.equal(completed.inventory.kite, undefined);
  assert.equal(reducer(undefined, action).kiteWorkshop.kites.length, 0);
});

test("optional sales raise only the practice balance once, in chronological order, and retain the designs", () => {
  let state = reducer(start(), finishWorkshopKite({ id: 1, design: DEFAULT_KITE }));
  state = reducer(state, finishWorkshopKite({ id: 2, design: deluxe }));
  assert.equal(reducer(state, finishWorkshopKite({ id: 3, design: { ...deluxe, shape: "toString" } as unknown as KiteDesign })), state);
  assert.equal(reducer(state, finishWorkshopKite({ id: 3, design: { ...deluxe, primary: "__proto__" } as unknown as KiteDesign })), state);
  state = reducer(state, sellKite(2));
  state = reducer(state, sellKite(1));
  assert.equal(reducer(state, sellKite(2)), state);
  assert.equal(reducer(state, sellKite(10)), state);
  state = reducer(state, finishWorkshopKite({ id: 3, design: DEFAULT_KITE }));
  const { entries, balance } = workshopStatement(state.kiteWorkshop);
  assert.deepEqual(entries.map(entry => [entry.id, entry.amount, entry.before, entry.after]), [
    [1, -6, 60, 54], [2, -21, 54, 33], [2, 25, 33, 58], [1, 10, 58, 68], [3, -6, 68, 62],
  ]);
  assert.equal(balance, 62);
  assert.deepEqual(restoreSave(JSON.parse(JSON.stringify(state)))?.kiteWorkshop, state.kiteWorkshop);
  assert.deepEqual(state.kiteWorkshop.kites[1].design, deluxe);
  assert.equal(state.wallet, 0);
  assert.deepEqual(state.transactions, []);
});

test("unaffordable and out-of-order projects cannot change the collection; malformed saves cannot invent credit", () => {
  let state = reducer(start(), finishWorkshopKite({ id: 1, design: deluxe }));
  state = reducer(state, finishWorkshopKite({ id: 2, design: deluxe }));
  assert.equal(reducer(state, finishWorkshopKite({ id: 3, design: deluxe })), state);
  assert.equal(reducer(state, finishWorkshopKite({ id: 9, design: DEFAULT_KITE })), state);
  const invalid = { kites: [ ...state.kiteWorkshop.kites, { id: 3, design: deluxe, sale: { after: 3, order: 1 } }, null ], balance: 1000 };
  assert.deepEqual(restoreKiteWorkshop(invalid), state.kiteWorkshop);
  assert.deepEqual(restoreKiteWorkshop({ kites: [ { id: 1, design: null }, null ] }), { kites: [] });
});

test("version-one saves retain the free legacy kite and parcel while starting a fresh workshop", () => {
  const account = reducer(start(), openAccount());
  let state = reducer(account, craftKite());
  state = reducer(state, toggleItem("kite"));
  state = reducer(state, takeDelivery());
  const legacy: Partial<typeof state> = { ...state };
  delete legacy.kiteWorkshop;
  const restored = restoreSave(legacy)!;
  assert.equal(restored.inventory.kite, 1);
  assert.deepEqual(restored.equipped, ["kite"]);
  assert.equal(restored.delivery, "carrying");
  assert.equal(workshopStatement(restored.kiteWorkshop).balance, WORKSHOP_START_BALANCE);
  const delivered = reducer(restored, deliverPackage());
  assert.equal(delivered.wallet, restored.wallet + 15);
  assert.deepEqual(reducer(delivered, resetGame()).kiteWorkshop, { kites: [] });
});

test("park flight accepts steering, counts steady turns, and never loses progress on a gust", () => {
  let flight = steerKite(FLIGHT_START, 1);
  assert.deepEqual(flight, { position: 3, steady: 0, gust: 1 });
  flight = steerKite(steerKite(flight, -1), 0);
  assert.equal(flight.position, 1);
  assert.equal(flight.steady, 1);
  flight = steerKite(flight, -1);
  for (let i = 0; i < 32 && flight.steady < FLIGHT_GOAL; i++) flight = steerKite(flight, flight.position === -1 ? 0 : flight.position < 0 ? 1 : flight.position > 0 ? -1 : 0);
  assert.equal(flight.steady, FLIGHT_GOAL);
  assert.equal(steerKite(flight, 1), flight);
});
