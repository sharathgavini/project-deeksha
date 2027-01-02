// Times of a day and the length between them.
export function endTime(time: string, minutes: number) {
  const [h, m] = time.split(":").map(Number);
  const end = h * 60 + m + minutes;
  return (
    String(Math.floor(end / 60) % 24).padStart(2, "0") +
    ":" +
    String(end % 60).padStart(2, "0")
  );
}

const clock = (time: string) =>
  Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
// An end before the start is on the next day, and the same time a day later.
export const minutesBetween = (from: string, to: string) =>
  ((clock(to) - clock(from) + 1439) % 1440) + 1;
export function lengthText(time: string, minutes: number) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return (
    [hours && hours + " h", rest && rest + " min"].filter(Boolean).join(" ") +
    (time && clock(time) + minutes > 1440 ? ", ends the next day" : "")
  );
}
