// Hands the browser something to save.
function download(name: string, href: string) {
  const link = document.createElement("a");
  link.href = href;
  link.download = name;
  link.click();
}
// A file that is made here. Nothing is sent anywhere.
export function downloadFile(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  download(name, url);
  URL.revokeObjectURL(url);
}
// The whole account, which the server writes straight to a file and names. A
// page never holds all of it.
export const downloadExport = (account: number) =>
  download("", "/export?account=" + account);
