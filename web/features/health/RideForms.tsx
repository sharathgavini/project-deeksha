import type { Bodies } from "../../../src/contracts/records.ts";
import { day } from "../../shared/dates.ts";
import {
  Long,
  RecordForm,
  Text,
  numberOrNull,
  type Values,
} from "../../ui/RecordForm.tsx";
import {
  LogDate,
  logDay,
  make,
  type FormProps,
} from "../../ui/recordForms.tsx";

function RideFields({
  body,
}: {
  body?: Bodies["ride"] | Bodies["rideTarget"];
}) {
  return (
    <>
      <Text
        label="Distance (km)"
        name="km"
        type="number"
        inputMode="decimal"
        min="0"
        max="2000"
        step="any"
        value={body?.km}
      />
      <Text
        label="Duration (minutes)"
        name="minutes"
        type="number"
        min="1"
        max="1440"
        value={body?.minutes}
      />
      <Text
        label="Average power (W)"
        name="power"
        type="number"
        min="0"
        max="2500"
        value={body?.power}
      />
    </>
  );
}
function rideValues(v: Values) {
  const values = {
    km: numberOrNull(v("km")),
    minutes: numberOrNull(v("minutes")),
    power: numberOrNull(v("power")),
    note: v("note"),
  };
  if (values.km === null && values.minutes === null && values.power === null)
    throw Error(
      "Enter a distance, a duration or a power. Leave the rest blank.",
    );
  return values;
}

export function RideForm({
  record,
  entry,
  done,
  cancel,
  busy,
  error,
  save,
}: FormProps<"ride">) {
  const b = record?.body;
  return (
    <RecordForm
      title={record ? "Edit ride" : "Log ride"}
      busy={busy}
      error={error}
      cancel={cancel}
      submit={(v) =>
        save(
          [
            make(
              "ride",
              {
                ...rideValues(v),
                day: v("day"),
                time: v("time"),
                entry: b?.entry ?? entry?.id ?? "",
              },
              record,
            ),
          ],
          done,
        )
      }
    >
      <LogDate value={b?.day ?? logDay(entry?.date)} />
      <Text label="Start time" name="time" type="time" value={b?.time} />
      <RideFields body={b} />
      <Long label="Note" name="note" value={b?.note} />
    </RecordForm>
  );
}

export function TargetForm({
  record,
  entry,
  done,
  cancel,
  busy,
  error,
  save,
}: FormProps<"rideTarget"> & { entry: { id: string; date: string } }) {
  return (
    <RecordForm
      title="Ride target"
      busy={busy}
      error={error}
      cancel={cancel}
      submit={(v) =>
        save(
          [
            make(
              "rideTarget",
              { ...rideValues(v), entry: entry.id, day: entry.date || day() },
              record,
            ),
          ],
          done,
        )
      }
    >
      <RideFields body={record?.body} />
      <Long label="Note" name="note" value={record?.body.note} />
    </RecordForm>
  );
}

export function FtpForm({
  record,
  done,
  cancel,
  busy,
  error,
  save,
}: FormProps<"ftp">) {
  const b = record?.body;
  return (
    <RecordForm
      title={record ? "Edit FTP" : "Log FTP"}
      busy={busy}
      error={error}
      cancel={cancel}
      submit={(v) =>
        save(
          [
            make(
              "ftp",
              { day: v("day"), watts: Number(v("watts")), note: v("note") },
              record,
            ),
          ],
          done,
        )
      }
    >
      <LogDate label="Valid from" value={b?.day ?? day()} />
      <Text
        label="FTP (W)"
        name="watts"
        type="number"
        min="1"
        max="2500"
        value={b?.watts}
        required
      />
      <Long label="Note" name="note" value={b?.note} />
    </RecordForm>
  );
}
