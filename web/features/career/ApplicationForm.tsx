import { channels, stages } from "../../../src/contracts/career.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { day } from "../../shared/dates.ts";
import type { Track } from "../../shared/records.ts";
import {
  Long,
  Pick,
  RecordForm,
  Text,
  numberOrNull,
} from "../../ui/RecordForm.tsx";
import { offerFields } from "./offerFields.ts";
import { newId } from "../../shared/newId.ts";

export function ApplicationForm({
  posting,
  edit,
  busy,
  error,
  save,
  done,
  cancel,
}: Track & {
  posting: string;
  edit?: Rec<"application">;
  done: (id: string) => void;
  cancel: () => void;
}) {
  const b = edit?.body;
  return (
    <RecordForm
      title={edit ? "Edit application" : "New application"}
      busy={busy}
      error={error}
      cancel={cancel}
      submit={(v) => {
        const id = edit?.id ?? newId("application");
        const amounts = offerFields.map(([key]) => numberOrNull(v(key)));
        const [base, bonus, equity, joining] = amounts;
        const benefits = v("benefits");
        const changes: Rec[] = [
          {
            kind: "application",
            id,
            parent: posting,
            archived: edit?.archived ?? false,
            body: {
              channel: v("channel") as (typeof channels)[number],
              cv: v("cv"),
              referral: v("referral"),
              contact: v("contact"),
              step: v("step"),
              followUp: v("followUp"),
              offer:
                benefits || amounts.some((n) => n !== null)
                  ? {
                      currency: v("currency").toUpperCase(),
                      base,
                      bonus,
                      equity,
                      joining,
                      benefits,
                    }
                  : null,
            },
          },
        ];
        if (!edit)
          changes.push({
            kind: "stage",
            id: newId("stage"),
            parent: id,
            archived: false,
            body: {
              stage: v("stage") as (typeof stages)[number],
              day: v("day"),
              note: "",
            },
          });
        save(changes, () => done(id));
      }}
    >
      <Pick
        label="Channel"
        name="channel"
        value={b?.channel}
        options={channels}
      />
      <Text label="CV version" name="cv" value={b?.cv} />
      {!edit && (
        <>
          <Pick label="Stage" name="stage" value="Applied" options={stages} />
          <Text
            label="Stage date"
            name="day"
            type="date"
            max="9999-12-25"
            value={day()}
            required
          />
        </>
      )}
      <Text label="Referred by" name="referral" value={b?.referral} />
      <Text label="Contact" name="contact" value={b?.contact} />
      <Text label="Next step" name="step" value={b?.step} />
      <Text
        label="Follow up on"
        name="followUp"
        type="date"
        max="9999-12-25"
        value={b?.followUp}
      />
      <details open={!!b?.offer}>
        <summary>Offer</summary>
        <div className="fields">
          <Text
            label="Currency"
            name="currency"
            value={b?.offer?.currency ?? "INR"}
            required
            pattern="[A-Za-z]{3}"
            maxLength={3}
          />
          {offerFields.map(([key, label]) => (
            <Text
              key={key}
              label={label}
              name={key}
              type="number"
              min="0"
              max="1000000000000"
              step="any"
              value={b?.offer?.[key]}
            />
          ))}
          <Long label="Benefits" name="benefits" value={b?.offer?.benefits} />
        </div>
      </details>
    </RecordForm>
  );
}
