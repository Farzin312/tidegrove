import { reviewPlan, type ReviewPreference } from "@/contracts/review-plan";
import { paceLabels, type Pace, type StarAction, type StarView } from "@/contracts/starfall";
import { PacePicker } from "./PacePicker";

const preferences: Record<ReviewPreference, string> = {
  adaptive: "Follow my progress", support: "More support", stretch: "More challenge", rest: "Pause reminders",
};

export function ReviewPlan({ view, topic, busy, act, pace, setPace, timed, setTimed }: {
  view: StarView; topic: string; busy: boolean; act: (action: StarAction) => Promise<boolean>;
  pace: Pace; setPace: (pace: Pace) => void; timed: boolean; setTimed: (timed: boolean) => void;
}) {
  const plan = reviewPlan(view.profile, topic, view.now);
  const won = !!view.profile.skills[topic]?.wins;
  const date = plan.nextAt && new Date(plan.nextAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
  const reward = plan.bonus === 100 ? "Your first win earns 100 XP."
    : plan.scheduled ? "A clean review can earn 25 XP now."
    : plan.nextAt && plan.nextAt > view.now ? "Play again now for practice. The next 25 XP review opens " + date + "."
    : "A clean win starts your review schedule. You can try again now.";
  return <details className="sf-settings">
    <summary>Difficulty and reviews · {paceLabels[pace]}{timed && " · Timer on"}</summary>
    <label className="sf-pace">For this skill
      <select className="sf-input" value={plan.preference} disabled={busy}
        onChange={e => void act({ action: "review", topic, preference: e.target.value as ReviewPreference })}>
        {(Object.keys(preferences) as ReviewPreference[]).map(key => <option value={key} key={key}>{preferences[key]}</option>)}
      </select>
    </label>
    <p role="status">{plan.reason}</p>
    <small>Change this setting whenever you like. Your progress stays saved.</small>
    <p><strong>{reward}</strong> Battle and practice without combat earn the same XP. For a clean review, solve at least two problems on your own with no misses.</p>
    <p>{won && plan.preference !== "rest" && (plan.scheduled || !plan.nextAt) && "After a clean review, come back in " + plan.nextInterval + (plan.nextInterval === 1 ? " day. " : " days. ")}
      Extra sets are always free to repeat. They leave your XP and review dates alone.</p>
    <div className="sf-row">
      <PacePicker value={pace} onChange={setPace} busy={busy} />
      <label className="sf-check"><input type="checkbox" checked={timed} onChange={event => setTimed(event.target.checked)} /> Battle timer · {topic.startsWith("atlas:") ? 90 : 45}s per turn</label>
    </div>
    <small>This attempt uses the closest available problems. You can change difficulty after each turn.</small>
  </details>;
}
