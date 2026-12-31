import type { Metadata } from "next";
import DemoDashboard from "@/components/banking/DemoDashboard";
import { ChildNav } from "@/components/banking/PlatformShell";

export const metadata: Metadata = { title: "بازار خیالی | بانکینو" };

export default function MarketplacePage() {
  return <DemoDashboard mode="marketplace" navigation={<ChildNav active="/marketplace" />} />;
}
