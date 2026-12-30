"""Shared v2 plant style and scale for the CPF-1 and AG-25 generators.

Measured from assets/blender/build_models_v2.py:
  CPF-1 pad 14 x 11 x 0.15, concrete #77736b roughness 0.90
  AG-25 pad 10 x 7.5 x 0.15
  tanks r 1.05 h 1.25, columns h 2.6-4.6, racks z 0.85-0.95 width 0.6-0.7
  CPF-1 flare h 5.6, flame core r 0.28 h 1.3, tip r 0.12 h 0.7
  paint yellow #c29a2e roughness 0.50
  emissive strengths: warm/white 3, red 5, flame core 6, flame tip 8, pilot 5

Both drone generators import these constants so the plants share one ground,
one palette, one roughness set and one level of stylisation.
"""

# Ground and perimeter. Same concrete as the v2 pads.
CONCRETE = "#77736b"
CONCRETE_ROUGH = 0.90
PAD_H = 0.15
BERM = "#6e6a62"
BERM_ROUGH = 0.90
ASPHALT = "#3a3e44"
ASPHALT_ROUGH = 0.86
WALL = "#b7b1a6"
WALL_ROUGH = 0.82
GRAVEL = "#8a8478"

# Painted and metal palette, v2 SURF values.
PAINT_GREY = "#aeb3b8"
PAINT_GREY_ROUGH = 0.52
PAINT_WHITE = "#d3d6d8"
PAINT_WHITE_ROUGH = 0.48
PAINT_YELLOW = "#c29a2e"
PAINT_YELLOW_ROUGH = 0.50
PAINT_YELLOW_DK = "#a88424"
STEEL_DARK = "#4b5157"
STEEL_DARK_ROUGH = 0.58
RACK = "#5c5244"
GALV = "#a3a9ae"
GALV_ROUGH = 0.40
CLADDING = "#c0c5c9"
WALL_CLAD = "#8a9198"
ROOF = "#33475c"
ROOF_ROUGH = 0.50
PIPE_RED = "#8a1d16"
EQUIP_BLUE = "#1f4f86"
CABIN = "#d3d6d8"
BEIGE = "#c4b49a"

# Object scale, file units, close to the v2 visual weight.
TANK_R_LARGE = 0.62
TANK_H_LARGE = 1.05
TANK_R_SMALL = 0.46
TANK_H_SMALL = 0.92
TANK_R_PAIR = 0.42
TANK_H_PAIR = 0.95
VESSEL_R = 0.11
VESSEL_H = 0.38
COLUMN_H = 3.6
COLUMN_H_TALL = 4.2
COLUMN_R = 0.22
BUILDING_H = 0.85
BUILDING_H_TALL = 1.15
RACK_Z = 0.92
RACK_W = 0.52
FLARE_H_CPF = 5.4
FLARE_H_AG = 4.6
FLAME_CORE_R = 0.20
FLAME_CORE_H = 0.85
FLAME_TIP_R = 0.09
FLAME_TIP_H = 0.48
MAST_H = 2.1

# Emissive colours and strengths from v2. Flame geometry is smaller than the
# blown-out v3 cones so the same strengths stay inside the night bloom.
EMIT = {
    "valve": ("#ff3333", 4.0, 1.0),
    "flame_core": ("#ff7a1a", 6.0, 0.9),
    "flame_tip": ("#ffe2a0", 8.0, 0.9),
    "pilot": ("#ff8a3a", 5.0, 1.0),
    "red": ("#ff3333", 5.0, 1.0),
    "white": ("#e6f2ff", 3.0, 1.0),
    "warm": ("#ffd2a0", 3.0, 1.0),
    "sodium": ("#ffae52", 3.0, 1.0),
}
