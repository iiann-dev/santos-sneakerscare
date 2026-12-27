#!/usr/bin/env python3
"""Generate the Santos Sneakerscare hero sneaker SVG (side profile, right-facing).

Art direction: 'fotokopi / sablon distro' - chunky simplified poster illustration,
uniform ink outline, halftone texture, screen-print misregistration, no gradients,
no filters, no external refs. Value ladder only.

Outputs: sneaker.svg (dirty), sneaker-clean.svg (same geometry, no sn-dirty group)
"""

INK      = "#0A0A0A"
V1       = "#262626"
V2       = "#555555"
V3       = "#8F8F8F"
V4       = "#D6D6D6"
V5       = "#EDEDED"
V6       = "#FFFFFF"

SW = 9  # uniform ink outline

# ---------------------------------------------------------------- geometry
# Landmarks (1000 x 620 canvas, ground line y=572)
UPPER = (
    "M 150,470 "
    "C 142,406 148,326 182,288 "
    "C 200,264 230,254 258,264 "
    "C 282,296 300,322 322,332 "
    "C 344,330 366,312 386,298 "
    "C 402,288 416,296 422,316 "
    "C 430,336 434,346 438,356 "
    "C 510,382 590,400 668,410 "
    "C 726,418 768,412 806,404 "
    "C 852,394 884,406 894,440 "
    "C 898,452 898,462 896,470 "
    "L 150,470 Z"
)

SOLE = (
    "M 148,470 "
    "C 132,516 144,558 202,564 "
    "L 836,564 "
    "C 892,560 906,516 894,470 "
    "Z"
)

MIDSOLE_LINE = "M 162,518 C 400,532 660,532 884,518"

TREAD = [(238, 546, 238, 564), (312, 548, 312, 564), (386, 549, 386, 564),
         (460, 550, 460, 564), (534, 550, 534, 564), (608, 549, 608, 564),
         (682, 548, 682, 564), (756, 546, 756, 564)]

HEEL_PANEL = (
    "M 150,470 "
    "C 142,406 148,326 182,288 "
    "C 200,264 230,254 258,264 "
    "L 266,300 "
    "C 238,294 216,308 204,338 "
    "C 192,374 190,424 194,470 Z"
)

TOE_CAP = (
    "M 792,410 "
    "C 832,402 862,396 884,416 "
    "C 896,434 898,456 896,470 "
    "L 792,470 Z"
)

LACE_STAY = (
    "M 438,356 "
    "C 505,380 575,400 650,412 "
    "L 636,442 "
    "C 562,430 494,410 428,386 Z"
)

COLLAR_LINE = (
    "M 266,296 C 292,324 312,340 334,344 C 352,338 372,320 384,306"
)

TONGUE_LINE = "M 396,300 C 408,318 418,336 424,352"

SHADE_BAND = (
    "M 150,470 L 886,470 L 886,450 "
    "C 780,440 620,434 470,436 "
    "C 340,438 220,446 150,456 Z"
)

# laces: upper eyelet -> lower eyelet, criss-cross
UPPER_EYELETS = [(455, 364), (500, 378), (545, 390), (590, 400), (632, 408)]
LOWER_EYELETS = [(446, 392), (491, 406), (536, 418), (581, 428), (623, 436)]
LACES = [(UPPER_EYELETS[i], LOWER_EYELETS[i + 1]) for i in range(4)]

# ---------------------------------------------------------------- dirty layer
GRIME_TOE = ("M 800,414 C 834,406 862,400 884,420 C 896,438 898,458 896,470 "
             "L 796,470 C 794,452 796,430 800,414 Z")
GRIME_HEEL = ("M 186,360 C 214,352 244,356 258,372 C 250,404 226,424 196,428 "
              "C 184,410 182,382 186,360 Z")
GRIME_MIDSOLE = ("M 300,498 C 362,490 434,492 476,500 C 434,514 352,514 300,498 Z")

FLECKS = [(772, 452, 6), (800, 462, 4), (832, 450, 5), (858, 464, 3),
          (208, 392, 5), (226, 414, 4), (196, 428, 3),
          (318, 508, 4), (352, 512, 3), (420, 506, 5), (452, 512, 3), (256, 546, 4)]

WEB_ORIGIN = (444, 320)
WEB_RAYS = [(630, 340), (656, 376), (650, 412), (620, 440), (574, 452)]
WEB_ARCS = [
    "M 500,306 Q 512,320 498,332",
    "M 548,314 Q 566,336 548,356",
    "M 592,330 Q 610,360 590,388",
]


def fmt_pts(pts):
    return " ".join(f"{x},{y}" for x, y in pts)


def build(dirty: bool) -> str:
    p = []
    p.append('<?xml version="1.0" encoding="UTF-8"?>')
    p.append('<svg viewBox="0 0 1000 620" xmlns="http://www.w3.org/2000/svg">')

    # ------------------------------------------------------------ defs
    p.append('  <defs>')
    p.append('    <pattern id="sn-p-grime" width="22" height="22" '
             'patternUnits="userSpaceOnUse">')
    p.append(f'      <circle cx="11" cy="11" r="3.4" fill="{V2}"/>')
    p.append('    </pattern>')
    p.append('    <pattern id="sn-p-shadow" width="14" height="14" '
             'patternUnits="userSpaceOnUse">')
    p.append(f'      <circle cx="7" cy="7" r="2.1" fill="{V3}"/>')
    p.append('    </pattern>')
    p.append('  </defs>')

    # ------------------------------------------------------------ misregistration
    p.append('  <!-- sn-misregistration: offset +10/+10 grey duplicate of the '
             'whole silhouette (screen-print out-of-register) -->')
    p.append('  <g id="sn-misregistration" transform="translate(10,10)">')
    p.append(f'    <path d="{UPPER}" fill="{V1}"/>')
    p.append(f'    <path d="{SOLE}" fill="{V1}"/>')
    p.append('  </g>')

    # ------------------------------------------------------------ ground shadow
    p.append('  <!-- sn-halftone-shadow: dot-pattern contact shadow under the sole -->')
    p.append('  <g id="sn-halftone-shadow">')
    p.append(f'    <path d="M 170,566 C 380,586 700,586 880,566 '
             f'C 700,600 360,600 170,566 Z" fill="url(#sn-p-shadow)"/>')
    p.append('  </g>')

    # ------------------------------------------------------------ sole
    p.append('  <!-- sn-sole: chunky midsole+outsole, tread notches, midsole seam -->')
    p.append('  <g id="sn-sole">')
    p.append(f'    <path d="{SOLE}" fill="{V5}" stroke="{INK}" stroke-width="{SW}" '
             'stroke-linecap="round" stroke-linejoin="round"/>')
    p.append(f'    <path d="{MIDSOLE_LINE}" fill="none" stroke="{INK}" stroke-width="6" '
             'stroke-linecap="round"/>')
    for x1, y1, x2, y2 in TREAD:
        p.append(f'    <path d="M {x1},{y1} L {x2},{y2}" fill="none" '
                 f'stroke="{INK}" stroke-width="7" stroke-linecap="round"/>')
    p.append('  </g>')

    # ------------------------------------------------------------ upper
    p.append('  <!-- sn-upper: main upper silhouette -->')
    p.append('  <g id="sn-upper">')
    p.append(f'    <path d="{UPPER}" fill="{V5}" stroke="{INK}" stroke-width="{SW}" '
             'stroke-linecap="round" stroke-linejoin="round"/>')
    p.append('  </g>')

    # ------------------------------------------------------------ heel
    p.append('  <!-- sn-heel: heel counter panel -->')
    p.append('  <g id="sn-heel">')
    p.append(f'    <path d="{HEEL_PANEL}" fill="{V4}" stroke="{INK}" stroke-width="{SW}" '
             'stroke-linecap="round" stroke-linejoin="round"/>')
    p.append('  </g>')

    # ------------------------------------------------------------ toe cap
    p.append('  <!-- sn-toe-cap: front toe panel -->')
    p.append('  <g id="sn-toe-cap">')
    p.append(f'    <path d="{TOE_CAP}" fill="{V4}" stroke="{INK}" stroke-width="{SW}" '
             'stroke-linecap="round" stroke-linejoin="round"/>')
    p.append('  </g>')

    # ------------------------------------------------------------ lace stay
    p.append('  <!-- sn-lace-stay: throat band that carries the eyelets -->')
    p.append('  <g id="sn-lace-stay">')
    p.append(f'    <path d="{LACE_STAY}" fill="{V4}" stroke="{INK}" stroke-width="{SW}" '
             'stroke-linecap="round" stroke-linejoin="round"/>')
    p.append('  </g>')

    # ------------------------------------------------------------ tongue + collar detail
    p.append('  <!-- sn-tongue: collar opening and tongue seam -->')
    p.append('  <g id="sn-tongue">')
    p.append(f'    <path d="{COLLAR_LINE}" fill="none" stroke="{INK}" stroke-width="7" '
             'stroke-linecap="round"/>')
    p.append(f'    <path d="{TONGUE_LINE}" fill="none" stroke="{INK}" stroke-width="6" '
             'stroke-linecap="round"/>')
    p.append('  </g>')

    # ------------------------------------------------------------ laces
    p.append('  <!-- sn-laces: 4 criss-cross laces + eyelets -->')
    p.append('  <g id="sn-laces">')
    for (ax, ay), (bx, by) in LACES:
        p.append(f'    <path d="M {ax},{ay} L {bx},{by}" fill="none" stroke="{INK}" '
                 f'stroke-width="{SW}" stroke-linecap="round"/>')
    for (x, y) in UPPER_EYELETS + LOWER_EYELETS:
        p.append(f'    <circle cx="{x}" cy="{y}" r="5.5" fill="{INK}"/>')
    p.append('  </g>')

    # ------------------------------------------------------------ shading
    p.append('  <!-- sn-shade-halftone: halftone shadow band along the midsole -->')
    p.append('  <g id="sn-shade-halftone">')
    p.append(f'    <path d="{SHADE_BAND}" fill="url(#sn-p-shadow)" opacity="0.75"/>')
    p.append('  </g>')

    # ------------------------------------------------------------ outline pass
    p.append('  <!-- sn-outline: final ink pass over the silhouette -->')
    p.append('  <g id="sn-outline">')
    p.append(f'    <path d="{UPPER}" fill="none" stroke="{INK}" stroke-width="{SW}" '
             'stroke-linecap="round" stroke-linejoin="round"/>')
    p.append(f'    <path d="{SOLE}" fill="none" stroke="{INK}" stroke-width="{SW}" '
             'stroke-linecap="round" stroke-linejoin="round"/>')
    p.append('  </g>')

    # ------------------------------------------------------------ dirty wrapper
    if dirty:
        p.append('  <!-- sn-dirty: single toggle wrapper. Remove this group for the '
                 'clean state; every other layer is byte-identical. -->')
        p.append('  <g id="sn-dirty">')
        p.append('    <!-- sn-grime-mask: halftone + solid grime on toe, heel, midsole -->')
        p.append('    <g id="sn-grime-mask">')
        p.append(f'      <path d="{GRIME_TOE}" fill="url(#sn-p-grime)" opacity="0.9"/>')
        p.append(f'      <path d="{GRIME_HEEL}" fill="url(#sn-p-grime)" opacity="0.9"/>')
        p.append(f'      <path d="{GRIME_MIDSOLE}" fill="{V2}" opacity="0.85"/>')
        p.append('    </g>')
        p.append('    <!-- sn-grime-flecks: loose specks of dirt -->')
        p.append('    <g id="sn-grime-flecks">')
        for cx, cy, r in FLECKS:
            col = V2 if r >= 4 else V3
            p.append(f'      <circle cx="{cx}" cy="{cy}" r="{r}" fill="{col}"/>')
        p.append('    </g>')
        p.append('    <!-- sn-cobweb: one cobweb across the lace area -->')
        p.append('    <g id="sn-cobweb">')
        ox, oy = WEB_ORIGIN
        for (x, y) in WEB_RAYS:
            p.append(f'      <path d="M {ox},{oy} L {x},{y}" fill="none" '
                     f'stroke="{V3}" stroke-width="3" stroke-linecap="round"/>')
        for arc in WEB_ARCS:
            p.append(f'      <path d="{arc}" fill="none" stroke="{V3}" '
                     'stroke-width="3" stroke-linecap="round"/>')
        p.append('    </g>')
        p.append('  </g>')

    p.append('</svg>')
    return "\n".join(p) + "\n"


if __name__ == "__main__":
    import pathlib
    out = pathlib.Path(__file__).parent
    (out / "sneaker.svg").write_text(build(True))
    (out / "sneaker-clean.svg").write_text(build(False))
    print("wrote sneaker.svg", (out / "sneaker.svg").stat().st_size)
    print("wrote sneaker-clean.svg", (out / "sneaker-clean.svg").stat().st_size)
