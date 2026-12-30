// Earlier days, long lists and one exercise, topic or career at a time. Every
// input is checked here, and the owner always comes from the session.
import type { Api } from "../contracts/api.ts";
import { day, id, oneOf } from "../contracts/checks.ts";
import { categories, type Category } from "../contracts/exercises.ts";
import {
  lanes,
  listed,
  maxDays,
  type HistoryView,
  type Lane,
  type Listed,
  type Page,
} from "../contracts/history.ts";
import { areas } from "../contracts/plan.ts";
import type { Query } from "../db/database.ts";
import { daysBetween } from "../dates.ts";
import {
  exerciseList,
  exerciseLogs,
  type ExerciseSearch,
} from "../health/exerciseHistory.ts";
import type { Answer, Input, Routes } from "../http.ts";
import {
  cursorFor,
  only,
  readCursor,
  readPage,
  storable,
  type Selection,
} from "../db/rows.ts";
import {
  libraryRows,
  daysOf,
  entryRows,
  listRows,
  searchRows,
  photoRows,
  studyPlanRows,
  topicRows,
} from "./selections.ts";

// Goes from one week with blocks to the one before it, so weeks without any
// cost nothing. A goal or a task is not copied.
const weeks = `WITH RECURSIVE found(week,n) AS (
 SELECT $2::text,0
 UNION ALL
 SELECT to_char(date_trunc('week',(SELECT max(e.day) FROM entries e WHERE e.owner=$1::int AND e.day>='0001-01-01' AND e.day<f.week AND e.removed IS NULL AND COALESCE(e.kind,'goal')<>'goal')::date::timestamp),'YYYY-MM-DD'),n+1
 FROM found f WHERE f.week IS NOT NULL AND n<12
) SELECT ARRAY(SELECT week FROM found WHERE n>0 AND week IS NOT NULL ORDER BY n) AS weeks`;

const day10 = "\\d{4}-\\d\\d-\\d\\d";
const anyRow = /^[abc]/;
// The number of a record stays below the largest that PostgreSQL has.
const listedRow = new RegExp(`^${day10}[0-8]\\d{18}$`);
const entryRow = new RegExp(`^(${day10})? (\\d\\d:\\d\\d)? [^]`);

export function historyRoutes(query: Query): Routes<"history"> {
  // One page of a request that was checked. `asked` holds all of its fields but
  // `after`.
  const page = async (
    asked: unknown[],
    after: unknown,
    place: RegExp,
    select: (k?: string) => Selection,
  ): Promise<Answer<Page>> => {
    const cursor =
      after === undefined ? undefined : readCursor(asked, after, place);
    if (after !== undefined && !cursor) return [400];
    const { last, ...rows } = await readPage(
      query,
      select(cursor?.k),
      cursor?.k,
    );
    const next = last === null ? null : cursorFor(asked, { from: "", k: last });
    return [200, { ...rows, next }];
  };
  const views: Record<
    HistoryView,
    (owner: string, b: Input) => Promise<Answer<Api["history"]["response"]>>
  > = {
    period: async (owner, b) => {
      const { lanes: chosen, from, to, after } = b;
      if (
        !only(b, "view", "lanes", "from", "to", "after") ||
        !Array.isArray(chosen) ||
        !chosen.length ||
        !chosen.every(
          (l) => typeof l === "string" && Object.hasOwn(lanes, l),
        ) ||
        new Set(chosen).size !== chosen.length ||
        !day(from) ||
        !day(to)
      )
        return [400];
      const [start, end] = [from as string, to as string];
      if (start > end || daysBetween(start, end) >= maxDays) return [400];
      return page(["period", chosen, start, end], after, anyRow, () =>
        daysOf(owner, chosen as Lane[], start, end),
      );
    },
    list: async (owner, b) => {
      const { kind, before, after } = b;
      if (
        !only(b, "view", "kind", "before", "after") ||
        !oneOf(listed)(kind) ||
        !day(before)
      )
        return [400];
      return page(["list", kind, before], after, listedRow, (k) =>
        listRows(owner, kind as Listed, before as string, k),
      );
    },
    search: async (owner, b) => {
      const { text, after } = b;
      if (
        !only(b, "view", "text", "after") ||
        !storable(text) ||
        !text.trim() ||
        text.length > 200
      )
        return [400];
      return page(["search", text], after, /^[0-8]\d{18}$/, (k) =>
        searchRows(owner, text.trim(), k),
      );
    },
    photos: async (owner, b) => {
      const { meal, text, after } = b;
      if (
        !only(b, "view", "meal", "text", "after") ||
        (meal !== undefined && !id(meal)) ||
        (text !== undefined &&
          (!storable(text) || !text.trim() || text.length > 200))
      )
        return [400];
      const search = { meal: meal as string, text: text as string };
      return page(["photos", meal, text], after, listedRow, (k) =>
        photoRows(owner, search, k),
      );
    },
    entries: async (owner, b) => {
      const { text, area, from, after } = b;
      if (b.removed !== undefined)
        return b.removed === true && only(b, "view", "removed", "after")
          ? page(["removed"], after, entryRow, (k) =>
              entryRows(owner, { removed: true }, k),
            )
          : [400];
      if (text !== undefined) {
        if (
          !only(b, "view", "text", "after") ||
          !storable(text) ||
          !text.trim() ||
          text.length > 200
        )
          return [400];
        return page(["entries", text], after, entryRow, (k) =>
          entryRows(owner, { text }, k),
        );
      }
      if (
        !only(b, "view", "area", "from", "after") ||
        !oneOf(areas)(area) ||
        !day(from)
      )
        return [400];
      const search = { area: area as string, from: from as string };
      return page(["entries", area, from], after, entryRow, (k) =>
        entryRows(owner, search, k),
      );
    },
    topic: async (owner, b) =>
      only(b, "view", "id", "after") && id(b.id)
        ? page(["topic", b.id], b.after, anyRow, () =>
            topicRows(owner, b.id as string),
          )
        : [400],
    studyPlan: async (owner, b) =>
      only(b, "view", "id", "after") && id(b.id)
        ? page(["studyPlan", b.id], b.after, anyRow, () =>
            studyPlanRows(owner, b.id as string),
          )
        : [400],
    career: async (owner, b) =>
      only(b, "view", "after")
        ? page(["career"], b.after, anyRow, () => libraryRows(owner, "career"))
        : [400],
    life: async (owner, b) =>
      only(b, "view", "after")
        ? page(["life"], b.after, anyRow, () => libraryRows(owner, "life"))
        : [400],
    create: async (owner, b) =>
      only(b, "view", "after")
        ? page(["create"], b.after, anyRow, () => libraryRows(owner, "create"))
        : [400],
    weeks: async (owner, b) => {
      if (!only(b, "view", "before") || !day(b.before)) return [400];
      const args = [owner, b.before as string];
      const [found] = await query<{ weeks: string[] }>(weeks, args);
      return [200, found];
    },
    exercises: async (owner, b) =>
      only(b, "view", "category") && oneOf(categories)(b.category)
        ? [200, await exerciseList(query, owner, b.category as Category)]
        : [400],
    exercise: async (owner, b) => {
      const { view: _, ...search } = b;
      const { item, category, until, before, log } = search;
      if (
        !only(search, "item", "category", "until", "before", "log") ||
        !id(item) ||
        (category !== undefined && !oneOf(categories)(category)) ||
        (until !== undefined && !day(until)) ||
        (before !== undefined && !day(before)) ||
        (log !== undefined && !id(log))
      )
        return [400];
      return [200, await exerciseLogs(query, owner, search as ExerciseSearch)];
    },
  };
  return {
    history: async (owner, b) =>
      typeof b.view === "string" && Object.hasOwn(views, b.view)
        ? views[b.view as HistoryView](owner, b)
        : [400],
  };
}
