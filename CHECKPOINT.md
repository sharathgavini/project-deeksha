# REHAB-2 · Rehab animations and body areas · 1 January 2027

Branch `claude/rehab-animations`, from `main` at `bd9240f`. Pushed on the owner's yes. Not merged or deployed. Scope: "REHAB-2" in SCOPE.md. Decisions and bundle sizes: docs/DECISIONS.md.

Built, awaiting the owner's review:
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

NAS release from a Mac: `scripts/nas/bundle.ts` now builds `linux/amd64` on every computer and writes `send-to-nas.command` (`scripts/nas/send.py`). Tested against the real receive command on localhost, not against the NAS. These later commits are local, not pushed.

Next: the bundle of this commit is built in `~/deeksha-release` on the Mac, and the owner installs it with DEPLOY.txt. Then decide on merging, and the owner imports their own file. The keys must not change.
