"""카드공방 레이아웃 미리보기 — 브라우저 없이 레이아웃을 눈으로 검사하고 OG 이미지를 만든다.

Node가 계산한 좌표(assets/core.js 그대로)를 Pillow로 같은 위치에 그린다.
Canvas 렌더러와 100% 동일하지는 않지만(폰트 메트릭 차이), 겹침·넘침·여백을 확인하기에 충분하다.

준비: pip install pillow, 한글 TTF(예: NotoSansKR)
사용:
  python3 tools/render_preview.py --out-dir /tmp/cards                # 전체 20장
  python3 tools/render_preview.py --layout number --format og --out assets/og-image.png
"""
import argparse
import json
import os
import shutil
import subprocess
import sys

from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONT_CANDIDATES = [
    os.environ.get('CARD_FONT', ''),
    '/usr/share/fonts/truetype/noto/NotoSansKR-Regular.ttf',
    '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',
    os.path.join(ROOT, '..', 'reels', 'NotoSansKR.ttf'),
    os.path.expanduser('~/Library/Fonts/NotoSansKR-Regular.otf'),
]


def find_font():
    for path in FONT_CANDIDATES:
        if path and os.path.exists(path):
            return path
    raise SystemExit('한글 폰트를 찾지 못했습니다. CARD_FONT 환경변수로 TTF 경로를 지정하세요.')


def layout_dump(layout, fmt, scale):
    node = os.environ.get('NODE_BIN') or shutil.which('node')
    if not node:
        raise SystemExit('Node가 필요합니다. NODE_BIN으로 경로를 지정하세요.')
    args = [node, os.path.join(ROOT, 'tools', 'dump-layout.cjs'), '--scale', str(scale), '--stdout']
    if layout:
        args += ['--layout', layout]
    if fmt:
        args += ['--format', fmt]
    raw = subprocess.check_output(args)
    return json.loads(raw)


class Renderer:
    def __init__(self, font_path, scale):
        self.scale = scale
        self.font_path = font_path
        self.fonts = {}

    def font(self, size):
        key = max(1, int(round(size * self.scale)))
        if key not in self.fonts:
            self.fonts[key] = ImageFont.truetype(self.font_path, key)
        return self.fonts[key]

    def text(self, draw, x, y, s, size, color, anchor='la'):
        if not s:
            return
        draw.text((x * self.scale, y * self.scale), s, font=self.font(size),
                  fill=hex_color(color), anchor=anchor)

    def fill(self, draw, box, color, radius=0):
        x, y = box['x'] * self.scale, box['y'] * self.scale
        w, h = box['w'] * self.scale, box['h'] * self.scale
        if radius:
            draw.rounded_rectangle([x, y, x + w, y + h], radius=radius * self.scale, fill=hex_color(color))
        else:
            draw.rectangle([x, y, x + w, y + h], fill=hex_color(color))

    def render(self, item):
        spec, th, L = item['spec'], item['theme'], item['L']
        W, H = int(L['W'] * self.scale), int(L['H'] * self.scale)
        img = Image.new('RGBA', (W, H), hex_color(th['bg']))
        draw = ImageDraw.Draw(img, 'RGBA')

        top = hex_color(th['bg'])
        bottom = hex_color(th.get('bgAlt') or th['bg'])
        for yy in range(H):
            t = yy / max(1, H - 1)
            color = tuple(int(top[i] * (1 - t) + bottom[i] * t) for i in range(3))
            draw.line([(0, yy), (W, yy)], fill=color)

        gx, gy = int(1.04 * W), int(-0.16 * H)
        r = min(W, H) * 0.34
        draw.ellipse([gx - r, gy - r, gx + r, gy + r],
                     fill=hex_color(th['accent'])[:3] + (int(th['glow'] * 255),))

        b = L.get('badge')
        if b:
            self.fill(draw, b, th['accent'], radius=b['h'] / 2)
            self.text(draw, b['x'] + b['fontSize'] * 1.34, b['y'] + b['h'] / 2 + b['fontSize'] * 0.02,
                      b['text'], b['fontSize'], th['accentInk'], anchor='lm')
            cx, cy, rr = b['x'] + b['fontSize'] * 0.72, b['y'] + b['h'] / 2, b['fontSize'] * 0.17
            draw.ellipse([(cx - rr) * self.scale, (cy - rr) * self.scale,
                          (cx + rr) * self.scale, (cy + rr) * self.scale],
                         fill=hex_color(th['accentInk'])[:3] + (140,))

        for i, line in enumerate(L['title']['lines']):
            self.text(draw, L['title']['x'], L['title']['y'] + i * L['title']['lineHeight'] + L['title']['fontSize'] * 0.06,
                      line, L['title']['fontSize'], th['ink'])

        sub = L.get('subtitle')
        if sub:
            for i, line in enumerate(sub['lines']):
                self.text(draw, sub['x'], sub['y'] + i * sub['lineHeight'] + sub['fontSize'] * 0.08,
                          line, sub['fontSize'], th['sub'])

        body = L.get('body') or {}
        if body and not body.get('skipped'):
            self.body(draw, L, body, th)

        c = L['cta']
        self.fill(draw, c, th['cta'], radius=c['h'] / 2)
        self.text(draw, c['x'] + c['w'] / 2, c['y'] + c['h'] / 2 + c['fontSize'] * 0.03,
                  c['text'], c['fontSize'], th['ctaInk'], anchor='mm')

        mark = L.get('watermark')
        if spec.get('watermark') and mark:
            self.text(draw, mark['x'], mark['y'], mark['text'], mark['fontSize'], th['sub'], anchor='rs')

        return img

    def body(self, draw, L, body, th):
        if body['kind'] == 'number':
            v = body['value']
            for i, line in enumerate(v['lines']):
                self.text(draw, v['x'], v['y'] + i * v['lineHeight'], line, v['fontSize'], th['accent'])
            lb = body['label']
            for i, line in enumerate(lb['lines']):
                self.text(draw, lb['x'], lb['y'] + i * lb['lineHeight'], line, lb['fontSize'], th['sub'])
        elif body['kind'] == 'compare':
            for panel, label, lines in ((body['left'], body['beforeLabel'], body['beforeLines']),
                                        (body['right'], body['afterLabel'], body['afterLines'])):
                self.fill(draw, panel, th['panel'], radius=min(panel['w'], panel['h']) * 0.08)
                draw.rounded_rectangle(
                    [panel['x'] * self.scale, panel['y'] * self.scale,
                     (panel['x'] + panel['w']) * self.scale, (panel['y'] + panel['h']) * self.scale],
                    radius=min(panel['w'], panel['h']) * 0.08 * self.scale,
                    outline=hex_color(th['line'])[:3] + (120,), width=2)
                self.text(draw, panel['x'] + body['pad'], panel['y'] + body['pad'], label,
                          body['labelFontSize'], th['sub'])
                for i, line in enumerate(lines):
                    self.text(draw, panel['x'] + body['pad'], body['valueTop'] + i * body['valueLineHeight'],
                              line, body['valueFontSize'], th['ink'])
            vs = body['vs']
            draw.ellipse([vs['x'] * self.scale, vs['y'] * self.scale,
                          (vs['x'] + vs['w']) * self.scale, (vs['y'] + vs['h']) * self.scale],
                         fill=hex_color(th['accent']))
            self.text(draw, vs['x'] + vs['w'] / 2, vs['y'] + vs['h'] / 2, 'VS',
                      vs['w'] * 0.42, th['accentInk'], anchor='mm')
            if body.get('caption'):
                self.text(draw, L['margin'], body['captionY'], body['caption'],
                          body['captionFontSize'], th['sub'])
        elif body['kind'] == 'checklist':
            for idx, row in enumerate(body['rows']):
                r = row['row']
                cy = r['y'] + r['h'] / 2
                cx = r['x'] + body['dot'] / 2
                draw.ellipse([(cx - body['dot'] / 2) * self.scale, (cy - body['dot'] / 2) * self.scale,
                              (cx + body['dot'] / 2) * self.scale, (cy + body['dot'] / 2) * self.scale],
                             fill=hex_color(th['accent']))
                lines = row['text'] or ['']
                for i, line in enumerate(lines):
                    self.text(draw, row['textX'], cy + (i - (len(lines) - 1) / 2) * body['lineHeight'],
                              line, body['fontSize'], th['panelInk'], anchor='lm')
                if idx < len(body['rows']) - 1:
                    ly = r['y'] + r['h'] + body['gap'] / 2
                    draw.line([L['margin'] * self.scale, ly * self.scale,
                               (L['margin'] + L['contentW']) * self.scale, ly * self.scale],
                              fill=hex_color(th['line'])[:3] + (90,), width=1)
        elif body['kind'] == 'product':
            p = body['price']
            for i, line in enumerate(p['lines']):
                self.text(draw, p['x'], p['y'] + i * p['lineHeight'], line, p['fontSize'], th['accent'])
            if body.get('was'):
                w = body['was']
                self.text(draw, w['x'], w['y'], w['text'], w['fontSize'], th['sub'])
                width = draw.textlength(w['text'], font=self.font(w['fontSize']))
                draw.line([w['x'] * self.scale, (w['y'] + w['fontSize'] * 0.66) * self.scale,
                           w['x'] * self.scale + width, (w['y'] + w['fontSize'] * 0.66) * self.scale],
                          fill=hex_color(th['sub']), width=2)
            if body.get('rating'):
                rt = body['rating']
                full = int(round(rt['value']))
                stars = '★' * full + '☆' * (5 - full)
                self.text(draw, rt['x'], rt['y'], f"{rt['value']} {stars}", rt['fontSize'], th['accent'])
            q = body['quote']
            if q['lines']:
                self.fill(draw, q, th['panel'], radius=min(q['w'], q['h']) * 0.09)
                draw.rounded_rectangle(
                    [q['x'] * self.scale, q['y'] * self.scale,
                     (q['x'] + q['w']) * self.scale, (q['y'] + q['h']) * self.scale],
                    radius=min(q['w'], q['h']) * 0.09 * self.scale,
                    outline=hex_color(th['line'])[:3] + (110,), width=2)
                lh = q['fontSize'] * 1.42
                total = len(q['lines']) * lh
                start = q['y'] + max(q['pad'], (q['h'] - total) / 2)
                for i, line in enumerate(q['lines']):
                    self.text(draw, q['x'] + q['pad'], start + i * lh, line, q['fontSize'], th['panelInk'])


def hex_color(value):
    v = str(value).strip()
    if v.startswith('rgba'):
        parts = v[v.index('(') + 1:v.index(')')].split(',')
        return tuple(int(float(p)) for p in parts[:3]) + (int(float(parts[3]) * 255),)
    if v.startswith('#'):
        v = v[1:]
        if len(v) == 3:
            v = ''.join(c * 2 for c in v)
        return tuple(int(v[i:i + 2], 16) for i in (0, 2, 4))
    raise ValueError('unsupported color: ' + value)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--layout')
    ap.add_argument('--format')
    ap.add_argument('--scale', type=float, default=0.5)
    ap.add_argument('--out-dir', default=os.path.join(ROOT, '..', '..', '..', 'tmp', 'cm-layout'))
    ap.add_argument('--out')
    args = ap.parse_args()

    font_path = find_font()
    items = layout_dump(args.layout, args.format, args.scale)
    renderer = Renderer(font_path, args.scale)

    if args.out:
        item = items[0]
        img = renderer.render(item).convert('RGB')
        os.makedirs(os.path.dirname(os.path.abspath(args.out)) or '.', exist_ok=True)
        img.save(args.out)
        print('saved', args.out, img.size)
        return

    os.makedirs(args.out_dir, exist_ok=True)
    for item in items:
        img = renderer.render(item).convert('RGB')
        name = f"{item['layout']}-{item['format']}.png"
        img.save(os.path.join(args.out_dir, name))
        print(os.path.join(args.out_dir, name))


if __name__ == '__main__':
    sys.exit(main())
