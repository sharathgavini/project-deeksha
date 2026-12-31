import { plain } from "../../../src/contracts/checks.ts";
import type { RestorePage } from "../../../src/contracts/reporting.ts";
import { pagesOf } from "./importPages.ts";

export type ArchiveFiles = {
  account: number;
  media: (file: File, receipt: boolean) => Promise<string>;
  photo: (id: string, small: Blob, large: Blob) => Promise<void>;
};

// Read a single file or cursor batch at a time. A terminal marker distinguishes
// an empty archive from a download interrupted between two complete rows.
async function* lines(file: Blob) {
  const reader = file
    .stream()
    .pipeThrough(new TextDecoderStream("utf-8", { fatal: true }))
    .getReader();
  let pending = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      pending += value;
      const parts = pending.split("\n");
      pending = parts.pop()!;
      if (pending.length > 16000000)
        throw Error("Archive line exceeds the limit.");
      for (const part of parts) yield JSON.parse(part);
    }
    if (pending.trim()) yield JSON.parse(pending);
  } finally {
    await reader.cancel();
  }
}

const binary = (value: unknown) => {
  if (typeof value !== "string" || !value.length)
    throw Error("Missing attachment data.");
  const raw = atob(value);
  return new Blob([Uint8Array.from(raw, (c) => c.charCodeAt(0))]);
};

export async function* archivePages(
  file: Blob,
  files: ArchiveFiles,
  apply: boolean,
  stats: { files: number; shared: number },
) {
  const media = new Map<string, string>();
  const photos = new Set<string>();
  const mapped = (id: string) => {
    const replacement = media.get(id);
    if (!replacement) throw Error("Attachment missing from archive.");
    return replacement;
  };
  let header = false,
    complete = false;
  for await (const line of lines(file)) {
    if (!plain(line) || complete) throw Error("Invalid archive.");
    if (!header) {
      if (line.version !== 2 || line.format !== "deeksha")
        throw Error("Unsupported archive version.");
      header = true;
    } else if (line.complete === true) complete = true;
    else if (typeof line.media === "string" && typeof line.name === "string") {
      const bytes = binary(line.bytes);
      if (media.has(line.media) || bytes.size > 5 * 1024 * 1024)
        throw Error("Invalid media.");
      const id = apply
        ? await files.media(
            new File([bytes], line.name),
            line.type === "application/octet-stream",
          )
        : line.media;
      media.set(line.media, id);
      stats.files++;
    } else if (typeof line.photo === "string") {
      const small = binary(line.small),
        large = binary(line.bytes);
      if (photos.has(line.photo) || small.size > 65536 || large.size > 1048576)
        throw Error("Invalid photo.");
      if (apply) await files.photo(line.photo, small, large);
      photos.add(line.photo);
      stats.files++;
    } else if (Array.isArray(line.recovery)) {
      yield {
        items: [],
        modes: {},
        templates: {},
        records: [],
        recovery: line.recovery,
      } satisfies RestorePage;
    } else if (Array.isArray(line.shared)) stats.shared += line.shared.length;
    else if (!line.household) {
      if (!Array.isArray(line.items) && !Array.isArray(line.records))
        throw Error("Invalid batch.");
      if (Array.isArray(line.records))
        for (const row of line.records) {
          const b = row.body;
          if (row.kind === "asset")
            for (const f of b.files) f.id = mapped(f.id);
          if (row.kind === "food" && b.photo && !photos.has(b.photo))
            throw Error("Photo missing from archive.");
          if (row.kind === "recipe" && b.clip?.startsWith("file:"))
            b.clip = "file:" + mapped(b.clip.slice(5));
          const steps =
            row.kind === "plan" ? b.steps : row.kind === "library" ? [b] : [];
          for (const step of steps)
            if (step.demo?.startsWith("file:"))
              step.demo = "file:" + mapped(step.demo.slice(5));
        }
      if (
        !line.records &&
        Array.isArray(line.items) &&
        !line.items.length &&
        !Object.keys(line.modes ?? {}).length &&
        !Object.keys(line.templates ?? {}).length
      )
        continue;
      for (const page of pagesOf({ items: [], ...line }))
        yield { ...page, portable: true };
    }
  }
  if (!complete) throw Error("Incomplete archive. Download it again.");
}
