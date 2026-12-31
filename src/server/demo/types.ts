import type { Otp, PaymentFields } from "../../game/payment.ts";

export type DemoRole = "child" | "parent";
export type DemoSkillId = "intro" | "card" | "balance" | "deposit" | "transfer" | "atm" | "online" | "password" | "permission" | "savings" | "loan" | "installments" | "security" | "management";
export type DemoRequestStatus = "pending" | "approved" | "declined" | "executed" | "expired" | "cancelled";
export type DemoFulfillmentStatus = "processing" | "shipped" | "delivered";
export type DemoPaymentStatus = "unpaid" | "available" | "pending" | "failed" | "paid" | "cancelled";

export interface DemoReceipt {
  id: string;
  requestId: string;
  amount: number;
  paidAt: number;
  cardLast4: string;
  balance: number;
}

export interface DemoCatalogItem {
  id: string;
  name: string;
  merchant: string;
  merchantId: string;
  amount: number;
  description: string;
  category: "school" | "play" | "sports" | "books" | "puzzles" | "art" | "technology";
  imagePath: string;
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

export interface DemoCartItem {
  itemId: string;
  quantity: number;
}

export interface DemoCartLine extends DemoCartItem {
  itemName: string;
  merchant: string;
  merchantId: string;
  unitAmount: number;
  lineAmount: number;
}

export type DemoCartTerms = DemoAmount & { kind: "purchaseCart"; items: DemoCartLine[] };

export interface DemoCartQuote {
  terms: DemoCartTerms;
  termsDigest: string;
}

export type DemoTerms = DemoCartTerms | (DemoAmount & (
  | { kind: "purchase"; itemId: string; itemName: string; merchant: string; merchantId?: string }
  | { kind: "transfer"; recipientId: string; recipientName: string }
));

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
  paymentStatus?: DemoPaymentStatus;
  receipt?: DemoReceipt;
  rejectionReason?: string;
}

export interface DemoLedgerEntry {
  id: string;
  requestId: string | null;
  kind: "opening" | "purchase" | "transfer" | "allowance";
  description?: string;
  amount: number;
  balance: number;
  createdAt: number;
}

export type DemoAuditAction = "started" | "parent_linked" | "requested" | "approved" | "declined" | "executed" | "expired" | "shipped" | "delivered" | "skills_synced" | "cancelled" | "allowance" | "limits_updated" | "alias_updated";

export interface DemoAuditEntry {
  id: number;
  actor: DemoRole | "system";
  action: DemoAuditAction;
  requestId: string | null;
  createdAt: number;
}

export interface DemoNotification {
  id: string;
  message: string;
  createdAt: number;
  readAt?: number;
  requestId?: string;
}

export interface DemoLimits {
  dailyLimit: number;
  monthlyLimit: number;
  purchaseLimit: number;
  marketplaceEnabled: boolean;
  allowedCategories: DemoCatalogItem["category"][];
  transferEnabled: boolean;
  transferLimit: number;
  outgoingBlockedUntil: number | null;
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
  notifications: DemoNotification[];
  childAlias: string;
  limits: DemoLimits;
  summary: { spentToday: number; spentThisMonth: number; totalSpent: number; totalAllowance: number; purchaseCount: number; transferCount: number };
}

export interface DemoResponse {
  enabled: boolean;
  session: DemoSession | null;
  quote?: DemoCartQuote;
  requestId?: string;
  payment?: { id: string; requestId: string };
  otp?: Otp;
}

export interface DemoErrorResponse {
  error: { code: string; message: string };
}

type Idempotent = { idempotencyKey: string };

export type DemoAction =
  | { action: "start" | "logout" }
  | { action: "parentLogin"; familyCode: string; parentKey: string }
  | { action: "syncSkills"; skillIds: DemoSkillId[] }
  | { action: "quoteCart"; items: readonly DemoCartItem[] }
  | ({ action: "requestCart"; items: readonly DemoCartItem[]; termsDigest: string } & Idempotent)
  | ({ action: "requestPurchase"; itemId: string } & Idempotent)
  | ({ action: "requestTransfer"; recipientId: string; amount: number } & Idempotent)
  | ({ action: "approve" | "decline" | "execute"; requestId: string; revision: number; termsDigest: string } & Idempotent)
  | ({ action: "payCart"; requestId: string; revision: number; termsDigest: string; paymentSessionId: string; fields: PaymentFields } & Idempotent)
  | { action: "openPayment" | "issuePaymentOtp" | "cancelPayment" | "cancelRequest"; requestId: string }
  | ({ action: "reject"; requestId: string; revision: number; termsDigest: string; reason?: string } & Idempotent)
  | { action: "readNotification"; notificationId: string }
  | { action: "readAllNotifications" }
  | ({ action: "giveAllowance"; amount: number; description?: string } & Idempotent)
  | ({ action: "updateLimits" } & DemoLimits)
  | { action: "updateChildAlias"; alias: string }
  | ({ action: "advanceFulfillment"; requestId: string } & Idempotent);
