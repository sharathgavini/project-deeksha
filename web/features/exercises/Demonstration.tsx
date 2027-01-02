import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  categories,
  type Category,
  type Demo,
  type Move,
} from "../../../src/contracts/exercises.ts";
import type { Media } from "../../../src/contracts/media.ts";
import type { Track } from "../../shared/records.ts";
import { Field } from "../../ui/Controls.tsx";
import {
  StepIcon,
  preview,
  small,
  thumb,
  type Fit,
  type Playing,
} from "./StepIcon.tsx";
import { movements, search, suggest } from "./moves.ts";
import { WristIcon } from "./WristIcon.tsx";
import { wristOf } from "./wrist.ts";
import { youtube } from "./youtube.ts";
import "./demonstration.css";

const quiet = matchMedia("(prefers-reduced-motion: reduce)");
export const useReducedMotion = () =>
  useSyncExternalStore(
    (changed) => {
      quiet.addEventListener("change", changed);
      return () => quiet.removeEventListener("change", changed);
    },
    () => quiet.matches,
  );

// An upload, fetched only while it is on screen. Paused or with reduced motion
// it is the first frame, since a browser cannot pause a GIF.
function Upload({
  file,
  fit,
  state,
  visible,
}: {
  file: Media;
  fit: Fit;
  state: Playing;
  visible: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [failed, fail] = useState(false);
  const still = useReducedMotion() || state !== "playing";
  const src = "/media/" + file.id;
  const video = file.type.startsWith("video/");
  useEffect(() => {
    if (!visible || !still || video) return;
    const image = new Image();
    image.onload = () => {
      const to = canvas.current;
      if (!to) return;
      to.width = image.naturalWidth;
      to.height = image.naturalHeight;
      to.getContext("2d")!.drawImage(image, 0, 0);
    };
    image.onerror = () => fail(true);
    image.src = src;
  }, [visible, still, video, src]);
  return (
    <span
      className="upload"
      data-still={still}
      style={{ width: fit[0], height: fit[1] }}
    >
      {failed ? (
        fit === preview && <small>This browser cannot show the file.</small>
      ) : !visible ? null : video ? (
        <video
          key={String(still)}
          src={src}
          muted
          loop
          playsInline
          autoPlay={!still}
          preload={still ? "metadata" : "auto"}
          aria-hidden="true"
          onError={() => fail(true)}
        />
      ) : still ? (
        <canvas ref={canvas} aria-hidden="true" />
      ) : (
        <img src={src} alt="" onError={() => fail(true)} />
      )}
    </span>
  );
}

// A chosen demonstration, which moves only while it is on screen.
export function DemoIcon({
  demo,
  title,
  media,
  fit = thumb,
  state = "playing",
}: {
  demo: Demo;
  // Of the exercise, which can tell more than the movement does.
  title?: string;
  media: Media[];
  fit?: Fit;
  state?: Playing;
}) {
  const place = useRef<HTMLSpanElement>(null);
  const [visible, show] = useState(false);
  useEffect(() => {
    const watch = new IntersectionObserver((entries) =>
      show(entries.at(-1)!.isIntersecting),
    );
    watch.observe(place.current!);
    return () => watch.disconnect();
  }, []);
  const file = media.find((m) => "file:" + m.id === demo);
  const wrist = wristOf(demo, title);
  const playing = state === "playing" && !visible ? "paused" : state;
  return (
    <span ref={place} className="demoIcon" data-demo={demo}>
      {wrist ? (
        <WristIcon wrist={wrist} fit={fit} state={playing} />
      ) : demo.startsWith("move:") ? (
        <StepIcon move={demo.slice(5) as Move} fit={fit} state={playing} />
      ) : (
        file && (
          <Upload
            key={file.id}
            file={file}
            fit={fit}
            state={state}
            visible={visible}
          />
        )
      )}
    </span>
  );
}

// The loop beside an exercise title, which plays here. Looking the exercise up
// is a control of its own.
export function DemoLink({
  title,
  demo,
  media,
  paused,
  search = false,
}: {
  title: string;
  demo?: Demo;
  media: Media[];
  paused: boolean;
  // Offers the search also where there is nothing to show.
  search?: boolean;
}) {
  if (!demo && !search) return null;
  return (
    <div className="demoLink">
      <a
        href={youtube(title)}
        target="_blank"
        rel="noreferrer"
        aria-label={"Search YouTube: " + title}
        title={"Search YouTube: " + title}
      >
        {demo ? (
          <span>
            <DemoIcon
              demo={demo}
              title={title}
              media={media}
              state={paused ? "paused" : "playing"}
            />
          </span>
        ) : (
          <span className="demoPlay" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
              <path d="M8 5v14l11-7z" />
            </svg>
          </span>
        )}
      </a>
    </div>
  );
}
// Holds back a save while a file is on its way.
export function usePendingUpload(upload: Track["upload"]) {
  const pending = useRef(0);
  return {
    upload: async (file: File) => {
      pending.current++;
      try {
        return await upload(file);
      } finally {
        pending.current--;
      }
    },
    check() {
      if (pending.current) throw Error("Wait for the upload to finish.");
    },
  };
}

export type Answer = { category?: Category | ""; demo?: Demo };
// What would be used if the person confirms: their pick, the saved choice, or a
// match for the name when nobody has answered yet.
export function candidate(title: string, saved: Answer, picked?: Demo) {
  if (picked !== undefined) return picked;
  if (saved.demo !== undefined) return saved.demo;
  const [match] = suggest(title);
  return match ? (`move:${match}` as Demo) : "";
}

export function CategoryPick({
  value,
  change,
}: {
  value?: Category | "";
  change: (value: Category | "") => void;
}) {
  return (
    <Field label="Category">
      <select
        required
        value={value === "" ? "none" : (value ?? "")}
        onChange={(e) =>
          change(e.target.value === "none" ? "" : (e.target.value as Category))
        }
      >
        <option value="" disabled>
          Choose
        </option>
        {categories.map((c) => (
          <option key={c} value={c}>
            {c} exercise
          </option>
        ))}
        <option value="none">Not an exercise</option>
      </select>
    </Field>
  );
}

export function DemoPick({
  title,
  saved,
  picked,
  pick,
  confirm = false,
  media,
  upload,
}: Pick<Track, "media" | "upload"> & {
  title: string;
  saved: Answer;
  picked?: Demo;
  pick: (demo: Demo) => void;
  // Shows its own button to accept a suggestion, where Save does not say so.
  confirm?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [paused, pause] = useState(false);
  const [run, setRun] = useState(0);
  const [query, setQuery] = useState("");
  const [problem, setProblem] = useState("");
  const [sending, setSending] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const reduced = useReducedMotion();
  const demo = candidate(title, saved, picked);
  const nameOf = (d: Demo) =>
    d.startsWith("move:")
      ? movements[d.slice(5) as Move].label
      : (media.find((m) => "file:" + m.id === d)?.name ?? "Upload");
  const suggested = picked === undefined && saved.demo === undefined;
  const matches = suggest(title);
  const found = search(query).sort(
    (a, b) => Number(matches.includes(b)) - Number(matches.includes(a)),
  );
  const words = query.trim().toLowerCase();
  const options: [Demo, string][] = [
    ...media
      .filter((m) => m.name.toLowerCase().includes(words))
      .map((m): [Demo, string] => [`file:${m.id}`, "Your upload"]),
    ...found.map((m): [Demo, string] => [
      `move:${m}`,
      matches.includes(m) ? "Suggested match" : movements[m].group,
    ]),
  ];
  // An answer can be late. It counts only if nothing was chosen meanwhile and
  // this is still on screen, and it goes to the form as it is by then.
  const turn = useRef(0);
  const latest = useRef(choose);
  useEffect(() => {
    latest.current = choose;
  });
  useEffect(() => () => void turn.current++, []);
  function choose(next: Demo) {
    turn.current++;
    pick(next);
    pause(false);
    setProblem("");
  }
  async function send(file?: File) {
    if (!file) return;
    setProblem("");
    setSending(true);
    const asked = turn.current;
    try {
      const { id } = await upload(file);
      if (turn.current === asked) latest.current(`file:${id}`);
    } catch (e: any) {
      setProblem(e.message);
    } finally {
      setSending(false);
    }
  }
  return (
    <div className="demo" role="group" aria-label="Demonstration">
      <div className="demoHead">
        <span>Demonstration</span>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? "Done" : demo ? "Change" : "Choose"}
        </button>
      </div>
      <div className="demoNow">
        <div aria-live="polite">
          <b>{demo ? nameOf(demo) : "None"}</b>
          <small>
            {demo
              ? suggested
                ? "Suggested match"
                : demo.startsWith("file:")
                  ? "Your upload"
                  : "Selected"
              : suggested && title.trim()
                ? "No match for this name"
                : "Shows the written cue only"}
          </small>
          <div className="actions">
            {demo && suggested && confirm && (
              <button
                type="button"
                aria-label={"Use animation: " + nameOf(demo)}
                onClick={() => choose(demo)}
              >
                Use animation
              </button>
            )}
            {demo && !reduced && (
              <button
                type="button"
                onClick={() => {
                  pause(!paused);
                  // Replay starts the repetition again.
                  if (paused) setRun(run + 1);
                }}
              >
                {paused ? "Replay" : "Pause"}
              </button>
            )}
          </div>
        </div>
        {demo && (
          <span className="demoStage">
            <DemoIcon
              key={demo + run}
              demo={demo}
              title={title}
              media={media}
              fit={preview}
              state={paused ? "paused" : "playing"}
            />
          </span>
        )}
      </div>
      {demo && suggested && <small>Check the movement before saving.</small>}
      {open && (
        <div className="demoChange">
          <Field label="Search demonstrations">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              // Enter would save the form around it.
              onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
            />
          </Field>
          <ul>
            {options.map(([d, note]) => (
              <li key={d}>
                <button
                  type="button"
                  aria-pressed={d === demo && !suggested}
                  onClick={() => choose(d)}
                >
                  <span className="demoThumb">
                    <DemoIcon
                      demo={d}
                      media={media}
                      fit={small}
                      state="still"
                    />
                  </span>
                  <span>
                    {nameOf(d)}
                    <small>{note}</small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {!options.length && <p>Nothing found. Upload your own instead.</p>}
        </div>
      )}
      <div className="actions">
        <button
          type="button"
          disabled={sending}
          onClick={() => input.current?.click()}
        >
          {sending ? "Uploading…" : "Upload your own"}
        </button>
        {open && demo && (
          <button type="button" onClick={() => choose("")}>
            Clear selection
          </button>
        )}
      </div>
      <input
        ref={input}
        type="file"
        hidden
        aria-label="Demonstration file"
        accept="image/gif,image/webp,video/mp4,video/webm"
        onChange={(e) => {
          send(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {open && (
        <small>
          GIF, animated WebP, MP4 or WebM, up to 5 MB and 15 seconds. Use your
          own or licensed files. Only you can see them.
        </small>
      )}
      {problem && <p role="alert">{problem}</p>}
    </div>
  );
}
