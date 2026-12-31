"""Writes src/lib/world.json, the countries of the map, from Natural Earth 5.1.2 (public domain).

  python scripts/world.py ne_110m_admin_0_countries.geojson

https://github.com/nvkelso/natural-earth-vector/blob/v5.1.2/geojson/ne_110m_admin_0_countries.geojson
"""

import hashlib
import json
import math
import sys
from pathlib import Path

SHA256 = "6866c877d39cba9c357620878839b336d569f8c662d3cfab4cb1dbe2d39c977f"
WIDTH = 2000
A1, A2, A3, A4 = 1.340264, -0.081106, 0.000893, 0.003796


def project(longitude, latitude):
    """Equal Earth: every country has its true share of the area."""
    angle = math.asin(math.sqrt(3) / 2 * math.sin(math.radians(latitude)))
    a2 = angle * angle
    a6 = a2**3
    down = 9 * A4 * a2 * a6 + 7 * A3 * a6 + 3 * A2 * a2 + A1
    x = 2 * math.sqrt(3) * math.radians(longitude) * math.cos(angle) / (3 * down)
    return x, angle * (A4 * a2 * a6 + A3 * a6 + A2 * a2 + A1)


def main():
    source = Path(sys.argv[1]).read_bytes()
    if hashlib.sha256(source).hexdigest() != SHA256:
        sys.exit("This is another file.")
    # Without the Antarctic, which no report is about.
    features = [one for one in json.loads(source)["features"] if one["properties"]["ISO_A2_EH"] != "AQ"]
    scale = WIDTH / (2 * project(180, 0)[0])
    top = max(project(0, y)[1] for one in features for ring in rings(one) for _, y in ring)

    def place(point):
        x, y = project(*point)
        return round(x * scale + WIDTH / 2), round((top - y) * scale)

    shapes, height = [], 0
    for one in features:
        path = ""
        for ring in rings(one):
            points = [place(point) for point in ring[:-1]]
            points = [p for i, p in enumerate(points) if p != points[i - 1]]
            if len(points) < 3:
                continue
            height = max(height, *(y for _, y in points))
            path += "M%d %dl" % points[0]
            path += " ".join("%d %d" % (x - a, y - b) for (a, b), (x, y) in zip(points, points[1:]))
            path += "z"
        code = one["properties"]["ISO_A2_EH"]
        shapes.append({"code": None if code == "-99" else code, "path": path.replace(" -", "-")})
    shapes.sort(key=lambda one: one["code"] or "~")
    target = Path(__file__).parent.parent / "src/lib/world.json"
    content = {"width": WIDTH, "height": height, "shapes": shapes}
    target.write_text(json.dumps(content, separators=(",", ":")) + "\n", encoding="utf-8", newline="\n")
    print(len(shapes), "shapes,", target.stat().st_size, "bytes")


def rings(feature):
    shape = feature["geometry"]
    polygons = [shape["coordinates"]] if shape["type"] == "Polygon" else shape["coordinates"]
    return [ring for polygon in polygons for ring in polygon]


main()
