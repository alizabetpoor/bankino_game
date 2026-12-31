import type { Metadata } from "next";
import DemoDashboard from "@/components/banking/DemoDashboard";
import { ChildNav } from "@/components/banking/PlatformShell";

export const metadata: Metadata = { title: "بانک من | بانکینو" };

export default function BankPage() {
  return <DemoDashboard mode="bank" navigation={<ChildNav active="/bank" />} />;
}
