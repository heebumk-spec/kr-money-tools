#!/usr/bin/env python3
"""문서한장 공유 썸네일(1200×630) 생성.

사용법: python3 tools/make_og.py
결과: assets/og-image.png
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

W, H = 1200, 630
ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "og-image.png"
FONT = "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.otf"
SERIF = "/usr/share/fonts/pickle-hwp/NotoSerifCJKkr-Regular.otf"

NAVY = (18, 38, 92)
NAVY_DEEP = (10, 22, 56)
NAVY_MID = (30, 62, 140)
SKY = (150, 178, 235)
AMBER = (245, 205, 130)
SEAL = (194, 38, 31)
WHITE = (255, 255, 255)
PAPER = (253, 252, 249)


def font(size: int, path: str = FONT) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(path, size)


def vertical_gradient(size, top, bottom):
    img = Image.new("RGB", size, top)
    draw = ImageDraw.Draw(img)
    for y in range(size[1]):
        t = y / max(1, size[1] - 1)
        color = tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(3))
        draw.line([(0, y), (size[0], y)], fill=color)
    return img


def main() -> None:
    img = vertical_gradient((W, H), NAVY_MID, NAVY_DEEP)
    draw = ImageDraw.Draw(img)

    # 배경 장식
    draw.ellipse((880, -280, 1560, 400), outline=(38, 74, 158), width=2)
    draw.ellipse((980, -180, 1460, 300), outline=(48, 88, 178), width=1)

    # 브랜드
    draw.rounded_rectangle((72, 62, 116, 106), radius=12, fill=(46, 80, 170))
    draw.text((94, 84), "文", font=font(30, SERIF), fill=WHITE, anchor="mm")
    draw.text((130, 70), "문서한장", font=font(30), fill=WHITE)
    draw.rounded_rectangle((268, 74, 336, 100), radius=13, fill=(44, 74, 150))
    draw.text((302, 87), "무료", font=font(17), fill=SKY, anchor="mm")

    # 제목
    draw.text((72, 150), "견적서 한 장에", font=font(64), fill=WHITE)
    draw.text((72, 228), "3분이면 충분합니다", font=font(64), fill=AMBER)

    draw.text((74, 322), "부가세 10% 별도·포함 · 3.3% 원천징수 자동 계산", font=font(26), fill=(206, 219, 245))
    draw.text((74, 364), "한글 금액(일금 ○○원정) · 전자 직인 · A4 PDF 저장", font=font(26), fill=(206, 219, 245))

    # 배지
    badges = ["견적서", "거래명세서", "청구서"]
    x = 74
    for label in badges:
        w = draw.textlength(label, font=font(21)) + 36
        draw.rounded_rectangle((x, 432, x + w, 476), radius=22, outline=(72, 108, 196), width=2)
        draw.text((x + w / 2, 454), label, font=font(21), fill=(198, 214, 246), anchor="mm")
        x += w + 12

    draw.text((74, 528), "회원가입 · 결제 없음  ·  브라우저에서만 동작", font=font(20), fill=(140, 164, 214))

    # 문서 미리보기 카드
    card = Image.new("RGB", (392, 522), PAPER)
    cd = ImageDraw.Draw(card)
    cd.rectangle((0, 0, 391, 521), outline=(226, 228, 236), width=2)

    cd.text((196, 54), "견 적 서", font=font(38, SERIF), fill=(20, 26, 40), anchor="mm")
    cd.text((196, 88), "QUOTATION", font=font(13), fill=(150, 156, 170), anchor="mm")
    cd.text((196, 118), "브랜드 디자인·영상 제작", font=font(19), fill=(52, 60, 78), anchor="mm")

    cd.line((36, 146, 356, 146), fill=(216, 220, 230), width=2)
    cd.text((36, 160), "견적일자", font=font(15), fill=(120, 126, 140))
    cd.text((120, 160), "2026-12-01", font=font(15), fill=(40, 46, 60))
    cd.text((236, 160), "유효기간", font=font(15), fill=(120, 126, 140))
    cd.text((300, 160), "12-16까지", font=font(15), fill=(40, 46, 60))

    # 품목 표
    top = 196
    cd.rectangle((36, top, 356, top + 34), fill=(238, 242, 251))
    cd.text((48, top + 17), "품명", font=font(14), fill=(46, 56, 84), anchor="lm")
    cd.text((252, top + 17), "수량", font=font(13), fill=(46, 56, 84), anchor="rm")
    cd.text((350, top + 17), "금액", font=font(13), fill=(46, 56, 84), anchor="rm")
    rows = [
        ("브랜드 로고 디자인", "1", "1,200,000"),
        ("패키지 디자인", "3", "750,000"),
        ("브랜드 영상 편집", "1", "900,000"),
    ]
    for i, row in enumerate(rows):
        y = top + 34 + i * 38
        cd.line((36, y, 356, y), fill=(228, 231, 240), width=1)
        cd.text((48, y + 19), row[0], font=font(14), fill=(48, 54, 70), anchor="lm")
        cd.text((252, y + 19), row[1], font=font(14), fill=(48, 54, 70), anchor="rm")
        cd.text((350, y + 19), row[2], font=font(14), fill=(48, 54, 70), anchor="rm")
    cd.line((36, top + 34 + 3 * 38, 356, top + 34 + 3 * 38), fill=(210, 214, 226), width=2)

    # 합계
    cd.text((36, 356), "일금 삼백일십삼만오천원정", font=font(21, SERIF), fill=(20, 26, 40))
    cd.rectangle((196, 386, 356, 452), outline=(214, 219, 231), width=1)
    cd.text((208, 404), "공급가액", font=font(14), fill=(110, 118, 134), anchor="lm")
    cd.text((344, 404), "2,850,000", font=font(14), fill=(40, 46, 60), anchor="rm")
    cd.text((208, 432), "합계금액", font=font(15), fill=(26, 40, 84), anchor="lm")
    cd.text((344, 432), "3,135,000", font=font(17), fill=(24, 58, 140), anchor="rm")

    # 직인 (서명 자리, 카드 오른쪽 아래)
    cx, cy, r = 314, 487, 29
    cd.ellipse((cx - r, cy - r, cx + r, cy + r), outline=SEAL, width=3)
    cd.ellipse((cx - r + 5, cy - r + 5, cx + r - 5, cy + r - 5), outline=SEAL, width=1)
    cd.text((cx, cy - 10), "김", font=font(16, SERIF), fill=SEAL, anchor="mm")
    cd.text((cx, cy + 11), "봄", font=font(16, SERIF), fill=SEAL, anchor="mm")

    # 카드 배치(살짝 기울여 종이 느낌)
    rotated = card.rotate(-3.2, expand=True, resample=Image.BICUBIC, fillcolor=NAVY_DEEP)
    shadow = Image.new("RGBA", rotated.size, (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    sd.rectangle((10, 14, rotated.size[0] - 6, rotated.size[1] - 2), fill=(0, 0, 0, 90))
    shadow = shadow.filter(__import__("PIL.ImageFilter", fromlist=["ImageFilter"]).GaussianBlur(12))
    img.paste(Image.new("RGB", shadow.size, NAVY_DEEP), (716, 58), shadow.split()[3])
    img.paste(rotated, (724, 54))

    OUT.parent.mkdir(parents=True, exist_ok=True)
    img.save(OUT, "PNG", optimize=True)
    print(f"saved {OUT} ({OUT.stat().st_size // 1024}KB)")


if __name__ == "__main__":
    main()
