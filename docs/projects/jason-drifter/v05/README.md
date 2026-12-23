# Lake Return · Jason / Drifter 0.5 preview

[Download Lake-Return-v05-Builder.zip](https://github.com/IFCGIT2024/my-portfolio/raw/refs/heads/projects/jason-drifter/docs/projects/jason-drifter/v05/Lake-Return-v05-Builder.zip), extract it and open **Jason-Drifter-v05.html** in Chrome or Edge. The ZIP contains just [this self-contained HTML file](Jason-Drifter-v05.html). The HTML runs locally. Only the resulting VPKs go into Deadlock Mod Manager.

This experimental version builds on [0.4](../README.md). It has passed synthetic resource tests. It still needs verification with the private costume archive, the current game files and live animation. No raw game files are included.

## Costume

![Paint on neutral test material. The shoulder yoke, worn hem and repaired sleeve are on the left. The two knees are on the right.](costume-samples.png)

These crops show the paint after BC7 encoding and decoding on a sample atlas. The browser displays your own decoded crops once you build the costume. Lighting and texture stretch will differ in the game.

1. Select your original **Jason-Drifter-v04-Mods.zip** or **Jason-Drifter-v04.vpk**. Keep that copy.
2. Leave **New paint + separate knees + coat adjustment** selected. Choose **Build costume**, wait for the readback and choose **Save costume VPK**.
3. Quit Deadlock. Disable the 0.4 body and any competing Drifter model. In [Deadlock Mod Manager](https://docs.deadlockmods.app/using-mod-manager/library) use **Mods Library → Add Local Mod** to import **Jason-Drifter-v05.vpk** and enable it. The existing 0.4 movement, quick swing and portraits can stay enabled.
4. In Sandbox, check the lower front opening from the side and behind during a run, crouched turn, jump, mantle and quick melee. Look at the thigh nearest the camera on each side.

The jacket has a lake and pine camp patch, pulled stitches, a repaired sleeve, a broken waterline and frayed hem. The denim has worn folds, dirt at the cuffs, an open tear on one knee and a stitched patch on the other. The tears and seams are painted. The new fit moves selected lower coat vertices and adjusts normals across four levels of detail. Bone weights stay unchanged.

| Costume option | Use |
|---|---|
| New paint + separate knees + coat adjustment | First trial for lower front clipping |
| New paint + separate knees, original fit | Compare the original coat shape with the same artwork |
| Paint only, unchanged mesh | Retain the full original model, including the shared knee UVs |

Use just one body at a time. The contact estimate uses spheres fitted to the resting trousers. Even a zero result can miss intersections during movement.

## Optional firing effect

![Ivory Wake texture showing chevrons and mask vents on three trails](ivory-wake.png)

The [tracked Drifter settings](https://github.com/SteamTracking/GameTracking-Deadlock/blob/03a825eb5ac38751e6a3d45fc8d0f2313a48b724/game/citadel/pak01_dir/scripts/abilities.vdata#L174363-L174581) specify three projectiles, a hit-once flag across the group and separate left and right tracer particles. The artwork is a visual cue. It does not measure the collision volume. The builder leaves the gameplay definitions, hitboxes, timings and particle motion alone.

1. In the builder, click **Choose citadel folder** and select Deadlock’s `game/citadel` folder. This grants read access. The tool reads the archive index and linked resources. It writes no files into the game folder.
2. If the folder button is missing, select **pak01_dir.vpk** and choose **Build firing effect**. If asked for numbered archives, select the index and those files together, then build again. A self-contained **drifter_dir.vpk** works only if it contains both particle systems and the needed textures.
3. Save **Jason-Ivory-Wake-v05.vpk** and import it as its own local mod. Check both hands, single shots and sustained fire in Sandbox. If each trail shows multiple copies, rebuild with **One streak per sheet** and replace the first effect. If the new design loses contrast, disable just this package.

The two original particle paths are the only public overrides. The tool follows their compiled RERL dependencies, checks matching names in the KV3 v5 LZ4 string table and redirects verified beam links into a private `jason05` folder. It also clones the optional glow child when it points to a known beam. An unrelated effect using the original texture keeps its original art. Unsupported formats or missing links stop the build. The game can tint or repeat the sheet.

## Revert

Quit the game. Disable both 0.5 entries. Re-enable the original 0.4 body, then restart. No change to the game archives or the other 0.4 entries is required.

## Reproduce the checks

The HTML contains the full source in its two script tags. The test runner reads those same tags. Use Node.js 22 or newer in this directory. No dependencies are required.

```sh
node test.mjs
node test.mjs "/path/to/Jason-Drifter-v04.vpk"
```

The first command exercises the controls with a simulated DOM, 435 reconstructed garment landmarks, vertex compression, four synthetic levels of detail, material masks, texture encoders, LZ4, resource redirection, inline and numbered archives, missing segments and damaged checksums. The optional second command checks the exact private input and runs all three costume options in memory. Neither command installs a mod. A real browser, the manager and Deadlock remain separate checks.

The vertex codec follows the [meshoptimizer](../src/vertexcodec.cpp) format. Its MIT notice is in the HTML.
