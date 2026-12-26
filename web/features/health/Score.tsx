import { Field } from "../../ui/Controls.tsx";
import "./training.css";

export const Score = ({
  label,
  name,
  value,
}: {
  label: string;
  name: string;
  value?: number | null;
}) => (
  <Field label={label + " (0 to 10)"}>
    <select name={name} defaultValue={value ?? ""}>
      <option value="">Not rated</option>
      {Array.from({ length: 11 }, (_, n) => (
        <option key={n} value={n}>
          {n === 0 ? "0 · none" : n}
        </option>
      ))}
    </select>
  </Field>
);
