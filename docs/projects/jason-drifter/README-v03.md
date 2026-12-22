# Jason / Drifter · 0.3

An unofficial Deadlock character conversion. A worn hockey mask, a heavy jacket, a dark shirt, boots and a hand-bound machete replace Drifter’s silhouette. The model, movement, quick melee and portraits can be tested separately. The game still supplies its animation graph, abilities, sounds and hit detection.

[![Front comparison of the 0.2 and 0.3 models](media/idle.webp)](media/idle.webp)

**Left** is the [0.2 checkpoint](https://github.com/IFCGIT2024/my-portfolio/commit/92bfb77023d2b9b4252eafef0a1c78898e2672d5). **Right** is 0.3 with the movement option. Open this folder’s `index.html` locally for the interactive comparison. It runs without a server or a game install.

## What changed

The front pockets used to disappear into the trousers when a knee came up. The new hem has more room and follows each thigh more closely. The optional movement package squares the shoulders at rest and brings the head back over the hips during runs. The quick melee package is byte-for-byte identical to 0.2. The viewer compares that package against the stock clip using the same 0.3 mesh on both sides.

| Offline measure | Before | After |
| --- | ---: | ---: |
| Coat samples inside estimated thighs across 20 held-out poses | 5,166 | 1,402 |
| Idle shoulder angle from the side axis | 43.13° | 21.16° |
| Mean forward head offset from the pelvis in the forward run, in model units | 18.73 | 13.77 |

The coat search varied five parameters over 44 trials. Twelve steps reduced the training loss. Trial 36 was the last improvement. Only 29 poses contributed to the loss, which penalizes intersections and excessive changes to the resting shape. The held-out count uses the uncompressed mesh, approximate thigh volumes, stock movement and revised quick attacks. One vertex can count in several frames. Some overlap remains at high knee lifts.

The posture search evaluated 595 trials across 11 noncombat clips and kept 108 improving steps. The objective balances shoulder angle, lean and arm movement. Read the decoded measurements along with the renders. A lower cost captures a chosen style and cannot establish what will look best in play.

- [Coat trials](results/coat_scores.csv)
- [Posture trials](results/posture-search.csv)
- [Measurements by clip](results/posture-scores.csv)

## Try the packages

Use locally built files or the separate test kit. Close Deadlock between changes. Disable older Jason versions, the input archive and other Drifter overrides first. Keep the original game files intact. In Deadlock Mod Manager choose **Mods Library → Add Local Mod**, import one package, enable it and launch the modded game in Sandbox.

| Order | Package | Check |
| --- | --- | --- |
| 1 | Jason-Drifter-v03.vpk | Base model and materials. Inspect the head, back, coat and boots at several distances. |
| 2 | Jason-Movement-v03.vpk | Optional idle and ten run clips. Check starts, stops, direction changes and transitions to combat. |
| 3 | Jason-Quick-Swing-v03.vpk | Optional six quick clips. Compare level, up, down and airborne poses. Charged melee keeps the original animation. |
| 4 | Jason-Portraits-v03.vpk | Optional seven textures. Check the card and small icon for cropping. |

If anything looks wrong, disable the last addition and restart. To go back to stock, disable all four and restart. To return to 0.2, disable all four before enabling the older set. Game updates can change file paths and animation data.

## Build from the branch

The source targets one specific input archive. Game files, extracted resources and installable packages are excluded from this repository. Use Linux or WSL with Python 3.12, a C++ compiler (g++), liblz4.so.1 and the packages pinned below. Blender 4.3 is optional for the editable scene.

```sh
git clone --branch projects/jason-drifter https://github.com/IFCGIT2024/my-portfolio.git
cd my-portfolio/docs/projects/jason-drifter/src
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
mkdir -p upload
```

Put the matching archive at `upload/drifter_dir.vpk` and run `bash build.sh`. The input SHA-256 is `2bb590159874bbf23f224fc418f536ab573f063f359fad07b95bc5acfe10c333`. The script stops on a mismatch. Every run gets its own directory under `build/`. The last line prints its location.

- Four VPKs are written in the run directory. The `kit/` subdirectory contains the GLB, optional Blender file, portraits and CSV files. The coat search writes `coat_scores.csv` directly in the run directory.
- Mesh edits start in `skin.py` and `coat_fit.py`. Set `WINNER` to the selected parameters when accepting a new coat revision. Editing the exported Blender scene alone does not change the generated VPK.
- To refresh the comparison, run `python review.py /path/to/decoded-v02 /path/to/new-media` from the new run directory. It needs the older build’s `lod0.npz` and `decoded.png`, plus DejaVu Sans Bold at the standard Debian path. The 18 run images omit the repeated end pose. The quick comparison shows all 21 samples.
- The GLB uses 79 animation joints and nine actions. In Blender compare the original idle at frames 0–120 against 270–390, the original forward run at 251–269 against 391–409, and the two quick attacks at 147–198 against 199–250. Charged melee occupies 121–146.

## Iterate and roll back

Start each experiment from the version you want to beat. From the repository root, create a trial branch with `git switch -c trial/coat-04`. Change one feature and keep the same poses and camera. Rebuild, compare the saved scores and inspect the frames. Commit only changes worth keeping. Review the diff against `projects/jason-drifter` before merging an experiment into that branch.

For a separate working copy of the original 0.2 generator, run the following from the repository root. This leaves the current project and any uncommitted changes alone.

```sh
git worktree add -b trial/from-v02 ../drifter-v02 92bfb77023d2b9b4252eafef0a1c78898e2672d5
```

Follow the 0.2 README in that copy. To undo a later individual commit on a shared branch, use `git revert <commit>` and review the result. The website stays on its existing branch until a separate merge.

## Verification limits

The four packages passed offline path, CRC and resource read-back checks for 28 overrides. The decoded model preserves the skeleton, attachments and hitbox metadata. Clip checks cover duration, events, sync, root movement and lower-body motion. The four detail levels contain 23,108 / 16,175 / 9,819 / 5,605 triangles. These counts do not predict frame rate. The portfolio uses offline lighting. Live blending, material response, UI, clipping and compatibility with the installed game need a Sandbox test.

## References and credits

- [Deadlock Mod Manager local imports](https://docs.deadlockmods.app/using-mod-manager/library)
- [Deadlock Mod Manager VPK parser](https://github.com/deadlock-mod-manager/deadlock-mod-manager/blob/1a63872bff84e710498f5645c93c95224ec20380/packages/vpk-parser/src-rs/parser.rs)
- [ValveResourceFormat](https://github.com/ValveResourceFormat/ValveResourceFormat) for BinaryKV3, VBIB and AnimGraph 2 format references.
- [meshoptimizer](https://github.com/zeux/meshoptimizer) by Arseny Kapoulkine. The bundled codec source carries its MIT license in meshoptimizer.h.
- User-supplied character references and Drifter resource archive. This is an unofficial fan prototype.
