# Jason / Drifter 0.2

Experimental client-side mod for the Drifter resources in your uploaded drifter_dir.vpk. Build the VPKs locally using the instructions below. Game files and exported project artifacts are excluded from source control.

## Test in order

1. Close Deadlock. Disable the older Jason packages, the reference VPK and competing Drifter overrides. Leave the game's original files intact.
2. In Deadlock Mod Manager, open **Mods Library → Add Local Mod**. Import **Jason-Drifter-v02.vpk**, name it and enable it. Start the modded game. In Sandbox check the head, chest, jacket, gloves and boots in idle, running, airborne and charged-melee poses. Check the back from the normal play camera and inspect the model from farther away.
3. Close the game and add **Jason-Quick-Swing-v02.vpk** separately. Keep the base enabled. Compare both quick attacks at level, upward and downward aim and in the air. Check the recovery and transition into idle. Charged melee still uses the game clip.
4. Close the game again and add **Jason-Portraits-v02.vpk** if desired. Check the card and small icon. Some UI states only appear during play.
5. If a problem appears, disable the last addition and restart. Disable all three and restart to revert. An engine update may change resource paths, animation contracts or model layout.

## Files in the separate project kit

- Jason-Revision-Brief.md contains the design review and reusable prompt. Jason-Comparison.jpg uses the same camera and pose for both versions. LODs.jpg shows front and rear renders at a constant display scale.
- Jason-Drifter.blend and Jason-Drifter.glb both include six actions on 79 animation joints. In Blender 4.3 the timeline runs from idle (0–120) to the original charged hit (121–146), original quick 1 and 2 (147–167 and 168–198), and the revised quick 1 and 2 (199–219 and 220–250). The 2,048-square color texture is embedded and provided as atlas.png.
- Portraits.png shows the standard, critical, gloat, vertical and small images. Seven compiled textures cover six views because one small portrait has two formats. The background, abilities, sound, voice lines and gameplay scripts remain unchanged.
- inventory.csv lists the 3,141 original entries. overrides.csv lists the four base, six motion and seven portrait resources. melee.csv and melee-wrists.csv map 26 original melee clips and 538 pose samples. motion-comparison.csv compares the previous and revised optional clips. Its prop measurements use the same 0.1 reference point for both versions. Rotation values are degrees between successive authored samples. Displacements use Source coordinates.
- The `src` directory contains the generator and resource packer for this specific archive. It builds from the Python geometry definitions. Editing the Blender scene alone will not change a rebuilt VPK.

## Offline verification

All three archives passed CRC, path and resource read-back checks. The model retains the source rig, attachments, physics, original hitbox metadata and external animation graph links. The replacement mesh is rendered through the body group with both stock heads suppressed. We decoded the packed indices, position, joint mapping, weights, normal and UV attributes for comparison. Each detail level was simplified independently.

| Distance level | Referenced vertices | Triangles |
| --- | ---: | ---: |
| Near | 13,604 | 23,108 |
| 1 | 9,688 | 16,175 |
| 2 | 6,180 | 9,819 |
| Far | 3,667 | 5,607 |

These are active model counts. Underlying compiled buffers retain the original capacity, with unused space padded. They do not establish a frame-rate improvement. Rendered comparisons use decoded mesh data with offline lighting. The video interpolates local joint rotations for slow motion and briefly holds frame 4.

All six revised animation files retain their original durations, frame counts, root and lower-body motion, sync and event data. Start and end poses were checked within compression tolerance. The right hand leads at sample 4 in all six. The two directional quick 2 clips already use the right hand and remain original. The largest per-sample rotation across the six modified clips fell from 91.19 to 55.19 degrees. This describes offline poses. Actual game blending, IK, material rendering, distance culling, UI cropping and compatibility require in-game testing. The installed game supplies shared resources.

## Rebuild on Linux

Use a fresh copy of the `src` folder. Place the supplied archive at upload/drifter_dir.vpk within it. The scripts are specific to this trusted input. Use Python 3 with NumPy, SciPy and Pillow 13, g++, liblz4.so.1 and Blender 4.3. Run with assertions enabled.

```sh
mkdir -p kit
export OPENBLAS_NUM_THREADS=1
g++ -O2 -fPIC -shared vertexcodec.cpp indexcodec.cpp simplifier.cpp -o opt.so
g++ -O3 -fPIC -shared render.cpp -o render.so
python3 inventory.py
python3 clips.py
python3 skin.py
python3 quick_override.py
python3 make.py
python3 readback.py
python3 portraits.py
python3 verify.py
python3 gltf.py --compare
blender -b --python-exit-code 1 -P blender_stage.py -- kit/Jason-Drifter.glb kit/Jason-Drifter.blend
```

## References and credits

- [Deadlock Mod Manager local imports](https://docs.deadlockmods.app/using-mod-manager/library)
- [Deadlock Mod Manager VPK parser](https://github.com/deadlock-mod-manager/deadlock-mod-manager/blob/1a63872bff84e710498f5645c93c95224ec20380/packages/vpk-parser/src-rs/parser.rs)
- [ValveResourceFormat](https://github.com/ValveResourceFormat/ValveResourceFormat) for BinaryKV3, VBIB and AnimGraph 2 format references.
- [meshoptimizer](https://github.com/zeux/meshoptimizer) by Arseny Kapoulkine. The bundled codec source carries its MIT license in meshoptimizer.h.
- User-supplied character references and Drifter resource archive. This is an unofficial fan prototype.
