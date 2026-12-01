#!/usr/bin/env python3
"""후기담 OG 이미지(1200x630) 생성 — 외부 의존 없이 Pillow + Noto Sans CJK."""
import pathlib
from PIL import Image, ImageDraw, ImageFont

OUT = pathlib.Path(__file__).resolve().parent.parent / "assets" / "og-image.png"
FONT = "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.otf"
FONT_BOLD = "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Bold.otf"

W, H = 1200, 630
img = Image.new("RGB", (W, H), "#4f46e5")
draw = ImageDraw.Draw(img)

for y in range(H):
    t = y / (H - 1)
    draw.line([(0, y), (W, y)], fill=(int(79 + 45 * t), int(70 - 12 * t), int(229 + 8 * t)))

overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
od = ImageDraw.Draw(overlay)
od.ellipse([820, -180, 1500, 420], fill=(255, 255, 255, 18))
od.ellipse([-220, 380, 380, 900], fill=(255, 255, 255, 12))
img = Image.alpha_composite(img.convert("RGBA"), overlay).convert("RGB")
draw = ImageDraw.Draw(img)


def font(size, bold=False):
    path = FONT_BOLD if bold and pathlib.Path(FONT_BOLD).exists() else FONT
    return ImageFont.truetype(path, size)


# 브랜드
draw.rounded_rectangle([80, 70, 144, 134], radius=17, fill="white")
draw.text((97, 79), "후", font=font(36, True), fill=(79, 70, 229))
draw.text((160, 78), "후기담", font=font(42, True), fill="white")

# 헤드라인 (두 줄)
draw.text((80, 168), "후기를 담고,", font=font(54, True), fill="white")
draw.text((80, 236), "신뢰를 붙이세요", font=font(54, True), fill="white")

# 서브
draw.text((80, 322), "3분 만에 만드는 후기 모음 페이지", font=font(26), fill=(224, 231, 255))
draw.text((80, 360), "& 블로그 · 노션 위젯", font=font(26), fill=(224, 231, 255))

# 대상 배지
tags = ["강사·코치", "크몽 판매자", "프리랜서", "병의원"]
x = 80
for tag in tags:
    f = font(21)
    tw = draw.textlength(tag, font=f)
    draw.rounded_rectangle([x, 422, x + tw + 32, 464], radius=21, fill="white")
    draw.text((x + 16, 431), tag, font=f, fill=(55, 48, 163))
    x += tw + 44

draw.text((80, 500), "무료로 시작 · 후기 10개까지 · 카드 등록 없이", font=font(23), fill=(224, 231, 255))
draw.text((80, 560), "heebumk-spec.github.io/kr-money-tools/review-wall/",
          font=font(19), fill=(199, 210, 254))

# 오른쪽 후기 카드
cards = [
    ("김서연", "프롬프트 템플릿만 복사해서 바로 썼는데,\n반나절 걸리던 초안이 20분 만에 끝났어요."),
    ("박준호", "가격은 부담 없는데 구성은 유료 강의급이에요.\n회사에서 바로 적용했습니다."),
]
cy = 74
for name, body in cards:
    card_w, card_h = 396, 216
    cx = 726
    box = Image.new("RGBA", (card_w, card_h), (0, 0, 0, 0))
    bd = ImageDraw.Draw(box)
    bd.rounded_rectangle([0, 0, card_w - 1, card_h - 1], radius=22, fill=(255, 255, 255, 255))
    img.paste(box, (cx, cy), box)
    draw = ImageDraw.Draw(img)
    draw.ellipse([cx + 22, cy + 24, cx + 60, cy + 62], fill=(224, 231, 255))
    draw.text((cx + 31, cy + 30), name[0], font=font(22, True), fill=(55, 48, 163))
    draw.text((cx + 72, cy + 24), name, font=font(21, True), fill=(15, 23, 42))
    draw.text((cx + 72, cy + 52), "★★★★★", font=font(17), fill=(245, 158, 11))
    draw.multiline_text((cx + 22, cy + 88), body, font=font(20), fill=(51, 65, 85), spacing=9)
    cy += card_h + 20

img.save(OUT, "PNG", optimize=True)
print(f"saved {OUT} ({OUT.stat().st_size // 1024} KB)")
