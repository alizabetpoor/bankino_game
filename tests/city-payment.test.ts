import test from "node:test";
import assert from "node:assert/strict";
import { cameraTarget, distance, move, route, SPEED, walkable, WORLD } from "../src/game/city.ts";
import { expirationDisplay, issueOtp, normalizeDigits, OTP_DURATION, paymentError, VIRTUAL_CARD } from "../src/game/payment.ts";
import game, { chooseCardDesign, startGame } from "../src/store/slices/gameSlice.ts";
import { restoreSave } from "../src/store/restoreSave.ts";

test("route walks around a solid building, and manual movement stops at its wall", () => {
  const start = { x: 510, y: 285 };
  const end = { x: 510, y: 45 };
  let at = start;
  for (let i = 0; i < 80; i++) at = move(at, { x: 0, y: -1 }, 4);
  assert.ok(at.y >= 245);
  assert.ok(walkable(at));
  const path = route(start, end);
  assert.ok(path.length > 1);
  assert.deepEqual(path.at(-1), end);
  at = start;
  for (const point of path) {
    for (let i = 0; i < 800 && distance(at, point) > .05; i++) {
      at = move(at, { x: point.x - at.x, y: point.y - at.y }, Math.min(3, distance(at, point)));
      assert.ok(walkable(at));
    }
    assert.ok(distance(at, point) < .05);
  }
  assert.ok(distance(at, end) < .05);
});

test("camera stays within the map and the bicycle moves faster on open ground", () => {
  assert.deepEqual(cameraTarget({ x: 25, y: 25 }, 380, 660, 1), { x: 0, y: 0 });
  assert.deepEqual(cameraTarget({ x: WORLD.w, y: WORLD.h }, 380, 660, 1), { x: WORLD.w - 380, y: WORLD.h - 660 });
  const point = { x: 750, y: 605 };
  assert.ok(move(point, { x: 0, y: 1 }, SPEED.bicycle / 50).y > move(point, { x: 0, y: 1 }, SPEED.foot / 50).y);
});

test("virtual card and OTP require exact values, reject expiry and replace the old code", () => {
  const now = 5_000;
  const first = issueOtp(now, 0);
  const fields = { ...VIRTUAL_CARD, otp: first.code };
  assert.equal(normalizeDigits("۰۱٢٣ 45"), "012345");
  assert.equal(paymentError(fields, first, now + OTP_DURATION - 1), null);
  assert.equal(expirationDisplay({ expirationMonth: "05", expirationYear: "08" }), "08 / 05");
  assert.equal(expirationDisplay(VIRTUAL_CARD), "99 / 09");
  assert.match(paymentError({ ...fields, expirationMonth: "99", expirationYear: "09" }, first, now)!, /ماه و سال/);
  assert.match(paymentError({ ...fields, cvv: "1234" }, first, now)!, /CVV2/);
  assert.match(paymentError(fields, first, now + OTP_DURATION)!, /تموم شد/);
  const replacement = issueOtp(now + 4, 0, first.code);
  assert.notEqual(first.code, replacement.code);
  assert.match(paymentError(fields, replacement, now + 5)!, /یکی نیست/);
  assert.equal(paymentError({ ...fields, otp: replacement.code }, replacement, now + 5), null);
});

test("the personalized card design survives an old-profile compatible restore", () => {
  const old = game(undefined, startGame({ nickname: "سارا", avatar: "fox" }));
  assert.equal(restoreSave(old)?.player?.nickname, "سارا");
  const updated = game(old, chooseCardDesign("sunset"));
  assert.deepEqual(restoreSave(JSON.parse(JSON.stringify(updated)))?.player, { nickname: "سارا", avatar: "fox", cardDesign: "sunset" });
  assert.deepEqual(restoreSave({ ...updated, player: { ...updated.player, cardDesign: "invalid" } })?.player, old.player);
});
