import type { AccessRequest, WeekReview } from "../../src/contracts/access.ts";
import { shift, shortDate, weekday } from "../shared/dates.ts";

const isBlank = (v: unknown) =>
  v == null || (typeof v === "string" && !v.trim());

const dayLabel = (date: string) =>
  `${weekday(date).slice(0, 3)} ${shortDate(date)}`;

// Fallback for any future block field so saved values are never hidden.
function Fields({ value }: { value: unknown }) {
  if (Array.isArray(value)) {
    const items = value.filter((x) => !isBlank(x));
    return items.length ? (
      <ol>
        {items.map((item, i) => (
          <li key={i}>
            <Fields value={item} />
          </li>
        ))}
      </ol>
    ) : null;
  }
  if (value && typeof value === "object") {
    const entries = Object.entries(value).filter(([, v]) => !isBlank(v));
    return entries.length ? (
      <dl>
        {entries.map(([key, v]) => (
          <div key={key}>
            <dt>{key.replace(/([A-Z])/g, " $1")}</dt>
            <dd>
              <Fields value={v} />
            </dd>
          </div>
        ))}
      </dl>
    ) : null;
  }
  if (isBlank(value)) return null;
  return (
    <>{typeof value === "boolean" ? (value ? "Yes" : "No") : String(value)}</>
  );
}

type GymItem = {
  name?: string;
  sets?: number;
  reps?: number;
  seconds?: number;
  load?: number;
  unit?: string;
  rest?: number;
  instructions?: string;
};

type MealItem = {
  name?: string;
  quantity?: number;
  unit?: string;
  kcal?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  fibre?: number;
};

type MealInfo = {
  slot?: string;
  portions?: number;
  recipe?: string;
  dish?: {
    servings?: number;
    steps?: string;
    items?: MealItem[];
  };
};

function formatGym(item: GymItem) {
  const parts: string[] = [];
  if (item.sets && item.reps) parts.push(`${item.sets} x ${item.reps}`);
  else if (item.sets && item.seconds)
    parts.push(`${item.sets} x ${item.seconds} s`);
  else if (item.sets) parts.push(`${item.sets} sets`);
  else if (item.reps) parts.push(`${item.reps} reps`);
  else if (item.seconds) parts.push(`${item.seconds} s`);
  if (typeof item.load === "number")
    parts.push(`at ${item.load} ${item.unit || "kg"}`);
  if (item.rest) parts.push(`rest ${item.rest} s`);
  const head = [item.name, parts.join(" ")].filter(Boolean).join(" · ");
  return item.instructions?.trim()
    ? `${head} (${item.instructions.trim()})`
    : head;
}

function formatMeal(meal: MealInfo, source?: string) {
  const lines: string[] = [];
  const head = [
    meal.slot,
    typeof meal.portions === "number"
      ? `${meal.portions} ${meal.portions === 1 ? "portion" : "portions"}`
      : undefined,
  ]
    .filter(Boolean)
    .join(" · ");
  if (head) lines.push(head);
  if (source?.trim()) lines.push(source.trim());
  const dish = meal.dish;
  if (dish) {
    for (const item of dish.items ?? []) {
      const qty =
        typeof item.quantity === "number"
          ? `${item.quantity} ${item.unit ?? ""}`.trim()
          : "";
      const macros = [
        typeof item.kcal === "number" ? `${item.kcal} kcal` : "",
        typeof item.protein === "number" ? `${item.protein} g protein` : "",
        typeof item.carbs === "number" ? `${item.carbs} g carbs` : "",
        typeof item.fat === "number" ? `${item.fat} g fat` : "",
        typeof item.fibre === "number" ? `${item.fibre} g fibre` : "",
      ].filter(Boolean);
      const line = [
        [item.name, qty].filter(Boolean).join(" · "),
        macros.join(" · "),
      ]
        .filter(Boolean)
        .join(" · ");
      if (line) lines.push(line);
    }
    if (typeof dish.servings === "number" && dish.servings !== 1)
      lines.push(`Recipe makes ${dish.servings} servings`);
    if (dish.steps?.trim()) lines.push(dish.steps.trim());
  }
  return lines;
}

function BlockExtras({ extra }: { extra: Record<string, unknown> }) {
  const {
    gym,
    meal,
    ride,
    study,
    create,
    rehab,
    life,
    interview,
    source,
    ...rest
  } = extra;
  const lines: string[] = [];
  if (Array.isArray(gym))
    for (const g of gym) {
      const text = formatGym(g as GymItem);
      if (text) lines.push(text);
    }
  if (meal && typeof meal === "object")
    lines.push(
      ...formatMeal(
        meal as MealInfo,
        typeof source === "string" ? source : undefined,
      ),
    );
  if (ride && typeof ride === "object") {
    const r = ride as { km?: number; power?: number };
    const text = [
      typeof r.km === "number" ? `${r.km} km` : "",
      typeof r.power === "number" ? `${r.power} W` : "",
    ]
      .filter(Boolean)
      .join(" · ");
    if (text) lines.push(text);
  }
  if (typeof rehab === "string")
    lines.push(
      typeof source === "string" && source
        ? `Rehab · ${source}`
        : "Rehab routine",
    );
  if (typeof interview === "string")
    lines.push(
      typeof source === "string" && source
        ? `Interview prep · ${source}`
        : "Interview prep",
    );
  if (typeof life === "string" && life.trim()) lines.push(life.trim());
  if (study && typeof study === "object") {
    const s = study as Record<string, unknown>;
    if (typeof source === "string" && source) lines.push(source);
    else if (typeof s.subject === "string" && s.subject.trim())
      lines.push(s.subject.trim());
    for (const key of ["cue", "answer", "exercise", "material", "link"]) {
      const v = s[key];
      if (typeof v === "string" && v.trim()) lines.push(v.trim());
    }
  }
  if (create && typeof create === "object") {
    const c = create as Record<string, unknown>;
    const head = [c.type, c.platform]
      .filter((v) => typeof v === "string" && v.trim())
      .join(" · ");
    if (head) lines.push(head);
    if (typeof source === "string" && source) lines.push(source);
    for (const key of ["concept", "script"]) {
      const v = c[key];
      if (typeof v === "string" && v.trim()) lines.push(v.trim());
    }
  }
  const leftovers = Object.fromEntries(
    Object.entries(rest).filter(([, v]) => !isBlank(v)),
  );
  return (
    <>
      {lines.length === 1 && <p>{lines[0]}</p>}
      {lines.length > 1 && (
        <ul className="proposal-extra">
          {lines.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ul>
      )}
      {Object.keys(leftovers).length > 0 && <Fields value={leftovers} />}
    </>
  );
}

function WeekBlocks({ blocks }: { blocks: WeekReview["blocks"] }) {
  const days = [...new Set(blocks.map((b) => b.day))].sort();
  return (
    <>
      {days.map((date) => (
        <div key={date} className="proposal-day">
          {days.length > 1 && (
            <h4>
              {weekday(date)} · {shortDate(date)}
            </h4>
          )}
          {blocks
            .filter((b) => b.day === date)
            .sort((a, b) => (a.time ?? "").localeCompare(b.time ?? ""))
            .map(
              (
                {
                  day,
                  title,
                  area,
                  time,
                  minutes,
                  note,
                  shared,
                  previousMode,
                  mode,
                  ...extra
                },
                index,
              ) => (
                <div className="proposal-block" key={day + index}>
                  <div className="proposal-time">{time || "Any"}</div>
                  <div className="proposal-body">
                    <strong>{title}</strong>
                    <small>
                      {[
                        area,
                        minutes && `${minutes} min`,
                        (shared === true ||
                          Boolean(extra.meal) ||
                          title.toLowerCase().includes("gym with wife")) &&
                          "Shared with partner",
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </small>
                    {typeof mode === "string" && (
                      <p>
                        Day mode ·{" "}
                        {typeof previousMode === "string"
                          ? previousMode + " → "
                          : ""}
                        {mode}
                      </p>
                    )}
                    {note?.trim() && <p>{note.trim()}</p>}
                    {Object.keys(extra).length > 0 && (
                      <BlockExtras extra={extra} />
                    )}
                  </div>
                </div>
              ),
            )}
        </div>
      ))}
    </>
  );
}

export function WeekReviews({
  weeks,
  busy,
  send,
}: {
  weeks: WeekReview[];
  busy: boolean;
  send: (change: AccessRequest) => void;
}) {
  return (
    <section aria-label="Weekly plans">
      {weeks.map((w) => {
        const approved = w.status === "approved",
          undo = w.status === "undo",
          blocked = w.stale || w.conflicts.length > 0;
        const uniqueDays = [...new Set(w.blocks.map((b) => b.day))].sort();
        const singleDay = uniqueDays.length === 1;
        const heading = singleDay
          ? dayLabel(uniqueDays[0])
          : `${shortDate(w.start)} – ${shortDate(shift(w.start, 6))}`;
        const details = (
          <>
            <WeekBlocks blocks={w.blocks} />
            {w.groceries.length > 0 && (
              <div className="proposal-groceries">
                <h4>Groceries</h4>
                <ul>
                  {w.groceries.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ul>
              </div>
            )}
          </>
        );
        return (
          <article className="proposal" key={w.id}>
            <h3>{heading}</h3>
            <small>
              {approved
                ? "Applied"
                : undo
                  ? "Proposed removal"
                  : "Proposed additions"}{" "}
              · {w.blocks.length} {w.blocks.length === 1 ? "block" : "blocks"}
            </small>
            {w.summary?.trim() && <p>{w.summary.trim()}</p>}
            {w.stale && (
              <p>
                {approved
                  ? "Changes since approval prevent undo."
                  : "Outdated. Ask for a new proposal."}
              </p>
            )}
            {w.conflicts.length > 0 && (
              <div role="alert">
                <strong>Resolve before approval</strong>
                <ul>
                  {w.conflicts.map((text, i) => (
                    <li key={i}>{text}</li>
                  ))}
                </ul>
              </div>
            )}
            {approved ? (
              <details>
                <summary>
                  {singleDay ? "View approved plan" : "View approved week"}
                </summary>
                {details}
              </details>
            ) : (
              details
            )}
            {!blocked && (
              <p>
                {approved
                  ? "Undo removes these additions. It is available until your next account change."
                  : undo
                    ? "This removes all the additions listed above."
                    : "Apply all additions together. Existing commitments stay in place."}
              </p>
            )}
            <div className={approved ? "actions single" : "actions"}>
              <button
                className="primary"
                disabled={busy || blocked}
                onClick={() =>
                  send({
                    action: approved
                      ? "undoWeek"
                      : undo
                        ? "approveUndo"
                        : "approveWeek",
                    id: w.id,
                  })
                }
              >
                {approved
                  ? singleDay
                    ? "Undo plan"
                    : "Undo week"
                  : undo
                    ? "Approve removal"
                    : singleDay
                      ? "Approve plan"
                      : "Approve week"}
              </button>
              {!approved && (
                <button
                  disabled={busy}
                  onClick={() => send({ action: "rejectWeek", id: w.id })}
                >
                  Reject
                </button>
              )}
            </div>
          </article>
        );
      })}
    </section>
  );
}
