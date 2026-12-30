import { useEffect, useState } from "react";
import type {
  GarminHistory,
  RecoveryDay,
} from "../../../src/contracts/garmin.ts";

function duration(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h} h ${m} min` : `${m} min`;
}

function summary(row: RecoveryDay): string {
  const parts: string[] = [];
  if (row.sleepMinutes !== null)
    parts.push("Sleep " + duration(row.sleepMinutes));
  if (row.hrv !== null) parts.push("HRV " + row.hrv);
  if (row.readiness !== null) {
    parts.push("Readiness " + row.readiness);
    parts.push(
      row.readiness < 50
        ? "Consider a lighter session"
        : row.readiness >= 70
          ? "Ready for normal training"
          : "Moderate recovery",
    );
  }
  return parts.join(" · ");
}

export default function RecoveryNudge({
  date,
  garmin,
}: {
  date: string;
  garmin: (end: string) => Promise<GarminHistory>;
}) {
  const [row, setRow] = useState<RecoveryDay>();
  useEffect(() => {
    let active = true;
    garmin(date)
      .then((res) => {
        if (!active) return;
        setRow(res.days.find((d) => d.day === date));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [date, garmin]);
  const text = row && summary(row);
  if (!text) return null;
  return <p className="note">{text}</p>;
}
