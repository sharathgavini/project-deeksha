export const clockNow = () =>
  new Date().toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
export const slotNow = () => {
  const hour = Number(clockNow().slice(0, 2));
  return hour < 11
    ? "Breakfast"
    : hour < 16
      ? "Lunch"
      : hour < 19
        ? "Snack"
        : "Dinner";
};
