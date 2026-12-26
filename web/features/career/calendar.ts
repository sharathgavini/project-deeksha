import type { Rec } from "../../../src/contracts/records.ts";
import { starts } from "./applications.ts";

export function calendar(round: Rec<"round">, company: string) {
  const b = round.body;
  const stamp = (at: number) =>
    new Date(at).toISOString().replace(/[-:]|\.\d+/g, "");
  const escape = (s: string) =>
    s.replace(/[\\;,]/g, "\\$&").replace(/\r\n?|\n/g, "\\n");
  const start = starts(round);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Deeksha//Career//EN",
    "BEGIN:VEVENT",
    "UID:" + round.id + "@deeksha",
    "DTSTAMP:" + stamp(Date.now()),
    "DTSTART:" + stamp(start),
    "DTEND:" + stamp(start + b.minutes * 60000),
    "SUMMARY:" + escape(b.title + " · " + company),
    "LOCATION:" + escape(b.link),
    "DESCRIPTION:" +
      escape(
        [b.interviewer && "With " + b.interviewer, b.prep]
          .filter(Boolean)
          .join("\n"),
      ),
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}
// Calendar files limit each line to 75 bytes, without splitting a character.
function fold(line: string) {
  let out = "",
    size = 0;
  for (const char of line) {
    const bytes = new TextEncoder().encode(char).length;
    if (size + bytes > 75) {
      out += "\r\n ";
      size = 1;
    }
    out += char;
    size += bytes;
  }
  return out;
}
