// Hands the browser a file to save. Nothing is sent anywhere.
export function downloadJson(name: string, json: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([json], { type: "application/json" }),
  );
  link.download = name;
  link.click();
  URL.revokeObjectURL(link.href);
}
