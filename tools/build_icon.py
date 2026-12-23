"""Draws the app icon: an open mushaf on a stand. Original artwork; the page lines are plain strokes, not text."""
import pathlib, sys
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from build_ornament import flower
OUT = pathlib.Path(__file__).resolve().parent.parent / 'assets/icons'
def side():     # right-hand half, x measured from the spine
    lines = ''.join(f'<path d="M26 {y}C70 {y-22} 118 {y-24} 158 {y-12}" stroke="#14532D" stroke-width="7" opacity=".78"/>' for y in (-94, -71, -48, -25, -2))
    return ('<path d="M0 62C50 26 130 22 196 44V-138C130 -160 50 -156 0 -118Z" fill="#C98A2B"/>'
            '<path d="M0 46C50 10 122 8 182 28V-146C122 -166 50 -162 0 -126Z" fill="#FBF7EA"/>'
            '<path d="M0 46C10 38 20 32 30 28V-142C20 -138 8 -132 0 -126Z" fill="#DCD3B8"/>'
            '<path d="M16 22C62 -8 118 -8 168 8V-128C118 -144 62 -142 16 -114Z" fill="none" stroke="#C98A2B" stroke-width="4"/>' + lines)
def icon(scale):
    book = f'<g fill="none" stroke-linecap="round">{side()}<g transform="scale(-1 1)">{side()}</g></g>'
    stand = ('<g stroke-linecap="round" stroke-width="26" fill="none"><path d="M-150 70L96 176M150 70L-96 176" stroke="#7A3E0C"/>'
             '<path d="M-150 66L96 172M150 66L-96 172" stroke="#D9984A" stroke-width="16"/></g>')
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><radialGradient id="g" cy=".42"><stop stop-color="#2E7D4F"/><stop offset="1" stop-color="#0F4325"/></radialGradient></defs>'
            f'<path fill="url(#g)" d="M0 0H512V512H0Z"/><g transform="translate(256 258) scale({scale})">{stand}{book}{flower(0, 122, 34)}</g></svg>')
with sync_playwright() as p:
    b = p.chromium.launch()
    for name, size, k in (('icon-512', 512, 1.12), ('icon-192', 192, 1.12), ('apple-touch-icon', 180, 1.12), ('maskable-512', 512, .76), ('favicon-48', 48, 1.24)):
        g = b.new_page(viewport={'width': size, 'height': size})
        g.set_content(f'<style>body{{margin:0}}svg{{display:block;width:{size}px;height:{size}px}}</style>' + icon(k))
        g.screenshot(path=str(OUT / (name + '.png')))
    b.close()
(OUT / 'icon.svg').write_text(icon(1.12))
