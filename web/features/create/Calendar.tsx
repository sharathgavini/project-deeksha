import { day, shortDate } from "../../shared/dates.ts";
import { Calendar, useCalendar } from "../../ui/Calendar.tsx";
import { stateText } from "./ContentDetails.tsx";
import { isOpen, isOverdue, whatOf, type Plan } from "./plans.ts";

export function PlanRow({
  row: { content, plan },
  date = false,
  open,
}: {
  row: Plan;
  date?: boolean;
  open: (row: Plan) => void;
}) {
  const late = isOverdue(plan, day());
  return (
    <button
      className={"planRow" + (isOpen(plan) ? "" : " closed")}
      aria-haspopup="dialog"
      onClick={() => open({ content, plan })}
    >
      <time dateTime={plan.body.day}>
        {date ? shortDate(plan.body.day) : plan.body.time || "Anytime"}
      </time>
      <span>
        {content.body.title}
        <small>
          {whatOf(plan)} ·{" "}
          <span className={late ? "overdue" : undefined}>
            {stateText(plan)}
          </span>
        </small>
      </span>
    </button>
  );
}

export function ContentCalendar({
  plans,
  open,
}: {
  plans: Plan[];
  open: (row: Plan) => void;
}) {
  return (
    <Calendar
      label="Content calendar"
      calendar={useCalendar()}
      on={(date) =>
        plans
          .filter((p) => p.plan.body.day === date)
          .map((row) => {
            const key = row.plan.kind + row.plan.id;
            return {
              key,
              title: row.content.body.title,
              look: isOverdue(row.plan, day())
                ? "late"
                : isOpen(row.plan)
                  ? ""
                  : "closed",
              row: <PlanRow key={key} row={row} open={open} />,
            };
          })
      }
    />
  );
}
