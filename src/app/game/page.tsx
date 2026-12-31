import Bankino from "@/components/game/Bankino";

export default async function Game({ searchParams }: { searchParams: Promise<{ shop?: string }> }) {
  const { shop } = await searchParams;
  return <Bankino returnPlace={shop === "1" ? "shopping" : shop === "bicycle" ? "savings" : undefined} />;
}
