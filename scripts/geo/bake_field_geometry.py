"""
Bakes Gulmira's 7 Dec 2026 GIS shapefiles (Ar-Ratawi Project / UTM zone 38N,
metres) into src/data/fieldGeo.ts as scene grid coordinates.

Frame: origin at the CPF-1 footprint centroid, +x east, +y south, one grid
unit = WORLD_SCALE (3.9) world units x 290.9 m per world unit = 1134.51 m, so
the scene stays at true scale and matches the DEM (metres from CPF-1).

The wells layer (existing RT wells, AGUP 1 pads) comes from the ALL_Wellpads
sheet of "Coordinates _ Images.xlsx"; the 8 water disposal wells DD01 to DD08
come from AGUP2_WATER_DISP_WELL_PADS_Point (all LOCATION UNCONFIRMED).

Usage: python bake_field_geometry.py <dir with the unzipped SHP folders> <xlsx>
Needs geopandas + pyogrio + shapely. The raw SHP files are not committed.
"""
import glob, json, re, sys, os
import openpyxl
import geopandas as gpd
from shapely.geometry import LineString, MultiLineString

SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(__file__), "..", "..", "src", "data", "fieldGeo.ts")
M_PER_WORLD = 290.9
WORLD_SCALE = 3.9
M_PER_GRID = M_PER_WORLD * WORLD_SCALE
CPF_GRID = (6.2, 6.5)

def shp(pattern):
    f = glob.glob(os.path.join(SRC, "**", pattern), recursive=True)
    assert f, pattern
    return gpd.read_file(f[0], engine="pyogrio")

cpf = shp("CPF1.shp").geometry.iloc[0]
E0, N0 = cpf.centroid.x, cpf.centroid.y

def g(x, y):
    return [round(CPF_GRID[0] + (x - E0) / M_PER_GRID, 4), round(CPF_GRID[1] - (y - N0) / M_PER_GRID, 4)]

def ring(poly, tol=0.0):
    p = poly.simplify(tol, preserve_topology=True) if tol else poly
    pts = list(p.exterior.coords)[:-1]
    return [g(c[0], c[1]) for c in pts]

def chain(geom, start, min_len=20.0, gap=250.0):
    """Walks the as-built pipe pieces (54 CAD fragments) from the end nearest
    `start`, always joining the closest loose end, so the result is one
    continuous centreline CPF-1 -> PS1. Tiny fitting fragments are skipped."""
    parts = [list((c[0], c[1]) for c in p.coords) for p in getattr(geom, "geoms", [geom]) if p.length >= min_len]
    def d(a, b):
        return ((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2) ** 0.5
    best = min(range(len(parts)), key=lambda i: min(d(parts[i][0], start), d(parts[i][-1], start)))
    cur = parts.pop(best)
    if d(cur[-1], start) < d(cur[0], start):
        cur = cur[::-1]
    while parts:
        end = cur[-1]
        i = min(range(len(parts)), key=lambda i: min(d(parts[i][0], end), d(parts[i][-1], end)))
        p = parts[i]
        if min(d(p[0], end), d(p[-1], end)) > gap:
            break
        parts.pop(i)
        cur += p if d(p[0], end) <= d(p[-1], end) else p[::-1]
    return LineString(cur)

def line(geom, tol, start):
    l = chain(geom, start).simplify(tol, preserve_topology=False)
    return [g(c[0], c[1]) for c in l.coords]

conc = shp("TTE_Concession.shp").geometry.iloc[0]
ag25 = shp("AG25.shp").geometry.iloc[0]
spp = shp("SPP_PV_Plant.shp").geometry.iloc[0]
exp24 = shp("AGUP1_Export_PL_24_*.shp").geometry.iloc[0]

# Export line runs CPF-1 -> PS1; orient it so it starts at the CPF-1 end.
exp_pts = line(exp24, 60.0, (E0, N0))
d0 = (exp_pts[0][0] - CPF_GRID[0]) ** 2 + (exp_pts[0][1] - CPF_GRID[1]) ** 2
d1 = (exp_pts[-1][0] - CPF_GRID[0]) ** 2 + (exp_pts[-1][1] - CPF_GRID[1]) ** 2
if d1 < d0:
    exp_pts = exp_pts[::-1]

pads_gdf = shp("AGUP2_Wellpads_Polygon.shp")
pads = []
for _, r in pads_gdf.iterrows():
    name = str(r["NAME"]).strip()
    pads.append({
        "name": name,
        "phase": "2A" if "2A" in str(r.get("Project_Ph", "")) else "2B",
        "centroid": g(r.geometry.centroid.x, r.geometry.centroid.y),
        "footprint": ring(r.geometry),
    })
pads.sort(key=lambda p: p["name"])

# ALL_Wellpads sheet: 83 rows (13 AGUP 2 pads, 8 DD, 45 RT/F wells, 13 AGUP 1
# pads listed with two duplicates, 2 unnamed "N/A" rows which are skipped).
wb = openpyxl.load_workbook(sys.argv[2], data_only=True)
rt_wells, agup1_pads = {}, {}
for row in wb["ALL_Wellpads"].iter_rows(min_row=2, values_only=True):
    no, name, phase, e, n = row[:5]
    if not isinstance(no, (int, float)) or name is None:
        continue
    name = str(name).strip()
    if phase == "AGUP1" and re.fullmatch(r"(RT|F)-\d+", name):
        rt_wells[name] = g(e, n)
    elif phase == "AGUP1" and re.fullmatch(r"PAD-?\d+", name):
        agup1_pads.setdefault("PAD" + re.sub(r"\D", "", name).zfill(2), g(e, n))
rt = [{"name": k, "centroid": v} for k, v in sorted(rt_wells.items(), key=lambda kv: (kv[0][0], int(kv[0].split("-")[1])))]
ag1 = [{"name": k, "centroid": v} for k, v in sorted(agup1_pads.items())]
dd_gdf = shp("AGUP2_WATER_DISP_WELL_PADS_Point.shp")
dd = sorted(
    [{"name": str(r["REF"]).strip(), "centroid": g(r.geometry.x, r.geometry.y)} for _, r in dd_gdf.iterrows()],
    key=lambda d: d["name"],
)
assert len(rt) == 45 and len(ag1) == 13 and len(dd) == 8, (len(rt), len(ag1), len(dd))

data = {
    "origin": {"easting": round(E0, 2), "northing": round(N0, 2)},
    "concession": ring(conc),
    "cpfFootprint": ring(cpf, 8.0),
    "ag25Footprint": ring(ag25),
    "ag25": g(ag25.centroid.x, ag25.centroid.y),
    "spp": ring(spp),
    "exportLine": exp_pts,
    "exportLengthM": round(exp24.length),
    "concessionAreaKm2": round(conc.area / 1e6, 1),
}

def ts(name, v, doc):
    return f"/** {doc} */\nexport const {name} = {json.dumps(v)} as const;\n"

body = [
    "// GENERATED by scripts/geo/bake_field_geometry.py from the client GIS shapefiles",
    "// (7 Dec 2026, Ar-Ratawi Project / UTM 38N). Do not edit by hand; re-run the script.",
    "// Grid frame: +x east, +y south, 1 grid unit = 1134.51 m, CPF-1 footprint centroid at [6.2, 6.5].",
    "",
    "export type GeoGrid = readonly [number, number];",
    "",
    ts("GEO_ORIGIN_UTM38N", data["origin"], "CPF-1 footprint centroid, Ar-Ratawi Project / UTM zone 38N metres."),
    ts("GEO_CONCESSION", data["concession"], f"TTE concession boundary (01 TTE_Concession), {data['concessionAreaKm2']} km2."),
    ts("GEO_CPF1_FOOTPRINT", data["cpfFootprint"], "CPF-1 fence line (03 CPF1), simplified to 8 m."),
    ts("GEO_AG25_FOOTPRINT", data["ag25Footprint"], "AG-25 plot (04 AG25)."),
    ts("GEO_AG25_CENTROID", data["ag25"], "AG-25 plot centroid."),
    ts("GEO_SPP", data["spp"], "SPP solar PV plant outline (05 SPP_PV_SHP)."),
    "export type GeoPad = { readonly name: string; readonly phase: '2A' | '2B'; readonly centroid: GeoGrid; readonly footprint: readonly GeoGrid[] };",
    "",
    f"/** AGUP 2 well pads C to O (02 All_Wells_SHP / AGUP2_Wellpads_Polygon), {len(pads)} pads, about 270 to 360 m across. Centroids match the ALL_Wellpads sheet within metres. */\nexport const GEO_AGUP2_PADS: readonly GeoPad[] = {json.dumps(pads)};\n",
    "export type GeoPoint = { readonly name: string; readonly centroid: GeoGrid };",
    "",
    f"/** Existing AGUP 1 producing wells RT-xx and F-19 (ALL_Wellpads sheet, points inside each wellpad), {len(rt)} wells. */\nexport const GEO_RT_WELLS: readonly GeoPoint[] = {json.dumps(rt)};\n",
    f"/** Existing AGUP 1 pads PAD01 to PAD14 (ALL_Wellpads sheet; no PAD13 in the data), {len(ag1)} pads. */\nexport const GEO_AGUP1_PADS: readonly GeoPoint[] = {json.dumps(ag1)};\n",
    f"/** AGUP 2 water disposal wells DD01 to DD08 (AGUP2_WATER_DISP_WELL_PADS_Point). Every point is marked LOCATION UNCONFIRMED by the client. */\nexport const GEO_DISPOSAL_WELLS: readonly GeoPoint[] = {json.dumps(dd)};\n",
    ts("GEO_EXPORT_LINE", data["exportLine"], f"24 inch export pipeline CPF-1 to PS1, as built 31 Aug 2026 (06 Export_Pipeline_SHP), simplified to 60 m. Length {data['exportLengthM']} m."),
]
open(OUT, "w").write("\n".join(body))
print(json.dumps({k: (len(v) if isinstance(v, list) and k != "ag25" else v) for k, v in data.items()}, indent=1))
print("AG25 offset from CPF grid", [data["ag25"][0] - 6.2, data["ag25"][1] - 6.5], "world", [(data["ag25"][0] - 6.2) * 3.9, (data["ag25"][1] - 6.5) * 3.9])
