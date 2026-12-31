import type { Metadata } from "next";
import DemoDashboard from "@/components/banking/DemoDashboard";
import { ChildNav } from "@/components/banking/PlatformShell";

export const metadata: Metadata = { title: "بازار خیالی | بانکینو" };

export default async function MarketplacePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { receipt, cancelled, request } = await searchParams;
  const id = (value: string | string[] | undefined) => typeof value === "string" && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(value) ? value : undefined;
  return <DemoDashboard mode="marketplace" navigation={<ChildNav active="/marketplace" />}
    receiptId={id(receipt)} returnRequestId={id(cancelled)} focusRequestId={id(request)} />;
}
