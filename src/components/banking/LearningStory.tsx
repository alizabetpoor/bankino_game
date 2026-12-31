import { ArrowLeft, BadgeCheck, Bike, CalendarDays, ClipboardCheck, Coins, LockKeyhole, MessageCircle, PhoneIncoming, SearchCheck, ShieldCheck, ShieldOff, ShoppingBasket, Store, TriangleAlert, Undo2 } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import type { PracticeAction, StorySkill } from "@/game/learning";
import { readStory, storyFinished, storyLookup, type StoryMission, type StoryScene, type StoryState } from "@/game/story";
import { storyMissions } from "@/game/storyMissions";

const visuals = { request: MessageCircle, review: ClipboardCheck, setback: Undo2, repair: SearchCheck, success: BadgeCheck };
const missionVisuals: Partial<Record<StorySkill, Partial<Record<StoryScene["visual"], typeof BadgeCheck>>>> = {
  online: { request: Store, review: ShoppingBasket, setback: TriangleAlert, success: LockKeyhole },
  security: { request: PhoneIncoming, setback: ShieldOff, repair: PhoneIncoming, success: ShieldCheck },
  loan: { request: Bike, review: CalendarDays, setback: CalendarDays, success: BadgeCheck },
};
const fa = (value: number) => value.toLocaleString("fa-IR");

export default function LearningStory({ id, state, settled, run }: {
  id: StorySkill; state: StoryState; settled: boolean; run: (action: PracticeAction) => void;
}) {
  const mission: StoryMission = storyMissions[id];
  const progress = state.progress[id];
  const { sceneId, replaying, change } = readStory(mission, progress);
  const finished = storyFinished(mission, progress);

  if (settled && !replaying) return finished ? <button className="outline" onClick={() => run({ type: "storyReplay", mission: id, active: true })}>تمرین دوباره قصه، بدون تغییر سکه</button> : null;

  return <section className="learning-story" aria-label={mission.title}>
    <header className="learning-story-header">
      <div><p>قصه تمرینی · {replaying ? "مرور بدون تغییر سکه" : "جدا از حساب تمرینی"}</p><h3>{mission.title}</h3></div>
      <span className="learning-story-coins" role="status"><Coins aria-hidden="true" size={18} />{fa(state.coins)} سکه آموزشی</span>
    </header>
    <StoryPanel key={`${sceneId}-${replaying}`} id={id} sceneId={sceneId} replaying={replaying} change={change} run={run} />
    {replaying && <button className="outline learning-story-exit" onClick={() => run({ type: "storyReplay", mission: id, active: false })}>پایان مرور قصه</button>}
  </section>;
}

function StoryPanel({ id, sceneId, replaying, change, run }: {
  id: StorySkill; sceneId: string; replaying: boolean; change: ReturnType<typeof readStory>["change"]; run: (action: PracticeAction) => void;
}) {
  const mission: StoryMission = storyMissions[id];
  const scene = storyLookup(mission.scenes, sceneId);
  const heading = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const [feedback, setFeedback] = useState("");
  useEffect(() => {
    if (sceneId !== mission.start) heading.current?.focus();
  }, [sceneId, mission.start]);
  if (!scene) return null;
  const Visual = missionVisuals[id]?.[scene.visual] ?? visuals[scene.visual];
  const choices = Object.entries(scene.choices);

  return <section className="learning-story-scene" data-mission={id} data-tone={scene.visual} aria-labelledby={titleId}>
    <div className="learning-story-visual" aria-hidden="true"><Visual size={42} strokeWidth={1.8} /></div>
    <div className="learning-story-body">
      <h4 id={titleId} tabIndex={-1} ref={heading}>{scene.title}</h4>
      <p>{scene.text}</p>
      {!!scene.facts?.length && <dl className="learning-story-facts">{scene.facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}
      {change.lost > 0 && <p className="learning-story-effect"><Coins aria-hidden="true" size={17} />{fa(change.lost)} سکه آموزشی کم شد.</p>}
      {change.recovered > 0 && <p className="learning-story-effect"><Undo2 aria-hidden="true" size={17} />{fa(change.recovered)} سکه آموزشی پس گرفتی.</p>}
      {change.rewarded > 0 && <p className="learning-story-effect"><Coins aria-hidden="true" size={17} />{fa(change.rewarded)} سکه آموزشی جایزه دقت گرفتی.</p>}
      {!!choices.length && <div className="learning-story-choices">{choices.map(([key, choice]) => <button key={key} type="button" className={choices.length === 1 ? "primary" : "outline"} onClick={() => {
        if ("feedback" in choice) setFeedback(choice.feedback);
        else run({ type: "storyChoice", mission: id, scene: sceneId, choice: key, replay: replaying });
      }}><span>{choice.label}{choice.detail && <small>{choice.detail}</small>}</span><ArrowLeft aria-hidden="true" size={17} /></button>)}</div>}
      <p className="learning-story-feedback" data-active={!!feedback} role="status">{feedback}</p>
    </div>
  </section>;
}
