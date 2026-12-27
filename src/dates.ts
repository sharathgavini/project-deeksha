// Every date is a day in India, written YYYY-MM-DD. The app has the same rules
// in web/shared/dates.ts, which the server cannot use.
const msPerDay = 86400000;
const indiaOffset = 19800000;

export const today = () =>
  new Date(Date.now() + indiaOffset).toISOString().slice(0, 10);
export const shift = (date: string, days: number) =>
  new Date(Date.parse(date) + days * msPerDay).toISOString().slice(0, 10);
export const monday = (date: string) =>
  shift(date, -((new Date(date).getUTCDay() + 6) % 7));
export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / msPerDay);
