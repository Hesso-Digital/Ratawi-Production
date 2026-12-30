# CPF-1 v3 element to geometry

Generator: `assets/blender/build_cpf1_v3.py`
Output: `public/models/cpf1.glb`

The drone video has no true overhead and no GPS. The 02:15 high oblique is the layout master. Shared style and scale live in `assets/blender/plant_style.py`, measured from `build_models_v2.py`. The pad is the v2 concrete `#77736b`. Model size is about 14.2 x 11.3 file units. The flare sits at the far end of the central road; the inspect point in `src/scene/world.ts` is model `(0.15, 4.85)`. Compass directions in the footage are unknown; positions follow the 02:15 frame: camp in the foreground, central road to the flare, main tank farm and ponds on the left, second tank pair and small vessel rows on the right.

Night theme, emissive node names, +Y up, origin at base centre, meshopt and WebP stay the same as the current GLB.

The striped red and yellow stacks visible in the CPF-1 focus view are AG-25, not CPF-1. They come from `public/models/ag25.glb`, loaded by `src/scene/models/FieldModels.tsx`. The CPF-1 camera frames both plants. CPF-1 itself has a plain lattice flare, a separate lattice tower and a white stack. The drone footage has no striped stacks, so those AG-25 stacks were left unchanged.

Audit pass: camp stays on the near side of the 02:15 master. Camp, tank farm, process, vessels, construction and the flare pit are separate plots with sand and roads between them. The flare pit stays on the inspect point in `src/scene/world.ts`; the process area, tank farm and pond were moved away from it so open ground sits between the pit and the plant.

## Mapping

| Element | Confidence | Treatment | Geometry |
|---|---|---|---|
| Site outline | Low | Approximate | Spread of rectangular plots divided by roads and low walls, with open sand between camp, tank farm, process and flare pit. The continuous outer fence is omitted because the real outer boundary is not visible. |
| Flare stack and pit | High | Build as seen | Dark riser, shorter lattice support, top platform, flame, feeder pipes, walled and fenced pit, kept on the existing flare inspect point and separated from the process plots by open ground. |
| Main tank farm | High | Build as seen | Three yellow tanks in separate bunds: one smaller with a conical roof, two larger with shallow dome roofs, stairs and railings. |
| Second tank group | High | Build as seen, size approximate | Two matching yellow tanks with conical roofs and side ladders, closer to the process buildings. Crop 03 confirms the conical roofs. |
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
| Camp and admin buildings | High | Build as seen | Walled cabin compounds, long multi-span roof building with open bays, two-storey flat-roof block. Cabin count is representative. Camp sits on the near side of the 02:15 master. |
| Process buildings | Medium | Approximate | Beige and grey buildings, white modular units, open-sided shelters. |
| Construction | Medium | Approximate foundations as seen | Two circular ring foundations, one rectangular footing slab, laydown stacks, one crane. |
| Boundary walls | Medium | Approximate | Low light walls around plots, tank bunds and the flare pit; fences at the pit, pond and pipe corridor. |

## Planned versus built audit

Source: CPF1-elements.md Confidence table, Model treatment column.

| Element | Planned treatment | What was built | Status | Reason |
|---|---|---|---|---|
| Site outline | Approximate, use plot plan if available | One v2 concrete pad with camp, tank farm, process, vessels, construction and flare pit arranged from the 02:15 master | Approximated | No plot plan or true overhead. Outer boundary is hidden by haze, so the continuous outer wall is left off. |
| Flare stack and pit | Build as seen | Dark riser, shorter lattice support, platform, smaller flame, feeder pipes, walled and fenced pit at the far end of the central road | Done | Crops 11 and 12. The inspect point in `src/scene/world.ts` was moved to the flare at the end of the road. |
| Main tank farm | Build as seen | Three yellow tanks in separate bunds: smaller conical roof, two larger shallow dome roofs, stairs and railings | Done | Crops 01 and 02. The dashboard CPF-1 view shows all three tanks and their bunds. |
| Second tank group | Build as seen, size approximate | Two yellow tanks with conical roofs and side ladders, on their own plot | Done | Crop 03 shows conical roofs, not shallow domes. Exact diameter and height are unknown, so size stays approximate. |
| Small yellow vessels | Build two rows, rear row approximate | Front row of 6 and rear row of 6 | Approximated | Front count is clear. Rear row is about 6; overlap hides the exact count. |
| Tank total | Build 3 + 2 + 6 and an approximate second small row | 3 main tanks, 2 second-group tanks, 6 + 6 small vessels | Approximated | Five large or medium tanks are certain. Small-vessel total is probably about 12. |
| Dark lined pond | Build as seen | Rectangular dark pond, liner, fence, inlet pipe | Done | Crop 14. Depth is unknown and not modelled. |
| Other ponds | Approximate | One blue rectangular pond and one irregular dark pond | Approximated | Distant and soft in crop 15. |
| Central road | Build as seen | Paved road from the camp gate, curved junction, striped crossing, gate barrier | Done | Crop 18. Width is approximate. |
| Road grid | Approximate | Central road plus cross roads and side roads dividing the plots | Approximated | Full grid extent is hidden by haze. |
| Pipe racks and corridors | Approximate | Elevated process racks and a ground-level fenced corridor of 5 lines with a 90 degree turn | Approximated | Exact pipe counts and rack tiers are not readable. |
| Process columns | Build visible columns, keep others generic | One prominent yellow column with platforms, one second yellow column, two inclined vessels | Approximated | Total column count is unknown. Extra columns were not invented. |
| White stack | Build as seen, function generic | Segmented light stack, open top, dark openings, base equipment, separate smaller vent | Done | Crop 08. Function stays generic. |
| Lattice tower | Build as seen, generic function | Tall narrow lattice tower with a reddish lower frame, separate from the flare | Done | Crops 07 and 20. Identity is uncertain, so function stays generic. |
| Camp and admin buildings | Build as seen | Walled cabin compound, multi-span hall with open bays, two-storey block, placed on the near side | Done | Crop 13. Cabin count is representative, not a full inventory. |
| Process buildings | Approximate | Beige and grey buildings, white modular units, open-sided shelter | Approximated | Buildings overlap; total count and hidden footprints are unclear. |
| Construction | Approximate foundations as seen | Two circular foundations, rectangular footing slab, laydown pipes, one crane | Approximated | Intended equipment and foundation depths are unknown. |
| Boundary walls | Approximate | Low walls around plots, bunds and the flare pit; fences at pit, pond and corridor | Approximated | Full site-wall extent is not visible. |

## Left out on purpose

- Spheres and black tanks from the old stylized pad (not in the drone footage).
- Striped stacks (not in the CPF-1 footage; the ones in the focus view belong to AG-25).
- Exact sizes, heights, compass, underground pipes, and a surveyed outer boundary.
- Extra process columns beyond the visible ones.

## Drop-in nodes kept

`InletValve_1`, `InletValve_2`, `InletValve_3`, `Flame_Core`, `Flame_Tip`, `Pilot`, `AviationLights`, `MastLights`, `WindowLights`, `TankLights`, `SodiumLights`, `cpf1_Body`, `cpf1_Dressing`.
