#!/usr/bin/env python3
"""자료담 공유 썸네일(1200×630) 생성.

사용법: python3 tools/make_og.py
결과: assets/og-image.png
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

W, H = 1200, 630
ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "og-image.png"
FONT = "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.otf"

TEAL = (15, 118, 110)
TEAL_DEEP = (8, 62, 58)
TEAL_DARK = (6, 34, 33)
MINT = (154, 226, 214)
AMBER = (245, 196, 107)
WHITE = (255, 255, 255)
MUTED = (168, 196, 192)


def font(size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(FONT, size)


def vertical_gradient(size, top, bottom):
    img = Image.new("RGB", size, top)
    draw = ImageDraw.Draw(img)
    for y in range(size[1]):
        t = y / max(1, size[1] - 1)
        color = tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(3))
        draw.line([(0, y), (size[0], y)], fill=color)
    return img


def rounded(draw, box, radius, fill, outline=None, width=1):
    draw.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=width)


def main() -> None:
    img = vertical_gradient((W, H), (11, 74, 69), TEAL_DARK)
    draw = ImageDraw.Draw(img)

    # 은은한 원형 장식
    draw.ellipse((760, -240, 1420, 420), outline=(24, 120, 112), width=2)
    draw.ellipse((880, -130, 1360, 350), outline=(30, 138, 128), width=1)

    # 브랜드
    rounded(draw, (76, 66, 122, 112), 13, TEAL)
    draw.text((92, 74), "자", font=font(30), fill=WHITE)
    draw.text((134, 72), "자료담", font=font(30), fill=WHITE)
    rounded(draw, (268, 76, 336, 106), 15, (19, 92, 86))
    draw.text((283, 81), "무료", font=font(17), fill=MINT)

    # 제목
    draw.text((76, 158), "고객 자료,", font=font(76), fill=WHITE)
    draw.text((76, 246), "링크 하나로", font=font(76), fill=MINT)
    draw.text((80, 346), "받고 · 정리하고 · 인쇄까지", font=font(34), fill=(206, 233, 228))

    draw.text((80, 410), "프리랜서 · 에이전시 · 세무사 · 디자이너", font=font(24), fill=MUTED)
    draw.text((80, 448), "업종 프리셋 4종 · 필수 항목 검증 · JD1 코드 정리", font=font(24), fill=MUTED)

    draw.line((80, 512, 620, 512), fill=(40, 110, 104), width=1)
    draw.text((80, 532), "heebumk-spec.github.io/kr-money-tools/client-intake", font=font(21), fill=(150, 186, 181))

    # 오른쪽: 요청서 카드
    card = (700, 96, 1132, 560)
    draw.rounded_rectangle((card[0] + 10, card[1] + 14, card[2] + 10, card[3] + 14), radius=24, fill=(4, 26, 25))
    rounded(draw, card, 24, (250, 252, 252))

    draw.text((730, 122), "자료담 · 민트디자인", font=font(17), fill=(70, 100, 97))
    draw.text((730, 150), "홈페이지 제작 자료 요청", font=font(28), fill=(15, 32, 45))
    draw.text((730, 190), "김민수님 · 필수 4개 · 마감 12-10", font=font(16), fill=(120, 138, 148))

    # 진행 바
    rounded(draw, (730, 222, 1102, 234), 6, (226, 235, 235))
    rounded(draw, (730, 222, 1008, 234), 6, TEAL)
    draw.text((1040, 214), "75%", font=font(16), fill=TEAL_DEEP)

    rows = [
        ("로고 파일", "logo_final.ai (카톡 전송)", True),
        ("회사·서비스 소개글", "동네 카페 예약 서비스. 3문장.", True),
        ("레퍼런스 사이트", "마음에 드는 사이트 3개", True),
        ("희망 오픈일", "2026-12-10", False),
    ]
    y = 258
    for label, note, done in rows:
        rounded(draw, (730, y, 1102, y + 62), 12, (247, 250, 250), outline=(228, 235, 235))
        if done:
            draw.ellipse((744, y + 21, 766, y + 43), fill=TEAL)
            draw.line((750, y + 32, 755, y + 38), fill=WHITE, width=2)
            draw.line((755, y + 38, 761, y + 27), fill=WHITE, width=2)
        else:
            draw.ellipse((744, y + 21, 766, y + 43), outline=(180, 195, 200), width=2)
        draw.text((778, y + 11), label, font=font(18), fill=(20, 38, 50))
        draw.text((778, y + 36), note, font=font(14), fill=(120, 138, 148) if done else (170, 140, 80))
        y += 72

    # 코드 조각 자리 (카드 하단)
    rounded(draw, (730, 540, 1102, 548), 4, (226, 236, 236))

    img.save(OUT, "PNG", optimize=True)
    print(f"saved {OUT} ({OUT.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
