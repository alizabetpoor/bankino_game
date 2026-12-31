import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import type {
  DemoAction, DemoAuditAction, DemoAuditEntry, DemoCartItem, DemoCartQuote, DemoCartTerms, DemoCatalogItem, DemoFulfillmentStatus,
  DemoLedgerEntry, DemoRecipient, DemoRequest, DemoRole, DemoSession, DemoSkillId, DemoTerms,
} from "./types.ts";

const minute = 60_000;
const openingBalance = 300;
const transferFee = 2;
const requestLifetime = 30 * minute;
const childLifetime = 24 * 60 * minute;
const parentLifetime = 2 * 60 * minute;
const requestRevision = 1;

const demoCatalog: DemoCatalogItem[] = [
  { id: "notebook", name: "دفتر ستاره‌ای", merchant: "فروشگاه خیالی کاغذرنگی", merchantId: "paper", amount: 35, description: "دفتر خط‌دار برای یادداشت‌های مدرسه.", category: "school", imagePath: "/images/marketplace/notebook.svg", ageFrom: 8, available: true },
  { id: "kite", name: "بادبادک رنگی", merchant: "فروشگاه خیالی آسمان", merchantId: "sky", amount: 70, description: "بادبادک سبک برای بازی در فضای باز، همراه بزرگسال.", category: "play", imagePath: "/images/marketplace/kite.svg", ageFrom: 9, available: true },
  { id: "helmet", name: "کلاه دوچرخه", merchant: "فروشگاه خیالی چرخک", merchantId: "wheel", amount: 120, description: "نمونه خیالی کلاه دوچرخه برای تمرین خرید لوازم ورزشی.", category: "sports", imagePath: "/images/marketplace/helmet.svg", ageFrom: 9, available: true },
  { id: "book", name: "کتاب قصه‌های شهر", merchant: "کتاب‌فروشی خیالی برگ", merchantId: "leaf", amount: 50, description: "چند قصه کوتاه درباره بچه‌های شهر بانکینو.", category: "books", imagePath: "/images/marketplace/book.svg", ageFrom: 8, available: true },
  { id: "puzzle", name: "پازل شهر", merchant: "فروشگاه خیالی تکه‌ها", merchantId: "pieces", amount: 65, description: "تکه‌های پازل را بچین تا نقشه شهر کامل شود.", category: "puzzles", imagePath: "/images/marketplace/puzzle.svg", ageFrom: 8, available: true },
  { id: "paint", name: "آبرنگ کوچک", merchant: "فروشگاه خیالی کاغذرنگی", merchantId: "paper", amount: 60, description: "یک جعبه کوچک رنگ برای نقاشی و کاردستی.", category: "art", imagePath: "/images/marketplace/paint.svg", ageFrom: 8, available: true },
  { id: "stand", name: "پایه تبلت رنگی", merchant: "فروشگاه خیالی ابزارک", merchantId: "gadgets", amount: 55, description: "پایه بدون باتری برای گذاشتن تبلت روی میز درس.", category: "technology", imagePath: "/images/marketplace/stand.svg", ageFrom: 9, available: true },
];
const recipients: DemoRecipient[] = [
  { id: "classmate", name: "دوست خیالی کلاس" },
  { id: "club", name: "باشگاه خیالی مدرسه" },
];

const hash = (value: string) => createHash("sha256").update(value).digest("hex");
const digestTerms = (termsJson: string, revision = requestRevision) => hash(`${revision}:${termsJson}`);

export class DemoError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

interface Actor { familyId: string; role: DemoRole }
interface StoredRequest extends Omit<DemoRequest, "terms"> { termsJson: string }
interface SessionCookie { token: string; maxAge: number }
type ActionResult = { session: DemoSession | null; cookie?: SessionCookie; quote?: DemoCartQuote; requestId?: string };

function canonicalCart(items: readonly DemoCartItem[]): DemoCartItem[] {
  const invalid = () => new DemoError(400, "invalid_input", "Use 1 to 8 cart lines and at most 5 units per item.");
  if (items.length < 1 || items.length > 8) throw invalid();
  const quantities = new Map<string, number>();
  for (const { itemId, quantity } of items) {
    if (typeof itemId !== "string" || !/^[a-zA-Z0-9_-]{1,64}$/.test(itemId) || !Number.isInteger(quantity) || quantity < 1) throw invalid();
    const total = (quantities.get(itemId) ?? 0) + quantity;
    if (total > 5) throw invalid();
    quantities.set(itemId, total);
  }
  return [...quantities.entries()].sort(([left], [right]) => left < right ? -1 : left > right ? 1 : 0)
    .map(([itemId, quantity]) => ({ itemId, quantity }));
}

export function createDemoStore(path: string, parentKey: string, clock = Date.now, catalog = demoCatalog) {
  const db = new DatabaseSync(path);
  const parentDigest = Buffer.from(hash(parentKey), "hex");
  db.exec(`
    PRAGMA busy_timeout = 5000;
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS families (
      id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, balance INTEGER NOT NULL CHECK(balance >= 0), expires_at INTEGER NOT NULL,
      skill_ids TEXT NOT NULL DEFAULT '[]'
    ) STRICT;
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY, family_id TEXT NOT NULL REFERENCES families(id),
      role TEXT NOT NULL CHECK(role IN ('child', 'parent')), expires_at INTEGER NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS sessions_by_expiry ON sessions(expires_at);
    CREATE TABLE IF NOT EXISTS requests (
      id TEXT PRIMARY KEY, family_id TEXT NOT NULL REFERENCES families(id),
      revision INTEGER NOT NULL, terms_digest TEXT NOT NULL, terms_json TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('pending', 'approved', 'declined', 'executed', 'expired')),
      fulfillment_status TEXT CHECK(fulfillment_status IN ('processing', 'shipped', 'delivered')),
      created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, decided_at INTEGER, executed_at INTEGER
    ) STRICT;
    CREATE INDEX IF NOT EXISTS requests_by_family ON requests(family_id, created_at DESC);
    CREATE TRIGGER IF NOT EXISTS immutable_request_terms
      BEFORE UPDATE OF family_id, revision, terms_digest, terms_json, created_at, expires_at ON requests
      BEGIN SELECT RAISE(ABORT, 'Immutable request terms'); END;
    CREATE TABLE IF NOT EXISTS ledger (
      id TEXT PRIMARY KEY, family_id TEXT NOT NULL REFERENCES families(id), request_id TEXT UNIQUE REFERENCES requests(id),
      kind TEXT NOT NULL, amount INTEGER NOT NULL, balance INTEGER NOT NULL, created_at INTEGER NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS ledger_by_family ON ledger(family_id, created_at DESC);
    CREATE TABLE IF NOT EXISTS audit (
      id INTEGER PRIMARY KEY, family_id TEXT NOT NULL REFERENCES families(id), request_id TEXT REFERENCES requests(id),
      actor TEXT NOT NULL, action TEXT NOT NULL, created_at INTEGER NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS audit_by_family ON audit(family_id, id DESC);
    CREATE TABLE IF NOT EXISTS idempotency (
      family_id TEXT NOT NULL REFERENCES families(id), role TEXT NOT NULL, key_hash TEXT NOT NULL,
      fingerprint TEXT NOT NULL, PRIMARY KEY(family_id, role, key_hash)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS cart_submissions (
      family_id TEXT NOT NULL, role TEXT NOT NULL, key_hash TEXT NOT NULL, request_id TEXT NOT NULL UNIQUE REFERENCES requests(id),
      PRIMARY KEY(family_id, role, key_hash), FOREIGN KEY(family_id, role, key_hash) REFERENCES idempotency(family_id, role, key_hash)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS rate_limits (
      scope TEXT PRIMARY KEY, bucket INTEGER NOT NULL, hits INTEGER NOT NULL
    ) STRICT;
  `);

  const requestColumns = `id, revision, terms_digest AS termsDigest, terms_json AS termsJson, status,
    fulfillment_status AS fulfillmentStatus, created_at AS createdAt, expires_at AS expiresAt,
    decided_at AS decidedAt, executed_at AS executedAt`;

  function transaction<T>(run: () => T, mode = "IMMEDIATE"): T {
    db.exec(`BEGIN ${mode}`);
    try {
      const result = run();
      db.exec("COMMIT");
      return result;
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }

  function rate(scope: string, limit: number, now: number) {
    const bucket = Math.floor(now / minute);
    const { hits } = transaction(() => {
      db.prepare("DELETE FROM rate_limits WHERE bucket < ?").run(bucket);
      return db.prepare(`INSERT INTO rate_limits VALUES (?, ?, 1) ON CONFLICT(scope) DO UPDATE SET
        hits = min(rate_limits.hits + 1, ?) RETURNING hits`).get(scope, bucket, limit + 1) as { hits: number };
    });
    if (hits > limit) throw new DemoError(429, "rate_limited", "Too many attempts; retry in a minute.");
  }

  function findActor(token: string | undefined, now: number) {
    return token ? db.prepare(`SELECT family_id AS familyId, role FROM sessions WHERE token_hash IN (?, ?) AND expires_at > ?`)
      .get(hash(token), hash(`${parentDigest.toString("hex")}:${token}`), now) as Actor | undefined : undefined;
  }

  function issueSession(actor: Actor, now: number, familyExpiry: number): SessionCookie {
    const token = randomBytes(32).toString("base64url");
    const duration = Math.min(familyExpiry - now, actor.role === "child" ? childLifetime : parentLifetime);
    const tokenHash = hash(actor.role === "parent" ? `${parentDigest.toString("hex")}:${token}` : token);
    db.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(now);
    db.prepare("INSERT INTO sessions VALUES (?, ?, ?, ?)").run(tokenHash, actor.familyId, actor.role, now + duration);
    return { token, maxAge: Math.ceil(duration / 1000) };
  }

  function audit(familyId: string, actor: DemoRole | "system", action: DemoAuditAction, now: number, requestId: string | null = null) {
    db.prepare("INSERT INTO audit (family_id, request_id, actor, action, created_at) VALUES (?, ?, ?, ?, ?)")
      .run(familyId, requestId, actor, action, now);
  }

  function expire(familyId: string, now: number) {
    const expired = db.prepare(`UPDATE requests SET status = 'expired' WHERE family_id = ? AND expires_at <= ?
      AND status IN ('pending', 'approved') RETURNING id`).all(familyId, now) as { id: string }[];
    for (const { id } of expired) audit(familyId, "system", "expired", now, id);
  }

  function snapshot({ familyId, role }: Actor): DemoSession {
    const family = db.prepare("SELECT code AS familyCode, balance, skill_ids AS skillIds FROM families WHERE id = ?")
      .get(familyId) as { familyCode: string; balance: number; skillIds: string };
    const rows = db.prepare(`SELECT ${requestColumns} FROM requests WHERE family_id = ? ORDER BY created_at DESC, rowid DESC`)
      .all(familyId) as unknown as StoredRequest[];
    const ledger = db.prepare(`SELECT id, request_id AS requestId, kind, amount, balance, created_at AS createdAt FROM ledger
      WHERE family_id = ? ORDER BY created_at DESC, rowid DESC`).all(familyId) as unknown as DemoLedgerEntry[];
    const entries = db.prepare(`SELECT id, request_id AS requestId, actor, action, created_at AS createdAt FROM audit
      WHERE family_id = ? ORDER BY id DESC LIMIT 100`).all(familyId) as unknown as DemoAuditEntry[];
    return {
      ...family, role, currency: "DEMO_TOMAN", catalog, recipients, transferFee,
      skillIds: JSON.parse(family.skillIds) as DemoSkillId[],
      requests: rows.map(({ termsJson, ...row }) => ({ ...row, terms: JSON.parse(termsJson) as DemoTerms })),
      ledger, audit: entries,
    };
  }

  function read(token?: string) {
    const now = clock();
    const actor = findActor(token, now);
    if (!actor) return null;
    if (db.prepare(`SELECT 1 FROM requests WHERE family_id = ? AND expires_at <= ?
      AND status IN ('pending', 'approved') LIMIT 1`).get(actor.familyId, now)) {
      return transaction(() => {
        const active = findActor(token, now);
        if (!active) return null;
        expire(active.familyId, now);
        return snapshot(active);
      });
    }
    return transaction(() => {
      const active = findActor(token, now);
      return active ? snapshot(active) : null;
    }, "DEFERRED");
  }

  function priceCart(cart: readonly DemoCartItem[], errorCode: "quote_changed" | "catalog_changed" | "unknown_item"): DemoCartTerms {
    const items = cart.map(({ itemId, quantity }) => {
      const item = catalog.find(({ id }) => id === itemId);
      if (!item?.available) {
        throw new DemoError(errorCode === "unknown_item" ? 404 : 409, errorCode, "A cart item is no longer available.");
      }
      return { itemId, itemName: item.name, merchant: item.merchant, merchantId: item.merchantId, quantity,
        unitAmount: item.amount, lineAmount: quantity * item.amount };
    });
    const amount = items.reduce((total, item) => total + item.lineAmount, 0);
    return { kind: "purchaseCart", items, amount, fee: 0, total: amount };
  }

  function createRequest(actor: Actor, terms: DemoTerms, now: number) {
    const count = db.prepare("SELECT count(*) AS count FROM requests WHERE family_id = ?")
      .get(actor.familyId) as { count: number };
    if (count.count >= 100) throw new DemoError(409, "request_limit", "This demo family has reached its request limit.");
    const termsJson = JSON.stringify(terms);
    const id = randomUUID();
    const termsDigest = digestTerms(termsJson);
    db.prepare(`INSERT INTO requests (id, family_id, revision, terms_digest, terms_json, status, created_at, expires_at)
      VALUES (?, ?, ?, ?, ?, 'pending', ?, ?)`).run(id, actor.familyId, requestRevision, termsDigest, termsJson, now, now + requestLifetime);
    audit(actor.familyId, actor.role, "requested", now, id);
    return id;
  }

  function mutate(actor: Actor, action: Extract<DemoAction, { idempotencyKey: string }>, now: number) {
    if (action.action === "requestCart") {
      const terms = priceCart(action.items, "quote_changed");
      if (action.termsDigest !== digestTerms(JSON.stringify(terms))) {
        throw new DemoError(409, "quote_changed", "Cart details changed; review a new quote.");
      }
      return createRequest(actor, terms, now);
    }
    if (action.action === "requestPurchase") {
      const item = catalog.find(({ id }) => id === action.itemId);
      if (!item?.available) throw new DemoError(404, "unknown_item", "Fictional catalog item not available.");
      createRequest(actor, {
        kind: "purchase", itemId: item.id, itemName: item.name, merchant: item.merchant, merchantId: item.merchantId,
        amount: item.amount, fee: 0, total: item.amount,
      }, now);
      return;
    }
    if (action.action === "requestTransfer") {
      const recipient = recipients.find(({ id }) => id === action.recipientId);
      if (!recipient) throw new DemoError(404, "unknown_recipient", "Fictional recipient not found.");
      createRequest(actor, {
        kind: "transfer", recipientId: recipient.id, recipientName: recipient.name,
        amount: action.amount, fee: transferFee, total: action.amount + transferFee,
      }, now);
      return;
    }

    const row = db.prepare(`SELECT ${requestColumns} FROM requests WHERE id = ? AND family_id = ?`)
      .get(action.requestId, actor.familyId) as unknown as StoredRequest | undefined;
    if (!row) throw new DemoError(404, "not_found", "Request not found.");
    if (action.action === "advanceFulfillment") {
      const next: DemoFulfillmentStatus | null = row.fulfillmentStatus === "processing" ? "shipped"
        : row.fulfillmentStatus === "shipped" ? "delivered" : null;
      if (row.status !== "executed" || !next) throw new DemoError(409, "invalid_state", "Fulfillment cannot advance.");
      db.prepare("UPDATE requests SET fulfillment_status = ? WHERE id = ?").run(next, row.id);
      audit(actor.familyId, actor.role, next, now, row.id);
      return;
    }
    if (row.revision !== action.revision || row.termsDigest !== action.termsDigest) {
      throw new DemoError(409, "terms_mismatch", "The request terms must match exactly.");
    }
    if (row.status === "expired") throw new DemoError(409, "expired", "This request has expired.");
    if (action.action === "approve" || action.action === "decline") {
      if (row.status !== "pending") throw new DemoError(409, "invalid_state", "Only pending requests can be decided.");
      const status = action.action === "approve" ? "approved" : "declined";
      db.prepare("UPDATE requests SET status = ?, decided_at = ? WHERE id = ?").run(status, now, row.id);
      audit(actor.familyId, actor.role, status, now, row.id);
      return;
    }
    if (row.status !== "approved") throw new DemoError(409, "invalid_state", "Execution requires an approved request.");
    const terms = JSON.parse(row.termsJson) as DemoTerms;
    if (action.action === "payCart" && terms.kind !== "purchaseCart") {
      throw new DemoError(409, "invalid_state", "This action only pays an approved cart.");
    }
    const kind = terms.kind === "transfer" ? "transfer" : "purchase";
    if (terms.kind === "purchase") {
      const item = catalog.find(({ id }) => id === terms.itemId);
      if (!item?.available || item.amount !== terms.amount || item.name !== terms.itemName ||
          item.merchant !== terms.merchant || (terms.merchantId && item.merchantId !== terms.merchantId)) {
        throw new DemoError(409, "catalog_changed", "Catalog details changed; create a new request.");
      }
    }
    if (terms.kind === "purchaseCart") {
      const liveTerms = priceCart(terms.items, "catalog_changed");
      if (row.termsDigest !== digestTerms(JSON.stringify(liveTerms), row.revision)) {
        throw new DemoError(409, "catalog_changed", "Catalog details changed; create a new request.");
      }
    }
    const account = db.prepare("UPDATE families SET balance = balance - ? WHERE id = ? AND balance >= ? RETURNING balance")
      .get(terms.total, actor.familyId, terms.total) as { balance: number } | undefined;
    if (!account) throw new DemoError(409, "insufficient_funds", "The demo account has insufficient funds.");
    db.prepare("INSERT INTO ledger VALUES (?, ?, ?, ?, ?, ?, ?)")
      .run(randomUUID(), actor.familyId, row.id, kind, -terms.total, account.balance, now);
    db.prepare("UPDATE requests SET status = 'executed', executed_at = ?, fulfillment_status = ? WHERE id = ?")
      .run(now, kind === "purchase" ? "processing" : null, row.id);
    audit(actor.familyId, actor.role, "executed", now, row.id);
  }

  function act(action: DemoAction, token?: string): ActionResult {
    const now = clock();
    if (action.action === "start" || action.action === "parentLogin") {
      const existing = findActor(token, now);
      if (action.action === "start" && existing?.role === "child") return { session: read(token) };
      if (existing) throw new DemoError(409, "active_session", "Use a separate browser profile or sign out first.");
      rate(action.action, action.action === "start" ? 30 : 15, now);
      return transaction(() => {
        if (action.action === "parentLogin") {
          const family = timingSafeEqual(parentDigest, Buffer.from(hash(action.parentKey), "hex"))
            ? db.prepare("SELECT id, expires_at AS expiresAt FROM families WHERE code = ? AND expires_at > ?")
              .get(action.familyCode, now) as { id: string; expiresAt: number } | undefined
            : undefined;
          if (!family) throw new DemoError(401, "invalid_credentials", "Family code or presenter key is incorrect.");
          const actor: Actor = { familyId: family.id, role: "parent" };
          const cookie = issueSession(actor, now, family.expiresAt);
          audit(actor.familyId, actor.role, "parent_linked", now);
          expire(actor.familyId, now);
          return { cookie, session: snapshot(actor) };
        }
        const actor: Actor = { familyId: randomUUID(), role: "child" };
        const code = randomBytes(8).toString("hex").toUpperCase();
        const familyExpiry = now + childLifetime;
        db.prepare("INSERT INTO families (id, code, balance, expires_at) VALUES (?, ?, ?, ?)")
          .run(actor.familyId, code, openingBalance, familyExpiry);
        db.prepare("INSERT INTO ledger VALUES (?, ?, NULL, 'opening', ?, ?, ?)")
          .run(randomUUID(), actor.familyId, openingBalance, openingBalance, now);
        audit(actor.familyId, actor.role, "started", now);
        return { cookie: issueSession(actor, now, familyExpiry), session: snapshot(actor) };
      });
    }
    if (action.action === "logout") {
      if (token) db.prepare("DELETE FROM sessions WHERE token_hash IN (?, ?)")
        .run(hash(token), hash(`${parentDigest.toString("hex")}:${token}`));
      return { session: null, cookie: { token: "", maxAge: 0 } };
    }

    const expectedRole = action.action === "quoteCart" || action.action === "requestCart" || action.action === "payCart" ||
      action.action === "requestPurchase" || action.action === "requestTransfer" || action.action === "syncSkills"
      ? "child" : "parent";
    const actor = findActor(token, now);
    if (!actor) throw new DemoError(401, "session_required", "A demo session is required.");
    if (actor.role !== expectedRole) throw new DemoError(403, "wrong_role", "This role may not perform that action.");
    rate(`${actor.familyId}:${actor.role}`, 60, now);
    const result = transaction(() => {
      const active = findActor(token, now);
      if (!active) throw new DemoError(401, "session_required", "A demo session is required.");
      expire(active.familyId, now);
      if (action.action === "quoteCart") {
        const terms = priceCart(canonicalCart(action.items), "unknown_item");
        return { session: snapshot(active), quote: { terms, termsDigest: digestTerms(JSON.stringify(terms)) } };
      }
      let requestId: string | undefined;
      if (action.action === "syncSkills") {
        const skills = JSON.stringify(action.skillIds);
        const change = db.prepare("UPDATE families SET skill_ids = ? WHERE id = ? AND skill_ids != ?")
          .run(skills, active.familyId, skills);
        if (change.changes) audit(active.familyId, active.role, "skills_synced", now);
      } else if ("idempotencyKey" in action) {
        const normalized = action.action === "requestCart" ? { ...action, items: canonicalCart(action.items) } : action;
        const { idempotencyKey, ...payload } = normalized;
        const keyHash = hash(idempotencyKey);
        const fingerprint = hash(JSON.stringify(payload));
        const prev = db.prepare("SELECT fingerprint FROM idempotency WHERE family_id = ? AND role = ? AND key_hash = ?")
          .get(active.familyId, active.role, keyHash) as { fingerprint: string } | undefined;
        if (prev && prev.fingerprint !== fingerprint) {
          throw new DemoError(409, "idempotency_conflict", "That operation key was used with different details.");
        }
        if (!prev) {
          // Keep expiry/audit writes even when the requested transition is rejected.
          db.exec("SAVEPOINT transition");
          try {
            requestId = mutate(active, normalized, now);
            db.prepare("INSERT INTO idempotency VALUES (?, ?, ?, ?)").run(active.familyId, active.role, keyHash, fingerprint);
            if (requestId) db.prepare("INSERT INTO cart_submissions VALUES (?, ?, ?, ?)").run(active.familyId, active.role, keyHash, requestId);
          } catch (error) {
            if (!(error instanceof DemoError)) throw error;
            db.exec("ROLLBACK TO transition; RELEASE transition");
            return error;
          }
          db.exec("RELEASE transition");
        } else if (action.action === "requestCart") {
          requestId = (db.prepare("SELECT request_id AS requestId FROM cart_submissions WHERE family_id = ? AND role = ? AND key_hash = ?")
            .get(active.familyId, active.role, keyHash) as { requestId: string }).requestId;
        }
      }
      return { session: snapshot(active), requestId };
    });
    if (result instanceof DemoError) throw result;
    return result;
  }

  return { read, act, close: () => db.close() };
}
