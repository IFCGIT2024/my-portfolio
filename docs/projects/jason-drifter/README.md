# Jason / Drifter · 0.4

**[Try Lake Return, the experimental 0.5 builder](v05/README.md)** for new canvas and denim artwork, an alternate coat fit and an optional Drifter tracer. Keep the 0.4 body for rollback. The release instructions below cover the original 0.4 set.

An unofficial Deadlock conversion for Drifter. An aged ivory hockey mask, weathered canvas jacket, dark shirt, boots and a single right-hand machete define the silhouette. The mod changes visuals and animation. It leaves gameplay logic and charged melee alone.

[![0.3 and 0.4 front views](v04/front00.webp)](v04/front00.webp)

**Left** is [0.3](https://github.com/IFCGIT2024/my-portfolio/commit/a1bad850cb13ee29fa031a49d2b5c6987f72c125). **Right** is 0.4. Open `index.html` in this folder or the standalone HTML in the private kit. Choose **Swing → Event 04** and step through the next four frames. The three-way study holds the model fixed while the side and rear studies compare the complete builds. The [earlier study](v03.html) and [0.3 notes](README-v03.md) remain available.

## What changed

- Quick 1 keeps its authored pose and original event at sample 04. Revised follow-through cuts peak recovery wrist speed from 825 to 682°/s. All six edited quick clips preserve their event lists. Both directional quick 2 clips and charged melee stay stock.
- A raised collar, a distinct angular shoulder panel, tapered boot cuffs and darker lining make the rear view clearer. The mask has deeper eye and cheek relief. All seven portrait resources were refreshed.
- On 27 fresh poses, estimated coat overlap dropped from 5.87% to 3.43%. High steps can still fold a pocket into a trouser leg. Seven run changes reduce mean head sway by 11.2%. The independent review called the runs a visual tie.
- Two clean builds produced identical copies of all four packages and the GLB. The body now uses 25,658 / 17,959 / 10,902 / 6,203 triangles at its four detail levels. The highest level gained 11%. Live lighting, blending, performance, compatibility and UI remain unverified.

Read the [release review](results/review.md) for the decisions, failed experiments, trade-offs, references and final test. [Style measurements](results/STYLE.md) compare the supplied Drifter archive and the two revisions under matched offline conditions.

## Install the private build

Close Deadlock and disable older versions, the input archive and other Drifter replacements. Extract the Mods ZIP. In [Deadlock Mod Manager](https://docs.deadlockmods.app/using-mod-manager/library), choose **Mods Library → Add Local Mod**. Select one VPK, give it a name, add it and enable it. Repeat for each desired option. Separate imports let you switch each part on and off.

| File | Contents | Suggested order |
|---|---|---|
| Jason-Drifter-v04.vpk | Model and three texture overrides | Start here |
| Jason-Quick-Swing-v04.vpk | Six quick clips | Enable with the body for the revised swing |
| Jason-Movement-v04.vpk | Idle and ten movement clips | Optional |
| Jason-Portraits-v04.vpk | Seven portrait resources | Optional |

Restart into Sandbox. Check a run into quick melee followed by a jump and mantle, then repeat without Quick Swing. If the model or materials are broken, disable the four entries and restart. Re-enable your prior set only after disabling 0.4. Keep the stock game files intact. The [SHA-256 list](results/VPK-SHA256.txt) identifies this exact build.

## Build and edit

The source targets one matching input archive. Use Linux or WSL with Python 3.12, g++, liblz4.so.1 and the pinned Python packages. Blender 4.3 is optional for the editable scene. Use FFmpeg and DejaVu fonts for the review reel and diagnostics.

```sh
git clone --branch projects/jason-drifter https://github.com/IFCGIT2024/my-portfolio.git
cd my-portfolio/docs/projects/jason-drifter/src
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
mkdir -p upload
```

Place your original `drifter_dir.vpk` in `src/upload/`. The required SHA-256 is `2bb590159874bbf23f224fc418f536ab573f063f359fad07b95bc5acfe10c333`. Run `bash build.sh` from `src/`. Every run gets a new folder. The last line prints its path. Four VPKs are in that folder. Its `kit/` contains the preview assets, inventory and override manifest. Keep raw game resources, references and packages private.

The Python generator is authoritative. Change `skin.py` and `tailoring.py` for shape, `coat_fit.py` for garment fit, `finish.py` and `revision.py` for colour, `quick_override.py` for recovery or `posture.py` for locomotion. Blender changes need to be carried into the generator before rebuilding. The 79-joint GLB and Blender scene contain all 17 optional tracks plus five controls.

| Blender frames at 30 fps | Study |
|---|---|
| 0–120, 121–146 | Stock idle, charged control |
| 147–198, 199–250 | Stock quick 1 and 2, then the edits. Revised quick 1 event at 203 |
| 251–269, 270–390, 391–409 | Stock run, revised idle and revised run |
| 410–513 | Directional first quick and airborne clips |
| 514–684 | Remaining movement tracks |

## Repeat the comparison

Build 0.3 separately using the rollback worktree below. Build 0.4 twice in clean directories. From the first 0.4 run folder, set `OLD` and `TWIN` to the absolute paths of the decoded 0.3 run and the second decoded 0.4 run. These tests use files in both folders.

```sh
export OPENBLAS_NUM_THREADS=1
python final_checks.py "$OLD" "$TWIN"
python geometry_audit.py "$OLD"
python cloth_review.py "$OLD" . --split train regression validation final --output kit/cloth-final.csv
python motion_report.py "$OLD"
python style_metrics.py "$OLD" kit/style
python sheets.py
python showcase.py gallery "$OLD" kit/v04
python reel.py kit/v04 kit/review.mp4
```

The branch carries the final gallery in `v04/`. Run `python showcase.py embed /absolute/path/to/jason-drifter kit/viewer.html` inside the build folder for the standalone viewer. [Quick](results/quick-review.md), [movement](results/movement-review.md), [paint](results/art-study.md) and [cloth](results/cloth.md) notes describe the separate searches. The old `review.py` is the 0.2 to 0.3 comparison.

## Version control and recovery

The portfolio work stays on `projects/jason-drifter`. From a full portfolio clone, run these commands at its root for independent checkouts. The first is a rollback copy. The second is a new experiment on top of 0.4.

```sh
git worktree add --detach ../drifter-v03 a1bad850cb13ee29fa031a49d2b5c6987f72c125
git worktree add -b trial/drifter-next ../drifter-next projects/jason-drifter
```

Compare the two checkouts in the same poses before bringing changes back. Use a revert commit for a shared branch. The private kit includes a separate project-only bundle of the local trials. Its commits use local IDs. Use the portfolio commit above for recovery in the full repository.

## References and credits

- [Deadlock Mod Manager local imports](https://docs.deadlockmods.app/using-mod-manager/library)
- [Deadlock Mod Manager VPK parser](https://github.com/deadlock-mod-manager/deadlock-mod-manager/blob/1a63872bff84e710498f5645c93c95224ec20380/packages/vpk-parser/src-rs/parser.rs)
- [ValveResourceFormat](https://github.com/ValveResourceFormat/ValveResourceFormat) for BinaryKV3, VBIB and AnimGraph 2 format references.
- [meshoptimizer](https://github.com/zeux/meshoptimizer) by Arseny Kapoulkine. The bundled codec source carries its MIT license in meshoptimizer.h.
- User-supplied character references and Drifter resource archive. This is an unofficial fan prototype.
