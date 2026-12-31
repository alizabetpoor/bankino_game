import { notFound } from "next/navigation";
import MarketplaceCheckout from "@/components/banking/MarketplaceCheckout";

export default async function MarketplacePaymentPage({ params }: { params: Promise<{ requestId: string }> }) {
  const { requestId } = await params;
  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(requestId)) notFound();
  return <MarketplaceCheckout requestId={requestId} />;
}
