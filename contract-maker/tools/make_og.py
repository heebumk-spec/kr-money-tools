#!/usr/bin/env python3
"""서명한장 공유 썸네일(1200×630) 생성.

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

INK = (42, 52, 70)
INK_DEEP = (20, 26, 38)
INK_MID = (58, 70, 92)
CREAM = (250, 247, 241)
GOLD = (233, 203, 140)
SEAL = (168, 50, 43)
WHITE = (255, 255, 255)
PAPER = (253, 252, 249)
MUTED = (160, 170, 188)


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
    img = vertical_gradient((W, H), INK_MID, INK_DEEP)
    draw = ImageDraw.Draw(img)

    # 배경 장식
    draw.ellipse((860, -300, 1580, 420), outline=(74, 88, 112), width=2)
    draw.ellipse((960, -190, 1480, 330), outline=(88, 102, 128), width=1)

    # 브랜드
    draw.rounded_rectangle((72, 60, 116, 104), radius=12, fill=(64, 76, 98))
    draw.text((94, 82), "署", font=font(30, SERIF), fill=WHITE, anchor="mm")
    draw.text((130, 68), "서명한장", font=font(30), fill=WHITE)
    draw.rounded_rectangle((286, 72, 354, 98), radius=13, fill=(70, 84, 108))
    draw.text((320, 85), "무료", font=font(17), fill=GOLD, anchor="mm")

    # 제목
    draw.text((72, 146), "계약서 한 장,", font=font(64), fill=WHITE)
    draw.text((72, 224), "서명까지 3분", font=font(64), fill=GOLD)

    draw.text((74, 320), "외주 계약서 · 촬영 동의서 · NDA · 스태프 확인서", font=font(25), fill=(214, 220, 230))
    draw.text((74, 362), "손글씨 전자서명 · 자동 직인 · A4 PDF · 단독 HTML", font=font(25), fill=(214, 220, 230))

    # 배지
    badges = ["손글씨 서명", "직인 자동", "A4 PDF", "서버 저장 0"]
    x = 74
    for label in badges:
        w = draw.textlength(label, font=font(20)) + 34
        draw.rounded_rectangle((x, 428, x + w, 470), radius=21, outline=(96, 112, 138), width=2)
        draw.text((x + w / 2, 449), label, font=font(20), fill=(206, 214, 228), anchor="mm")
        x += w + 10

    draw.text((74, 526), "회원가입 · 결제 없음  ·  브라우저에서만 동작", font=font(20), fill=MUTED)

    # 계약서 카드
    card = Image.new("RGB", (400, 530), PAPER)
    cd = ImageDraw.Draw(card)
    cd.rectangle((0, 0, 399, 529), outline=(226, 224, 216), width=2)

    cd.text((200, 46), "용 역 계 약 서", font=font(31, SERIF), fill=(27, 34, 48), anchor="mm")
    cd.text((200, 74), "FREELANCE SERVICE AGREEMENT", font=font(11), fill=(150, 148, 140), anchor="mm")

    cd.line((34, 100, 366, 100), fill=(212, 208, 198), width=2)
    cd.text((34, 114), "갑", font=font(14), fill=(120, 124, 134))
    cd.text((78, 114), "하루브랜드 주식회사", font=font(15), fill=(40, 46, 60))
    cd.text((34, 140), "을", font=font(14), fill=(120, 124, 134))
    cd.text((78, 140), "김서연 (프리랜서)", font=font(15), fill=(40, 46, 60))
    cd.text((34, 166), "대금", font=font(14), fill=(120, 124, 134))
    cd.text((78, 166), "3,000,000원 · 선금 900,000원", font=font(15), fill=(40, 46, 60))

    cd.text((34, 204), "제1조 (계약의 목적)", font=font(15), fill=(27, 34, 48))
    for i, line in enumerate([
        "갑은 을에게 브랜드 로고·패키지 디자인을",
        "위탁하고, 을은 이를 성실히 수행한다.",
    ]):
        cd.text((34, 230 + i * 24), line, font=font(13.5), fill=(58, 64, 78))

    cd.text((34, 288), "제3조 (대금과 지급)", font=font(15), fill=(27, 34, 48))
    for i, line in enumerate([
        "총 대금은 일금 삼백만원정으로 한다.",
        "잔금은 검수 완료 후 7일 이내에 지급한다.",
    ]):
        cd.text((34, 314 + i * 24), line, font=font(13.5), fill=(58, 64, 78))

    # 서명 칸
    cd.line((34, 380, 366, 380), fill=(220, 216, 206), width=1)
    cd.text((34, 396), "갑 (발주처)", font=font(12), fill=SEAL)
    cd.text((214, 396), "을 (수급인)", font=font(12), fill=SEAL)
    cd.rectangle((34, 420, 182, 486), outline=(222, 218, 208), width=1)
    cd.rectangle((214, 420, 366, 486), outline=(222, 218, 208), width=1)

    # 갑: 직인
    cx, cy, r = 108, 452, 24
    cd.ellipse((cx - r, cy - r, cx + r, cy + r), outline=SEAL, width=3)
    cd.ellipse((cx - r + 5, cy - r + 5, cx + r - 5, cy + r - 5), outline=SEAL, width=1)
    cd.text((cx, cy - 9), "최", font=font(14, SERIF), fill=SEAL, anchor="mm")
    cd.text((cx, cy + 10), "민지", font=font(13, SERIF), fill=SEAL, anchor="mm")

    # 을: 손글씨 서명
    cd.line([
        (238, 468), (250, 438), (258, 462), (268, 434), (278, 470),
        (288, 442), (298, 462), (310, 436), (322, 466), (334, 446), (344, 458),
    ], fill=(26, 36, 58), width=3, joint="curve")

    # 카드 배치(살짝 기울여 종이 느낌)
    rotated = card.rotate(-3.0, expand=True, resample=Image.BICUBIC, fillcolor=INK_DEEP)
    shadow = Image.new("RGBA", rotated.size, (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    sd.rectangle((10, 14, rotated.size[0] - 6, rotated.size[1] - 2), fill=(0, 0, 0, 95))
    from PIL import ImageFilter

    shadow = shadow.filter(ImageFilter.GaussianBlur(12))
    img.paste(Image.new("RGB", shadow.size, INK_DEEP), (724, 62), shadow.split()[3])
    img.paste(rotated, (730, 56))

    OUT.parent.mkdir(parents=True, exist_ok=True)
    img.save(OUT, "PNG", optimize=True)
    print(f"saved {OUT} ({OUT.stat().st_size // 1024}KB)")


if __name__ == "__main__":
    main()
