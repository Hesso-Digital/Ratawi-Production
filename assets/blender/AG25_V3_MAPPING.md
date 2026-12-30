# AG-25 v3 element to geometry mapping

Generator: `assets/blender/build_ag25_v3.py` (AG-25 only). v2 scripts and `cpf1.glb` are unchanged.

Layout master: drone overhead `DJI_20261221062945_0011_W`. Stored overhead top points roughly northwest; building compound is north of the process compound and the flare pit is south. Model frame: Blender +X east, +Y north, +Z up; glTF export is +Y up. File units match the existing drop-in (scene scale 0.3). The laid-out site is then scaled in plan to about 8.0 by 8.4 file units so RT-36 stays outside the AG-25 model box and the focus camera still frames the plant.

Confidence treatments follow `AG25-elements.md`. Counts stay at what the notes confirm.

| Element | Treatment | Geometry |
|---|---|---|
| Process compound outline | Build as seen | Paved rectangle, rounded corners, long axis east-west |
| Perimeter road | Build as seen | Dark asphalt loop with rounded corners |
| Outer berms and walls | Build as seen, heights approximate | Two-step light berm outside the road; red line along the outer road edge |
| U-turn access road | Build as seen | Oval asphalt loop with gravel island on the north edge, near the pad centreline |
| Building compound | Approximate | North rectangle: round lawn, a few white flat-roof blocks, one cabin row, perimeter wall. Building count is not exact (oblique only) |
| Pipe bridge | Build as seen | Elevated trestle rack west of the pad centre, from the north pad edge to the building compound, yellow crossover stairs |
| Main pipe rack | Build as seen, pipe count approximate | Elevated spine along the pad, about 8 parallel pipes, yellow stair crossovers |
| Pipe rack branch | Build as seen | 90 degree turn at the west end, run south along the west edge, second turn east, exit across the south road |
| Three white roofed units | Build as seen | Three matching ribbed white roof boxes on the north side of the rack, west half |
| Fin fan cooler banks | Build as seen, bays approximate | South of the rack: 4 by 6 grid on the west, elevated 4 by 8 grid on legs east of centre |
| Horizontal vessels | Build one, leave others out | One light grey horizontal cylinder on saddles, east of the blue skids, long axis north-south |
| Tall columns | Build two as seen | Plain grey column with ring platforms (taller) and a second column inside an open lattice frame. No third column |
| Blue equipment row | Build as seen | Three parallel blue skids on concrete pads, east of the long cooler bank and west of the vessel |
| Top process modules | Build as seen | Three repeated trains north of the rack, centre-east, with stairs and red pipe runs |
| Lower left rows | Approximate | One blue skid, a bank of 6 small grey cylinders, two yellow framed skids. Trailer and loose items left out. Cylinder count is uncertain |
| Small sheds | Keep generic | A few light roof boxes on open paving |
| Flare stack and pit | Build as seen | Plain stack with ladder and flame, walled rectangular pit, stepped outer berm, south of the pad |
| Vent stack enclosure | Approximate | Grey stack with rounded top and ladder line inside a simple walled rectangle, southwest of the pad |
| No large storage tanks | Leave tanks out | No spheres and no vertical storage tanks |

## Named nodes kept for the app

`GasLights`, `MastLights`, `AviationLights`, `Flame_Core`, `Flame_Tip`, `Pilot`, `SodiumLights`. Flame pivots sit at the flame base so the existing Y flicker still grows upward.

## Left out (not visible)

Exact sizes, absolute heights, rack tier count, hidden equipment sides, underground pipes, and the interior of the building compound from above.
