import Bankino from "@/components/game/Bankino";

export default async function Game({ searchParams }: { searchParams: Promise<{ shop?: string }> }) {
  const { shop } = await searchParams;
  return <Bankino returnToShop={shop === "1"} />;
}
