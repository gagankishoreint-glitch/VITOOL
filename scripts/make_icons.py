#!/usr/bin/env python3
"""Render VITOOL's icons (blue rounded square + white V) as PNGs.

No third-party imaging library needed: pixels are computed directly
and encoded with zlib. Re-run after changing the artwork:
    python3 scripts/make_icons.py
"""
import math
import os
import struct
import zlib

OUT = os.path.join(os.path.dirname(__file__), "..", "extension", "icons")


def dist_to_segment(px, py, ax, ay, bx, by):
    dx, dy = bx - ax, by - ay
    if dx == 0 and dy == 0:
        return math.hypot(px - ax, py - ay)
    t = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
    return math.hypot(px - (ax + t * dx), py - (ay + t * dy))


def pixel(u, v):
    """RGBA at unit coords (u,v in [0,1])."""
    # rounded-rect clip (transparent corners)
    r = 0.22
    cu = min(max(u, r), 1 - r)
    cv = min(max(v, r), 1 - r)
    if math.hypot(u - cu, v - cv) > r + 0.001:
        return (0, 0, 0, 0)
    # vertical VTOP-blue gradient
    top = (0x36, 0x8F, 0xCF)
    bottom = (0x1B, 0x63, 0xA8)
    t = v
    bg = tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(3))
    # soft top highlight
    if v < 0.35:
        f = (0.35 - v) / 0.35 * 0.12
        bg = tuple(min(255, int(c + (255 - c) * f)) for c in bg)
    # white V (two strokes)
    half = 0.085
    d = min(
        dist_to_segment(u, v, 0.24, 0.26, 0.50, 0.76),
        dist_to_segment(u, v, 0.50, 0.76, 0.76, 0.26),
    )
    if d <= half:
        return (255, 255, 255, 255)
    return (bg[0], bg[1], bg[2], 255)


def render(size):
    ss = 3  # supersampling for antialiasing
    rows = []
    for y in range(size):
        row = bytearray()
        row.append(0)  # PNG filter: none
        for x in range(size):
            r = g = b = a = 0
            for sy in range(ss):
                for sx in range(ss):
                    u = (x + (sx + 0.5) / ss) / size
                    v = (y + (sy + 0.5) / ss) / size
                    pr, pg, pb, pa = pixel(u, v)
                    r += pr * pa
                    g += pg * pa
                    b += pb * pa
                    a += pa
            # r,g,b hold sum(c*a); a holds sum(a). Un-premultiply.
            if a:
                row += bytes((min(255, r // a), min(255, g // a), min(255, b // a),
                              a // (ss * ss)))
            else:
                row += bytes((0, 0, 0, 0))
        rows.append(bytes(row))
    return b"".join(rows)


def chunk(kind, data):
    return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data) & 0xFFFFFFFF)


def write_png(path, size):
    sig = b"\x89PNG\r\n\x1a\n"
    ihdr = chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0))
    idat = chunk(b"IDAT", zlib.compress(render(size), 9))
    iend = chunk(b"IEND", b"")
    with open(path, "wb") as f:
        f.write(sig + ihdr + idat + iend)
    print("wrote", path)


def main():
    os.makedirs(OUT, exist_ok=True)
    for size in (16, 48, 128):
        write_png(os.path.join(OUT, "icon%d.png" % size), size)


if __name__ == "__main__":
    main()
