"""Solid furnishings for the residential floor. Coordinates in plan units, +Y faces the viewer."""

from math import cos, sin, tau, pi
from types import SimpleNamespace
from mathutils import Vector


def fixtures(face, box, disk, paint):
    ink = "18151f"
    steel = "676676"
    silver = "c1c0bd"
    cream = "fff1d5"
    bronze = "aa8450"
    black = "292633"
    gold = "e1b667"
    wood = "793820"

    def rod(a, b, r, c, n=8, end=None):
        a, b = Vector(a), Vector(b)
        axis = (b - a).normalized()
        u = axis.orthogonal().normalized()
        v = axis.cross(u)
        ring = [u * cos(i * tau / n) + v * sin(i * tau / n) for i in range(n)]
        s = [a + t * r for t in ring]
        e = [b + t * (r if end is None else end) for t in ring]
        face(s[::-1], c, 0.54)
        face(e, c)
        for i, t in enumerate(ring):
            light = 0.65 + 0.32 * t.z - 0.19 * t.x + 0.09 * t.y
            face([s[i - 1], s[i], e[i], e[i - 1]], c, light)

    def ball(x, y, h, rx, ry, rz, c, n=10):
        def row(a):
            return [
                (x + rx * cos(a) * cos(tau * i / n), y + ry * cos(a) * sin(tau * i / n), h + rz * sin(a))
                for i in range(n)
            ]

        a = row(-1.32)
        face(a, c, 0.28)
        for i, t in enumerate([-0.73, 0, 0.73, 1.32]):
            b = row(t)
            for j in range(n):
                face(
                    [a[j - 1], a[j], b[j], b[j - 1]],
                    c,
                    [0.29, 0.52, 0.84, 1.1][i] * (0.85 - 0.19 * cos(tau * j / n)),
                )
            a = b
        face(a, c, 1.12)

    # Cross sections run from the back through the bevel to the recessed front.
    def shell(x, y, z, sections):
        last = None
        for d, w, h, ch, c in sections:
            a = w / 2
            b = h / 2
            rim = [
                (x + u, y + d, z + v)
                for u, v in [
                    (-a + ch, b),
                    (a - ch, b),
                    (a, b - ch),
                    (a, -b + ch),
                    (a - ch, -b),
                    (-a + ch, -b),
                    (-a, -b + ch),
                    (-a, b - ch),
                ]
            ]
            if last is None:
                face(rim[::-1], c, 0.7)
            else:
                for j, k in enumerate([0.86, 1.19, 0.91, 0.72, 0.53, 0.42, 0.57, 0.68]):
                    face([last[j - 1], last[j], rim[j], rim[j - 1]], c, k if d != prev else 0.94)
            prev = d
            last = rim
        face(last, c)

    def monitor():
        # Recessed olive CRT, 1.2 m across. The rear remains readable from the corridor.
        shell(
            0,
            0,
            10,
            [
                (-2, 21, 13, 1, black),
                (-1.4, 22, 14, 1, "989077"),
                (2, 29, 18, 0.95, "776952"),
                (2.16, 29.5, 18.4, 0.98, ink),
                (2.48, 29.5, 18.4, 0.98, ink),
                (2.58, 30, 19, 1, "a69974"),
                (6.6, 30, 19, 1, "bdac86"),
                (7.1, 29.1, 18, 0.8, "eed8a5"),
                (7.1, 21.4, 14.1, 0.57, "bfae89"),
                (6.54, 20.5, 13.2, 0.55, "706347"),
                (6.54, 19.9, 12.6, 0.57, ink),
                (6.68, 19.35, 12, 0.75, "222734"),
            ],
        )
        for k in [-1, 1]:
            box(12.61 * k, 7.13, 7.1, 2.48, 0.19, 5.9, "584d3d")
            for j in range(8):
                box(12.61 * k, 7.27, 7.4 + j * 0.68, 2, 0.18, 0.34, ink)
            for j in range(5):
                box(k * 15, 3 + j * 0.61, 8, 0.11, 0.28, 6.8, "483f33")
            for h in [2.6, 17.4]:
                rod((k * 13, 7, h), (k * 13, 7.24, h), 0.24, steel)
        for j in range(13):
            box(j - 6, -2, 6, 0.42, 0.19, 7, ink)
        box(0, 7.13, 1.4, 5, 0.17, 0.85, "85735a")
        box(0, 7.24, 1.6, 3, 0.08, 0.22, cream)
        box(11.6, 7.15, 3, 1.6, 0.28, 0.86, black)
        box(11.6, 7.32, 3.25, 0.9, 0.12, 0.35, "ff1749")
        box(0, 0, 17, 6, 3, 3, ink)
        # Glass highlight, clipped to the recessed screen.
        face([(-9.3, 6.71, 15.2), (-9.3, 6.71, 10.5), (2, 6.71, 15.8), (-8.9, 6.71, 15.8)], "303544")
        face([(-7, 6.71, 4.2), (9.2, 6.71, 9), (9.2, 6.71, 4.7), (9, 6.71, 4.2)], "1b1e28")

    def camera():
        disk(0, 0, 29, 3, ink, 3, 12)
        disk(0, 0, 26, 2.4, silver, 3, 12)
        disk(0, 0, 15, 1, steel, 12, 10)
        disk(0, 0, 17, 1.34, silver, 6, 12)
        for h in [15, 23, 25]:
            disk(0, 0, h, 1.55, black, 0.75, 10)
        rod((-3, 0, 14), (3, 0, 14), 2.2, steel, 12)
        for k in [-1, 1]:
            rod((3 * k, 0, 14), (3.5 * k, 0, 14), 1.35, ink)
            rod((3 * k, 0, 14), (3 * k, -2, 9), 0.66, silver)
        shell(
            0,
            0,
            7,
            [
                (-7, 6, 5, 0.6, ink),
                (-6.4, 8, 7, 0.7, "c7c58d"),
                (4.5, 8, 7, 0.7, "99955a"),
                (5, 7.4, 6.4, 0.6, cream),
                (5, 7.1, 6.1, 0.5, ink),
            ],
        )
        for k in [-1, 1]:
            for j in range(5):
                box(4 * k, -5 + j * 0.92, 6, 0.14, 0.43, 2.8, black)
            box(k * 4, 2, 6.2, 0.18, 2, 1.9, bronze)
        for a, b, r, c in [
            (5, 6, 2.8, steel),
            (6, 8.1, 2.55, ink),
            (8, 8.62, 2.65, silver),
            (8.62, 8.9, 2.33, black),
            (8.9, 9, 1.84, "102039"),
            (9, 9.12, 0.93, "5e9aba"),
        ]:
            rod((0, a, 7), (0, b, 7), r, c, 16)
        ball(-0.55, 9.17, 7.66, 0.42, 0.15, 0.42, cream, 6)
        ball(2.7, 5.2, 9.2, 0.35, 0.42, 0.35, "ff2244", 6)
        for a, b in [((0, -1, 18), (0, -6, 15)), ((0, -6, 15), (0, -8, 11)), ((0, -8, 11), (0, -6, 8))]:
            rod(a, b, 0.38, ink, 6)

    def clock():
        for a, b, r, c in [(-1, 0.5, 8.8, black), (0.5, 1.25, 8.6, bronze), (1.25, 1.55, 8.25, ink)]:
            rod((0, a, 8.8), (0, b, 8.8), r, c, 40)
        for i in range(40):
            p = [(0, 1.6, 8.8)] + [
                (7.96 * cos(t * tau / 40), 1.6, 8.8 + 7.96 * sin(t * tau / 40)) for t in [i, i + 1]
            ]
            paint("135_14", p, [(0.5 + x / 17.2, 0.5 - (h - 8.8) / 17.2) for x, y, h in p])
        for x, z in [(-3.4, 11.4), (4.1, 13.1)]:
            rod((0, 1.64, 8.8), (x, 1.64, z), 0.21, ink)
        rod((0, 1.65, 8.8), (0, 1.99, 8.8), 0.61, gold)

    def chair(material):
        c, seat = [(wood, "f4ddbf"), (steel, "303749"), ("83939b", "438a84")][material]
        for k in [-1, 1]:
            for m in [-1, 1]:
                rod((k * 6, m * 5.9, 0.38), (k * 5.3, m * 4.8, 12), 0.7, c)
                disk(k * 6, m * 5.9, 0.29, 0.74, ink, 1, 8)
            rod((k * 5.3, 4.8, 11), (k * 5.3, 7.6, 25), 0.74, c)
        box(0, 0, 10, 12, 11, 1.9, c)
        box(0, 0, 11.7, 11.6, 10.5, 1.25, seat)
        for i in range(4):
            box(0, 5.53 + i * 0.63, 15 + i * 3, 10.6, 1, 1.72, c)
            box(0, 5.53 + i * 0.63, 16.67 + i * 3, 10.6, 1, 0.15, "c18a54" if not material else silver)

    def pot():
        rod((0, 0, 0.36), (0, 0, 10), 4.5, "614331", 12, 6.5)
        disk(0, 0, 9, 6.8, ink, 2, 12)
        disk(0, 0, 10, 7, bronze, 0.7, 12)
        disk(0, 0, 11, 6, "473028", 0.34, 12)
        for i in range(13):
            a = i * 2.4
            r = 7 + i % 4
            h = 22 + i % 5 * 3.6

            def p(s, t, z):
                return (s * cos(a) - t * sin(a), s * sin(a) + t * cos(a), z)

            base = p(1, 0, 10)
            tip = p(r, 0, h)
            mid = p(r * 0.52, 0, h - 2)
            under = p(r * 0.52, 0, h - 3.3)
            rod(base, mid, 0.21, "4c6b2b", 5)
            for k in [-1, 1]:
                edge = p(r * 0.5, k * 2.76, h - 5)
                for a1, b1 in [(base, mid), (mid, tip), (tip, under), (under, base)]:
                    face(
                        [a1, b1, edge],
                        ["88a543", "5b872e", "467043"][i % 3],
                        1.13 if k > 0 and a1 in [base, mid] else 0.53,
                    )

    def bin():
        rod((0, 0, 0.4), (0, 0, 11.5), 3.4, silver, 16, 4.83)
        disk(0, 0, 11, 4.95, steel, 0.66, 16)
        disk(0, 0, 11.7, 4.38, black, 0.1, 16)

    def lamp():
        disk(0, 0, 79, 2.9, black, 4, 12)
        disk(0, 0, 67, 0.27, ink, 13, 8)
        disk(0, 0, 65, 1.3, bronze, 3, 10)
        rod((0, 0, 66), (0, 0, 62), 2, cream, 20, 4.8)
        rod((0, 0, 62), (0, 0, 58), 4.8, "f3dbcf", 20, 10)
        disk(0, 0, 57.6, 10.2, "ae5465", 0.66, 20)
        disk(0, 0, 57.37, 9.78, "fff5d2", 0.25, 20)
        ball(0, 0, 57.3, 2, 2, 1.55, "fffade")

    def pipes():
        for i in range(3):
            z = 33 + 2.8 * i
            y = -1 - i * 3
            rod((0, -30, z), (0, y, z), 0.81, silver)
            rod((0, y, z), (0, y, 82), 0.81, silver)
            ball(0, y, z, 0.96, 0.96, 0.96, steel, 6)
            for h in [48, 72]:
                disk(0, y, h, 1.03, steel, 1.2, 8)
        for h in [48, 72]:
            box(-1.5, -4, h, 1.3, 10, 1.2, black)

    def dorm_bed():
        box(0, 0, 3, 26, 52, 5, wood)
        for k in [-1, 1]:
            for m in [-1, 1]:
                box(12 * k, 25 * m, 0.25, 2, 2, 9, bronze)
            box(12 * k, -25, 8, 2, 2.6, 10, gold)
        box(0, -25, 7, 24, 2, 10, "ba874e")
        for j in range(18):
            a = -12 + j * 24 / 18
            b = a + 24 / 18
            za = 17 + 5 * (1 - (a / 12) ** 2)
            zb = 17 + 5 * (1 - (b / 12) ** 2)
            for k in [-1, 1]:
                y = -25 + k
                face([(a, y, 17), (b, y, 17), (b, y, zb), (a, y, za)], "ba874e")
                rod((a, y, za), (b, y, zb), 0.43, "ffda89", 6)
                rod((a, y, za - 1.2), (b, y, zb - 1.2), 0.13, "673526", 5)
            face([(a, -26, za), (a, -24, za), (b, -24, zb), (b, -26, zb)], gold)
        box(0, 0, 8, 26, 51, 4, cream)
        box(0, 6, 11, 26.65, 38, 2.5, "adbed7")
        box(0, -11, 13.5, 26.68, 4, 0.36, "eef0ff")
        box(0, 23, 13.5, 26.66, 0.67, 0.16, steel)
        for j in range(10):
            for k in range(6):

                def puff(i, m):
                    u = i * 0.2 - 1
                    v = m / 3 - 1
                    return (
                        u * (9 + v * v),
                        -18 + v * (4.4 + 0.66 * u * u),
                        12.5 + 3 * (1 - u * u) * (1 - v * v),
                    )

                face(
                    [puff(j, k), puff(j + 1, k), puff(j + 1, k + 1), puff(j, k + 1)],
                    "e5efff",
                    0.98 - abs(k - 2.5) * 0.06,
                )
        box(0, -18, 12, 18, 8.8, 0.5, "c7d4df")
        paint(
            "103_2",
            [(-13, -8.9, 13.53), (13, -8.9, 13.53), (13, 24.7, 13.53), (-13, 24.7, 13.53)],
            [(0.06, 0.36), (0.81, 0.36), (0.81, 0.81), (0.06, 0.81)],
        )

    def side_table():
        disk(0, 0, 1, 2.5, wood, 15, 12)
        for j in range(3):
            a = j * tau / 3
            rod((0, 0, 3.2), (10 * cos(a), 10 * sin(a), 1), 1.23, wood)
        disk(0, 0, 15, 13.5, wood, 1, 32)
        disk(0, 0, 16, 13.6, bronze, 0.4, 32)
        disk(0, 0, 16.4, 13.3, cream, 0.6, 32)

    def shower():
        # Facing into the wash room (-Y).
        for k in [-1, 1]:
            rod((k * 3, 0, 10), (k * 3, -3, 10), 1.1, steel)
            rod((k * 3, -3, 10), (k * 3, -3.4, 10), 0.84, "2885ab" if k < 0 else "bf4544")
        rod((-3, -2, 10), (3, -2, 10), 0.67, silver)
        rod((4, -1, 11), (4, -1, 29), 0.45, silver)
        rod((4, -1, 25), (4, -4, 31), 0.78, silver)
        rod((4, -4, 31), (4, -5.4, 30), 1.45, steel, 12, 1.85)
        pts = [(0, -2, 10), (-1, -4, 5), (-0.6, -5, 3), (2, -6, 2.1), (5, -5, 3), (6, -4, 8), (4, -3, 25)]
        for a, b in zip(pts, pts[1:]):
            rod(a, b, 0.33, steel, 7)
        disk(0, -23, 0.3, 6, wood, 10, 12)
        disk(0, -23, 10, 6.4, cream, 1.6, 12)
        for i in [1, 8]:
            disk(0, -23, i, 6.1, black, 0.69, 12)

    def hospital_bed():
        for k in [-1, 1]:
            for j in [-1, 1]:
                x = 12 * j
                y = 25 * k
                rod((x - 0.75, y, 1.54), (x + 0.75, y, 1.54), 1.32, ink, 10)
                disk(x, y, 2, 0.67, steel, 20, 8)
            for x in range(-9, 10, 3):
                disk(x, 25 * k, 10, 0.45, silver, 12, 6)
            rod((-12, 25 * k, 22), (12, 25 * k, 22), 0.72, steel)
        box(0, 0, 8, 26, 51, 2, steel)

    def basket():
        for k in [-1, 1]:
            for j in [-1, 1]:
                rod((14 * k, 10 * j, 2), (16 * k, 10 * j, 2), 1.8, ink)
                disk(15 * k, 10 * j, 3, 0.6, steel, 21, 6)
        for h in range(4, 25, 4):
            for k in [-1, 1]:
                box(k * 15, 0, h, 1, 21, 1, steel)
                box(0, 10 * k, h, 31, 1, 1, silver)
        box(0, 0, 4, 30, 20, 1, steel)
        for j in range(4):
            ball(j * 7 - 10, 0, 12 + j % 2 * 3, 6, 9, 6, ["fff0cc", "54add3", "f49a80", "c3badd"][j])

    def washer():
        box(0, 0, 0.25, 36, 32, 42, "b7b9c3")
        box(0, 0, 0.33, 36.2, 32.3, 2, black)
        box(0, 15.6, 3, 35, 1.1, 38, "ebeaea")
        box(0, 16.3, 3, 34.8, 0.42, 6, "c4c2c1")
        paint(
            "139_16",
            [(-17.6, 16.24, 42.2), (17.6, 16.24, 42.2), (17.6, 16.24, 34), (-17.6, 16.24, 34)],
            [(0.01, 0.01), (0.495, 0.01), (0.495, 0.2), (0.01, 0.2)],
        )
        for a, b, r, c in [
            (16, 16.6, 10.9, ink),
            (16.6, 17.2, 10.3, silver),
            (17.2, 18, 9.6, steel),
            (18, 18.4, 8.5, "1e2333"),
        ]:
            rod((0, a, 22), (0, b, 22), r, c, 28)
        ball(0, 18.5, 22, 7.4, 1.16, 7.4, "36475a", 20)
        ball(-3, 19.6, 25, 1.7, 0.17, 1.25, "abb8c9")
        box(-10.4, 17, 20, 1.6, 2, 5, black)
        for j in range(3):
            box(9 + j * 2, 16.4, 33, 0.87, 0.9, 0.84, ["9ada70", "e7c753", "ce4749"][j])

    def laundry():
        for i in range(2):
            y = i * 38
            rod((-66, y, 77), (66, y, 77), 0.59, silver)
            for k in [-1, 1]:
                disk(k * 65, y, 77, 0.58, black, 6, 8)
            for j in range(7):
                x = j * 18 - 54
                c = ["a8dceb", "f2e4d6", "a193c4", "bd5856", "457398", "dedb8e", "62a099"][(j + 2 * i) % 7]
                h = 15 + (j * 5 + i * 3) % 9
                for n in range(7):
                    dy = y + sin(n * 2) * 0.48
                    box(x - 6 + n * 2, dy, 77 - h, 2.1, 1.5, h, c)
                    box(x - 6 + n * 2, dy, 79 - h, 2.1, 1.57, 0.55, cream)
                for k in [-1, 1]:
                    box(x + 4 * k, y, 75, 0.8, 2.4, 3, wood)

    def menu():
        for k in [-1, 1]:
            rod((k * 9, 4, 0.34), (k * 5, 4, 37), 1, wood)
            rod((k * 9, -7, 0.34), (k * 5, 4, 32), 0.82, wood)
        box(0, 4, 10, 19, 2, 24, ink)
        box(0, 4.2, 10.6, 18, 2.3, 22.8, gold)
        box(0, 4.5, 11.2, 16.9, 2, 21.6, "25473f")
        for j in range(6):
            box(-2, 5.6, 14 + j * 2, 7 + j % 3, 0.2, 0.33, cream)
            box(5.4, 5.6, 14 + j * 2, 2, 0.2, 0.33, cream)
        box(0, 5.61, 27.1, 14, 0.24, 0.39, cream)
        box(0, 5.6, 29, 9, 0.23, 1.1, cream)

    def cupboard():
        box(0, 0, 0.31, 63, 13, 58, "9ba8a7")
        for j in range(3):
            x = -21 + j * 21
            box(x, 6.52, 1, 20.45, 0.5, 20, "dbe0d8")
            box(x, 6.92, 15, 7, 1, 0.9, steel)
            box(x, 6.53, 22, 20.45, 0.6, 35, steel)
            box(x, 6.97, 23, 18, 0.5, 33, "32404a")
            for h in [24, 35, 46]:
                box(x, 8, h, 18, 3, 0.68, cream)
                for i in range(4):
                    u = x - 6 + 4 * i
                    c = [cream, "896448", "a1c9cc", "c9b987"][(j + i) % 4]
                    disk(u, 8, h + 0.7, 1.68, c, 6, 8)
                    disk(u, 8, h + 3, 1.71, "f5efe6", 2.1, 8)
                    disk(u, 8, h + 6.7, 1.26, steel, 1.4, 8)

    def crockery():
        for x in [-18, -8, 3]:
            for j in range(4):
                disk(x, 0, j * 0.86, 5.1, steel, 0.6, 16)
                disk(x, 0, j * 0.86 + 0.58, 5.18, "ebe6dc", 0.3, 16)
        for x in [12, 19]:
            disk(x, 0, 0, 3, silver, 5, 16)
            disk(x, 0, 5, 2.7, steel, 0.1, 16)

    def crate(index):
        box(0, 0, 0.5, 28, 24, 1, wood)
        for k in [-1, 1]:
            for j in [-1, 1]:
                box(13 * k, 11 * j, 0.4, 2, 2, 10, bronze)
            for h in [1, 5]:
                box(0, 12 * k, h, 28, 1, 3.4, wood)
                box(14 * k, 0, h, 1, 24, 3.4, wood)
        for j in range(12):
            x = (j % 4) * 6 - 9
            y = (j // 4) * 7 - 7
            h = 8 + sin(j * 17) * 1.3
            ball(x, y, h, 3.45, 3.32, 3.8, ["ca4130", "6f9836", "e4a633"][index], 7)
            rod((x, y, h + 3), (x + 0.71, y, h + 4.87), 0.33, "674432", 5)

    def faucet():
        disk(0, 0, 0, 1.53, steel, 1, 10)
        disk(0, 0, 1, 0.81, silver, 6, 10)
        rod((0, 0, 6), (0, 6, 6), 0.85, silver)
        disk(0, 6, 4, 0.84, steel, 2.55, 10)
        rod((-2.5, 0, 7), (2.5, 0, 7), 0.54, steel)

    def lockers():
        box(0, 0, 0.26, 98, 19, 56, steel)
        for i in range(6):
            x = (i - 2.5) * 16
            for j in range(4):
                z = 2 + j * 13.28
                box(x, 9.72, z, 15.66, 0.88, 12.94, "c6c6bf")
                paint(
                    "141_10",
                    [
                        (x - 7.8, 10.22, z + 12.8),
                        (x + 7.8, 10.22, z + 12.8),
                        (x + 7.8, 10.22, z),
                        (x - 7.8, 10.22, z),
                    ],
                    [(0.04, 0.55), (0.94, 0.55), (0.94, 0.98), (0.04, 0.98)],
                )
                box(x + 6, 10.45, z + 4.4, 2.2, 0.6, 3.7, steel)
                rod((x + 6, 10.66, z + 6.4), (x + 6, 11.46, z + 6.4), 0.77, "ff6543")
                for k in range(3):
                    box(x, 10.26, z + 9 + k * 0.78, 5, 0.14, 0.28, "51505a")

    def bench():
        for k in [-1, 1]:
            for j in [-1, 1]:
                box(6 * k, j * 23, 0.3, 2, 3, 11, wood)
            box(0, k * 23, 8, 16, 2, 2, bronze)
        for i in range(4):
            x = i * 4.4 - 6.6
            box(x, 0, 10, 4.1, 57, 2, "b77949")
            paint(
                "135_15",
                [(x - 2, -28.5, 12.04), (x + 2, -28.5, 12.04), (x + 2, 28.5, 12.04), (x - 2, 28.5, 12.04)],
                [(0, 0), (0.19, 0), (0.19, 1), (0, 1)],
            )

    def grille():
        for i in range(15):
            x = -35 + i * 5
            box(x, 0, 0, 0.76, 1, 54, black)
            if i == 14:
                continue
            for h in range(0, 50, 5):
                rod((x, 0.5, h), (x + 5, 0.5, h + 5), 0.37, "494658", 4)
                rod((x, 1, h + 5), (x + 5, 1, h), 0.37, "514b52", 4)
        for k in [-1, 1]:
            box(1.49 * k, 1.63, 22, 2.8, 0.81, 9, steel)
            rod((k, 2.33, 23), (k, 2.33, 29), 0.5, ink)

    def arch():
        for j in range(28):
            a = j * pi / 28
            b = (j + 1) * pi / 28
            for i in range(2):
                u = 45 * cos(a)
                v = 45 * cos(b)
                l = 53 + 19 * sin(a)
                r = 53 + 19 * sin(b)
                if i == 0:
                    face([(u, -2, l), (v, -2, r), (v, 2, r), (u, 2, l)], bronze)
                for k in [-1, 1]:
                    h1, h2 = (l + 1.4, r + 1.4) if i else (l, r)
                    t1, t2 = (83, 83) if i else (l + 1.4, r + 1.4)
                    face(
                        [(u, 2 * k, h1), (v, 2 * k, h2), (v, 2 * k, t2), (u, 2 * k, t1)],
                        "362433" if i else gold,
                    )
        for k in [-1, 1]:
            box(45.4 * k, 0, 53, 0.8, 4, 30, black)

    return SimpleNamespace(
        monitor=monitor,
        camera=camera,
        clock=clock,
        chair=chair,
        pot=pot,
        bin=bin,
        lamp=lamp,
        pipes=pipes,
        dorm_bed=dorm_bed,
        side_table=side_table,
        shower=shower,
        hospital_bed=hospital_bed,
        basket=basket,
        washer=washer,
        laundry=laundry,
        menu=menu,
        cupboard=cupboard,
        crockery=crockery,
        crate=crate,
        faucet=faucet,
        lockers=lockers,
        bench=bench,
        grille=grille,
        arch=arch,
    )
