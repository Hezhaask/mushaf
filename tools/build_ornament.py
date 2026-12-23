"""Draws our own floral ornaments (assets/orn/*.svg). Original artwork, no outside images."""
import math, pathlib
OUT = pathlib.Path(__file__).resolve().parent.parent / 'assets/orn'
G, G2, DK, RO, RO2, CR, GO = '#2E7D4F', '#14532D', '#0E3B20', '#E79AB6', '#C2557F', '#FBF7EA', '#C98A2B'
def petal(r, w): return f'M0 0C{-w} {-r*.35:.1f} {-w} {-r*.8:.1f} 0 {-r}C{w} {-r*.8:.1f} {w} {-r*.35:.1f} 0 0Z'
def flower(x, y, r, n=8):
    o = f'<g transform="translate({x} {y})" stroke="{CR}" stroke-width="1.6">'
    for i in range(n): o += f'<path d="{petal(r, r*.36)}" fill="#8CC39A" transform="rotate({360/n*(i+.5):.1f})"/>'
    for i in range(n): o += f'<path d="{petal(r*.86, r*.3)}" fill="{RO}" transform="rotate({360/n*i:.1f})"/>'
    return o + f'<circle r="{r*.2:.1f}" fill="{RO2}"/><circle r="{r*.08:.1f}" fill="{CR}" stroke="none"/></g>'
def curl(x, y, sx, sy, s=1):
    # one spiral stem with two leaves and a bud; reflected into the four quadrants
    return (f'<g transform="translate({x} {y}) scale({sx*s} {sy*s})" stroke-linecap="round">'
      f'<path d="M0 0C22 -2 34 -20 58 -30C84 -41 112 -32 110 -12C108 4 86 6 82 -8" fill="none" stroke="{CR}" stroke-width="4.5"/>'
      f'<path d="M40 -22C38 -38 48 -48 64 -50C62 -38 54 -28 40 -22Z" fill="#8CC39A" stroke="{CR}" stroke-width="1.6"/>'
      f'<path d="M92 -35C100 -50 116 -53 130 -48C124 -36 110 -30 92 -35Z" fill="{RO}" stroke="{CR}" stroke-width="1.6"/>'
      f'<path d="M24 -8C34 -4 42 -5 50 -12C42 -20 32 -19 24 -8Z" fill="#8CC39A" stroke="{CR}" stroke-width="1.4"/>'
      f'<circle cx="84" cy="-10" r="6.5" fill="{RO2}" stroke="{CR}" stroke-width="1.6"/></g>')
def bud(x, y, a, r=20):
    return f'<g transform="translate({x} {y}) rotate({a})" stroke="{CR}" stroke-width="1.6"><path d="{petal(r*1.5, r*.7)}" fill="{RO}"/><path d="{petal(r, r*.42)}" fill="{RO2}"/></g>'
def banner(W, end):
    H = 150
    a = end
    hole = (f'M{a} 75C{a+26} 66 {a+22} 40 {a+52} 34C{a+66} 31 {a+64} 18 {a+84} 18H{W-a-84}C{W-a-64} 18 {W-a-66} 31 {W-a-52} 34C{W-a-22} 40 {W-a-26} 66 {W-a} 75'
            f'C{W-a-26} 84 {W-a-22} 110 {W-a-52} 116C{W-a-66} 119 {W-a-64} 132 {W-a-84} 132H{a+84}C{a+64} 132 {a+66} 119 {a+52} 116C{a+22} 110 {a+26} 84 {a} 75Z')
    x = (14 + a) / 2 + 4
    half = ''
    for sx in (1, -1):
        for sy in (1, -1): half += curl(x + sx*30, 75, sx, sy, min(1, (a - 40) / 300))
    half += flower(x, 75, 44) + bud(12, 75, 90, 16) + bud(a + 6, 75, -90, 14)
    for cx, cy, r in ((14, 14, 135), (14, 136, 45)): half += bud(cx, cy, r, 13)
    for cy, r in ((14, 180), (136, 0)): half += bud(a + 40, cy, r, 9)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}"><defs><clipPath id="c"><path clip-rule="evenodd" d="M10 10H{W-10}V{H-10}H10ZM0 0{hole}"/></clipPath>'
      f'<g id="h">{half}</g></defs>'
      f'<path fill-rule="evenodd" fill="{G}" d="M10 10H{W-10}V{H-10}H10Z{hole}"/>'
      f'<g clip-path="url(#c)"><use href="#h"/><use href="#h" transform="translate({W} 0) scale(-1 1)"/></g>'
      f'<path d="{hole}" fill="none" stroke="{GO}" stroke-width="7"/><path d="{hole}" fill="none" stroke="{DK}" stroke-width="2"/>'
      f'<path d="M10 10H{W-10}V{H-10}H10Z" fill="none" stroke="{GO}" stroke-width="5"/><path d="M3 3H{W-3}V{H-3}H3Z" fill="none" stroke="{G2}" stroke-width="5"/></svg>')
(OUT/'title.svg').write_text(banner(1620, 400))
(OUT/'title-short.svg').write_text(banner(1200, 290))
# nine-slice border of pages 1 and 2 (three tiles by three, each 160 wide)
side = ''.join(curl(80 + sx*18, 80 + sy*10, sx, sy, .62) for sx in (1, -1) for sy in (1, -1)) + flower(80, 80, 42) + bud(0, 80, 90, 15) + bud(160, 80, -90, 15) + bud(80, 6, 180, 13) + bud(80, 154, 0, 13)
corner = flower(80, 80, 58) + ''.join(bud(80 + 74*math.cos(a), 80 + 74*math.sin(a), math.degrees(a) - 90, 13) for a in [math.pi/4 + math.pi/2*i for i in range(4)])
t = f'<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480" viewBox="0 0 480 480"><defs><clipPath id="k"><path d="M0 0H160V160H0Z"/></clipPath><g id="s" clip-path="url(#k)">{side}</g><g id="o" clip-path="url(#k)">{corner}</g></defs><path fill="{G}" d="M0 0H480V480H0Z"/>'
for x in (0, 320):
    for y in (0, 320): t += f'<use href="#o" transform="translate({x} {y})"/>'
t += '<use href="#s" transform="translate(160 0)"/><use href="#s" transform="translate(160 320)"/><use href="#s" transform="translate(160 160) rotate(90)"/><use href="#s" transform="translate(480 160) rotate(90)"/></svg>'
(OUT/'border.svg').write_text(t)
# page-number cartouche
def cart(W=300, H=92):
    p = f'M14 46C30 40 26 14 52 12H{W-52}C{W-26} 14 {W-30} 40 {W-14} 46C{W-30} 52 {W-26} 78 {W-52} 80H52C26 78 30 52 14 46Z'
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}"><path d="{p}" fill="none" stroke="{G}" stroke-width="6"/><path d="{p}" fill="none" stroke="{GO}" stroke-width="1.6"/>'
            + f'<g transform="translate(16 46) scale(.42)">{flower(0,0,40)}</g><g transform="translate({W-16} 46) scale(.42)">{flower(0,0,40)}</g></svg>')
(OUT/'number.svg').write_text(cart())
