import { useState } from "react";
import type { Lesson, StarProfile } from "@/contracts/starfall";
import { prepareGoal, type Connection } from "@/contracts/study-links";

interface Props {
  topic: string;
  library: Lesson[];
  links: Connection[];
  profile: StarProfile;
  title: (id: string) => string;
  choose: (id: string) => void;
  save: (topics: string[]) => void;
  busy: boolean;
}

const headings = { before: "Roots", after: "Where it leads", crossing: "Across the lake" };

export function Connections({ topic, library, links, profile, title, choose, save, busy }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [route, setRoute] = useState<string[]>([]);
  const goal = title(topic);
  return <details className="sf-connections">
    <summary>Explore connections · {links.length}</summary>
    <h3>{goal}</h3>
    <div className="sf-branches">
      {(["before", "after", "crossing"] as const).map(kind => {
        const group = links.filter(link => link.kind === kind);
        if (!group.length) return null;
        return <section key={kind}>
          <h3>{headings[kind]}</h3>
          {group.slice(0, expanded ? group.length : 3).map(link => (
            <button key={link.id} disabled={busy} className="sf-link" onClick={() => choose(link.id)}>
              <small>{link.reason}</small>
              {!!profile.skills[link.id]?.wins && <img src="/art/starfall/archive/gold.webp" alt="Completed" width="24" height="24" />}
              {link.title}
            </button>
          ))}
          {!expanded && group.length > 3 && <button className="sf-link" onClick={() => setExpanded(true)}>Show {group.length - 3} more</button>}
        </section>;
      })}
    </div>
    {route.length ? <>
      <p>Suggested order for this goal. Completed groundwork is skipped. You can remove steps before saving.</p>
      <ol>{route.map(id => <li key={id}>{title(id)} {id !== topic && <button className="sf-link" onClick={() => setRoute(route.filter(entry => entry !== id))}>Remove</button>}</li>)}</ol>
      <div className="sf-row">
        <button className="sf-primary" disabled={busy} onClick={() => save(route)}>{profile.syllabus.length ? "Replace current path" : "Follow this path"} ({route.length})</button>
        <button className="sf-link" disabled={busy} onClick={() => setRoute([])}>Cancel</button>
        <small>Your progress stays with you.</small>
      </div>
    </> : <button className="sf-btn" disabled={busy} onClick={() => setRoute(prepareGoal(topic, library, profile.skills))}>Plan a path to this goal</button>}
  </details>;
}
