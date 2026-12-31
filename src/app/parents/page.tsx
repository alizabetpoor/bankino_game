import type { Metadata } from "next";
import DemoDashboard from "@/components/banking/DemoDashboard";

export const metadata: Metadata = { title: "پنل والد نمایشی | بانکینو" };

export default function ParentsPage() {
  return <DemoDashboard mode="parents" />;
}
