#!/usr/bin/env python3
"""OG 이미지(1200×630) 생성: 카카오톡·X·페이스북 공유 썸네일."""
from PIL import Image, ImageDraw, ImageFont

W, H = 1200, 630
BG1 = (15, 23, 42)      # #0f172a
BG2 = (30, 41, 59)      # #1e293b
ACCENT = (250, 204, 21)  # #facc15
SUB = (203, 213, 225)
WHITE = (255, 255, 255)

FONT = "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.otf"


def font(size):
    return ImageFont.truetype(FONT, size)


img = Image.new("RGB", (W, H), BG1)
d = ImageDraw.Draw(img)

# 대각 그라데이션
for y in range(H):
    t = y / H
    c = tuple(int(BG1[i] + (BG2[i] - BG1[i]) * t) for i in range(3))
    d.line([(0, y), (W, y)], fill=c)

# 상단 포인트 라인
d.rectangle([0, 0, W, 6], fill=ACCENT)

PAD = 78

# 아이콘 배지
d.rounded_rectangle([PAD, 76, PAD + 76, 152], radius=20, fill=(250, 204, 21))
d.text((PAD + 38, 113), "17%", font=font(30), fill=(15, 23, 42), anchor="mm")

# 라벨
d.text((PAD + 96, 112), "2027 연말정산 미리보기 · 무료 계산기",
       font=font(28), fill=(148, 197, 255), anchor="lm")

# 제목
d.text((PAD, 196), "월세 세액공제", font=font(78), fill=WHITE, stroke_width=1, stroke_fill=WHITE)
d.text((PAD, 290), "N잡 3.3% · 건보료 계산기", font=font(78), fill=WHITE, stroke_width=1, stroke_fill=WHITE)

# 설명
d.text((PAD, 408), "월세 50만원이면 환급액 얼마? 부업 3.3% 떼고 5월에 또 낼까?",
       font=font(31), fill=SUB)
d.text((PAD, 456), "2026년 세법 기준 · 회원가입 없이 30초",
       font=font(31), fill=SUB)

# 하단 배지 3개
badges = ["총급여 5,500만↓ 17%", "5월 종합소득세", "보수외소득 2,000만"]
x = PAD
for b in badges:
    tw = d.textlength(b, font=font(26))
    d.rounded_rectangle([x, 514, x + tw + 40, 566], radius=26, outline=(71, 85, 105), width=2)
    d.text((x + 20, 540), b, font=font(25), fill=WHITE, anchor="lm")
    x += tw + 50

# URL
d.text((PAD, 602), "richdad80.github.io/kr-money-tools", font=font(25),
       fill=(148, 163, 184), anchor="lm")

img.save("og-image.png", optimize=True)
print("saved og-image.png", img.size)
