import type { Bodies, Rec } from "../../src/contracts/records.ts";
import { day } from "../shared/dates.ts";
import type { Track } from "../shared/records.ts";
import { Text } from "./RecordForm.tsx";
import { newId } from "../shared/newId.ts";

export type FormProps<K extends Rec["kind"]> = Track & {
  record?: Rec<K>;
  // The agenda block it belongs to.
  entry?: { id: string; date: string };
  done: () => void;
  cancel: () => void;
};
export const make = <K extends Rec["kind"]>(
  kind: K,
  body: Bodies[K],
  record?: Rec<K>,
  parent: string | null = null,
) =>
  ({
    kind,
    id: record?.id ?? newId(kind),
    parent: record?.parent ?? parent,
    archived: record?.archived ?? false,
    body,
  }) as Rec;
// Logs are for days that have come.
export const logDay = (date?: string) => (date && date < day() ? date : day());
export const LogDate = ({
  value,
  label = "Date",
  onChange,
}: {
  value: string;
  label?: string;
  onChange?: React.ComponentProps<"input">["onChange"];
}) => (
  <Text
    label={label}
    name="day"
    type="date"
    max={day()}
    value={value}
    onChange={onChange}
    required
  />
);
