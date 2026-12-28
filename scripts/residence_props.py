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

        # Continuous vertex lighting instead of horizontal bands on rounded parts.
        rings = max(5, min(14, n // 2))
        def light(lat, j):
            return .72 + .38*sin(lat) - .19*cos(lat)*cos(tau*j/n)
        lat = -1.48
        a = row(lat)
        face(a, c, .34)
        for i in range(rings):
            top = (i+1)*2.96/rings - 1.48
            b = row(top)
            for j in range(n):
                face([a[j-1],a[j],b[j],b[j-1]], c,
                     [light(lat,j-1),light(lat,j),light(top,j),light(top,j-1)])
            a,lat = b,top
        face(a,c,1.1)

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
        # Hands are drawn on the dial at runtime.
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

    # One metre wide. Every profile is built bottom to top. Keep the
    # perimeter continuous at material transitions, including the hem.
    def profile(x, y, rows, fabric=False):
        prev = None
        for z, w, d, radius, c in rows:
            row = []
            for i, (sx, sy) in enumerate([(1, 1), (-1, 1), (-1, -1), (1, -1)]):
                for j in range(9):
                    a = (i + j / 8) * pi / 2
                    u = sx * (w - radius) + radius * cos(a)
                    v = sy * (d - radius) + radius * sin(a)
                    row.append((x + u, y + v, z))
            if prev is None:
                face(row[::-1], c, .42)
            else:
                for j in range(len(row)):
                    k = .82 + .12 * (row[j][1] - y) / d - .06 * (row[j][0] - x) / w
                    face([prev[j-1], prev[j], row[j], row[j-1]], c, k)
            prev = row
        if fabric:
            # Use the clean linen area, never the painted feet or pillow.
            paint("103_2", row, [(.42 + (u-x)*.028, .58 + (v-y)*.012) for u,v,_ in row])
        else:
            face(row, c)


    def nightstand():
        profile(0,0,[
            (.16,5.88,7.88,.65,"412324"),(.78,5.88,7.88,.65,wood),
            (1.04,6.5,8.5,.92,"713822"),(1.25,6.5,8.5,.92,gold),
            (1.43,6.45,8.45,.87,"653327"),(12.38,6.45,8.45,.87,"8c492c"),
            (12.55,6.7,8.7,1.12,"582a23"),(12.82,6.8,8.8,1.22,bronze),
            (13,6.94,8.94,1.36,cream),(13.53,6.94,8.94,1.36,"e6cb9c"),
            (13.7,6.74,8.74,1.16,cream)
        ])
        for h in (4.44,9.74):
            shell(0,8.45,h,[
                (0,11.7,5,.28,ink),(.13,11.56,4.86,.26,"5b3027"),
                (.34,11.18,4.48,.21,"a55d39"),(.34,10.37,3.67,.17,"8d4128"),
                (.23,10.06,3.36,.14,"573025")
            ])
            for x in (-1.65,1.65):
                rod((x,8.68,h),(x,9.52,h),.22,bronze,12)
            rod((-1.86,9.52,h),(1.86,9.52,h),.24,gold,16)
        # Walnut receiver, brass grille, inset glass dial and knurled knobs.
        shell(0,0,16.29,[
            (-2,10.4,4.8,.6,ink),(-1.6,11,5.16,.71,wood),
            (1.97,11,5.16,.71,"8b4326"),(2.13,10.78,4.94,.64,gold),
            (2.22,10.43,4.58,.58,ink),(2.26,10.1,4.26,.5,"492728")])
        for i in range(7):
            box(-4.55+i*.44,2.32,14.58,.22,.18,3.41,bronze)
        shell(1.74,2.26,17.04,[(0,6.03,1.96,.19,black),(.16,5.86,1.85,.13,gold),
                              (.16,5.63,1.62,.12,bronze),(.1,5.5,1.53,.11,"132633")])
        for x in (-.37,3.86):
            for a,b,r,col in [(2.26,2.42,.84,ink),(2.42,2.81,.69,bronze),(2.81,2.87,.58,gold),(2.87,2.9,.46,"5c3728")]:
                rod((x,a,15.18),(x,b,15.18),r,col,20)
            box(x+.13,2.91,15.31,.085,.06,.31,cream)
        for x in (.91,1.77,2.63):
            box(x,2.39,14.91,.59,.44,.49,cream)
        for j in range(8):
            box(j*.68-2.4,0,18.87,.31,2.51,.035,ink)

    def dorm_bed():
        # The feet terminate under the rail. Inset brass ferrules have a
        # small shoulder at each end instead of passing through the frame.
        for k in [-1, 1]:
            for m in [-1, 1]:
                profile(11.35*k, 24*m, [
                    (.16,.79,.79,.23,"4a2822"), (.35,.83,.83,.26,bronze),
                    (.52,.83,.83,.26,gold), (.6,.81,.81,.24,"643420"),
                    (2.58,.98,.98,.32,wood), (2.76,1.05,1.05,.34,bronze),
                    (2.93,1.05,1.05,.34,gold), (3,1,1,.28,"5d3023")
                ])
        profile(0, 0, [
            (3,12.65,25.65,1.12,"41202a"), (3.32,13,26,1.45,"5b2920"),
            (3.56,13,26,1.45,"bc8943"), (3.66,12.94,25.94,1.4,"efcc85"),
            (3.78,12.85,25.85,1.32,"56241e"), (6.92,12.85,25.85,1.32,"914226"),
            (7.06,13.1,26.1,1.58,"592718"), (7.36,13.14,26.14,1.62,"a46736"),
            (7.55,13,26,1.48,"dfae68"), (7.55,12.7,25.7,1.18,"60301e")
        ])

        # The moulded crown spans the entire headboard, with mitred ends.
        prev = None
        for j in range(25):
            x = j - 12
            h = 17.8 + 4.6 * (1 - (x / 12)**2)
            rim = [(x,y,z) for y,z in [
                (-25.92,7.55),(-25.92,h-.28),(-25.72,h),(-24.42,h),
                (-24.16,h-.26),(-24.16,h-.65),(-24.35,h-.83),
                (-24.54,h-.83),(-24.54,h-1.38),(-24.33,h-1.61),
                (-24.33,h-1.86),(-24.57,h-2.13),(-24.57,7.55)
            ]]
            if prev:
                for i,c in enumerate(["452621","733522",bronze,"edc078","ffde94",
                                      "bd8047","572a22","673427","9c5930","ffcd73",
                                      "a26c3b","51201b","8b482d"]):
                    face([prev[i-1],rim[i-1],rim[i],prev[i]],c)
            if j in [0,24]:
                face(rim,"7b4329")
            prev = rim

        profile(0,.55,[
            (7.55,11.84,24.38,1.2,"968679"), (7.7,12.25,24.8,1.6,"dbcbaf"),
            (8.07,12.52,25.05,1.88,cream), (8.35,12.54,25.07,1.9,"c4b59f"),
            (8.5,12.52,25.05,1.88,"fff0d8"), (10.93,12.52,25.05,1.88,"fff4e1"),
            (11.24,12.46,25,1.82,"c7bfae"), (11.36,12.48,25,1.82,cream),
            (11.75,12.29,24.84,1.64,cream),(12.06,11.79,24.32,1.14,"fff4eb")
        ])
        profile(0,6.35,[
            (11.43,12.4,19.22,1.63,"697184"),(11.51,12.88,19.63,2.1,"94a2b6"),
            (11.68,12.98,19.72,2.2,"cbd7e7"),(11.82,12.99,19.74,2.21,"5f708e"),
            (12.36,12.94,19.7,2.17,"a8bedb"),(12.96,12.6,19.36,1.84,"bccfe7"),
            (13.32,12.12,18.88,1.36,"d1ddf0"),(13.48,11.5,18.26,.74,"dfe9f5")
        ], True)
        profile(0,-10.45,[
            (13.48,11.49,1.43,.59,"7b8496"),(13.56,11.77,1.65,.65,"cad3e3"),
            (13.86,11.67,1.6,.6,"eff2fc"),(13.99,11.35,1.36,.41,"fff9ec")
        ])
        # A sewn pillow with a rolled seam, rounded shoulders and a shallow
        # central depression. Both sides close against the mattress.
        profile(0,-18.67,[
            (12.06,7.8,3.43,1.68,"acb3c4"),(12.36,9.05,4.35,1.8,"d4ddea"),
            (12.92,9.64,4.78,1.55,"f7f4ef"),(13.05,9.8,4.94,1.55,"a8b4cb"),
            (13.17,9.64,4.78,1.55,"e0eaf7"),(13.99,9.22,4.43,1.94,"eef2ff"),
            (14.7,8.44,3.9,2.3,"f3f8ff"),(15.15,7.6,3,2.46,"fbfcff"),
            (15.28,6.4,2.18,1.9,"ffffff"),(15.12,4.6,1.43,1.23,"e4eaf6")
        ])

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
            h = 7.34 + .34*sin(j * 17)
            c = (["c72828","e43d27","b32525"],["89a735","87b244","a8bd4f"])[index][j%3]
            # Deep crate insert supports the fruit. Outer rows clear the staves.
            ball(x,y,h,2.96,3.16,3.08,c,14)
            rod((x,y,h+2.76),(x+.48,y,h+3.73),.145,"63352a",7)
            k = 1 if j%2 else -1
            face([(x+.25,y,h+3.38),(x+k*.91,y+.68,h+3.6),
                  (x+k*2.01,y+.5,h+3.44),(x+k*1.23,y-.36,h+3.24)],"4a8032")
        box(0,0,1.51,26,22,3.08,"723620")
        for k in (-1,1):
            for u in (-12,12):
                for z in (2.75,6.76):
                    rod((u,12.48*k,z),(u,12.69*k,z),.24,bronze,8)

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

    def arch(span):
        for j in range(28):
            a = j * pi / 28
            b = (j + 1) * pi / 28
            for i in range(2):
                u = span * cos(a)
                v = span * cos(b)
                l = 63 + 12 * sin(a)
                r = 63 + 12 * sin(b)
                if i == 0:
                    face([(u, -2, l), (v, -2, r), (v, 2, r), (u, 2, l)], bronze)
                for k in [-1, 1]:
                    h1, h2 = (l + 1.4, r + 1.4) if i else (l, r)
                    t1, t2 = (83, 83) if i else (l + 1.4, r + 1.4)
                    face(
                        [(u, 2 * k, h1), (v, 2 * k, h2), (v, 2 * k, t2), (u, 2 * k, t1)],
                        "362433" if i else gold,
                    )


    return SimpleNamespace(
        rod=rod, ball=ball, profile=profile, shell=shell,
        monitor=monitor,
        camera=camera,
        clock=clock,
        chair=chair,
        pot=pot,
        bin=bin,
        lamp=lamp,
        pipes=pipes,
        dorm_bed=dorm_bed,
        nightstand=nightstand,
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
