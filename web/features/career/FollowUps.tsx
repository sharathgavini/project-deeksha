import { day } from "../../shared/dates.ts";
import { useHistory } from "../../shared/history.ts";
import type { Track } from "../../shared/records.ts";
import { plural } from "../../shared/plural.ts";
import { followUpsDue } from "./followUps.ts";

// On Today. Only applications with an interview ahead come with the account, so
// the others are asked for here.
export default function FollowUps({
  records,
  open,
}: Pick<Track, "records"> & { open: () => void }) {
  useHistory({ view: "career" });
  const count = followUpsDue(records, day()).length;
  if (!count) return null;
  return (
    <section aria-label="Follow-ups">
      <article>
        <time>Anytime</time>
        <span className="toggle" aria-hidden="true" />
        <button className="entry" onClick={open}>
          <span>{plural(count, "follow-up")} due</span>
          <small>Career</small>
        </button>
      </article>
    </section>
  );
}
