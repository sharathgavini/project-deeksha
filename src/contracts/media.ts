export type Media = { id: string; name: string; type: string };
// The largest file that can be uploaded. The app refuses it early.
export const maxUploadBytes = 5 * 1024 * 1024;
