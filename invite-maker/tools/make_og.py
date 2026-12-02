#!/usr/bin/env python3
"""초대한장 공유 썸네일(1200×630) 생성.

사용법: python3 tools/make_og.py
결과: assets/og-image.png
QR은 실제 서비스 주소(https://heebumk-spec.github.io/kr-money-tools/invite-maker/)를
담아 스캔하면 랜딩이 열립니다.
"""
from pathlib import Path

import segno
from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H = 1200, 630
ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "og-image.png"
FONT = "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.otf"
SERIF = "/usr/share/fonts/pickle-hwp/NotoSerifCJKkr-Regular.otf"
LIVE = "https://heebumk-spec.github.io/kr-money-tools/invite-maker/"

DEEP = (32, 24, 18)
DEEP2 = (20, 15, 11)
CREAM = (250, 244, 233)
PAPER = (255, 253, 247)
INK = (43, 38, 32)
MUTED = (125, 113, 99)
LINE = (231, 220, 200)
ACCENT = (176, 82, 47)
GOLD = (232, 176, 75)
GREEN = (47, 107, 69)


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


def paste_qr(card: Image.Image, text: str, box, border=2):
    qr = segno.make(text, error="m")
    matrix = qr.matrix
    n = len(matrix)
    x, y, size = box
    module = max(1, size // (n + border * 2))
    drawn = module * (n + border * 2)
    off = (size - drawn) // 2
    d = ImageDraw.Draw(card)
    d.rectangle((x + off, y + off, x + off + drawn - 1, y + off + drawn - 1), fill=(255, 255, 255))
    qx = x + off + module * border
    qy = y + off + module * border
    for r in range(n):
        for c in range(n):
            if matrix[r][c]:
                d.rectangle((qx + c * module, qy + r * module, qx + (c + 1) * module - 1, qy + (r + 1) * module - 1), fill=(0, 0, 0))


def envelope(d, x, y, size, fill, bg):
    """이모지 대신 직접 그리는 봉투 아이콘(글꼴 누락 방지)."""
    d.rounded_rectangle((x, y, x + size, y + size), radius=int(size * 0.2), fill=bg)
    m = size * 0.2
    box = (x + m, y + m * 1.1, x + size - m, y + size - m * 1.1)
    d.rectangle(box, outline=fill, width=max(2, int(size * 0.07)))
    d.line((box[0], box[1], (box[0] + box[2]) / 2, (box[1] + box[3]) / 2 + size * 0.06), fill=fill, width=max(2, int(size * 0.07)))
    d.line((box[2], box[1], (box[0] + box[2]) / 2, (box[1] + box[3]) / 2 + size * 0.06), fill=fill, width=max(2, int(size * 0.07)))


def inv_card(w=352, h=520) -> Image.Image:
    card = Image.new("RGB", (w, h), PAPER)
    d = ImageDraw.Draw(card)
    d.rectangle((0, 0, w - 1, h - 1), outline=LINE, width=2)
    # 상단 크림 히어로
    d.rectangle((0, 0, w, 150), fill=(243, 232, 213))
    d.text((26, 24), "팝업스토어 · 오픈 초대", font=font(11), fill=ACCENT)
    d.rounded_rectangle((w - 78, 18, w - 20, 42), radius=12, fill=ACCENT)
    d.text((w - 49, 30), "D-3", font=font(12), fill=PAPER, anchor="mm")
    d.text((26, 54), "무드 팝업", font=font(24), fill=INK)
    d.text((26, 86), "스토어 오픈", font=font(24), fill=INK)
    d.text((26, 122), "겨울 한정, 크리스마스 에디션", font=font(10), fill=MUTED)

    y = 166
    d.text((26, y), "기간", font=font(9), fill=MUTED)
    d.text((78, y - 2), "12. 5. – 12. 21. · 11:00–21:00", font=font(11), fill=INK)
    y += 24
    d.text((26, y), "장소", font=font(9), fill=MUTED)
    d.text((78, y - 2), "무드 성수 쇼룸 1층", font=font(11), fill=INK)
    d.text((78, y + 15), "서울 성동구 연무장길 42", font=font(9), fill=MUTED)
    y += 42
    d.line((26, y, w - 26, y), fill=LINE, width=1)
    y += 14
    d.text((26, y), "오픈 혜택", font=font(9), fill=ACCENT)
    y += 18
    for label, text in [
        ("오픈 20% 할인", "첫 3일, 전 품목 20%"),
        ("선착순 굿즈", "하루 100명 에코백"),
        ("포토 부스", "크리스마스 포토존"),
    ]:
        d.text((26, y), label, font=font(11), fill=INK)
        d.text((132, y), text, font=font(9), fill=MUTED)
        y += 22
    # 신청 버튼
    d.rounded_rectangle((26, 356, w - 26, 394), radius=10, fill=ACCENT)
    d.text(((w) / 2, 375), "사전 예약하기 →", font=font(12), fill=PAPER, anchor="mm")
    # QR
    d.line((26, 410, w - 26, 410), fill=LINE, width=1)
    paste_qr(card, LIVE, (26, 424, 78))
    d.text((116, 430), "QR을 찍으면", font=font(10), fill=INK)
    d.text((116, 446), "초대장이 열립니다", font=font(10), fill=INK)
    d.text((116, 466), "3분 만에 내 초대장", font=font(9), fill=ACCENT)
    d.text((26, h - 18), "서버 저장 없음 · 링크에 내용이 압축되어 담깁니다", font=font(7), fill=MUTED)
    return card


def main() -> None:
    img = vertical_gradient((W, H), DEEP, DEEP2)
    draw = ImageDraw.Draw(img)

    draw.ellipse((820, -300, 1600, 460), outline=(70, 52, 38), width=2)
    draw.ellipse((930, -200, 1500, 380), outline=(88, 64, 44), width=1)
    draw.arc((0, 400, 700, 980), 200, 330, fill=(62, 46, 34), width=2)

    # 브랜드
    envelope(draw, 72, 56, 44, CREAM, (58, 42, 30))
    draw.text((130, 64), "초대한장", font=font(30), fill=CREAM)
    draw.rounded_rectangle((262, 68, 330, 95), radius=13, fill=(72, 50, 34))
    draw.text((296, 82), "무료", font=font(16), fill=GOLD, anchor="mm")

    draw.text((72, 140), "초대장 한 장,", font=font(58), fill=CREAM)
    draw.text((72, 212), "3분이면 링크까지", font=font(58), fill=GOLD)
    draw.text((74, 300), "팝업 · 원데이 클래스 · 세미나 · 프라이빗 파티", font=font(23), fill=(212, 194, 170))
    draw.text((74, 338), "공유 링크 · D-day 자동 · 캘린더(.ics) · QR · 단독 HTML", font=font(21), fill=(178, 158, 132))

    badges = ["팝업스토어", "원데이 클래스", "세미나", "프라이빗 파티", "테마 5종"]
    x = 74
    for label in badges:
        w = draw.textlength(label, font=font(17)) + 26
        draw.rounded_rectangle((x, 396, x + w, 432), radius=18, outline=(110, 82, 56), width=2)
        draw.text((x + w / 2, 414), label, font=font(17), fill=(224, 206, 182), anchor="mm")
        x += w + 9

    draw.text((74, 490), "회원가입 없음 · 서버 저장 없음 · 입력은 브라우저에서만", font=font(19), fill=(160, 140, 116))
    draw.text((74, 526), "카톡·문자로 바로 보내는 모바일 초대장", font=font(19), fill=(132, 112, 90))

    card = inv_card()
    rotated = card.rotate(-2.6, expand=True, resample=Image.BICUBIC, fillcolor=DEEP2)
    shadow = Image.new("RGBA", rotated.size, (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    sd.rectangle((12, 16, rotated.size[0] - 8, rotated.size[1] - 4), fill=(0, 0, 0, 110))
    shadow = shadow.filter(ImageFilter.GaussianBlur(14))
    img.paste(Image.new("RGB", shadow.size, DEEP2), (776, 68), shadow.split()[3])
    img.paste(rotated, (782, 62))

    OUT.parent.mkdir(parents=True, exist_ok=True)
    img.save(OUT, "PNG", optimize=True)
    print(f"saved {OUT} ({OUT.stat().st_size // 1024}KB)")


if __name__ == "__main__":
    main()
