import { ChildNav } from "@/components/banking/PlatformShell";
import PracticeHub from "@/components/banking/PracticeHub";

export default function Profile() {
  return <div className="bank-page"><ChildNav active="/profile" /><PracticeHub view="profile" /></div>;
}
