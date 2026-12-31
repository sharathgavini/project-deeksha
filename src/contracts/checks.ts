// The small checks that every validator is built from. Each takes any value and
// says whether it is acceptable, so a request is never trusted by its type.

// The value is unknown until a check has passed. It is typed loosely here so that
// a check can look inside a value that `shape` has already accepted.
export type Check = (v: any) => boolean;
export const plain = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
export const text =
  (max: number): Check =>
  (v) =>
    typeof v === "string" && v.length <= max && !v.includes("\0");
export const named: Check = (v) => text(200)(v) && !!v.trim();
export const line = text(200);
export const long = text(20000);
export const oneOf =
  (list: readonly unknown[]): Check =>
  (v) =>
    list.includes(v);
export const day: Check = (v) =>
  typeof v === "string" &&
  /^\d{4}-\d\d-\d\d$/.test(v) &&
  !isNaN(Date.parse(v)) &&
  new Date(v).toISOString().slice(0, 10) === v;
export const clock: Check = (v) =>
  typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
export const web: Check = (v) =>
  text(2000)(v) &&
  URL.canParse(v) &&
  ["http:", "https:"].includes(new URL(v).protocol);
export const id: Check = (v) =>
  typeof v === "string" && /^[A-Za-z0-9-]{1,64}$/.test(v);
export const orBlank =
  (check: Check): Check =>
  (v) =>
    v === "" || check(v);
export const orNull =
  (check: Check): Check =>
  (v) =>
    v === null || check(v);
export const whole =
  (min: number, max: number): Check =>
  (v) =>
    Number.isInteger(v) && v >= min && v <= max;
export const upTo =
  (max: number): Check =>
  (v) =>
    Number.isFinite(v) && v >= 0 && v <= max;
export const above =
  (max: number): Check =>
  (v) =>
    upTo(max)(v) && v > 0;
export const minutes: Check = (v) => Number.isInteger(v) && v > 0 && v <= 1440;
export const entry: Check = (v) => text(500)(v) && !!v.trim();
// Every field of the type needs a check, so a field added to the type and
// forgotten here does not compile. Whether a check fits its field, and a field
// that comes in through a spread, is up to the tests.
export const shape =
  <T extends object>(fields: { [K in keyof T]-?: Check }): Check =>
  (v) =>
    plain(v) &&
    Object.keys(v).length === Object.keys(fields).length &&
    Object.entries<Check>(fields).every(
      ([key, check]) => Object.hasOwn(v, key) && check(v[key]),
    );
type OptionalKeys<T> = {
  [K in keyof T]-?: undefined extends T[K] ? K : never;
}[keyof T];
// Fields that records saved earlier do not have.
export const withOptional =
  <T extends object>(
    fields: { [K in Exclude<keyof T, OptionalKeys<T>>]: Check },
    optional: { [K in OptionalKeys<T>]-?: Check },
  ): Check =>
  (v) =>
    plain(v) &&
    shape<Record<string, unknown>>({
      ...fields,
      ...Object.fromEntries(
        Object.entries(optional).filter(([key]) => Object.hasOwn(v, key)),
      ),
    })(v);
export const yesNo: Check = (v) => typeof v === "boolean";
export const listOrNone =
  (check: Check): Check =>
  (v) =>
    Array.isArray(v) && v.length <= 50 && v.every(check);
export const listOf =
  (check: Check): Check =>
  (v) =>
    listOrNone(check)(v) && v.length > 0;
export const some =
  (...keys: string[]): Check =>
  (v) =>
    keys.some((key) => v[key] !== null);

// One check for each kind of record in an area.
export type Checks<Bodies> = Record<keyof Bodies, Check>;
