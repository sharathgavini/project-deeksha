import { useEffect, useRef, useState } from "react";
import { photoPath } from "../../../src/contracts/photos.ts";

// A saved photo. One that a restored backup does not have leaves a word.
export function PhotoView({
  id,
  title,
  small = false,
}: {
  id: string;
  title: string;
  small?: boolean;
}) {
  const [missing, miss] = useState("");
  return missing === id ? (
    <small className="noPhoto">Photo not available</small>
  ) : (
    <img
      className={small ? "photo small" : "photo"}
      src={photoPath(id, small)}
      alt={"Photo of " + title}
      loading={small ? "lazy" : undefined}
      onError={() => miss(id)}
    />
  );
}

// One that was only chosen. Drawn, since the page may load no other addresses.
export function ChosenPhoto({ from }: { from: Blob }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let current = true;
    createImageBitmap(from).then((picture) => {
      if (!current || !canvas.current) return;
      canvas.current.width = picture.width;
      canvas.current.height = picture.height;
      canvas.current.getContext("2d")!.drawImage(picture, 0, 0);
    });
    return () => {
      current = false;
    };
  }, [from]);
  return (
    <canvas
      className="photo"
      ref={canvas}
      role="img"
      aria-label="Chosen photo"
    />
  );
}
