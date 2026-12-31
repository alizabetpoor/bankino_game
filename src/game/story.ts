export type StoryEffect = { kind: "lose" | "recover" | "reward"; id: string; coins: number };

export type StoryChoice = {
  label: string;
  detail?: string;
} & ({ next: string; effects?: readonly StoryEffect[] } | { feedback: string });

export type StoryScene = {
  title: string;
  text: string;
  visual: "request" | "review" | "setback" | "repair" | "success";
  facts?: readonly (readonly [label: string, value: string])[];
  choices: Readonly<Record<string, StoryChoice>>;
};

export type StoryMission = {
  title: string;
  start: string;
  scenes: Readonly<Record<string, StoryScene>>;
};

export type StoryCatalog = Readonly<Record<string, StoryMission>>;
type Step = { scene: string; choice: string };
type Event = Step & { mission: string };
type CoinChange = { lost: number; recovered: number; rewarded: number };
type Walk = { scene: string; choices: Step[]; change: CoinChange };
type Progress = Walk & { losses: Record<string, number>; rewards: string[]; replay: Walk | null };
export type StoryState = { coins: number; history: Event[]; progress: Partial<Record<string, Progress>> };
export const freshStory: StoryState = { coins: 10, history: [], progress: {} };
const noChange: CoinChange = { lost: 0, recovered: 0, rewarded: 0 };

export const storyLookup = <T>(map: Readonly<Record<string, T>>, key: string): T | undefined => Object.hasOwn(map, key) ? map[key] : undefined;

export function readStory(mission: StoryMission, progress?: Progress) {
  const walk = progress?.replay ?? progress;
  return {
    sceneId: walk?.scene ?? mission.start,
    replaying: !!progress?.replay,
    change: walk?.change ?? noChange,
  };
}

export function storyFinished(mission: StoryMission, progress?: Progress) {
  const scene = storyLookup(mission.scenes, progress?.scene ?? mission.start);
  return !!scene && Object.keys(scene.choices).length === 0;
}

export function chooseStory(catalog: StoryCatalog, state: StoryState, event: Event, replaying = false): StoryState {
  const mission = storyLookup(catalog, event.mission);
  if (!mission) return state;
  const progress = storyLookup(state.progress, event.mission) ?? { scene: mission.start, choices: [], change: noChange, losses: {}, rewards: [], replay: null };
  const walk = progress.replay ?? progress;
  if (walk.scene !== event.scene || replaying !== !!progress.replay) return state;
  const scene = storyLookup(mission.scenes, walk.scene);
  const choice = scene && storyLookup(scene.choices, event.choice);
  if (!choice || !("next" in choice) || !storyLookup(mission.scenes, choice.next)) return state;

  const step = { scene: event.scene, choice: event.choice };
  const choices = [...walk.choices, step];
  // Replay is a rehearsal, not a second chance to earn (or lose) coins.
  if (progress.replay) return { ...state, progress: { ...state.progress, [event.mission]: { ...progress, replay: { scene: choice.next, choices, change: noChange } } } };

  let coins = state.coins;
  const change = { ...noChange };
  const losses = { ...progress.losses };
  const rewards = [...progress.rewards];
  for (const effect of choice.effects ?? []) {
    if (!Number.isSafeInteger(effect.coins) || effect.coins <= 0) return state;
    if (effect.kind === "lose" && !Object.hasOwn(losses, effect.id)) {
      const lost = Math.min(coins, effect.coins);
      coins -= lost;
      change.lost += lost;
      losses[effect.id] = lost;
    } else if (effect.kind === "recover") {
      const recovered = Math.min(storyLookup(losses, effect.id) ?? 0, effect.coins);
      if (recovered > 0) {
        coins += recovered;
        change.recovered += recovered;
        losses[effect.id] -= recovered;
      }
    } else if (effect.kind === "reward" && !rewards.includes(effect.id)) {
      coins += effect.coins;
      change.rewarded += effect.coins;
      rewards.push(effect.id);
    }
  }
  return {
    coins,
    history: [...state.history, { mission: event.mission, ...step }],
    progress: { ...state.progress, [event.mission]: { scene: choice.next, choices, change, losses, rewards, replay: null } },
  };
}

export function replayStory(catalog: StoryCatalog, state: StoryState, id: string, replay: boolean): StoryState {
  const mission = storyLookup(catalog, id);
  const progress = storyLookup(state.progress, id);
  if (!mission || !progress || !storyFinished(mission, progress) || !!progress.replay === replay) return state;
  return { ...state, progress: { ...state.progress, [id]: { ...progress, replay: replay ? { scene: mission.start, choices: [], change: noChange } : null } } };
}

function isStep(value: unknown): value is Step {
  return !!value && typeof value === "object" && "scene" in value && "choice" in value && typeof value.scene === "string" && typeof value.choice === "string";
}

export function restoreStory(catalog: StoryCatalog, value: unknown, allowed: (mission: string) => boolean): StoryState | null {
  if (!value || typeof value !== "object" || !("history" in value) || !Array.isArray(value.history) || value.history.length > 256) return null;
  let state = freshStory;
  // Derive coin totals, applied effects, and scene positions from valid choices instead of trusting saved counters.
  for (const event of value.history) {
    if (!isStep(event) || !("mission" in event) || typeof event.mission !== "string" || !allowed(event.mission)) return null;
    const next = chooseStory(catalog, state, { mission: event.mission, scene: event.scene, choice: event.choice });
    if (next === state) return null;
    state = next;
  }
  const savedProgress = "progress" in value && value.progress && typeof value.progress === "object" ? value.progress : {};
  for (const id of Object.keys(state.progress)) {
    const saved = storyLookup(savedProgress as Record<string, unknown>, id);
    if (!saved || typeof saved !== "object" || !("replay" in saved) || !saved.replay) continue;
    const replay = saved.replay;
    if (typeof replay !== "object" || !("choices" in replay) || !Array.isArray(replay.choices) || replay.choices.length > 256) continue;
    let next = replayStory(catalog, state, id, true);
    if (next === state) continue;
    for (const step of replay.choices) {
      if (!isStep(step)) { next = state; break; }
      const result = chooseStory(catalog, next, { mission: id, scene: step.scene, choice: step.choice }, true);
      if (result === next) { next = state; break; }
      next = result;
    }
    state = next;
  }
  return state;
}
