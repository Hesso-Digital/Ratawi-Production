"""Meshopt-compress the AG-25 v3 GLB into public/models/ag25.glb and check node names.

Usage: python3 assets/blender/post_ag25_v3.py <raw_dir> <tools_dir>
Does not touch cpf1.glb or any other model.
"""
import json
import os
import struct
import subprocess
import sys

ROOT = os.getcwd()
RAW, TOOLS = sys.argv[1], sys.argv[2]
SRC = os.path.join(RAW, "ag25.glb")
DST = os.path.join(ROOT, "public", "models", "ag25.glb")
REQUIRED = ["GasLights", "MastLights", "Flame_Core", "Flame_Tip", "Pilot", "AviationLights", "SodiumLights"]


def gltf_json(path):
    b = open(path, "rb").read()
    n = struct.unpack("<I", b[12:16])[0]
    return json.loads(b[20 : 20 + n])


def run(cmd):
    r = subprocess.run(cmd, cwd=TOOLS, capture_output=True, text=True)
    if r.returncode:
        print(r.stdout, r.stderr)
        raise SystemExit(f"failed: {' '.join(cmd)}")
    return r.stdout


run(["npx", "gltf-transform", "meshopt", SRC, DST, "--level", "high"])
j = gltf_json(DST)
names = [x.get("name") for x in j.get("nodes", [])]
missing = [r for r in REQUIRED if r not in names]
print("nodes", [n for n in names if n])
print("materials", [m.get("name") for m in j.get("materials", [])])
print("images", [(im.get("mimeType"), im.get("name")) for im in j.get("images", [])])
print("ext", j.get("extensionsRequired"))
print("bytes", os.path.getsize(DST))
print("missing", missing)
if missing:
    raise SystemExit("missing required nodes")
validate = os.path.join(ROOT, "assets", "blender", "validate.js")
if os.path.exists(os.path.join(TOOLS, "validate.js")):
    print(run(["node", "validate.js", DST]))
elif os.path.exists(validate):
    # validate.js expects to be run with gltf-validator on NODE_PATH from the tools dir
    env = os.environ.copy()
    env["NODE_PATH"] = os.path.join(TOOLS, "node_modules")
    r = subprocess.run(["node", validate, DST], cwd=TOOLS, capture_output=True, text=True, env=env)
    print(r.stdout or r.stderr)
