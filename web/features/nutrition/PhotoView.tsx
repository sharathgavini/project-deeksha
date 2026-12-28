import { useEffect, useRef, useState } from "react";
import { photoPath } from "../../../src/contracts/photos.ts";
import { Icon } from "../../ui/Icon.tsx";

// A saved photo. An image icon stands there while it loads, and stays for one
// that a restored backup does not have.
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
  const [ready, show] = useState("");
  const lost = missing === id;
  const picture = !lost && (
    <img
      className={small ? undefined : "photo"}
      src={photoPath(id, small)}
      alt={"Photo of " + title}
      loading={small ? "lazy" : undefined}
      hidden={!small && ready !== id}
      onLoad={() => show(id)}
      onError={() => miss(id)}
    />
  );
  return (
    <>
      {(small || ready !== id) && (
        <span
          className={small ? "photo blank small" : "photo blank"}
          {...(lost && { role: "img", "aria-label": "Photo not available" })}
        >
          <Icon name="Photo" />
          {small && picture}
        </span>
      )}
      {!small && picture}
    </>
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
