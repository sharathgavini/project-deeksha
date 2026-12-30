import { canonicalUrl } from "../../../src/contracts/career.ts";
import type { Bodies, Rec } from "../../../src/contracts/records.ts";
import type { Track } from "../../shared/records.ts";
import { Long, RecordForm, Text, type Values } from "../../ui/RecordForm.tsx";
import { link, required } from "./careerForms.ts";
import { newId } from "../../shared/newId.ts";

function postingBody(v: Values): Bodies["posting"] {
  const url = v("url");
  return {
    role: v("role"),
    company: v("company"),
    city: v("city"),
    work: v("work"),
    pay: v("pay"),
    source: v("source"),
    provider: v("provider").toLowerCase(),
    externalId: v("externalId"),
    url,
    canonical: canonicalUrl(url),
    description: v("description"),
    gaps: v("gaps"),
    notes: v("notes"),
  };
}
export function PostingForm({
  posting,
  capture,
  busy,
  error,
  save,
  done,
  cancel,
}: Track & {
  posting?: Rec<"posting">;
  capture?: { title: string; note: string };
  done: (id: string) => void;
  cancel: () => void;
}) {
  const b = posting?.body;
  return (
    <RecordForm
      title={posting ? "Edit job" : "Add job"}
      heading={!!posting}
      busy={busy}
      error={error}
      cancel={cancel}
      submit={(v) => {
        const id = posting?.id ?? newId("posting");
        save(
          [
            {
              kind: "posting",
              id,
              parent: null,
              archived: posting?.archived ?? false,
              body: postingBody(v),
            },
          ],
          () => done(id),
        );
      }}
    >
      <Text
        label="Role"
        name="role"
        value={b?.role ?? capture?.title}
        {...required}
      />
      <Text label="Company" name="company" value={b?.company} {...required} />
      <Text label="City" name="city" value={b?.city} />
      <Text label="Work arrangement" name="work" value={b?.work} />
      <Text label="Compensation" name="pay" value={b?.pay} />
      <Text label="Source" name="source" value={b?.source} />
      <Text label="Job link" name="url" value={b?.url} {...link} />
      <Text label="Job site" name="provider" value={b?.provider} />
      <Text
        label="Job ID on that site"
        name="externalId"
        value={b?.externalId}
      />
      <Long label="Job description" name="description" value={b?.description} />
      <Long label="Skill gaps" name="gaps" value={b?.gaps} />
      <Long
        label="Match notes"
        name="notes"
        value={b?.notes ?? capture?.note}
      />
    </RecordForm>
  );
}
