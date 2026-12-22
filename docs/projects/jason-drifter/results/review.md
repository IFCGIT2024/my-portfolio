# 0.4 release review

**Decision.** Keep the second jacket treatment, the revised coat fit, the six quick recoveries and seven run changes. The baseline is [a1bad85](https://github.com/IFCGIT2024/my-portfolio/commit/a1bad850cb13ee29fa031a49d2b5c6987f72c125). The first four packages built from this checkpoint reproduced the earlier 0.3 kit byte for byte. Separate trial worktrees used a project-only mirror with the identical Git tree 0b8d698d6c621e986124dc85adda52aaefd0a585. No external mod or rig was imported.

## Prioritized problems and decisions

| Order | Evidence and cause | Target and protection | Decision |
|---|---|---|---|
| 1 | Quick 1, samples 05–08. The hand withdraws as the prop turns edge-on. | Reduce peak right wrist speed and preserve the action pose, endpoint, clip events and readable follow-through. | [62 recovery settings and 14 roll entries](quick-review.md). Peak 824.54 → 681.74°/s. Projected area proxy rose 0.362 → 0.544. This proxy excludes occlusion. Peak arm acceleration rose 4.3% within the 5% limit. The prop remains thin in profile. |
| 2 | Rear idle 00. Sleeve staining also appeared on the flap where the two shared UV space. | Separate shoulder panel and body by about 40 display values at 128 px. Keep seams, aged canvas and facial focus. | [Initial atlas study](art-study.md) and a second combined comparison. The shipping version has 40.43 vs 24.80 under full light, 25.05 vs 15.34 in the dim case. The change persists at mip 3. |
| 3 | Northwest run 13 and raised leg poses. Pockets intersect the trouser volume. | Reduce area and depth without losing the ragged hem. Penalize overstretch and preserve lower-body keys. | [Three fit searches and ablations](cloth.md). A narrower opening improved tuning clearance but deepened validation contacts. Retained the wider cut and redistributed weights. |
| 4 | Rear idle and profile run. The neck was almost bare, heels showed through the trouser leg and the head sat far forward. | Protect head strap visibility, feet, lower-body motion and the direction of the lean. | [Four collar shapes](sculpt-review.md) and [41 movement settings](movement-review.md). Seven runs have 11.2% less mean head sway. Blind run preference tied. No claim of a visible gait win. |

The review treated the forest image as the costume reference, the cutout as the proportion check, and the two illustrations as references for angular folds, mask damage and straps. The green-shirt alternate was excluded. The privately supplied Drifter model was the measured game reference. Visual context came from [Drifter](https://deadlock.wiki/Drifter), a [distant gameplay view](https://x.com/IntelDeadlock/status/1960811819628453930) and [Abrams](https://hawk.live/posts/deadlock-abrams-hero-guide). Their perspective and light were uncontrolled. Only matched renders of the local archive informed the numerical comparisons. The [style tables](STYLE.md) explain the remaining differences, including the darker and quieter stock shoulders.

## What lost the first comparison

The first blind reviewer preferred the old jacket over the bright reddish lining and cleaner sleeves. The earlier full-light yoke measurement of 41.53 looked promising, but the mask had competition from the collar. A second comparison placed three new paint options beside 0.3. In the randomized panel the reviewer ranked C, B, A, D. These were aging, patina, 0.3 and contrast. The first brought back localized grain without making the whole coat as noisy as the last. See revision.py for exact mix values and the softened lining. The mask and trousers use the new 0.71 mix. Procedural texture seeds are 13, 830, 53 and 914. Geometry and motion searches were deterministic.

A fresh, independent reviewer saw only three unlabeled A/B sheets of the decoded final meshes and clips. Row order was randomized separately. By chance B was 0.4 in all three. The initial comparison used B, B, A for the candidate. The kit contains both sets and their keys. The quick study uses the latest mesh for both tracks. Run frames use each complete build. The detail crops use shared poses. The reviewer saw still sequences, so the ratings below cover visual clarity and pose progression. They do not establish timing quality in the running game.

| Criterion | Weight | 0.3 | 0.4 |
|---|---:|---:|---:|
| Silhouette | 20 | 8.5 | 9 |
| Materials | 20 | 8.5 | 8.5 |
| Animation, mean of quick and run | 20 | 7.75 | 8 |
| Cloth | 15 | 8 | 9 |
| Geometry | 10 | 8 | 8 |
| Cohesion | 10 | 8.5 | 8.5 |
| Runtime performance | 5 | Untested | Untested |
| Weighted mean over identical coverage | 95 | 8.21 | 8.53 |

Zero means unusable, five means a visible gameplay-scale defect, ten means the documented target is met. The quick scores were 8 and 8.5, and both runs scored 7.5. These are subjective agent ratings. Differences of a few tenths have no statistical precision. A blocky elbow and stiff collar are visible close up. The run holds the shoulders quite still and some airborne poses look light.

## Final combined tests

The historical uncompressed 29-pose fit search reproduced 1,402 overlapping samples on the 20 regression poses. Its decoded starting count is 1,404. This pass used 29 tuning, 20 regression, 28 validation and 27 fresh test poses. The fresh air dash, ground jump and mantle set was evaluated after selection. All four layer combinations gave the same aggregate area and depth results to the reported precision. [All splits](cloth-final.csv) use fixed 0.3 surface weights and estimated thigh volumes. They measure risk of clipping. They do not count visible clipped pixels.

| Fresh set | 0.3 | 0.4 |
|---|---:|---:|
| Estimated area inside | 5.867% | 3.435% |
| Mean squared depth, units² | 0.3304 | 0.1482 |
| P95 of positive depth, units | 4.469 | 4.360 |
| Maximum depth, units | 6.400 | 6.169 |
| Worst average pose | jump_ground 00 | jump_ground 00 |
| Deepest single pose | mantle_64 00 | mantle_64 00 |

The improvement in average depth is stronger than the improvement at the extremes. The body gained 2,550 triangles at LOD0, about 11%. Four decoded body draws have valid indices and weight sums and zero collapsed triangles. Each uses 19 active joints out of 79 and at most two per vertex. Some thin details have flat UVs and opposing averaged normals. The surface with opposing normals remains below 0.61% in this test. Across 12 pose and angle pairs the coarsest detail level averages 99.18% silhouette intersection over union with its own full-detail mesh, compared with 98.99% previously. [Geometry results](geometry-audit.json) measure coverage before runtime culling. They do not give a frame-rate estimate.

Two clean builds produced identical VPK bytes and identical GLB bytes. The reopened Blender file contains 22 actions, 79 armature bones, the packed atlas and a 15,192-vertex character. Blender file bytes were not used as a reproducibility criterion. [Archive checks](overlay-checks.csv) tested 16 logical selections including all eight with the body enabled. All 28 paths are distinct and 22 payloads changed. No game process was available. Charge, quick 2 up and down, hitbox metadata, graph, ability resources, event timing, root tracks and lower-body motion were preserved.

**Stopping point.** The held-out set supports retaining the selected fit. Further changes to the timing, shoulder motion or jacket need evidence from the actual camera and blend graph. The most informative test is a rear Sandbox recording of a forward run into quick melee, then a jump and mantle with all four layers. Replay once with Quick Swing disabled. Watch the transition into recovery, pocket folding and the apparent gap between the prop and thigh. Also check portraits at small sizes, direction changes, charged melee, airborne attacks, material response, LOD transitions and stability after restarting.
