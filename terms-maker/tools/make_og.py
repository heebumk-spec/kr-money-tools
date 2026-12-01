#!/usr/bin/env python3
"""약관한장 공유 썸네일(1200×630) 생성.

사용법: python3 tools/make_og.py
결과: assets/og-image.png
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H = 1200, 630
ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "og-image.png"
FONT = "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.otf"
SERIF = "/usr/share/fonts/pickle-hwp/NotoSerifCJKkr-Regular.otf"

DEEP = (12, 31, 43)
MID = (23, 62, 84)
TEAL = (36, 96, 124)
SKY = (166, 199, 216)
AMBER = (245, 205, 130)
WHITE = (255, 255, 255)
PAPER = (253, 252, 248)
INK = (24, 28, 38)
LINE = (222, 224, 230)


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
    img = vertical_gradient((W, H), MID, DEEP)
    draw = ImageDraw.Draw(img)

    # 배경 장식
    draw.ellipse((860, -300, 1560, 400), outline=(38, 84, 110), width=2)
    draw.ellipse((960, -200, 1460, 300), outline=(48, 98, 126), width=1)

    # 브랜드
    draw.rounded_rectangle((72, 60, 116, 104), radius=12, fill=(38, 92, 118))
    draw.text((94, 82), "約", font=font(30, SERIF), fill=WHITE, anchor="mm")
    draw.text((130, 68), "약관한장", font=font(30), fill=WHITE)
    draw.rounded_rectangle((272, 72, 338, 98), radius=13, fill=(34, 80, 104))
    draw.text((305, 85), "무료", font=font(17), fill=SKY, anchor="mm")

    # 제목
    draw.text((72, 146), "약관 3종,", font=font(62), fill=WHITE)
    draw.text((72, 220), "3분이면 한 장", font=font(62), fill=AMBER)

    draw.text((74, 312), "개인정보처리방침 · 서비스 이용약관", font=font(25), fill=(206, 224, 235))
    draw.text((74, 352), "교환·환불·배송 규정까지 한 번에", font=font(25), fill=(206, 224, 235))

    # 배지
    badges = ["쇼핑몰·스마트스토어", "SaaS", "전자책·강의", "매장·예약"]
    x = 74
    for label in badges:
        w = draw.textlength(label, font=font(18)) + 30
        draw.rounded_rectangle((x, 420, x + w, 460), radius=20, outline=(66, 118, 144), width=2)
        draw.text((x + w / 2, 440), label, font=font(18), fill=(196, 218, 232), anchor="mm")
        x += w + 10

    draw.text((74, 512), "복사 · 마크다운 · HTML · A4 PDF · 단독 HTML", font=font(19), fill=(150, 180, 198))
    draw.text((74, 548), "회원가입·서버 저장 없음  ·  참고용 초안 안내 포함", font=font(19), fill=(122, 152, 172))

    # 문서 카드
    card = Image.new("RGB", (402, 528), PAPER)
    cd = ImageDraw.Draw(card)
    cd.rectangle((0, 0, 401, 527), outline=LINE, width=2)

    cd.text((28, 40), "하루상회", font=font(14), fill=(27, 77, 107))
    cd.text((28, 62), "개인정보처리방침", font=font(30, SERIF), fill=INK)
    cd.line((28, 108, 374, 108), fill=INK, width=2)
    cd.text((28, 120), "시행일 2026년 12월 1일 · 버전 1.0", font=font(12), fill=(123, 130, 144))

    # 요약 상자
    cd.rectangle((28, 146, 374, 214), fill=(240, 245, 249))
    cd.rectangle((28, 146, 31, 214), fill=(27, 77, 107))
    for i, line in enumerate(["「개인정보 보호법」 제30조에 따라 정보주체의", "개인정보를 보호하고 고충을 처리하기 위하여"]):
        cd.text((42, 160 + i * 22), line, font=font(11), fill=(58, 65, 82))

    # 조문 목록
    arts = [
        ("제1조", "목적"),
        ("제2조", "처리하는 개인정보의 항목 및 수집 방법"),
        ("제3조", "개인정보의 처리 및 보유 기간"),
        ("제4조", "개인정보의 제3자 제공"),
        ("제5조", "개인정보 처리의 위탁"),
        ("제6조", "정보주체의 권리·의무 및 행사 방법"),
        ("제7조", "개인정보의 파기 절차 및 방법"),
    ]
    y = 236
    for no, title in arts:
        cd.text((28, y), no, font=font(12), fill=(27, 77, 107))
        cd.text((76, y), title, font=font(12), fill=(44, 50, 64))
        cd.line((28, y + 22, 374, y + 22), fill=(236, 238, 243), width=1)
        y += 30

    # 표 미리보기
    top = y + 6
    cd.rectangle((28, top, 374, top + 24), fill=(238, 242, 251))
    cd.text((36, top + 12), "수집 항목", font=font(10), fill=(46, 56, 84), anchor="lm")
    cd.text((222, top + 12), "보유 기간", font=font(10), fill=(46, 56, 84), anchor="lm")
    rows = [("이름·연락처·이메일", "탈퇴 시까지"), ("주소·결제 정보", "법정 5년"), ("접속 기록", "3개월")]
    for i, (a, b) in enumerate(rows):
        ry = top + 24 + i * 22
        cd.line((28, ry, 374, ry), fill=(232, 234, 240), width=1)
        cd.text((36, ry + 11), a, font=font(10), fill=(52, 58, 72), anchor="lm")
        cd.text((222, ry + 11), b, font=font(10), fill=(52, 58, 72), anchor="lm")
    cd.line((28, top + 90, 374, top + 90), fill=(214, 218, 228), width=2)
    cd.text((28, top + 100), "참고용 초안 · 법률 자문 아님", font=font(10), fill=(138, 90, 0))

    # 카드 배치(살짝 기울여 종이 느낌)
    rotated = card.rotate(-2.6, expand=True, resample=Image.BICUBIC, fillcolor=DEEP)
    shadow = Image.new("RGBA", rotated.size, (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    sd.rectangle((10, 14, rotated.size[0] - 6, rotated.size[1] - 2), fill=(0, 0, 0, 95))
    shadow = shadow.filter(ImageFilter.GaussianBlur(12))
    img.paste(Image.new("RGB", shadow.size, DEEP), (706, 44), shadow.split()[3])
    img.paste(rotated, (712, 40))

    OUT.parent.mkdir(parents=True, exist_ok=True)
    img.save(OUT, "PNG", optimize=True)
    print(f"saved {OUT} ({OUT.stat().st_size // 1024}KB)")


if __name__ == "__main__":
    main()
