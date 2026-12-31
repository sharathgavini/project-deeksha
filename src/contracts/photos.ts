// A picture of what was eaten. The phone makes both sizes, and the server
// checks them.
import type { Check } from "./checks.ts";

export const longestSide = 1600;
export const longestSmallSide = 320;
export const maxPhotoBytes = 1024 * 1024;
export const maxSmallBytes = 64 * 1024;
// Made by the phone, so that sending a photo again never stores it twice.
export const photoId: Check = (v) =>
  typeof v === "string" &&
  /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(v);
export const photoPath = (id: string, small = false) =>
  "/photo/" + id + (small ? "/small" : "");
