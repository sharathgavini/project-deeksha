import { useState } from "react";
import { Field } from "../../ui/Controls.tsx";
import { ChosenPhoto, PhotoView } from "./PhotoView.tsx";
import { shrinkPhoto, type Photo } from "./shrinkPhoto.ts";

// Takes or chooses a photo of a meal. It is sent with the log, not before.
export function PhotoField({
  saved,
  title,
  chosen,
  choose,
  remove,
}: {
  // The ID of the one that the log has.
  saved?: string;
  title: string;
  chosen?: Photo;
  choose: (photo: Photo) => void;
  remove: () => void;
}) {
  const [working, work] = useState(false);
  const [problem, setProblem] = useState("");
  const has = chosen || saved;
  return (
    <div className="photoField">
      {chosen ? (
        <ChosenPhoto key={chosen.id} from={chosen.large} />
      ) : (
        saved && <PhotoView id={saved} title={title} />
      )}
      <Field label={has ? "Another photo" : "Photo (only you can see it)"}>
        <input
          type="file"
          accept="image/*"
          disabled={working}
          onChange={async (e) => {
            const [file] = e.target.files ?? [];
            if (!file) return;
            setProblem("");
            work(true);
            try {
              choose(await shrinkPhoto(file));
            } catch (reason: any) {
              setProblem(reason.message);
            } finally {
              work(false);
            }
          }}
        />
      </Field>
      {working && <p role="status">Preparing the photo…</p>}
      {problem && <p role="alert">{problem}</p>}
      {has && (
        <button type="button" onClick={remove}>
          Remove photo
        </button>
      )}
    </div>
  );
}
