"""Offline ray-traced floor lighting for the residential floor, in plan coordinates."""

import bpy
import math
import struct
import zlib
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from shapely import contains_xy


def png(path, pixels):
    # Raw data (no colour profile or gamma transformation).
    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))

    h, w = pixels.shape[:2]
    raw = b"".join(b"\0" + row.tobytes() for row in pixels)
    path.write_bytes(
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", struct.pack(">2I5B", w, h, 8, 2, 0, 0, 0))
        + chunk(b"IDAT", zlib.compress(raw, 9))
        + chunk(b"IEND", b"")
    )


def blur(a, passes):
    for _ in range(passes):
        for axis in (0, 1):
            a = (np.roll(a, 1, axis) + 2 * a + np.roll(a, -1, axis)) * 0.25
    return a


def bake(path, rooms, windows, lamps, origin, scale, sconces=()):
    bpy.context.view_layer.update()
    verts, polys = [], []
    for obj in bpy.context.scene.objects:
        if obj.type != "MESH" or obj.name in ("Horizon", "Lights") or obj.name.startswith(("Door_", "Handle_")):
            continue
        mesh = obj.data
        offset = len(verts)
        verts.extend(obj.matrix_world @ v.co for v in mesh.vertices)
        polys.extend([i + offset for i in p.vertices] for p in mesh.polygons)
    tree = BVHTree.FromPolygons(verts, polys)
    cast = tree.ray_cast
    print("Lighting: tracing the floor against", len(polys), "polygons", flush=True)
    # Two stacked RGB data planes, one texel per plan unit (4 cm).
    width, height = 1792, 1024
    x = np.arange(width, dtype=np.float32) + origin[0] - width / 2 + 0.5
    y = np.arange(height, dtype=np.float32) + origin[1] - height / 2 + 0.5
    X, Y = np.meshgrid(x, y)
    walk = np.zeros_like(X, dtype=bool)
    warmth = np.full_like(X, 0.22)
    for name, (area, *_) in rooms.items():
        inside = contains_xy(area, X, Y)
        walk |= inside
        if name.startswith("Quarto") or name in ("Refeitorio", "Convivencia", "Elevador"):
            warmth[inside] = 0.95
        if name in ("Enfermaria", "WC0", "WC1", "Lavanderia", "Cozinha", "Banho"):
            warmth[inside] = 0.04
    power = np.zeros_like(X)
    tubes = np.zeros_like(X)
    source = np.zeros_like(X, dtype=np.int32)
    for i, (cx, cy, z, r, w, d, kind) in enumerate(lamps):
        c, s = math.cos(r), math.sin(r)
        # Work only inside this light's local tile.
        region = np.s_[
            max(0, int(cy - y[0]) - 164) : int(cy - y[0]) + 164,
            max(0, int(cx - x[0]) - 164) : int(cx - x[0]) + 164,
        ]
        a = X[region] - cx
        b = Y[region] - cy
        u = abs(a * c + b * s)
        v = abs(b * c - a * s)
        tubes[region] = np.maximum(tubes[region], np.clip(1.8 - np.maximum(u - w / 2, v - d / 2), 0, 1))
        radius = 41 if kind == "hall" else 62
        if kind == "ring":
            radius = 38
        level = np.exp(-((u / (radius + w * 0.35)) ** 2 + (v / (radius + d * 0.35)) ** 2))
        source[region][level > power[region]] = i
        power[region] = np.maximum(power[region], level)
    day = np.zeros_like(X)

    def point(x, y, z):
        return Vector(((x - origin[0]) * scale, (origin[1] - y) * scale, z * scale))

    # Light enters through each real aperture. Trace only as far as its pane,
    # retaining the shadows of the mullions, curtains and nearby furniture.
    for cx, cy, r, w in windows:
        c, s = math.cos(r), math.sin(r)
        a = X - cx
        b = Y - cy
        depth = b * c - a * s
        across = a * c + b * s - depth * 0.39
        mask = walk & (depth > 30) & (depth < 117) & (abs(across) < w / 2)
        for j, i in zip(*np.nonzero(mask)):
            p = point(float(x[i]), float(y[j]), 0.52)
            t = float(across[j, i])
            q = point(cx + t * c, cy + t * s, float(depth[j, i]) * 0.62)
            d = q - p
            if cast(p, d, d.length + 0.006)[0] is None:
                day[j, i] = 1 - 0.003 * depth[j, i]
    print("Lighting: window projections ready", flush=True)
    ceiling = []
    for cx, cy, z, r, w, d, kind in lamps:
        c, s = math.cos(r), math.sin(r)
        ceiling.append(
            [
                point(cx + a * w * c - b * d * s, cy + a * w * s + b * d * c, z - 2.3)
                for a, b in [(-0.28, 0.28), (0.28, -0.28), (-0.21, -0.23), (0.21, 0.23)]
            ]
        )
    floor = np.zeros_like(X)
    occlusion = np.ones_like(X)
    axes = [Vector((math.sin(i * math.tau / 6), math.cos(i * math.tau / 6), 0.55)) for i in range(6)]
    for j in range(height):
        for i in np.flatnonzero(walk[j]):
            p = point(float(x[i]), float(y[j]), 0.52)
            exposed = 0
            for q in ceiling[source[j, i]]:
                ray = q - p
                if cast(p, ray, ray.length)[0] is None:
                    exposed += 1
            floor[j, i] = 0.25 * exposed
            ao = 0.0
            for direction in axes:
                distance = cast(p, direction, 0.59)[3]
                if distance is not None:
                    ao += 1 - distance / 0.59
            occlusion[j, i] = 1 - ao / 6
    floor = blur(floor, 3)
    day = blur(day, 1)
    occlusion = blur(occlusion, 2)
    bounced = blur(warmth, 32)
    hub = np.hypot(X - 915, Y - 618)
    power = np.maximum(power, 0.95 * np.exp(-((hub / 43) ** 2)))
    bounced = np.maximum(bounced, np.clip((150 - hub) / 42, 0, 1) * 0.79)
    # Confine amber spill to the gallery side of shared bedroom walls.
    gallery=contains_xy(rooms['Galeria'][0],X,Y)
    for x0,y0 in sconces:
        region=np.s_[int(y0-y[0])-54:int(y0-y[0])+55,int(x0-x[0])-54:int(x0-x[0])+55]
        delta=(X[region]-x0)**2+(Y[region]-y0)**2
        glow=np.exp(-delta/495)*gallery[region]
        bounced[region]=np.maximum(bounced[region],glow)
        power[region]=np.maximum(power[region],glow*.89)
    shadow = np.stack((floor, day, occlusion), axis=-1)
    overhead = np.stack((power, bounced, blur(tubes, 1)), axis=-1)
    png(path, np.round(np.clip(np.vstack((shadow, overhead)), 0, 1) * 255).astype(np.uint8))
    print("Lighting: baked", int(walk.sum()), "floor samples for", len(lamps), "lamps", flush=True)
