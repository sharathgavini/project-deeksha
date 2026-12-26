import type { Bodies, Rec } from "../../../src/contracts/records.ts";
import { active, children } from "../../shared/records.ts";

export const tidy = (n: number) => Math.round(n * 100) / 100;
export const hours = (minutes: number) =>
  [
    minutes >= 60 && Math.floor(minutes / 60) + " h",
    (minutes % 60 || minutes < 60) && (minutes % 60) + " min",
  ]
    .filter(Boolean)
    .join(" ");

type Riding = Pick<Bodies["ride"], "km" | "minutes" | "power">;
export const rideText = ({ km, minutes, power }: Riding) =>
  [
    km !== null && km + " km",
    minutes !== null && hours(minutes),
    power !== null && power + " W",
  ]
    .filter(Boolean)
    .join(" · ");
export const speed = ({ km, minutes }: Riding) =>
  km === null || !minutes ? null : Math.round((km / minutes) * 600) / 10;

export const signed = (n: number) => (n > 0 ? "+" : "−") + Math.abs(n);
// How a ride compares with its target, for the figures both have.
export function againstTarget(ride: Riding, target: Riding) {
  const parts = (["km", "minutes", "power"] as const).flatMap((key) => {
    const [is, aim] = [ride[key], target[key]];
    if (is === null || aim === null) return [];
    const unit = { km: "km", minutes: "min", power: "W" }[key];
    const by = tidy(is - aim);
    return [by ? `${signed(by)} ${unit}` : `on target for ${unit}`];
  });
  return parts.join(", ");
}

// The FTP in force on a day.
export const ftpOn = (records: Rec[], day: string) =>
  children(records, "ftp")
    .filter((r) => active(r) && r.body.day <= day)
    .reduce<Rec<"ftp"> | undefined>(
      (last, r) => (last && last.body.day > r.body.day ? last : r),
      undefined,
    )?.body.watts ?? null;
// Average power as a share of FTP, in percent.
export function intensity(
  records: Rec[],
  ride: Pick<Bodies["ride"], "power" | "day">,
) {
  const ftp = ftpOn(records, ride.day);
  return ftp === null || ride.power === null
    ? null
    : Math.round((ride.power / ftp) * 100);
}

// Target and rides for each block that has any.
export function rideProgress(records: Rec[]) {
  const text = new Map<string, string>();
  for (const t of children(records, "rideTarget").filter(active))
    text.set(t.body.entry, "Target " + rideText(t.body));
  const ridden = new Map<string, string[]>();
  for (const { body } of children(records, "ride").filter(active))
    if (body.entry)
      ridden.set(body.entry, [
        ...(ridden.get(body.entry) ?? []),
        rideText(body),
      ]);
  for (const [entry, rides] of ridden)
    text.set(entry, "Rode " + rides.join(", then "));
  return text;
}
