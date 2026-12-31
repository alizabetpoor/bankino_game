import Bankino from "@/components/game/Bankino";
import { ChildNav } from "@/components/banking/PlatformShell";

export default async function Game({ searchParams }: { searchParams: Promise<{ shop?: string }> }) {
  const { shop } = await searchParams;
  return <div className="bank-world"><ChildNav active="/game" /><Bankino returnPlace={shop === "1" ? "shopping" : shop === "bicycle" ? "savings" : undefined} /></div>;
}
