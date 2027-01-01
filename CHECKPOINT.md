# REHAB-2 · Rehab animations and body areas · 1 January 2027

Branch `claude/rehab-animations`, from `main` at `bd9240f`. Pushed up to `95606e5` on the owner's yes, later commits are local. Not merged. The owner installed `2923ef0` on the NAS on 1 January 2027 and saw DONE. Scope: "REHAB-2" in SCOPE.md. Decisions and bundle sizes: docs/DECISIONS.md.

Built and installed, awaiting the owner's review:
1. **Animations.** 34 new Rehab movements in `web/features/exercises/moves.ts`. `kinematics.ts` and `StepIcon.tsx` gained `hand`, `nose`, `round` and `loop`. Fingerprints and markup of the 64 earlier movements are unchanged.
2. **Body areas.** `bodyArea` on library exercises and plan steps (`src/contracts`), carried through `planFrom`, `workoutChanges` and weekly plans, with a choice in `LibraryForm`.
3. **Area chips.** `AreaPick.tsx` and `areas.ts`, used by `Attach.tsx` and `WorkoutFields.tsx`.

Checked on a Mac with Node 24 and Chrome: `npm run check`, build and `check:bundle` pass. Unit and integration: 377 pass, 14 fail. Browser: 195 pass, 3 fail. All 17 also fail on `bd9240f` on this Mac. 14 are NAS, backup and photo encryption scripts that need Linux tools. 3 are in `layout`, `removal` and `studyPlans`. `tests/helpers/browser.ts` now uses Chrome on a Mac.

Every movement of the slice was compared with the owner's references, and seven poses were redrawn: cobra, chinTuck, kneePush, bandedKneesApart, kneeSidePlank, slantBoardCalf and wristStretch. Pictures: `.git/rehab-2` on the owner's Mac.

Remaining:
- Not seen on an iPhone. Not run on Windows or Linux.
- The feet of banded knees apart slide a little.
- `bandedExternalRotation` and `armsUpCurl` are new. The import file still names `externalRotation` and `curlUp`, so the owner changes those two in the file or in the library.
- A server from before this release refuses records with a body area.

NAS release from a Mac: `scripts/nas/bundle.ts` now builds `linux/amd64` on every computer and writes `send-to-nas.command` (`scripts/nas/send.py`). The first release sent this way was installed.

`kneeSidePlank` was redrawn again after the owner saw it in the app: lower legs on the floor, top hand on the hip. Its bundle is built in `~/deeksha-release` and not installed yet.

Next: the owner installs that bundle, checks the app on a phone and imports their own file, then decides on pushing the later commits and merging. The keys must not change.
