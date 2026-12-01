#!/usr/bin/env python3
"""매장판 공유 썸네일(1200×630) 생성.

사용법: python3 tools/make_og.py
결과: assets/og-image.png
와이파이 QR은 실제 표준 문자열(WIFI:T:WPA;…)로 만들어 넣습니다.
"""
from pathlib import Path

import segno
from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H = 1200, 630
ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "og-image.png"
FONT = "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.otf"

DEEP = (10, 42, 25)
MID = (20, 78, 44)
GREEN = (34, 120, 70)
MINT = (176, 226, 198)
AMBER = (245, 205, 130)
WHITE = (255, 255, 255)
PAPER = (251, 247, 238)
INK = (30, 38, 32)
MUTED = (122, 132, 124)
LINE = (224, 216, 200)
KRAFT = (247, 239, 225)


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


def qr_image(text: str, px: int = 260) -> Image.Image:
    qr = segno.make(text, error="m")
    return qr.png_as_base64_str(scale=8, border=2), qr


def main() -> None:
    img = vertical_gradient((W, H), MID, DEEP)
    draw = ImageDraw.Draw(img)

    # 배경 장식
    draw.ellipse((840, -320, 1580, 420), outline=(38, 96, 62), width=2)
    draw.ellipse((940, -220, 1480, 320), outline=(48, 112, 74), width=1)

    # 브랜드
    draw.rounded_rectangle((72, 60, 116, 104), radius=12, fill=(46, 132, 80))
    draw.text((94, 82), "牌", font=font(30), fill=WHITE, anchor="mm")
    draw.text((130, 68), "매장판", font=font(30), fill=WHITE)
    draw.rounded_rectangle((262, 72, 328, 98), radius=13, fill=(36, 104, 66))
    draw.text((295, 85), "무료", font=font(17), fill=MINT, anchor="mm")

    # 제목
    draw.text((72, 146), "매장 안내판,", font=font(60), fill=WHITE)
    draw.text((72, 218), "3분이면 인쇄까지", font=font(60), fill=AMBER)
    draw.text((74, 308), "와이파이 QR · 리뷰 QR · 이벤트 QR", font=font(24), fill=(198, 228, 210))
    draw.text((74, 346), "A4 · A5 · 테이블 텐트  |  인쇄 · PDF · PNG", font=font(24), fill=(198, 228, 210))

    badges = ["카페", "음식점", "미용실", "팝업스토어", "무인매장"]
    x = 74
    for label in badges:
        w = draw.textlength(label, font=font(18)) + 28
        draw.rounded_rectangle((x, 412, x + w, 450), radius=19, outline=(70, 132, 96), width=2)
        draw.text((x + w / 2, 431), label, font=font(18), fill=(206, 232, 216), anchor="mm")
        x += w + 9

    draw.text((74, 500), "표준 WIFI:T:WPA;…  QR을 브라우저에서 직접 생성", font=font(19), fill=(158, 196, 172))
    draw.text((74, 536), "회원가입 없음 · 서버 저장 없음 · 참고용 무료 웹툴", font=font(19), fill=(126, 166, 142))

    # 안내판 카드 (카페 크래프트 테마)
    card_w, card_h = 392, 512
    card = Image.new("RGB", (card_w, card_h), KRAFT)
    cd = ImageDraw.Draw(card)
    cd.rectangle((0, 0, card_w - 1, card_h - 1), outline=LINE, width=2)
    cd.text((28, 34), "카페 하루", font=font(15), fill=(122, 100, 78))
    cd.text((28, 58), "와이파이 & 리뷰", font=font(30), fill=INK)
    cd.text((28, 96), "리뷰 남기면 아메리카노 1잔", font=font(13), fill=(130, 112, 92))
    cd.line((28, 122, card_w - 28, 122), fill=(162, 99, 47), width=3)

    # QR 3칸
    codes = [
        ("와이파이", "WIFI:T:WPA;S:HARU_CAFE;P:haru2026;;"),
        ("리뷰 남기기", "https://naver.me/harucafe"),
        ("인스타", "https://instagram.com/haru.cafe"),
    ]
    cell = 108
    gap = 8
    x0 = 28
    for i, (label, text) in enumerate(codes):
        cx = x0 + i * (cell + gap)
        cd.rounded_rectangle((cx, 146, cx + cell, 146 + cell + 34), radius=8, fill=(255, 250, 240), outline=LINE)
        qr = segno.make(text, error="m")
        qr_img = Image.new("RGB", (84, 84), (255, 255, 255))
        matrix = qr.matrix
        n = len(matrix)
        module = 84 // (n + 4)
        qd = ImageDraw.Draw(qr_img)
        off = (84 - module * n) // 2
        for r in range(n):
            for c in range(n):
                if matrix[r][c]:
                    qd.rectangle((off + c * module, off + r * module, off + (c + 1) * module - 1, off + (r + 1) * module - 1), fill=(0, 0, 0))
        card.paste(qr_img, (cx + (cell - 84) // 2, 156))
        cd.text((cx + cell / 2, 250), label, font=font(13), fill=(162, 99, 47), anchor="mm")

    # 접속 정보 띠
    cd.rounded_rectangle((28, 316, card_w - 28, 366), radius=6, fill=(240, 229, 211))
    cd.text((40, 326), "와이파이 이름", font=font(11), fill=(130, 112, 92))
    cd.text((40, 342), "HARU_CAFE", font=font(17), fill=INK)
    cd.text((214, 326), "비밀번호", font=font(11), fill=(130, 112, 92))
    cd.text((214, 342), "haru2026", font=font(17), fill=INK)

    cd.text((28, 392), "휴대폰 카메라로 QR을 비추면 바로 열립니다", font=font(11), fill=(130, 112, 92))
    cd.text((28, 430), "리뷰 이벤트 · 작성 후 다음 방문 시 아메리카노 1잔", font=font(11), fill=(130, 112, 92))
    cd.text((card_w - 28, 480), "매장판 · 무료 매장 안내판 생성기", font=font(9), fill=(150, 136, 118), anchor="ra")

    rotated = card.rotate(-2.4, expand=True, resample=Image.BICUBIC, fillcolor=DEEP)
    shadow = Image.new("RGBA", rotated.size, (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    sd.rectangle((10, 14, rotated.size[0] - 6, rotated.size[1] - 2), fill=(0, 0, 0, 100))
    shadow = shadow.filter(ImageFilter.GaussianBlur(12))
    img.paste(Image.new("RGB", shadow.size, DEEP), (710, 52), shadow.split()[3])
    img.paste(rotated, (716, 48))

    OUT.parent.mkdir(parents=True, exist_ok=True)
    img.save(OUT, "PNG", optimize=True)
    print(f"saved {OUT} ({OUT.stat().st_size // 1024}KB)")


if __name__ == "__main__":
    main()
