import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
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
const decision = (action: "approve" | "decline" | "execute" | "payCart", row: DemoRequest, key = `${action}-001`) => ({
  action, requestId: row.id, revision: row.revision, termsDigest: row.termsDigest, idempotencyKey: key,
});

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
  assert.deepEqual(approved.requests[0].terms, row.terms);
  assert.equal(approved.balance, 300);
  assert.equal(approved.ledger.length, 1);
  api.reopen();
  const inspector = new DatabaseSync(dbPath);
  try {
    assert.throws(() => inspector.exec("UPDATE requests SET revision = revision + 1"), /Immutable request terms/);
    inspector.exec(`CREATE TRIGGER reject_ledger_write BEFORE INSERT ON ledger
      BEGIN SELECT RAISE(ABORT, 'Test ledger write failure'); END;`);
    await fails(api.call(decision("execute", row), parent), 500, "server_error");
    const rolledBack = (await api.success(undefined, parent)).session!;
    assert.equal(rolledBack.balance, 300);
    assert.equal(rolledBack.ledger.length, 1);
    assert.equal(rolledBack.requests[0].status, "approved");
    assert.equal(rolledBack.audit.filter(({ action }) => action === "executed").length, 0);
    inspector.exec("DROP TRIGGER reject_ledger_write");
  } finally {
    inspector.close();
  }
  const [first, retry] = await Promise.all([
    api.success(decision("execute", row), parent), api.success(decision("execute", row), parent),
  ]);
  for (const result of [first, retry]) {
    const session = result.session!;
    assert.equal(session.balance, 265);
    assert.equal(session.ledger.length, 2);
    assert.equal(session.ledger[0].amount, -35);
    assert.equal(session.requests[0].fulfillmentStatus, "processing");
    assert.equal(session.audit.filter(({ action }) => action === "executed").length, 1);
  }
  await fails(api.call(decision("execute", row, "new-execution"), parent), 409, "invalid_state");
  const ship = { action: "advanceFulfillment", requestId: row.id, idempotencyKey: "shipment-001" } as const;
  await fails(api.call(ship, child), 403, "wrong_role");
  assert.equal((await api.success(ship, parent)).session?.requests[0].fulfillmentStatus, "shipped");
  assert.equal((await api.success(ship, parent)).session?.requests[0].fulfillmentStatus, "shipped");
  assert.equal((await api.success({ ...ship, idempotencyKey: "delivery-001" }, parent)).session?.requests[0].fulfillmentStatus, "delivered");
  await fails(api.call({ ...ship, idempotencyKey: "shipment-002" }, parent), 409, "invalid_state");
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
  await fails(api.call(decision("execute", declined), parent), 409, "invalid_state");
  api.advance(30);
  await fails(api.call(decision("execute", approved), parent), 409, "expired");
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

  const pay = decision("payCart", request);
  await fails(api.call(pay, otherFamily.child), 404, "not_found");
  await fails(api.call(pay, parent), 403, "wrong_role");
  await fails(api.call(pay, child), 409, "invalid_state");
  await fails(api.call(decision("approve", request), child), 403, "wrong_role");
  await fails(api.call({ ...decision("approve", request), termsDigest: "0".repeat(64) }, parent), 409, "terms_mismatch");
  const approved = (await api.success(decision("approve", request), parent)).session!;
  assert.equal(approved.balance, 300);
  assert.equal(approved.ledger.length, 1);
  assert.deepEqual(approved.requests.find(({ id }) => id === request.id)?.terms, quote.terms);
  await fails(api.call({ ...pay, revision: request.revision + 1 }, child), 409, "terms_mismatch");
  const results = await Promise.all([api.call(pay, child), api.call(decision("execute", request), parent)]);
  assert.deepEqual(results.map(({ status }) => status).sort(), [200, 409]);
  const paid = (await api.success(undefined, child)).session!;
  assert.equal(paid.balance, 160);
  assert.equal(paid.requests.find(({ id }) => id === request.id)?.fulfillmentStatus, "processing");
  assert.equal(paid.ledger.length, 2);
  assert.equal(paid.ledger[0].kind, "purchase");
  assert.equal(paid.ledger[0].amount, -140);
  assert.equal(paid.audit.filter(({ action }) => action === "executed").length, 1);
  const retry = results[0].ok ? await api.success(pay, child) : await api.success(decision("execute", request), parent);
  assert.equal(retry.session!.ledger.length, 2);
  const legacy = (await api.success(purchase, child)).session!.requests[0];
  await api.success(decision("approve", legacy, "legacy-approve"), parent);
  await fails(api.call(decision("payCart", legacy, "legacy-pay"), child), 409, "invalid_state");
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
  const pay = decision("payCart", cart);
  notebook.amount += 1;
  await fails(api.call(pay, child), 409, "catalog_changed");
  notebook.amount -= 1;
  notebook.available = false;
  await fails(api.call(pay, child), 409, "catalog_changed");
  notebook.available = true;
  assert.equal((await api.success(undefined, child)).session!.balance, 300);
  const largeTransfer = (await api.success({ action: "requestTransfer", recipientId: "club", amount: 125, idempotencyKey: "transfer-001" }, child)).session!.requests[0];
  await api.success(decision("approve", largeTransfer, "approve-002"), parent);
  await api.success(decision("execute", largeTransfer), parent);
  await fails(api.call(pay, child), 409, "insufficient_funds");
  const session = (await api.success(undefined, child)).session!;
  assert.equal(session.balance, 173);
  assert.equal(session.requests.find(({ id }) => id === cart.id)?.status, "approved");
  assert.ok(!session.ledger.some(({ requestId }) => requestId === cart.id));
});
