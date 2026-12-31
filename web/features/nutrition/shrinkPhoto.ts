// Makes both sizes of a photo on the phone. Drawing it again leaves behind
// where and when it was taken, and little has to be sent.
import {
  longestSide,
  longestSmallSide,
  maxPhotoBytes,
  maxSmallBytes,
} from "../../../src/contracts/photos.ts";

export type Photo = { id: string; small: Blob; large: Blob };
// Enough to recognise a plate. Few pictures need more than the first try.
const wanted = 500_000;

function draw(picture: ImageBitmap, longest: number) {
  const by = Math.min(1, longest / Math.max(picture.width, picture.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(picture.width * by));
  canvas.height = Math.max(1, Math.round(picture.height * by));
  const pen = canvas.getContext("2d")!;
  // JPEG has no clear parts, which would come out black.
  pen.fillStyle = "#fff";
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.drawImage(picture, 0, 0, canvas.width, canvas.height);
  return canvas;
}
async function jpeg(canvas: HTMLCanvasElement, most: number, limit: number) {
  for (const quality of [0.8, 0.65, 0.5, 0.35]) {
    const made = await new Promise<Blob | null>((done) =>
      canvas.toBlob(done, "image/jpeg", quality),
    );
    if (!made) break;
    if (made.size <= most || (quality < 0.4 && made.size <= limit)) return made;
  }
  throw Error("This photo could not be made smaller. Choose another one.");
}

export async function shrinkPhoto(file: File): Promise<Photo> {
  let picture: ImageBitmap;
  try {
    picture = await createImageBitmap(file);
  } catch {
    throw Error("This photo cannot be opened here. Choose a JPEG or PNG.");
  }
  try {
    const large = draw(picture, longestSide);
    const small = draw(picture, longestSmallSide);
    return {
      id: crypto.randomUUID(),
      large: await jpeg(large, wanted, maxPhotoBytes),
      small: await jpeg(small, 30_000, maxSmallBytes),
    };
  } finally {
    picture.close();
  }
}
