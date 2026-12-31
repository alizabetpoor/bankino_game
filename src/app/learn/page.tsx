import LearningJourney from "@/components/banking/LearningJourney";
import { ChildNav } from "@/components/banking/PlatformShell";
import { SKILLS } from "@/game/learning";

export default async function Learn({ searchParams }: { searchParams: Promise<{ skill?: string }> }) {
  const { skill } = await searchParams;
  const id = SKILLS.find(chapter => chapter[0] === skill)?.[0];
  return <div className="bank-page"><ChildNav active={id === "savings" ? "/learn?skill=savings" : "/learn"} /><main><LearningJourney key={id} initial={id} /></main></div>;
}
