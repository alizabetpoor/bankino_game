export type DemoRole = "child" | "parent";
export type DemoSkillId = "intro" | "balance" | "deposit" | "transfer" | "card" | "atm" | "online" | "savings" | "loan" | "security" | "management";
export type DemoRequestStatus = "pending" | "approved" | "declined" | "executed" | "expired";
export type DemoFulfillmentStatus = "processing" | "shipped" | "delivered";

export interface DemoCatalogItem {
  id: string;
  name: string;
  merchant: string;
  merchantId: string;
  amount: number;
  description: string;
  category: "school" | "play" | "sports";
  ageFrom: number;
  available: boolean;
}

export interface DemoRecipient {
  id: string;
  name: string;
}

interface DemoAmount {
  amount: number;
  fee: number;
  total: number;
}

export type DemoTerms = DemoAmount & (
  | { kind: "purchase"; itemId: string; itemName: string; merchant: string; merchantId?: string }
  | { kind: "transfer"; recipientId: string; recipientName: string }
);

export interface DemoRequest {
  id: string;
  revision: number;
  termsDigest: string;
  terms: DemoTerms;
  status: DemoRequestStatus;
  fulfillmentStatus: DemoFulfillmentStatus | null;
  createdAt: number;
  expiresAt: number;
  decidedAt: number | null;
  executedAt: number | null;
}

export interface DemoLedgerEntry {
  id: string;
  requestId: string | null;
  kind: "opening" | DemoTerms["kind"];
  amount: number;
  balance: number;
  createdAt: number;
}

export type DemoAuditAction = "started" | "parent_linked" | "requested" | "approved" | "declined" | "executed" | "expired" | "shipped" | "delivered" | "skills_synced";

export interface DemoAuditEntry {
  id: number;
  actor: DemoRole | "system";
  action: DemoAuditAction;
  requestId: string | null;
  createdAt: number;
}

export interface DemoSession {
  role: DemoRole;
  familyCode: string;
  currency: "DEMO_TOMAN";
  balance: number;
  catalog: DemoCatalogItem[];
  recipients: DemoRecipient[];
  transferFee: number;
  skillIds: DemoSkillId[];
  requests: DemoRequest[];
  ledger: DemoLedgerEntry[];
  audit: DemoAuditEntry[];
}

export interface DemoResponse {
  enabled: boolean;
  session: DemoSession | null;
}

export interface DemoErrorResponse {
  error: { code: string; message: string };
}

type Idempotent = { idempotencyKey: string };

export type DemoAction =
  | { action: "start" | "logout" }
  | { action: "parentLogin"; familyCode: string; parentKey: string }
  | { action: "syncSkills"; skillIds: DemoSkillId[] }
  | ({ action: "requestPurchase"; itemId: string } & Idempotent)
  | ({ action: "requestTransfer"; recipientId: string; amount: number } & Idempotent)
  | ({ action: "approve" | "decline" | "execute"; requestId: string; revision: number; termsDigest: string } & Idempotent)
  | ({ action: "advanceFulfillment"; requestId: string } & Idempotent);
