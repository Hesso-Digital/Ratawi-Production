"""Meshopt-compress the CPF-1 v3 GLB into public/models/cpf1.glb.

Usage:
  python3 assets/blender/post_cpf1_v3.py <raw_glb> [gltf_transform_bin]
"""
import json
import os
import struct
import subprocess
import sys

ROOT = os.getcwd()
RAW = sys.argv[1]
GT = sys.argv[2] if len(sys.argv) > 2 else "/tmp/gltf-tools/node_modules/.bin/gltf-transform"
OUT = os.path.join(ROOT, "public", "models", "cpf1.glb")
REQUIRED = [
    "InletValve_1",
    "InletValve_2",
    "InletValve_3",
    "Flame_Core",
    "Flame_Tip",
    "Pilot",
    "AviationLights",
    "MastLights",
    "WindowLights",
    "TankLights",
    "SodiumLights",
    "cpf1_Body",
]


def gltf_json(path):
    b = open(path, "rb").read()
    n = struct.unpack("<I", b[12:16])[0]
    return json.loads(b[20 : 20 + n])


subprocess.check_call([GT, "meshopt", RAW, OUT, "--level", "high"])
j = gltf_json(OUT)
names = [n.get("name") for n in j.get("nodes", [])]
missing = [r for r in REQUIRED if r not in names]
print("wrote", OUT, os.path.getsize(OUT))
print("nodes", names)
print("images", [im.get("mimeType") for im in j.get("images", [])])
print("required", j.get("extensionsRequired"))
if missing:
    raise SystemExit("missing nodes: " + ", ".join(missing))
if os.path.getsize(OUT) > 3_000_000:
    raise SystemExit("cpf1.glb is over 3 MB")
