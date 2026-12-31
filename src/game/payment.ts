import { PRODUCTS } from "../data/missions.ts";

export type ProductId = (typeof PRODUCTS)[number]["id"] | "bicycle" | "lamp";
export const orderId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
export const orderReturn = (product: ProductId) => product === "bicycle" ? "/game?shop=bicycle" : product === "lamp" ? "/game" : "/game?shop=1";
export type Order = { id: string; product: ProductId; practice: boolean };
export const VIRTUAL_CARD = { number: "0000000000002048", cvv: "2048", expirationMonth: "09", expirationYear: "99" };
export const expirationDisplay = (card: Pick<typeof VIRTUAL_CARD, "expirationMonth" | "expirationYear">) => `${card.expirationYear} / ${card.expirationMonth}`;
export const OTP_DURATION = 60_000;
export const SHOP = "فروشگاه شهر بانکینو";
export type Otp = { code: string; expiresAt: number };
export type PaymentFields = typeof VIRTUAL_CARD & { otp: string };

export function normalizeDigits(value: string) {
  return value.replace(/[۰-۹]/g, c => String(c.charCodeAt(0) - 1776))
    .replace(/[٠-٩]/g, c => String(c.charCodeAt(0) - 1632)).replace(/\D/g, "");
}

export function issueOtp(now: number, random: number, previous?: string): Otp {
  const code = String(100000 + Math.floor(random * 900000));
  return { code: code === previous ? String(100000 + ((Number(code) - 99999) % 900000)) : code, expiresAt: now + OTP_DURATION };
}

export function cardError(fields: typeof VIRTUAL_CARD) {
  if (fields.number !== VIRTUAL_CARD.number) return "شماره روی کارت بازی رو دوباره نگاه کن.";
  if (fields.cvv !== VIRTUAL_CARD.cvv) return "عدد کوچک CVV2 رو از روی کارت بازی وارد کن.";
  if (fields.expirationMonth !== VIRTUAL_CARD.expirationMonth || fields.expirationYear !== VIRTUAL_CARD.expirationYear) return "ماه و سال روی کارت بازی رو چک کن.";
  return null;
}

export function paymentError(fields: PaymentFields, otp: Otp | null, now: number) {
  const error = cardError(fields);
  if (error) return error;
  if (!otp) return "اول یک رمز پویا بگیر.";
  if (now >= otp.expiresAt) return "وقت این رمز تموم شد. یه رمز تازه بگیر.";
  if (fields.otp !== otp.code) return "رمز با پیام گوشی بازی یکی نیست. دوباره نگاه کن.";
  return null;
}
