# Jason / Drifter 0.4 · Initial material study

This records the isolated paint experiment. The assembled model lost its first blind review. The [second paint pass](review.md) and [combined lighting table](combined-light.csv) describe the shipped atlas.

These measurements isolate the atlas change on the v0.3 body and v0.3 idle pose at sample zero. Test the assembled character separately. The stock Drifter bind pose was an offline reference for quiet coat panels, the angular back flap and the red at the collar. The forest photograph establishes the aged brown jacket and pale mask. The full-body cutout informs proportions, the graphic illustration informs plane breaks and the blue illustration informs the mask relief. The green costume was excluded. No in-game capture was available to calibrate the lighting.

## Priorities

1. In the rear view, the storm flap borrowed the sleeves’ elbow staining. A few bright spots interrupted the arc of the shoulders. Move the 222 flap vertices to the previously unused sixteenth UV cell and paint its broad, warm plane, slanted breaks, collar shadow, lower piping and one worn repair. Aim for a mean difference of 40 display luma levels above the lower back under the standard offline light.
2. The rear jacket had a near-black patch above the right thigh and equal amounts of fine wear across most panels. Preserve the centre pleat and worn lower edge. Introduce broad diagonal folds and broken edge lighting. Protect the sleeve silhouette, targeting a difference around 20 levels between the sleeves and the back.
3. The old sleeve banding and the trousers lacked a clear direction of folding. Align accents to the elbow and knee rows and soften the surrounding noise. Retain restrained distress. Cool the mask highlights toward aged ivory while protecting the eyes, markings, inset corners and vents. Reserve a guttered strip above the metal UVs in tile 10 for the collar’s russet lining.

## Search and selection

The 60 coordinate trials in [art-search.csv](art-search.csv) include 11 accepted steps. Screening interpolates three region means between the two rendered endpoints. The objective favours a 20-level sleeve difference and a 40-level flap difference, penalizing changes in the overall back value and extreme mixing coefficients. These are artistic choices. The experiment measures display luma, using coefficients 0.2126, 0.7152 and 0.0722 on 8-bit RGB.

The lowest estimated cost gave body / sleeve / yoke coefficients of 0.25 / 0.875 / 0.78125. The art-directed alternative of 0.78 / 0.79 / 0.76 preserved the broad back fold, reduced the large dark patch and carried the warm shoulder colour through the jacket. It won visual review despite a higher numerical cost. Both keep a 0.88 blend for the mask and trousers.

The [decoded results](art-decoded.csv) use separately encoded BC7 colours. The isolated v0.4 build’s colour resource matched the selected test texture byte for byte. The frame uses a 100 × 136 orthographic crop, 4× supersampling and approximately 128 pixels of visible height. A material ID pass selects the coat body, sleeves and yoke. The dim case multiplies the diffuse contribution by 0.62 while retaining the renderer’s edge response. Mip 3 is decoded and sampled alone to isolate minification. This approximates lighting and texture filtering offline.

| Yoke minus body | v0.3 | Screened | Selected |
| --- | ---: | ---: | ---: |
| Full light, mip 0 | 24.80 | 40.29 | 41.53 |
| Dimmer light, mip 0 | 15.34 | 24.95 | 25.72 |
| Full light, mip 3 | 24.90 | 40.51 | 41.86 |
| Dimmer light, mip 3 | 15.41 | 25.09 | 25.92 |

The full-light sleeve difference at mip 0 moved from 23.24 to 24.99. The new palette keeps the darkest folds under the arms. The seams and red markings become subtle with distance. The close portrait and small icon were inspected after rebuilding.

## Channels and reproduction

The lower-body material binds the NPR variant of pbr.vfx. Its supplied 4 × 4 normal and roughness texture is constant RGBA (128, 128, 240, 255). Outline and tint/rim masks are also constant. The generator changes the colour atlas, keeps the established flat AO and transmission overrides and leaves those shader bindings intact. Surface variation is painted into colour. Highlight behaviour still needs a Sandbox check.

Run the following from the decoded **v0.3** build directory. Point the script path at the newer source. Choose a fresh empty output directory outside the repository.

```sh
OPENBLAS_NUM_THREADS=1 python3 /path/to/v04/src/art_study.py /tmp/drifter-art-study
```

The study emits two CSVs and a contact sheet. Columns are v0.3, the lowest-cost candidate and the visual selection. Rows are mip 0 and mip 3. Keep the two experimental compiled textures in the private output directory.
