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
// The whole account, which the server writes straight to a file and names. A
// page never holds all of it.
export function downloadExport() {
  const link = document.createElement("a");
  link.href = "/export";
  link.download = "";
  link.click();
}
