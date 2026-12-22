# Bind pose comparison

The largest silhouette change is at the collar. The outer span in the neck band grew from 9.9% to 17.0% of height. Shoulder width changed by just one sample on a 1,024-row grid. The space beside the arms stayed narrow. The new treatment groups more of the shoulders into midtones while retaining a dark torso. Stock Drifter has darker, quieter shoulders. That mismatch remains visible in the numbers.

| Front silhouette | Drifter | v0.3 | v0.4 |
|---|---:|---:|---:|
| Shoulder span / height | 37.9% | 41.1% | 41.2% |
| Central hip span / height | 23.9% | 28.7% | 28.7% |
| Shoulder to hip ratio | 1.58 | 1.43 | 1.44 |
| Neck band envelope / height | 26.1% | 9.9% | 17.0% |
| Mean gap per side / height | 9.54% | 3.57% | 3.54% |
| Occupied fraction of square crop | 24.65% | 30.21% | 30.65% |

| Rear at 128 px | Drifter | v0.3 | v0.4 |
|---|---:|---:|---:|
| Flat shoulder mean L* | 21.33 | 25.08 | 27.00 |
| Lit shoulder mean L* | 22.71 | 29.01 | 30.15 |
| Lit shoulder dark / mid / high (%) | 92.2 / 7.8 / 0.0 | 59.6 / 39.9 / 0.5 | 48.7 / 51.1 / 0.2 |
| Lit shoulder edge density | 5.0% | 13.3% | 10.5% |
| Lit torso edge density | 9.3% | 6.4% | 5.9% |
| Lit torso central valleys | 1 | 1 | 1 |

The change in dark area partly reflects pixels crossing a fixed threshold. Mean lit shoulder lightness rose just 1.14 L*. Rear shoulder edge density also fell at 64 px (27.0% to 23.2%) and 256 px (9.6% to 6.7%). The front head still carries the strongest contrast in v0.4 at 128 px, with 51.2% of its interior pixel pairs differing by at least 8 L*. The lightest coat cluster darkened from L* 37.2 to 32.9 (ΔE00 4.46). The separate yoke tile now has a middle cluster at L* 30.6 against the coat's 24.0.

## Reproduction

Run from the v0.4 build directory containing the compiled renderer, decoded model and local private reference files. Provide the decoded v0.3 directory and an output directory. This script writes only aggregate tables.

```sh
PYTHONPATH=. OPENBLAS_NUM_THREADS=1 python -B /path/to/style_metrics.py /path/to/decoded-v03 /path/to/results
```

- **Sources and cameras.** Stock Drifter comes from the matching original archive via `stock_reference.source()`. The two revisions use `matched.mesh()` with decoded LOD0 and colour. The same bind pose is viewed orthographically at 0°, 180° and 145° around vertical, elevation 0°. Center on the rig axis and fit the vertical extent to 1,024 px. The project renderer uses nearest texels. Box-average covered sRGB samples to 256, 128 and 64 px, retaining pixels at least half covered. Lit uses the renderer's fixed camera-space key, rim and screen-space occlusion. Flat uses the same visible UVs with lighting removed. Stock colour comes from reduced source mips packed into 682 px tiles, so fine-detail differences include filtering. These are offline previews. One hero at three angles cannot establish a cast-wide target.
- **style-proportions.csv** gives front measurements normalized by height except the first raw height and dimensionless ratios. Joint distances use the shared bind skeleton. Widths use median outer span in height bands, measured upwards from the feet. Shoulders use 79–82%, central connected hip 54–58%, head 91.6–94.4%, neck 87–88.6%. The neck band includes clothing and does not isolate exposed skin. Boot width averages coverage per foot at 3.5–6.5%. Arm gaps count uncovered pixels inside each half-span at 59–70%. Gap rows report the fraction with at least 1/128 height of clearance. Left and right refer to screen sides. The full-width series uses ±0.5 percentage points around each listed height and includes carried geometry, as does mirror disagreement. Allow roughly two raster samples of uncertainty for a width.
- **style-regions.csv** gives the recorded views. Feet to crown boundaries are 0, 16, 45.5, 61.5, 76.3, 86.4 and 100%. Bands include all visible surfaces. Dark, mid and high are fractions below L* 30, from 30 to below 65 and at least 65. Edge contrast is the 90th percentile absolute L* difference across horizontal and vertical interior pairs. Density counts the fraction at least 8 L* apart. Central valleys are a fold proxy using the middle 9% of the image, row medians, Gaussian smoothing (σ = max of 0.5 px and 0.6% height), prominence 5 L* and spacing 2.5% height. Empty rows are interpolated. Seams and cast shading can also produce valleys. Use torso counts as a screening aid only.
- **style-ranges.csv** gives per-condition minima, medians and maxima across those views. Thresholds are descriptive choices. The pose, view angles and reference count limit how far the observations generalize to play.
- **style-palette.csv** uses deterministic three-centroid clustering in D65 CIELAB on every fourth texel per axis inside each selected tile with a 10 px margin. These are atlas fractions, including any unused tile area. Rank 0 is darkest. ΔE00 compares equal ranks of matching v0.3 and v0.4 tiles. The earlier yoke shared a tile so there is no separate comparison.
