# Noncombat movement review

Compared to the v0.3 branch snapshot, all seven revised runs hold the mask closer to the pelvis in plan view. Mean horizontal head sway across these clips fell 11.2%, from 1.108 to 0.984 model units. Idle, SE, S and SW kept their poses. All 311 samples across 11 clips were decoded and checked.

| Running direction | Previous head offset | Revised head offset | Previous sway | Revised sway |
|---|---:|---:|---:|---:|
| N | 13.78 | 11.14 | 1.076 | 0.972 |
| NE | 13.36 | 11.05 | 1.065 | 0.933 |
| E | 17.35 | 13.66 | 1.233 | 1.147 |

## Changes retained

The profile views showed an exaggerated forward hunch, especially when strafing. The original posture fit only measured the forward component. A second coordinate search used the horizontal length of the mean head-to-pelvis vector. The two art targets of 11.15 units forward and 13.50 east leave room to lean into a run. They are subjective, independent of any engine specification. The cost sums squared target errors with a small penalty for uneven spine distribution. The search evaluated 41 samples including repeats, with 7 improvements beyond the starting pose. The gain and exponent were 2.25 and 0.89375.

A constant tilt alone raised head sway in the east run from 1.233 to 1.290. A smaller per-frame correction of 0.4 degrees per unit of excursion reversed that regression. The search log includes this correction. The remaining NE to E pose gap grew from 7.718 to 7.992. Turning their correction axes toward each other by 10, 12.5, 14, 15 and 20 degrees gave gaps of approximately 7.769, 7.728, 7.706, 7.693 and 7.644. The first passing pair at 14 degrees preserved more of the original direction than the larger edits. These adjustments followed the common search. Final readback includes both.

## Checks and limits

- All ten idle-to-run and eight adjacent-direction pose comparisons stayed level or improved. These compare eight upper-body joints by RMS distance at corresponding samples, using the first idle frame. Runtime blending and inverse kinematics still need game testing.
- Root, pelvis, legs, ankles, toe balls and foot attachments matched exactly. The low-foot step measures peak horizontal travel between consecutive samples within 1.5 units of each marker's minimum height. It includes the natural motion of in-place clips. No new drift was introduced in these tracks. World contact depends on game movement. The original SE foot loop gap of 3.032 units remains.
- Duration, events, synchronization data and helper alignment checks passed. Peak head and wrist rotation matrix element changes were under 0.00027 after encoding. Shoulder yaw changed by at most 2.23 degrees. Wrist swing relative to each shoulder held within 0.001 unit. Wrist clearance uses five points on each thigh, so it cannot rule out surface intersections.
- Small tradeoffs remain. NE peak wrist speed rose 3.28%. Slow forward upper-body loop gap rose from 0.102 to 0.103 units. Its incoming versus outgoing velocity difference rose from 30.72 to 31.79 units per second. Both gaps measure the worst sampled joint.

To reproduce, run `python movement_study.py /path/to/v03-build` from the newer staged build after posture generation. The earlier build must contain its original kit/posture-scores.csv and stance directory. The script writes the three movement CSVs to the current directory. Distances use model units, sway uses RMS around each clip mean, and speeds use seconds.
