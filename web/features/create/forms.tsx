import { maxShots, sessionTypes } from "../../../src/contracts/create.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { day } from "../../shared/dates.ts";
import { newId } from "../../shared/newId.ts";
import type { Track } from "../../shared/records.ts";
import {
  Long,
  Pick,
  RecordForm,
  Text,
  numberOrNull,
} from "../../ui/RecordForm.tsx";
import { shotsFrom } from "./plans.ts";

type Shared = {
  busy: Track["busy"];
  error: Track["error"];
  save: Track["save"];
  content: Rec<"content">;
  back: () => void;
};
const filled = { required: true, pattern: ".*\\S.*" };

export function ContentForm({ content, save, back, ...shown }: Shared) {
  const { body: b } = content;
  return (
    <RecordForm
      title="Edit content"
      {...shown}
      cancel={back}
      submit={(v) => {
        const shots = shotsFrom(v("shots"), b.shots);
        if (shots.length > maxShots)
          throw Error(`A shot list holds up to ${maxShots} shots.`);
        if (shots.some((s) => s.text.length > 200))
          throw Error("A shot can have up to 200 characters.");
        const body = {
          ...b,
          ...{ title: v("title"), concept: v("concept"), shots },
          ...{ channel: v("channel"), format: v("format") },
          ...{ references: v("references"), script: v("script") },
          ...{ location: v("location"), gear: v("gear") },
          caption: v("caption"),
        };
        save([{ ...content, body }], back);
      }}
    >
      <Text label="Title" name="title" value={b.title} {...filled} />
      <Text label="Channel" name="channel" value={b.channel} />
      <Long label="Concept or hook" name="concept" value={b.concept} />
      <Text
        label="Format"
        name="format"
        value={b.format}
        placeholder="Reel, long video"
      />
      <Text label="Location" name="location" value={b.location} />
      <Long label="Script" name="script" value={b.script} />
      <Long
        label="Shot list, one on each line"
        name="shots"
        value={b.shots.map((s) => s.text).join("\n")}
      />
      <Long label="Gear" name="gear" value={b.gear} />
      <Long label="Caption" name="caption" value={b.caption} />
      <Long label="References" name="references" value={b.references} />
    </RecordForm>
  );
}

const when = (value: { day: string; time: string } | undefined) => (
  <Text label="Time (optional)" name="time" type="time" value={value?.time} />
);

export function SessionForm({
  content,
  session,
  save,
  back,
  ...shown
}: Shared & { session?: Rec<"session"> }) {
  const b = session?.body;
  return (
    <RecordForm
      title={session ? "Edit session" : "Plan a session"}
      {...shown}
      cancel={back}
      submit={(v) =>
        save(
          [
            {
              kind: "session",
              id: session?.id ?? newId("session"),
              parent: content.id,
              archived: false,
              body: {
                type: v("type") as (typeof sessionTypes)[number],
                ...{ day: v("day"), time: v("time"), note: v("note") },
                minutes: numberOrNull(v("minutes")),
                done: b?.done ?? false,
              },
            },
          ],
          back,
        )
      }
    >
      <Pick label="Work" name="type" value={b?.type} options={sessionTypes} />
      <Text
        label="Day"
        name="day"
        type="date"
        value={b?.day ?? day()}
        required
      />
      {when(b)}
      <Text
        label="Minutes (optional)"
        name="minutes"
        type="number"
        min="1"
        max="1440"
        value={b?.minutes}
      />
      <Long label="Note" name="note" value={b?.note} />
    </RecordForm>
  );
}

export function PostForm({
  content,
  post,
  publish = false,
  platforms,
  save,
  back,
  ...shown
}: Shared & {
  post?: Rec<"post">;
  // Starts with today as the day it was published.
  publish?: boolean;
  platforms: string[];
}) {
  const b = post?.body;
  return (
    <RecordForm
      title={publish ? "Mark published" : post ? "Edit post" : "Plan a post"}
      {...shown}
      cancel={back}
      submit={(v) =>
        save(
          [
            {
              kind: "post",
              id: post?.id ?? newId("post"),
              parent: content.id,
              archived: false,
              body: {
                platform: publish ? b!.platform : v("platform"),
                day: publish ? b!.day : v("day"),
                time: publish ? b!.time : v("time"),
                published: v("published"),
                ...(publish || b?.published || b?.lessons !== undefined
                  ? {
                      views: numberOrNull(v("views")),
                      likes: numberOrNull(v("likes")),
                      comments: numberOrNull(v("comments")),
                      lessons: v("lessons"),
                    }
                  : {}),
                link: v("link"),
                note: publish ? b!.note : v("note"),
              },
            },
          ],
          back,
        )
      }
    >
      {!publish && (
        <>
          <Text
            label="Platform"
            name="platform"
            value={b?.platform}
            list="platforms"
            {...filled}
          />
          <datalist id="platforms">
            {platforms.map((p) => (
              <option key={p} value={p} />
            ))}
          </datalist>
          <Text
            label="Planned day (optional)"
            name="day"
            type="date"
            value={b?.day}
          />
          {when(b)}
        </>
      )}
      {post && (
        <Text
          label={publish ? "Published on" : "Published on (blank if not)"}
          name="published"
          type="date"
          max={day()}
          required={publish}
          value={b?.published || (publish ? day() : "")}
        />
      )}
      <Text
        label="Post link"
        name="link"
        type="url"
        pattern="https?://.+"
        maxLength={2000}
        value={b?.link}
      />
      {(publish || b?.published || b?.lessons !== undefined) && (
        <fieldset>
          <legend>Post review</legend>
          {(["views", "likes", "comments"] as const).map((k) => (
            <Text
              key={k}
              label={k[0].toUpperCase() + k.slice(1)}
              name={k}
              type="number"
              min="0"
              max="10000000000"
              value={b?.[k]}
            />
          ))}
          <Long label="Lessons" name="lessons" value={b?.lessons} />
        </fieldset>
      )}
      {!publish && <Long label="Note" name="note" value={b?.note} />}
    </RecordForm>
  );
}
