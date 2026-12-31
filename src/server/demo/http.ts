import { DemoError } from "./store.ts";
import type { createDemoStore } from "./store.ts";
import type { DemoAction, DemoCartItem, DemoSkillId } from "./types.ts";

const allowedSkills: DemoSkillId[] = ["intro", "card", "balance", "deposit", "transfer", "atm", "online", "password", "permission", "savings", "loan", "installments", "security", "management"];
const maxBodyBytes = 4096;
const id = /^[a-zA-Z0-9_-]{1,64}$/;
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
const digest = /^[a-f0-9]{64}$/;
const categories = ["school", "play", "sports", "books", "puzzles", "art", "technology"] as const;

function invalid(): never {
  throw new DemoError(400, "invalid_input", "Invalid demo action or input.");
}

async function parseAction(request: Request): Promise<DemoAction> {
  if (request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase() !== "application/json") {
    throw new DemoError(415, "unsupported_media_type", "Send a JSON request body.");
  }
  const tooLarge = () => new DemoError(413, "body_too_large", "Request body is too large.");
  if (Number(request.headers.get("content-length")) > maxBodyBytes) throw tooLarge();
  const reader = request.body?.getReader();
  if (!reader) return invalid();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let body = "";
  let size = 0;
  let parsed: unknown;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBodyBytes) {
        void reader.cancel().catch(() => {});
        throw tooLarge();
      }
      body += decoder.decode(value, { stream: true });
    }
    parsed = JSON.parse(body + decoder.decode());
  } catch (error) {
    if (error instanceof DemoError) throw error;
    return invalid();
  } finally {
    reader.releaseLock();
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return invalid();
  const input = parsed as Record<string, unknown>;
  const action = input.action;
  function keys(...names: string[]) {
    if (Object.keys(input).length !== names.length + 1 || !names.every((name) => Object.hasOwn(input, name))) invalid();
  }
  function text(key: string, pattern: RegExp) {
    const value = input[key];
    if (typeof value !== "string" || !pattern.test(value)) return invalid();
    return value;
  }
  function integer(key: string, max: number, min = 1) {
    const value = input[key];
    if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) return invalid();
    return value;
  }
  const idempotency = () => text("idempotencyKey", /^[a-zA-Z0-9_-]{8,100}$/);
  switch (action) {
    case "start":
    case "logout":
      keys();
      return { action };
    case "parentLogin":
      keys("familyCode", "parentKey");
      return { action, familyCode: text("familyCode", /^[a-fA-F0-9]{16}$/).toUpperCase(), parentKey: text("parentKey", /^[\x21-\x7e]{1,256}$/) };
    case "requestPurchase":
      keys("idempotencyKey", "itemId");
      return { action, itemId: text("itemId", id), idempotencyKey: idempotency() };
    case "quoteCart":
    case "requestCart": {
      keys(...(action === "quoteCart" ? ["items"] : ["items", "termsDigest", "idempotencyKey"]));
      if (!Array.isArray(input.items) || input.items.length < 1 || input.items.length > 8) return invalid();
      const items: DemoCartItem[] = input.items.map((line: unknown) => {
        if (typeof line !== "object" || line === null || Array.isArray(line) || Object.keys(line).length !== 2 ||
            !("itemId" in line) || !("quantity" in line)) return invalid();
        const { itemId, quantity } = line;
        if (typeof itemId !== "string" || !id.test(itemId) || typeof quantity !== "number" ||
            !Number.isInteger(quantity) || quantity < 1 || quantity > 5) return invalid();
        return { itemId, quantity };
      });
      return action === "quoteCart" ? { action, items }
        : { action, items, termsDigest: text("termsDigest", digest), idempotencyKey: idempotency() };
    }
    case "requestTransfer":
      keys("idempotencyKey", "recipientId", "amount");
      return { action, recipientId: text("recipientId", id), amount: integer("amount", 300), idempotencyKey: idempotency() };
    case "approve":
    case "decline":
    case "execute":
      keys("idempotencyKey", "requestId", "revision", "termsDigest");
      return { action, requestId: text("requestId", uuid), revision: integer("revision", 1000), termsDigest: text("termsDigest", digest), idempotencyKey: idempotency() };
    case "payCart": {
      keys("idempotencyKey", "requestId", "revision", "termsDigest", "paymentSessionId", "fields");
      const fields = input.fields;
      if (typeof fields !== "object" || fields === null || Array.isArray(fields) || Object.keys(fields).length !== 5) return invalid();
      const { number, cvv, expirationMonth, expirationYear, otp } = fields as Record<string, unknown>;
      const digits = (value: unknown, pattern: RegExp) => typeof value === "string" && pattern.test(value) ? value : invalid();
      return { action, requestId: text("requestId", uuid), revision: integer("revision", 1000), termsDigest: text("termsDigest", digest),
        idempotencyKey: idempotency(), paymentSessionId: text("paymentSessionId", uuid), fields: {
          number: digits(number, /^\d{16}$/), cvv: digits(cvv, /^\d{3,4}$/), expirationMonth: digits(expirationMonth, /^\d{2}$/),
          expirationYear: digits(expirationYear, /^\d{2}$/), otp: digits(otp, /^\d{6}$/),
        } };
    }
    case "openPayment":
    case "issuePaymentOtp":
    case "cancelPayment":
    case "cancelRequest":
      keys("requestId");
      return { action, requestId: text("requestId", uuid) };
    case "reject":
      keys("idempotencyKey", "requestId", "revision", "termsDigest", ...(Object.hasOwn(input, "reason") ? ["reason"] : []));
      return { action, requestId: text("requestId", uuid), revision: integer("revision", 1000), termsDigest: text("termsDigest", digest),
        idempotencyKey: idempotency(), reason: input.reason === undefined ? undefined : text("reason", /^[^\p{Cc}]{0,200}$/u).trim() };
    case "readNotification":
      keys("notificationId");
      return { action, notificationId: text("notificationId", uuid) };
    case "readAllNotifications":
      keys();
      return { action };
    case "giveAllowance":
      keys("amount", "idempotencyKey", ...(Object.hasOwn(input, "description") ? ["description"] : []));
      return { action, amount: integer("amount", 10000), idempotencyKey: idempotency(),
        description: input.description === undefined ? undefined : text("description", /^[^\p{Cc}]{0,100}$/u).trim() };
    case "updateLimits": {
      keys("dailyLimit", "monthlyLimit", "purchaseLimit", "marketplaceEnabled", "allowedCategories", "transferEnabled", "transferLimit", "outgoingBlockedUntil");
      const { marketplaceEnabled, transferEnabled, allowedCategories, outgoingBlockedUntil } = input;
      if (typeof marketplaceEnabled !== "boolean" || typeof transferEnabled !== "boolean" || !Array.isArray(allowedCategories) ||
          allowedCategories.length > categories.length || !allowedCategories.every((category) => categories.includes(category))) return invalid();
      return { action, dailyLimit: integer("dailyLimit", 100000, 0), monthlyLimit: integer("monthlyLimit", 100000, 0), purchaseLimit: integer("purchaseLimit", 100000, 0),
        marketplaceEnabled, allowedCategories: categories.filter((category) => allowedCategories.includes(category)), transferEnabled,
        transferLimit: integer("transferLimit", 100000, 0), outgoingBlockedUntil: outgoingBlockedUntil === null ? null : integer("outgoingBlockedUntil", 8.64e15, 0) };
    }
    case "updateChildAlias": {
      keys("alias");
      const alias = text("alias", /^[\p{L}\p{M}\p{N} _-]{1,32}$/u).trim();
      if (!alias) return invalid();
      return { action, alias };
    }
    case "advanceFulfillment":
      keys("idempotencyKey", "requestId");
      return { action, requestId: text("requestId", uuid), idempotencyKey: idempotency() };
    case "syncSkills": {
      keys("skillIds");
      const skills = input.skillIds;
      if (!Array.isArray(skills) || skills.length > allowedSkills.length || !skills.every((skill) => allowedSkills.includes(skill))) return invalid();
      return { action, skillIds: allowedSkills.filter((skill) => skills.includes(skill)) };
    }
    default:
      return invalid();
  }
}

export function createDemoHandler(getStore: () => ReturnType<typeof createDemoStore> | null, publicOrigin?: string, localOnly = false) {
  return async (request: Request) => {
    const headers = new Headers({ "Cache-Control": "private, no-store", Vary: "Cookie, Origin", "X-Content-Type-Options": "nosniff" });
    try {
      const requestUrl = new URL(request.url);
      const url = publicOrigin ? new URL(publicOrigin) : requestUrl;
      const isLoopback = (url: URL) => ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
      const host = request.headers.get("host");
      const loopbackHost = host !== null && /^(localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/i.test(host);
      if ((localOnly && (!isLoopback(requestUrl) || !isLoopback(url))) ||
          (!publicOrigin && isLoopback(requestUrl) && host !== null && !loopbackHost)) {
        throw new DemoError(403, "local_only", "This demo is available only on localhost.");
      }
      // Next can normalize the Request URL's numeric loopback hostname to localhost.
      const expectedOrigin = !publicOrigin && isLoopback(url) && loopbackHost
        ? new URL(`${url.protocol}//${host}`).origin : url.origin;
      const secure = url.protocol === "https:";
      if (!secure && (url.protocol !== "http:" || !isLoopback(url))) {
        throw new DemoError(403, "secure_transport_required", "Use HTTPS or localhost for the demo.");
      }
      const origin = request.headers.get("origin");
      if (request.headers.get("sec-fetch-site") === "cross-site" ||
        ((request.method === "POST" || origin !== null) && origin !== expectedOrigin)) {
        throw new DemoError(403, "origin_mismatch", "Only same-origin demo requests are accepted.");
      }
      const store = getStore();
      if (!store) {
        if (request.method === "GET") return Response.json({ enabled: false, session: null }, { headers });
        throw new DemoError(503, "demo_disabled", "The supervised demo is not configured.");
      }
      const name = secure ? "__Host-bankino_demo" : "bankino_demo_local";
      const tokenValue = request.headers.get("cookie")?.split(";").map((pair) => pair.trim())
        .find((pair) => pair.startsWith(`${name}=`))?.slice(name.length + 1);
      const token = tokenValue && /^[a-zA-Z0-9_-]{43}$/.test(tokenValue) ? tokenValue : undefined;
      if (request.method === "GET") return Response.json({ enabled: true, session: store.read(token) }, { headers });
      if (request.method !== "POST") throw new DemoError(405, "invalid_method", "Method not allowed.");
      const { cookie, ...result } = store.act(await parseAction(request), token);
      if (cookie) {
        headers.set("Set-Cookie", `${name}=${cookie.token}; Max-Age=${cookie.maxAge}; Path=/; HttpOnly; SameSite=Strict${secure ? "; Secure" : ""}`);
      }
      return Response.json({ enabled: true, ...result }, { headers });
    } catch (error) {
      if (error instanceof DemoError) {
        if (error.status === 429) headers.set("Retry-After", "60");
        return Response.json({ error: { code: error.code, message: error.message } }, { status: error.status, headers });
      }
      return Response.json({ error: { code: "server_error", message: "The demo is temporarily unavailable." } }, { status: 500, headers });
    }
  };
}
