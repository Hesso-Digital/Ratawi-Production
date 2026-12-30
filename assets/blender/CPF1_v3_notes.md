# CPF-1 v3 element to geometry

Generator: `assets/blender/build_cpf1_v3.py`
Output: `public/models/cpf1.glb`

The drone video has no true overhead and no GPS. The 02:15 high oblique is the layout master. Model space keeps the current drop-in size (about 15.5 x 12.7 file units) and the existing flare inspect point at model `(-6.4, 4.6)` so the dashboard cameras and hit boxes stay valid. Compass directions in the footage are unknown; positions below are relative to the 02:15 frame (camp and entrance in the foreground, process and flare beyond).

Night theme, emissive node names, +Y up, origin at base centre, meshopt and WebP stay the same as the current GLB.

## Mapping

| Element | Confidence | Treatment | Geometry |
|---|---|---|---|
| Site outline | Low | Approximate | Spread of rectangular plots divided by roads and low walls. Outer fence is a simple light wall; the real outer boundary is not visible. |
| Flare stack and pit | High | Build as seen | Dark riser, shorter lattice support, top platform, flame, feeder pipes, walled and fenced pit, placed at the existing flare inspect point and separated from the process plots. |
| Main tank farm | High | Build as seen | Three yellow tanks in bunds: one smaller with a conical roof, two larger with shallow roofs, stairs and railings. |
| Second tank group | High | Build as seen, size approximate | Two matching yellow tanks with conical roofs and side ladders, closer to the process buildings. |
| Small yellow vessels | Medium | Two rows, rear row approximate | Front row of 6, rear row of 6. |
| Tank total | Medium | 3 + 2 + 6 + 6 | Five large or medium tanks plus two small-vessel rows. |
| Dark lined pond | High | Build as seen | Rectangular dark pond, liner rim, fence, inlet pipe. |
| Other ponds | Medium | Approximate | One blue rectangular pond and one irregular dark pond. |
| Central road | High | Build as seen | Paved road from the camp gate, curved junction and striped crossing. |
| Road grid | Medium | Approximate | Paved cross roads dividing the plots. |
| Pipe racks and corridors | Medium | Approximate | Elevated process racks with a few light pipes; ground-level fenced corridor of about 5 lines with a 90 degree turn. |
| Process columns | Low | Visible columns, others generic | One prominent yellow column with platforms, a second yellow column, two inclined vessels. No invented extra column count. |
| White stack | High | Build as seen, function generic | Segmented light cylinder, open top, dark openings, base equipment, separate smaller yellow vent. |
| Lattice tower | Medium | Build as seen, generic function | Tall narrow lattice tower with a reddish lower frame, separate from the flare. |
| Camp and admin buildings | High | Build as seen | Walled cabin compounds, long multi-span roof building with open bays, two-storey flat-roof block. Cabin count is representative. |
| Process buildings | Medium | Approximate | Beige and grey buildings, white modular units, open-sided shelters. |
| Construction | Medium | Approximate foundations as seen | Two circular ring foundations, one rectangular footing slab, laydown stacks, one crane. |
| Boundary walls | Medium | Approximate | Low light walls around plots, tank bunds and the flare pit; fences at the pit, pond and pipe corridor. |

## Left out on purpose

- Spheres and black tanks from the old stylized pad (not in the drone footage).
- Exact sizes, heights, compass, underground pipes, and a surveyed outer boundary.
- Extra process columns beyond the visible ones.

## Drop-in nodes kept

`InletValve_1`, `InletValve_2`, `InletValve_3`, `Flame_Core`, `Flame_Tip`, `Pilot`, `AviationLights`, `MastLights`, `WindowLights`, `TankLights`, `SodiumLights`, `cpf1_Body`, `cpf1_Dressing`.
