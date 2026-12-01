#!/usr/bin/env python3
"""모아링크 공유 썸네일(1200×630) 생성.

사용법: python3 tools/make_og.py
결과: assets/og-image.png
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

W, H = 1200, 630
ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "og-image.png"
FONT = "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.otf"

DEEP = (30, 27, 75)
INDIGO = (79, 70, 229)
MINT = (16, 185, 129)
WHITE = (255, 255, 255)
INK = (15, 23, 42)
MUTED = (100, 116, 139)
LINE = (226, 232, 240)


def font(size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(FONT, size)


def gradient(size, start, end):
    img = Image.new("RGB", size, start)
    draw = ImageDraw.Draw(img)
    for y in range(size[1]):
        t = y / max(1, size[1] - 1)
        draw.line([(0, y), (size[0], y)], fill=tuple(int(start[i] + (end[i] - start[i]) * t) for i in range(3)))
    return img


def rounded(draw, box, radius, fill=None, outline=None, width=1):
    draw.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=width)


def main() -> None:
    img = gradient((W, H), (49, 46, 129), (13, 90, 92))
    draw = ImageDraw.Draw(img)

    # 배경 장식
    draw.ellipse((760, -220, 1520, 540), outline=(99, 102, 241), width=2)
    draw.ellipse((880, -120, 1400, 400), outline=(45, 212, 191), width=1)

    # 브랜드
    rounded(draw, (72, 60, 118, 106), 13, fill=(99, 102, 241))
    draw.text((95, 83), "M", font=font(30), fill=WHITE, anchor="mm")
    draw.text((132, 66), "모아링크", font=font(30), fill=WHITE)
    rounded(draw, (272, 70, 348, 98), 14, fill=(30, 64, 120))
    draw.text((310, 84), "무료", font=font(17), fill=(165, 243, 252), anchor="mm")

    # 헤드라인
    draw.text((72, 160), "내 링크를", font=font(58), fill=WHITE)
    draw.text((72, 228), "한 페이지에 모아", font=font(58), fill=(110, 231, 183))
    draw.text((72, 300), "3분 만에 공개", font=font(58), fill=WHITE)

    draw.text((74, 392), "프로필 · 상품/제휴 카드 · SNS · QR코드 · 인쇄 포스터", font=font(24), fill=(199, 210, 254))

    chips = ["QR 1024px", "A4 포스터", "단독 HTML", "회원가입 없음"]
    x = 74
    for label in chips:
        w = draw.textlength(label, font=font(19)) + 34
        rounded(draw, (x, 452, x + w, 492), 20, outline=(94, 234, 212), width=2)
        draw.text((x + w / 2, 472), label, font=font(19), fill=(167, 243, 208), anchor="mm")
        x += w + 10

    draw.text((74, 540), "heebumk-spec.github.io/kr-money-tools/link-hub", font=font(18), fill=(148, 163, 184))

    # 오른쪽: 휴대폰 미리보기 카드
    px, py, pw, ph = 766, 96, 366, 512
    shadow = Image.new("RGBA", (pw + 40, ph + 40), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    sd.rounded_rectangle((20, 20, pw + 20, ph + 20), radius=42, fill=(0, 0, 0, 110))
    from PIL import ImageFilter
    shadow = shadow.filter(ImageFilter.GaussianBlur(18))
    img.paste(Image.new("RGB", shadow.size, (13, 60, 62)), (px - 20, py - 16), shadow.split()[3])

    card = Image.new("RGB", (pw, ph), (239, 250, 243))
    cd = ImageDraw.Draw(card)
    rounded(cd, (0, 0, pw - 1, ph - 1), 34, fill=(239, 250, 243))

    # 프로필
    cd.ellipse((pw // 2 - 38, 34, pw // 2 + 38, 110), fill=(11, 122, 75))
    cd.text((pw // 2, 72), "부", font=font(32), fill=WHITE, anchor="mm")
    cd.text((pw // 2, 134), "부자아빠80", font=font(26), fill=(11, 61, 36), anchor="mm")
    cd.text((pw // 2, 168), "@heebumk80", font=font(16), fill=(75, 122, 99), anchor="mm")
    cd.text((pw // 2, 198), "매일 아침 돈이 되는 정보", font=font(16), fill=(75, 122, 99), anchor="mm")

    # 강조 버튼
    rounded(cd, (28, 224, pw - 28, 286), 16, fill=(11, 122, 75))
    cd.text((46, 244), "오늘의 3줄 시장 브리핑", font=font(18), fill=WHITE)
    rounded(cd, (pw - 96, 240, pw - 44, 268), 12, fill=(255, 255, 255))
    cd.text((pw - 70, 254), "NEW", font=font(13), fill=(11, 122, 75), anchor="mm")

    # 상품 카드
    for i, (title, price, emoji) in enumerate([("월현금흐름 시뮬레이터", "14,900원", "₩"), ("영양제 라벨 가이드", "12,000원", "성")]):
        top = 294 + i * 88
        rounded(cd, (28, top, pw - 28, top + 78), 16, fill=WHITE, outline=(205, 235, 217), width=1)
        rounded(cd, (40, top + 9, 104, top + 69), 12, fill=(220, 245, 230))
        cd.text((72, top + 39), emoji, font=font(24), fill=INK, anchor="mm")
        cd.text((116, top + 22), title, font=font(17), fill=(11, 61, 36))
        cd.text((116, top + 49), price, font=font(18), fill=(11, 122, 75))

    # SNS 아이콘
    for i, emoji in enumerate(["Y", "I", "T", "N"]):
        cx = 74 + i * 62
        cd.ellipse((cx - 20, 474, cx + 20, 514), fill=WHITE, outline=(11, 122, 75), width=2)
        cd.text((cx, 494), emoji, font=font(16), fill=(11, 122, 75), anchor="mm")

    img.paste(card, (px, py))

    OUT.parent.mkdir(parents=True, exist_ok=True)
    img.save(OUT, "PNG", optimize=True)
    print(f"saved {OUT} ({OUT.stat().st_size // 1024}KB)")


if __name__ == "__main__":
    main()
