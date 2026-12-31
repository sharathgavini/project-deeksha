import { useState } from "react";
import { Icon } from "../../ui/Icon.tsx";
import { ChosenPhoto, PhotoView } from "./PhotoView.tsx";
import { shrinkPhoto, type Photo } from "./shrinkPhoto.ts";
import "./mealLog.css";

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
      <label className="addPhoto">
        <Icon name="Photo" />
        {has ? "Another photo" : "Add photo"}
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
      </label>
      {!has && <small>Only you can see it.</small>}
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
