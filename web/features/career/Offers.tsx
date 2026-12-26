import type { Offer } from "../../../src/contracts/career.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { shortDate } from "../../shared/dates.ts";
import { active, children } from "../../shared/records.ts";
import { money, offerFields } from "./offerFields.ts";

// Tells apart several applications to one company.
export function sourceOf(
  records: Rec[],
  posting: Rec<"posting">,
  a: Rec<"application">,
) {
  const all = children(records, "application", posting.id);
  const first = children(records, "stage", a.id)
    .filter(active)
    .map((s) => s.body.day)
    .sort()[0];
  return [
    posting.body.externalId && "Job " + posting.body.externalId,
    all.length > 1 &&
      `Application ${all.findIndex((x) => x.id === a.id) + 1} of ${all.length}`,
    a.body.channel,
    first && "started " + shortDate(first),
    a.body.cv && "CV " + a.body.cv,
  ]
    .filter(Boolean)
    .join(" · ");
}
type Offered = { posting: Rec<"posting">; source: string; offer: Offer };
export function Offers({ offers }: { offers: Offered[] }) {
  const total = ({ offer }: Offered) => {
    const known = offerFields
      .map(([key]) => offer[key])
      .filter((v) => v !== null);
    if (!known.length) return "Not given";
    return (
      money(
        offer,
        known.reduce((sum, v) => sum + v, 0),
      ) + (known.length < offerFields.length ? " + unknown" : "")
    );
  };
  return (
    <div className="offers">
      {offers.map((o, i) => (
        <section
          key={i}
          aria-label={[
            o.posting.body.company,
            o.posting.body.role,
            o.source,
          ].join(", ")}
        >
          <h3>{o.posting.body.company}</h3>
          <p>
            {o.posting.body.role}
            <br />
            {o.source}
          </p>
          <dl>
            {offerFields.map(([key, label]) => (
              <div key={key}>
                <dt>{label}</dt>
                <dd>{money(o.offer, o.offer[key])}</dd>
              </div>
            ))}
            <div>
              <dt>First-year total</dt>
              <dd>{total(o)}</dd>
            </div>
            <div>
              <dt>Benefits</dt>
              <dd>{o.offer.benefits || "Not given"}</dd>
            </div>
          </dl>
        </section>
      ))}
    </div>
  );
}
