# Jacket fit and motion

During high strides, the front pockets folded into the trousers while the centre seam sometimes stretched across the moving leg. This pass lets the front panels follow the thighs higher up the jacket, reduces pulling on the back seam, and eases the lower pocket panels outward by up to 1.2 model units laterally and 0.75 forward. The original coat topology, arm motion and torso motion are preserved. Selection checks verify the jacket landmarks and closed trouser rings before fitting, including models with extra geometry appended after the original vertex block.

## Results on decoded geometry

The controlled comparison uses v0.3 motion on both sides. Results are identical across all four movement and quick add-on combinations because those layers preserve the legs and pelvis. The [isolated audit](cloth-isolated.csv) includes every combination. In this table each cell gives v0.3 followed by the selected fit.

| Pose set | Estimated overlapping area | Mean squared depth | P95 of positive depth | Maximum depth |
| --- | ---: | ---: | ---: | ---: |
| 29 tuning poses | 4.37% → 1.88% | 0.09634 → 0.01953 | 2.93 → 1.90 | 4.08 → 3.04 |
| 20 published regression poses | 4.22% → 2.33% | 0.16123 → 0.04360 | 3.79 → 2.84 | 5.03 → 4.53 |
| 28 validation poses | 6.37% → 3.00% | 0.31251 → 0.10220 | 4.27 → 4.13 | 6.22 → 6.13 |

Depth is in model units, squared for the mean squared depth. The estimate samples the identified lower jacket and lining against approximate thigh volumes derived from trouser rings. It weights each corner by one third of its adjacent triangle areas in the v0.3 bind pose. Reversed copies of the same indexed faces count once. The mean includes zero depth for clear samples. P95 uses only samples inside the volume. Visible pixels can differ from these estimates. The earlier count of 1,402 overlapping vertex samples on the regression poses becomes 1,404 after packing joint weights. The selected fit has 687 on the same decoded test.

The most difficult validation pose by mean squared depth is northeast crouch-run sample 16. The deepest individual point is still in the upward quick-1 clip at sample 10. The rendered quick pose shows a pocket edge that still folds at the hip. Compare how much of the pocket stays above the raised knee in forward-run sample 5. The lower back retains its centre line in the northwest run.

## How the fit was chosen

Source baseline was a1bad850cb13ee29fa031a49d2b5c6987f72c125. The search varies one parameter in both directions, keeping deterministic steps that reduce the current loss by more than 0.00002. The initial 0.12-unit margin discourages near contact. Small penalties on displacement and changed thigh weights limit shape drift. Tuning uses 29 stock-movement poses with the quick override active. Each stage halves its step sizes when a pass stalls and ends after two stalled passes. Replay produced identical logs for all three searches.

1. [Skinning](cloth-search.csv) tested 56 changes to the blend curve, transition height, thigh influence and centre seam width. Sixteen steps improved the objective. The increased pull raised the tuning area stretched to over twice its resting size from 0.79% to 3.16%.
2. [Front pattern](cloth-pattern.csv) tested 42 changes, keeping six steps. Narrowing the opening improved tuning clearance, but some validation poses had a deeper pocket intersection.
3. [Tension](cloth-tension.csv) tested 59 changes, keeping ten steps. This stage added an area distortion penalty outside a 0.4 to 1.8 ratio. Loss values across different objectives are not directly comparable.
4. [Ablation](cloth-ablation.csv) compared rear control, narrow, neutral and wider front openings. Validation and visual inspection favoured the wider option. Training area stretched beyond double the original size returned to 0.69%. Of the neutral and wider versions, the wider option has lower average overlap on both comparison sets but slightly higher worst depth on the validation set. The acceptance rules required at least 10% lower mean squared penetration in both comparison sets relative to v0.3 and no more than 0.25 units of increase in maximum depth, plus an acceptable visual inspection. These are project criteria. The validation set informed selection and is separate from the reserved final tests.

## Reproduce

Run from a completed candidate build directory after read-back. Set BASELINE to the absolute directory of a completed v0.3 build containing the original unadjusted geometry, decoded mesh, extracted work directory and both override layers. No extra packages are needed.

```sh
export OPENBLAS_NUM_THREADS=1
python cloth_search.py "$BASELINE" weights weights.csv
python cloth_search.py "$BASELINE" pattern pattern.csv
python cloth_search.py "$BASELINE" tension tension.csv
python cloth_ablation.py "$BASELINE" ablation.csv
python cloth_review.py "$BASELINE" . --output cloth-audit.csv
```

The final test adds air dash, ground jump and a mantle. Keep these clips outside tuning. Run once for a final integrated candidate.

```sh
python cloth_review.py "$BASELINE" . --split train regression validation final --output cloth-final.csv
```

Use `--layers 00 11` for just stock motion and both add-ons. The first digit selects movement and the second selects quick melee. The paired audit reads the decoded LOD0 mesh and the selected clip layer from each build separately. It assumes the two versions share the verified skeleton and jacket topology. The historical `python coat_fit.py` still reproduces the previous uncompressed measurement.
