import { ChildNav } from "@/components/banking/PlatformShell";
import PracticeHub from "@/components/banking/PracticeHub";

export default function Messages() {
  return <div className="bank-page"><ChildNav active="/messages" /><PracticeHub view="messages" /></div>;
}
