import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { VIRTUAL_CARD } from "../src/game/payment.ts";
import { demoConfig, planDemoDev } from "../src/server/demo/config.ts";
import { createDemoHandler } from "../src/server/demo/http.ts";
import { createDemoStore } from "../src/server/demo/store.ts";
import type { DemoAction, DemoCatalogItem, DemoErrorResponse, DemoRequest, DemoResponse } from "../src/server/demo/types.ts";

const parentKey = "test-fictional-presenter-key-123456789";
const baseTime = Date.UTC(2026, 11, 31);
const localOrigin = "http://localhost:3000";

function setup(path = ":memory:", catalog?: DemoCatalogItem[]) {
  let now = baseTime;
  let store = createDemoStore(path, parentKey, () => now, catalog);
  const handler = createDemoHandler(() => store);

  async function call(action?: DemoAction, cookie?: string) {
    return handler(new Request(`${localOrigin}/api/demo`, {
      method: action ? "POST" : "GET",
      headers: {
        ...(action ? { "content-type": "application/json", origin: localOrigin } : {}),
        ...(cookie ? { cookie } : {}),
      },
      body: action ? JSON.stringify(action) : undefined,
    }));
  }

  async function success(action?: DemoAction, cookie?: string) {
    const res = await call(action, cookie);
    const body = await res.json() as DemoResponse;
    assert.equal(res.status, 200, JSON.stringify(body));
    assert.equal(res.headers.get("cache-control"), "private, no-store");
    assert.equal(body.enabled, true);
    return { ...body, cookie: res.headers.get("set-cookie")?.split(";", 1)[0] };
  }

  async function family() {
    const child = await success({ action: "start" });
    assert.ok(child.session && child.cookie);
    const { familyCode } = child.session;
    const parent = await success({ action: "parentLogin", familyCode, parentKey });
    assert.ok(parent.session && parent.cookie);
    return { child: child.cookie, parent: parent.cookie, familyCode };
  }

  return {
    handler, call, success, family,
    advance: (minutes: number) => { now += minutes * 60_000; },
    reopen: () => { store.close(); store = createDemoStore(path, parentKey, () => now, catalog); },
    close: () => store.close(),
  };
}

const purchase = { action: "requestPurchase", itemId: "notebook", idempotencyKey: "purchase-01" } as const;
const decision = <T extends "approve" | "decline" | "execute" | "payCart" | "reject">(action: T, row: DemoRequest, key = `${action}-001`) => ({
  action, requestId: row.id, revision: row.revision, termsDigest: row.termsDigest, idempotencyKey: key,
});
const open = (request: DemoRequest) => ({ action: "openPayment", requestId: request.id } as const);
const issue = (request: DemoRequest) => ({ action: "issuePaymentOtp", requestId: request.id } as const);
const payment = (request: DemoRequest, paymentSessionId = "00000000-0000-0000-0000-000000000000", otp = "000000", key?: string) => ({
  ...decision("payCart", request, key), paymentSessionId, fields: { ...VIRTUAL_CARD, otp },
});

async function beginPayment(api: ReturnType<typeof setup>, request: DemoRequest, child: string, key?: string) {
  const { payment: session } = await api.success(open(request), child);
  const { otp } = await api.success(issue(request), child);
  assert.ok(session && otp);
  assert.equal(session.requestId, request.id);
  return payment(request, session.id, otp.code, key);
}

async function fails(response: Promise<Response>, status: number, code: string) {
  const res = await response;
  const body = await res.json() as DemoErrorResponse;
  assert.equal(res.status, status, JSON.stringify(body));
  assert.equal(body.error.code, code);
  assert.equal(res.headers.get("cache-control"), "private, no-store");
  return res;
}

test("independent child and parent sessions cannot change roles or access another family's requests", async (t) => {
  const api = setup();
  t.after(api.close);
  assert.equal((await api.success()).session, null);
  const a = await api.family();
  const b = await api.family();
  assert.notEqual(a.child, a.parent);
  assert.notEqual(a.familyCode, b.familyCode);
  await fails(api.call({ action: "parentLogin", familyCode: a.familyCode, parentKey }, a.child), 409, "active_session");
  await fails(api.call({ action: "parentLogin", familyCode: a.familyCode, parentKey: "incorrect" }), 401, "invalid_credentials");
  await fails(api.call({ action: "parentLogin", familyCode: "AB12345678901111", parentKey }), 401, "invalid_credentials");
  await fails(api.call(purchase, a.parent), 403, "wrong_role");
  const request = (await api.success(purchase, a.child)).session!.requests[0];
  await fails(api.call(decision("approve", request), a.child), 403, "wrong_role");
  await fails(api.call(decision("approve", request), b.parent), 404, "not_found");
  assert.deepEqual((await api.success(undefined, b.child)).session?.requests, []);
  assert.deepEqual((await api.success(undefined, a.parent)).session?.requests, [request]);
  assert.equal((await api.success(undefined, a.child)).session?.role, "child");
  assert.equal((await api.success(undefined, a.parent)).session?.role, "parent");
  assert.match((await api.call({ action: "logout" }, a.parent)).headers.get("set-cookie") ?? "", /Max-Age=0/);
  assert.equal((await api.success(undefined, a.parent)).session, null);
  assert.equal((await api.success(undefined, a.child)).session?.balance, 300);
});

test("immutable purchase terms, separate execution, fulfillment and idempotency persist across reopen", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "bankino-demo-"));
  const dbPath = join(dir, "demo.sqlite");
  const api = setup(dbPath);
  t.after(() => { api.close(); rmSync(dir, { recursive: true, force: true }); });
  const { child, parent } = await api.family();
  const initial = (await api.success(purchase, child)).session!;
  const row = initial.requests[0];
  assert.equal(initial.currency, "DEMO_TOMAN");
  assert.equal(row.terms.total, 35);
  assert.equal((await api.success(purchase, child)).session?.requests.length, 1);
  await fails(api.call({ ...purchase, itemId: "kite" }, child), 409, "idempotency_conflict");
  await fails(api.call(decision("execute", row), parent), 409, "invalid_state");
  await fails(api.call({ ...decision("approve", row), revision: 2 }, parent), 409, "terms_mismatch");
  await fails(api.call({ ...decision("approve", row), termsDigest: "0".repeat(64) }, parent), 409, "terms_mismatch");
  const approved = (await api.success(decision("approve", row), parent)).session!;
  assert.equal(approved.requests[0].status, "approved");
  assert.equal(approved.requests[0].paymentStatus, "available");
  assert.deepEqual(approved.requests[0].terms, row.terms);
  assert.equal(approved.balance, 300);
  assert.equal(approved.ledger.length, 1);
  await fails(api.call(decision("execute", row), parent), 409, "payment_required");
  const pay = await beginPayment(api, row, child);
  api.reopen();
  const inspector = new DatabaseSync(dbPath);
  try {
    assert.throws(() => inspector.exec("UPDATE requests SET revision = revision + 1"), /Immutable request terms/);
    inspector.exec(`CREATE TRIGGER reject_ledger_write BEFORE INSERT ON ledger
      BEGIN SELECT RAISE(ABORT, 'Test ledger write failure'); END;`);
    await fails(api.call(pay, child), 500, "server_error");
    const rolledBack = (await api.success(undefined, parent)).session!;
    assert.equal(rolledBack.balance, 300);
    assert.equal(rolledBack.ledger.length, 1);
    assert.equal(rolledBack.requests[0].status, "approved");
    assert.equal(rolledBack.requests[0].paymentStatus, "pending");
    assert.equal(rolledBack.requests[0].receipt, undefined);
    assert.equal(rolledBack.audit.filter(({ action }) => action === "executed").length, 0);
    inspector.exec("DROP TRIGGER reject_ledger_write");
  } finally {
    inspector.close();
  }
  const [first, retry] = await Promise.all([
    api.success(pay, child), api.success(pay, child),
  ]);
  for (const result of [first, retry]) {
    const session = result.session!;
    assert.equal(session.balance, 265);
    assert.equal(session.ledger.length, 2);
    assert.equal(session.ledger[0].amount, -35);
    assert.equal(session.requests[0].fulfillmentStatus, "processing");
    assert.equal(session.requests[0].paymentStatus, "paid");
    assert.equal(result.requestId, row.id);
    assert.deepEqual(session.requests[0].receipt, { id: session.ledger[0].id, requestId: row.id, amount: 35,
      paidAt: baseTime, cardLast4: "2048", balance: 265 });
    assert.equal(session.notifications.filter(({ requestId }) => requestId === row.id).length, 2);
    assert.equal(session.audit.filter(({ action }) => action === "executed").length, 1);
  }
  await fails(api.call({ ...pay, idempotencyKey: "new-execution" }, child), 409, "invalid_state");
  const ship = { action: "advanceFulfillment", requestId: row.id, idempotencyKey: "shipment-001" } as const;
  await fails(api.call(ship, child), 403, "wrong_role");
  assert.equal((await api.success(ship, parent)).session?.requests[0].fulfillmentStatus, "shipped");
  assert.equal((await api.success(ship, parent)).session?.requests[0].fulfillmentStatus, "shipped");
  assert.equal((await api.success({ ...ship, idempotencyKey: "delivery-001" }, parent)).session?.requests[0].fulfillmentStatus, "delivered");
  await fails(api.call({ ...ship, idempotencyKey: "shipment-002" }, parent), 409, "invalid_state");
});

test("adding payment tables keeps old sessions, immutable requests, and ledger history without authorizing legacy execution", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "bankino-demo-upgrade-"));
  const path = join(dir, "demo.sqlite");
  const api = setup(path);
  t.after(() => { api.close(); rmSync(dir, { recursive: true, force: true }); });
  const { child, parent } = await api.family();
  const oldPaid = (await api.success(purchase, child)).session!.requests[0];
  const oldPending = (await api.success({ ...purchase, idempotencyKey: "old-pending" }, child)).session!.requests[0];
  await api.success(decision("approve", oldPending), parent);
  const inspector = new DatabaseSync(path);
  try {
    // Restore the old schema layout and record a purchase made through pre-gateway execution.
    inspector.exec(`DROP TABLE notifications; DROP TABLE allowance_details; DROP TABLE payment_sessions;
      DROP TABLE request_outcomes; DROP TABLE family_controls;`);
    const { familyId } = inspector.prepare("SELECT family_id AS familyId FROM requests WHERE id = ?").get(oldPaid.id) as { familyId: string };
    inspector.prepare("UPDATE requests SET status = 'executed', executed_at = ?, fulfillment_status = 'processing' WHERE id = ?").run(baseTime, oldPaid.id);
    inspector.prepare("UPDATE families SET balance = 265 WHERE id = ?").run(familyId);
    inspector.prepare("INSERT INTO ledger VALUES ('legacy-ledger', ?, ?, 'purchase', -35, 265, ?)").run(familyId, oldPaid.id, baseTime);
    const { idempotencyKey, ...payload } = decision("execute", oldPaid);
    const hash = (value: string) => createHash("sha256").update(value).digest("hex");
    inspector.prepare("INSERT INTO idempotency VALUES (?, 'parent', ?, ?)").run(familyId, hash(idempotencyKey), hash(JSON.stringify(payload)));
  } finally {
    inspector.close();
  }
  api.reopen();
  const migrated = (await api.success(undefined, child)).session!;
  assert.equal(migrated.balance, 265);
  assert.equal(migrated.ledger[0].id, "legacy-ledger");
  assert.equal(migrated.requests.find(({ id }) => id === oldPaid.id)?.paymentStatus, "paid");
  assert.equal(migrated.requests.find(({ id }) => id === oldPaid.id)?.receipt, undefined);
  await fails(api.call(decision("execute", oldPaid), parent), 409, "payment_required");
  await fails(api.call(decision("execute", oldPending, "execute-002"), parent), 409, "payment_required");
  const pay = await beginPayment(api, oldPending, child);
  const result = (await api.success(pay, child)).session!;
  assert.deepEqual(result.requests[0].terms, oldPending.terms);
  assert.equal(result.requests[0].receipt?.balance, 230);
});

test("transfer executes pinned amount plus fee, and a second debit cannot overdraw the account", async (t) => {
  const api = setup();
  t.after(api.close);
  const { child, parent } = await api.family();
  const action = { action: "requestTransfer", recipientId: "club", amount: 200, idempotencyKey: "transfer-001" } as const;
  const first = (await api.success(action, child)).session!.requests[0];
  const second = (await api.success({ ...action, idempotencyKey: "transfer-002" }, child)).session!.requests[0];
  assert.equal(first.terms.fee, 2);
  assert.equal(first.terms.total, 202);
  await api.success(decision("approve", first), parent);
  await api.success(decision("approve", second, "approve-002"), parent);
  await fails(api.call(open(first), child), 409, "invalid_state");
  await fails(api.call(issue(first), child), 409, "invalid_state");
  await fails(api.call(payment(first), child), 409, "invalid_state");
  await api.success(decision("execute", first), parent);
  await fails(api.call(decision("execute", second, "execute-002"), parent), 409, "insufficient_funds");
  const session = (await api.success(undefined, parent)).session!;
  assert.equal(session.balance, 98);
  assert.equal(session.ledger.length, 2);
  assert.equal(session.requests[0].status, "approved");
  assert.equal(session.requests[1].fulfillmentStatus, null);
});

test("pending and approved requests expire, declined stays final, with session and family expiry", async (t) => {
  const api = setup();
  t.after(api.close);
  const { child, parent, familyCode } = await api.family();
  const approved = (await api.success(purchase, child)).session!.requests[0];
  const pending = (await api.success({ ...purchase, idempotencyKey: "pending-001" }, child)).session!.requests[0];
  const declined = (await api.success({ ...purchase, idempotencyKey: "declined-001" }, child)).session!.requests[0];
  await api.success(decision("approve", approved), parent);
  await api.success(decision("decline", declined), parent);
  const pay = await beginPayment(api, approved, child);
  await fails(api.call(decision("execute", declined), parent), 409, "invalid_state");
  api.advance(30);
  await fails(api.call(decision("execute", approved), parent), 409, "expired");
  await fails(api.call(issue(approved), child), 409, "expired");
  await fails(api.call(pay, child), 409, "expired");
  await fails(api.call(decision("approve", pending, "approve-002"), parent), 409, "expired");
  const session = (await api.success(undefined, child)).session!;
  assert.deepEqual(session.requests.map(({ status }) => status), ["declined", "expired", "expired"]);
  assert.equal(session.audit.filter(({ action, actor }) => action === "expired" && actor === "system").length, 2);
  assert.equal(session.balance, 300);
  api.advance(90);
  assert.equal((await api.success(undefined, parent)).session, null);
  assert.notEqual((await api.success(undefined, child)).session, null);
  api.advance(22 * 60);
  assert.equal((await api.success(undefined, child)).session, null);
  await fails(api.call({ action: "parentLogin", familyCode, parentKey }), 401, "invalid_credentials");
});

test("skill sync is child-only, bounded to known IDs, optional, clearable and non-authoritative", async (t) => {
  const api = setup();
  t.after(api.close);
  const { child, parent } = await api.family();
  assert.deepEqual((await api.success(undefined, parent)).session?.skillIds, []);
  const sync = { action: "syncSkills", skillIds: ["security", "intro", "intro"] } satisfies DemoAction;
  await fails(api.call(sync, parent), 403, "wrong_role");
  await fails(api.call({ action: "syncSkills", skillIds: ["not_a_skill"] } as unknown as DemoAction, child), 400, "invalid_input");
  await api.success(sync, child);
  const parentView = (await api.success(undefined, parent)).session!;
  assert.deepEqual(parentView.skillIds, ["intro", "security"]);
  assert.equal(parentView.balance, 300);
  assert.deepEqual(parentView.requests, []);
  await api.success({ action: "syncSkills", skillIds: [] }, child);
  assert.deepEqual((await api.success(undefined, parent)).session?.skillIds, []);
});

test("HTTP rejects wrong origin, insecure remote access and malformed bodies; HTTPS cookies are secure", async (t) => {
  const api = setup();
  t.after(api.close);
  function send(url: string, origin?: string, body = '{"action":"start"}', type = "application/json") {
    return api.handler(new Request(`${url}/api/demo`, {
      method: "POST", body,
      headers: { "content-type": type, ...(origin ? { origin } : {}) },
    }));
  }

  await fails(send(localOrigin), 403, "origin_mismatch");
  await fails(send(localOrigin, "https://foreign.example"), 403, "origin_mismatch");
  await fails(send("http://demo.example", "http://demo.example"), 403, "secure_transport_required");
  await fails(send(localOrigin, localOrigin, "bad"), 400, "invalid_input");
  await fails(send(localOrigin, localOrigin, '{"action":"start","name":"not accepted"}'), 400, "invalid_input");
  await fails(send(localOrigin, localOrigin, " ".repeat(4097)), 413, "body_too_large");
  await fails(send(localOrigin, localOrigin, "", "text/plain"), 415, "unsupported_media_type");
  const secure = await send("https://demo.example", "https://demo.example");
  assert.equal(secure.status, 200);
  assert.match(secure.headers.get("set-cookie") ?? "", /^__Host-bankino_demo=[\w-]{43}; Max-Age=86400; Path=\/; HttpOnly; SameSite=Strict; Secure$/);
  const local = await send(localOrigin, localOrigin);
  assert.equal(local.status, 200);
  assert.match(local.headers.get("set-cookie") ?? "", /^bankino_demo_local=[\w-]{43}; Max-Age=86400; Path=\/; HttpOnly; SameSite=Strict$/);
  const withHost = (host: string, origin: string) => api.handler(new Request(`${localOrigin}/api/demo`, {
    method: "POST", body: '{"action":"start"}', headers: { "content-type": "application/json", host, origin },
  }));
  assert.equal((await withHost("127.0.0.1:3000", "http://127.0.0.1:3000")).status, 200);
  await fails(withHost("127.0.0.1:3000", "http://localhost:3000"), 403, "origin_mismatch");
  await fails(withHost("foreign.example:3000", "http://foreign.example:3000"), 403, "local_only");
  const disabled = createDemoHandler(() => null);
  assert.deepEqual(await (await disabled(new Request(`${localOrigin}/api/demo`))).json(), { enabled: false, session: null });
});

test("failed presenter logins are rate limited, including attempts spread across family codes", async (t) => {
  const api = setup();
  t.after(api.close);
  for (let i = 0; i < 15; i++) {
    await fails(api.call({ action: "parentLogin", familyCode: i.toString().padStart(16, "0"), parentKey: "incorrect" }), 401, "invalid_credentials");
  }
  const login = { action: "parentLogin", familyCode: "AB12345678901111", parentKey } as const;
  const limited = await fails(api.call(login), 429, "rate_limited");
  assert.equal(limited.headers.get("retry-after"), "60");
  api.advance(1);
  await fails(api.call(login), 401, "invalid_credentials");
});

test("the zero-config launcher plans a random loopback key; shared and production need explicit config", async () => {
  const local = planDemoDev({}, []);
  assert.deepEqual(local.args, ["dev", "--webpack", "--hostname", "127.0.0.1"]);
  assert.match(local.localKey ?? "", /^[a-f0-9]{64}$/);
  assert.notEqual(local.localKey, planDemoDev({}, ["--port", "3957"]).localKey);
  assert.equal(planDemoDev({}, ["--hostname=0.0.0.0"]).localKey, undefined);
  assert.equal(planDemoDev({}, ["-H", "0.0.0.0"]).localKey, undefined);
  assert.equal(planDemoDev({ CI: "true" }, []).localKey, undefined);
  assert.equal(planDemoDev({ BANKINO_DEMO_ORIGIN: "https://demo.example" }, []).localKey, undefined);
  assert.equal(planDemoDev({ BANKINO_DEMO_PARENT_KEY: "invalid" }, []).localKey, undefined);
  const launcherEnv = { NODE_ENV: "development", BANKINO_DEMO_LOCAL_PARENT_KEY: local.localKey };
  assert.deepEqual(demoConfig(launcherEnv), { key: local.localKey, localOnly: true, origin: undefined });
  assert.equal(demoConfig({ ...launcherEnv, CI: "true" }), null);
  assert.equal(demoConfig({ ...launcherEnv, NODE_ENV: "production" }), null);
  assert.equal(demoConfig({ ...launcherEnv, BANKINO_DEMO_PARENT_KEY: "invalid" }), null);
  assert.deepEqual(demoConfig({ ...launcherEnv, NODE_ENV: "production", BANKINO_DEMO_PARENT_KEY: parentKey,
    BANKINO_DEMO_ORIGIN: "https://demo.example" }), { key: parentKey, localOnly: false, origin: "https://demo.example" });
  const store = createDemoStore(":memory:", local.localKey!);
  try {
    const handler = createDemoHandler(() => store, undefined, true);
    await fails(handler(new Request("https://demo.example/api/demo")), 403, "local_only");
    const start = await handler(new Request(`${localOrigin}/api/demo`, { method: "POST",
      headers: { origin: localOrigin, "content-type": "application/json" }, body: '{"action":"start"}' }));
    const payload = await start.text();
    assert.equal(start.status, 200);
    assert.ok(!payload.includes(local.localKey!));
    assert.ok(!JSON.stringify([...start.headers]).includes(local.localKey!));
  } finally {
    store.close();
  }
});

test("canonical cart quotes pin exact prices; submit, approval, and single payment survive resends and reopen", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "bankino-demo-cart-"));
  const api = setup(join(dir, "demo.sqlite"));
  t.after(() => { api.close(); rmSync(dir, { recursive: true, force: true }); });
  const { child, parent } = await api.family();
  const otherFamily = await api.family();
  const items = [{ itemId: "notebook", quantity: 1 }, { itemId: "kite", quantity: 1 }, { itemId: "notebook", quantity: 1 }];
  const canonical = [{ itemId: "kite", quantity: 1 }, { itemId: "notebook", quantity: 2 }];
  const quoteAction = { action: "quoteCart", items } as const;
  await fails(api.call(quoteAction, parent), 403, "wrong_role");
  const quoted = await api.success(quoteAction, child);
  const quote = quoted.quote!;
  assert.deepEqual(quote, (await api.success({ ...quoteAction, items: canonical }, child)).quote);
  assert.equal(quoted.session!.requests.length, 0);
  assert.equal(quoted.session!.balance, 300);
  assert.equal(new Set(quoted.session!.catalog.map(({ category }) => category)).size, 7);
  assert.ok(quoted.session!.catalog.every((item) => item.imagePath === `/images/marketplace/${item.id}.svg`));
  assert.equal(quote.terms.total, 140);
  assert.equal(quote.terms.fee, 0);
  assert.deepEqual(quote.terms.items.map(({ itemId, merchantId, quantity, unitAmount, lineAmount }) =>
    [itemId, merchantId, quantity, unitAmount, lineAmount]), [["kite", "sky", 1, 70, 70], ["notebook", "paper", 2, 35, 70]]);
  const submit = { action: "requestCart", items, termsDigest: quote.termsDigest, idempotencyKey: "cart-submit-001" } as const;
  await fails(api.call(submit, parent), 403, "wrong_role");
  await fails(api.call({ ...submit, termsDigest: "0".repeat(64) }, child), 409, "quote_changed");
  const first = await api.success(submit, child);
  const request = first.session!.requests[0];
  assert.equal(first.requestId, request.id);
  assert.deepEqual(request.terms, quote.terms);
  assert.equal(request.termsDigest, quote.termsDigest);
  await fails(api.call({ ...submit, items: [items[0]] }, child), 409, "idempotency_conflict");
  assert.equal((await api.success({ ...submit, items: canonical }, child)).requestId, request.id);
  const second = await api.success({ ...submit, idempotencyKey: "cart-submit-002" }, child);
  assert.notEqual(second.requestId, request.id);
  api.reopen();
  assert.equal((await api.success(submit, child)).requestId, request.id);

  await fails(api.call(payment(request), otherFamily.child), 404, "not_found");
  await fails(api.call(payment(request), parent), 403, "wrong_role");
  await fails(api.call(payment(request), child), 409, "invalid_state");
  await fails(api.call(decision("approve", request), child), 403, "wrong_role");
  await fails(api.call({ ...decision("approve", request), termsDigest: "0".repeat(64) }, parent), 409, "terms_mismatch");
  const approved = (await api.success(decision("approve", request), parent)).session!;
  assert.equal(approved.balance, 300);
  assert.equal(approved.ledger.length, 1);
  assert.deepEqual(approved.requests.find(({ id }) => id === request.id)?.terms, quote.terms);
  await fails(api.call(payment(request), child), 409, "payment_required");
  await fails(api.call(decision("execute", request), parent), 409, "payment_required");
  const pay = await beginPayment(api, request, child);
  await fails(api.call({ ...pay, revision: request.revision + 1 }, child), 409, "terms_mismatch");
  const results = await Promise.all([api.call(pay, child), api.call(pay, child)]);
  assert.deepEqual(results.map(({ status }) => status), [200, 200]);
  const paid = (await api.success(undefined, child)).session!;
  assert.equal(paid.balance, 160);
  assert.equal(paid.requests.find(({ id }) => id === request.id)?.fulfillmentStatus, "processing");
  assert.equal(paid.ledger.length, 2);
  assert.equal(paid.ledger[0].kind, "purchase");
  assert.equal(paid.ledger[0].amount, -140);
  assert.equal(paid.audit.filter(({ action }) => action === "executed").length, 1);
  api.advance(1);
  api.reopen();
  const retry = await api.success(pay, child);
  assert.equal(retry.session!.ledger.length, 2);
  await fails(api.call({ ...pay, fields: { ...pay.fields, otp: "000000" } }, child), 409, "idempotency_conflict");
});

test("cart validation is bounded and checkout revalidates availability, prices, and funds without partial debit", async (t) => {
  const seed = setup();
  const catalog = structuredClone((await seed.success({ action: "start" })).session!.catalog);
  seed.close();
  const api = setup(":memory:", catalog);
  t.after(api.close);
  const { child, parent } = await api.family();
  const quoteAction = { action: "quoteCart", items: [{ itemId: "notebook", quantity: 2 }, { itemId: "helmet", quantity: 1 }] } as const;
  for (const items of [[], Array(9).fill(quoteAction.items[0]), [{ itemId: "notebook", quantity: 0 }],
    [{ itemId: "notebook", quantity: 1.5 }], [{ itemId: "notebook", quantity: 2, amount: 1 }],
    Array(3).fill(quoteAction.items[0]), [null]]) {
    await fails(api.call({ ...quoteAction, items } as DemoAction, child), 400, "invalid_input");
  }
  await fails(api.call({ ...quoteAction, items: [{ itemId: "missing", quantity: 1 }] }, child), 404, "unknown_item");
  const quote = (await api.success(quoteAction, child)).quote!;
  const notebook = catalog.find(({ id }) => id === "notebook")!;
  const submit = { ...quoteAction, action: "requestCart", termsDigest: quote.termsDigest, idempotencyKey: "cart-submit-001" } as const;
  notebook.amount += 1;
  await fails(api.call(submit, child), 409, "quote_changed");
  notebook.amount -= 1;
  const cart = (await api.success(submit, child)).session!.requests[0];
  await api.success(decision("approve", cart), parent);
  const pay = await beginPayment(api, cart, child);
  notebook.amount += 1;
  await fails(api.call(open(cart), child), 409, "catalog_changed");
  await fails(api.call(issue(cart), child), 409, "catalog_changed");
  await fails(api.call(pay, child), 409, "catalog_changed");
  notebook.amount -= 1;
  notebook.available = false;
  await fails(api.call(pay, child), 409, "catalog_changed");
  notebook.available = true;
  assert.equal((await api.success(undefined, child)).session!.balance, 300);
  const largeTransfer = (await api.success({ action: "requestTransfer", recipientId: "club", amount: 125, idempotencyKey: "transfer-001" }, child)).session!.requests[0];
  await api.success(decision("approve", largeTransfer, "approve-002"), parent);
  await api.success(decision("execute", largeTransfer), parent);
  await fails(api.call(open(cart), child), 409, "insufficient_funds");
  await fails(api.call(issue(cart), child), 409, "insufficient_funds");
  await fails(api.call(pay, child), 409, "insufficient_funds");
  const session = (await api.success(undefined, child)).session!;
  assert.equal(session.balance, 173);
  assert.equal(session.requests.find(({ id }) => id === cart.id)?.status, "approved");
  assert.ok(!session.ledger.some(({ requestId }) => requestId === cart.id));
});

test("payment codes are request-bound, rotated, expired, cancellable, and validated only on the server", async (t) => {
  const api = setup();
  t.after(api.close);
  const { child, parent } = await api.family();
  const other = await api.family();
  const row = (await api.success(purchase, child)).session!.requests[0];
  const second = (await api.success({ ...purchase, idempotencyKey: "purchase-02" }, child)).session!.requests[0];
  await fails(api.call(open(row)), 401, "session_required");
  await fails(api.call(open(row), parent), 403, "wrong_role");
  await fails(api.call(open(row), other.child), 404, "not_found");
  await fails(api.call(open(row), child), 409, "invalid_state");
  await api.success(decision("approve", row), parent);
  await api.success(decision("approve", second, "approve-002"), parent);
  await fails(api.call(issue(row), child), 409, "payment_required");
  const first = await beginPayment(api, row, child);
  const otherPayment = await beginPayment(api, second, child, "payCart-002");
  assert.equal((await api.success(open(row), child)).payment?.id, first.paymentSessionId);
  await fails(api.call(issue(row), other.child), 404, "not_found");
  await fails(api.call({ ...first, paymentSessionId: otherPayment.paymentSessionId }, child), 409, "payment_required");
  for (const fields of [{ ...first.fields, number: "1111111111111111" }, { ...first.fields, cvv: "555" },
    { ...first.fields, expirationMonth: "10" }, { ...first.fields, expirationYear: "98" }]) {
    await fails(api.call({ ...first, fields }, child), 400, "invalid_card");
  }
  const updated = (await api.success(issue(row), child)).otp!;
  assert.equal(updated.expiresAt, baseTime + 60_000);
  assert.notEqual(updated.code, first.fields.otp);
  await fails(api.call(first, child), 409, "invalid_otp");
  const failed = (await api.success(undefined, parent)).session!;
  assert.equal(failed.requests.find(({ id }) => id === row.id)?.paymentStatus, "failed");
  assert.equal(failed.balance, 300);
  assert.ok(failed.notifications.some(({ requestId, message }) => requestId === row.id && message.includes("تلاش پرداخت")));
  api.advance(1);
  await fails(api.call(payment(row, first.paymentSessionId, updated.code), child), 409, "invalid_otp");
  const cancel = { action: "cancelPayment", requestId: row.id } as const;
  await fails(api.call(cancel, parent), 403, "wrong_role");
  await fails(api.call(cancel, other.child), 404, "not_found");
  const cancelled = (await api.success(cancel, child)).session!;
  assert.equal(cancelled.requests.find(({ id }) => id === row.id)?.paymentStatus, "cancelled");
  assert.equal(cancelled.requests.find(({ id }) => id === row.id)?.status, "approved");
  assert.equal(cancelled.balance, 300);
  assert.equal(cancelled.ledger.length, 1);
  assert.equal((await api.success(undefined, child)).otp, undefined);
  await fails(api.call(issue(row), child), 409, "payment_required");
  const retry = await beginPayment(api, row, child);
  assert.notEqual(retry.paymentSessionId, first.paymentSessionId);
  await fails(api.call(first, child), 409, "payment_required");
  assert.equal((await api.success(retry, child)).session?.balance, 265);
  await fails(api.call(cancel, child), 409, "invalid_state");
});

test("parent notifications, decisions, allowance and profile persist and cannot cross role or family", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "bankino-demo-parent-"));
  const api = setup(join(dir, "demo.sqlite"));
  t.after(() => { api.close(); rmSync(dir, { recursive: true, force: true }); });
  const { child, parent } = await api.family();
  const other = await api.family();
  const row = (await api.success(purchase, child)).session!.requests[0];
  const note = (await api.success(undefined, parent)).session!.notifications[0];
  assert.equal(note.requestId, row.id);
  assert.equal(note.readAt, undefined);
  const read = { action: "readNotification", notificationId: note.id } as const;
  await fails(api.call(read, child), 404, "not_found");
  await fails(api.call(read, other.parent), 404, "not_found");
  await api.success(read, parent);
  const reject = { ...decision("reject", row), reason: "بعداً بررسی می‌کنیم" };
  await fails(api.call(reject, child), 403, "wrong_role");
  await fails(api.call({ ...reject, revision: 2 }, parent), 409, "terms_mismatch");
  assert.equal((await api.success(reject, parent)).session!.requests[0].rejectionReason, reject.reason);
  const alias = { action: "updateChildAlias", alias: "ستاره" } as const;
  const allowance = { action: "giveAllowance", amount: 50, description: "جایزه تمرینی", idempotencyKey: "allowance-01" } as const;
  await fails(api.call(alias, child), 403, "wrong_role");
  await fails(api.call(allowance, child), 403, "wrong_role");
  await api.success(alias, parent);
  await api.success(allowance, parent);
  api.reopen();
  const paid = (await api.success(allowance, parent)).session!;
  assert.equal(paid.balance, 350);
  assert.equal(paid.summary.totalAllowance, 50);
  assert.equal(paid.ledger[0].description, allowance.description);
  assert.equal(paid.notifications.find(({ id }) => id === note.id)?.readAt, baseTime);
  const next = (await api.success({ ...purchase, idempotencyKey: "purchase-02" }, child)).session!.requests[0];
  const cancel = { action: "cancelRequest", requestId: next.id } as const;
  await fails(api.call(cancel, parent), 403, "wrong_role");
  await fails(api.call(cancel, other.child), 404, "not_found");
  await api.success(decision("approve", next), parent);
  const pay = await beginPayment(api, next, child);
  await api.success(cancel, child);
  await fails(api.call(pay, child), 409, "invalid_state");
  api.advance(31);
  await api.success(cancel, child);
  const snapshot = (await api.success({ action: "readAllNotifications" }, child)).session!;
  assert.equal(snapshot.childAlias, alias.alias);
  assert.equal(snapshot.requests[0].status, "cancelled");
  assert.equal(snapshot.audit.filter(({ action }) => action === "cancelled").length, 1);
  assert.equal(snapshot.requests[1].status, "declined");
  assert.ok(snapshot.notifications.every(({ readAt }) => readAt !== undefined));
  assert.ok((await api.success(undefined, parent)).session!.notifications.some(({ readAt }) => readAt === undefined));
});

test("parent restrictions revalidate active payment and transfer execution without changing pinned prices", async (t) => {
  const api = setup();
  t.after(api.close);
  api.advance(23 * 60);
  const { child, parent } = await api.family();
  const row = (await api.success(purchase, child)).session!.requests[0];
  await api.success(decision("approve", row), parent);
  const pay = await beginPayment(api, row, child);
  const { limits } = (await api.success(undefined, parent)).session!;
  const update = { action: "updateLimits", ...limits } as const;
  await fails(api.call(update, child), 403, "wrong_role");
  for (const overrides of [{ allowedCategories: [] }, { marketplaceEnabled: false }, { purchaseLimit: 30 },
    { monthlyLimit: 30 }, { dailyLimit: 30 }, { outgoingBlockedUntil: baseTime + 24 * 60 * 60_000 }]) {
    await api.success({ ...update, ...overrides }, parent);
    await fails(api.call(open(row), child), 409, "limit_exceeded");
    await fails(api.call(issue(row), child), 409, "limit_exceeded");
    await fails(api.call(pay, child), 409, "limit_exceeded");
  }
  await api.success({ ...update, dailyLimit: 60 }, parent);
  assert.equal((await api.success(pay, child)).session?.summary.spentToday, 35);
  const row2 = (await api.success({ ...purchase, idempotencyKey: "purchase-02" }, child)).session!.requests[0];
  await api.success(decision("approve", row2, "approve-002"), parent);
  await fails(api.call(open(row2), child), 409, "limit_exceeded");
  const transfer = (await api.success({ action: "requestTransfer", recipientId: "club", amount: 8, idempotencyKey: "transfer-limits" }, child)).session!.requests[0];
  await api.success(decision("approve", transfer, "approve-transfer-limits"), parent);
  await api.success({ ...update, transferLimit: 9, transferEnabled: true }, parent);
  await fails(api.call(decision("execute", transfer), parent), 409, "limit_exceeded");
  await api.success(update, parent);
  const done = (await api.success(decision("execute", transfer), parent)).session!;
  assert.deepEqual(done.summary, { spentToday: 45, spentThisMonth: 45, totalSpent: 45, totalAllowance: 0, purchaseCount: 1, transferCount: 1 });
  assert.equal(done.requests.find(({ id }) => id === row.id)?.receipt?.balance, 265);
  api.advance(60);
  const renewed = (await api.success(undefined, child)).session!;
  assert.equal(renewed.summary.spentToday, 0);
  assert.equal(renewed.summary.spentThisMonth, 0);
});
