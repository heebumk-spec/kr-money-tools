# 후기담 — 한국형 후기·증언 수집 위젯 (MVP)

강사·코치·크몽 판매자·프리랜서·병의원을 위한 **후기 수집 → 전시 → 임베드** 위젯.
서버·회원가입·DB 없이 정적 파일만으로 동작합니다(GitHub Pages).

- 라이브: https://heebumk-spec.github.io/kr-money-tools/review-wall/
- 스튜디오(위젯 빌더): https://heebumk-spec.github.io/kr-money-tools/review-wall/studio.html
- 데모 후기 페이지: https://heebumk-spec.github.io/kr-money-tools/review-wall/view.html

> 상위 후보 분석: `docs/micro-saas-time-machine-candidates-2026-12.md` ① 후기·증언 수집·전시 (Senja / Testimonial.to 모델)

## 페이지

| 파일 | 역할 |
|---|---|
| `index.html` | 랜딩 — 소개, 한국형 포인트, 실제 위젯 데모, 요금제(무료 0원 / 스탠다드 월 9,900원 / 크몽 1년 이용권), 설치 채널, FAQ |
| `studio.html` | 위젯 빌더 — 판매자·상품·후기 입력, 레이아웃/색/플랜, 실시간 미리보기, 코드·링크 복사 |
| `write.html` | 고객용 후기 작성 폼 — 별점·칩·본문·공개 동의 → `HD1.` 후기 코드 생성 |
| `view.html` | 공개 후기 페이지 — 칩 필터·정렬, 링크 하나로 공유 |
| `widget.html` | iframe 전용 위젯 — 설정은 URL 해시, 부모 창에 높이 자동 통보 |

## 동작 방식 (서버 없음)

1. 판매자가 스튜디오에서 후기판을 만든다 → 설정 전체가 `#d=<base64url(JSON)>`에 담긴 **공유 링크**가 만들어진다.
2. `write.html` 수집 링크를 카톡·문자로 보낸다 → 고객이 후기를 쓰면 **후기 코드(`HD1.…`)** 가 나온다.
3. 판매자가 “후기 코드 붙여넣기”로 코드를 넣으면 후기 목록에 추가된다.
4. 완성된 후기판은 공유 링크·iframe·배지 HTML·JSON 파일로 내보낸다.

## 데이터 모델 (`assets/core.js`)

```json
{
  "v": 1, "seller": "AI Rich Lab", "product": "크몽 전자책", "headline": "수강생 후기",
  "accent": "#4f46e5", "layout": "grid|carousel|badge", "plan": "free|standard",
  "watermark": true, "sample": false,
  "reviews": [
    { "id": "r1", "name": "김서연", "rating": 5, "chips": ["설명이 자세해요"],
      "body": "…", "date": "2026-11-18", "consent": true, "hidden": false }
  ]
}
```

`sanitize()`가 모든 입력을 검증합니다.

- `consent !== true` 후기는 **버리거나 렌더에서 제외**(PIPA)
- 별점 0~5 정수, 본문 600자, 이름 24자, 칩 5개, 후기 최대 200개
- `accent`는 `#rrggbb`만 허용, `layout`은 화이트리스트
- 무료 플랜: 후기 10개까지만 노출 + 워터마크 강제
- 모든 텍스트는 `escapeHtml()` 후 렌더(XSS)

## 검증

```bash
bash run-tests.sh        # Node 18+ (테스트 38개)
python3 tools/make_og.py # OG 이미지 재생성(선택)
```

- `tests/core.test.mjs` — 인코딩 왕복(한글·이모지), 잘못된 입력 처리, XSS(태그·속성 주입), 집계, 플랜 게이팅, URL·스니펫 생성, 후기 코드
- `tests/site.test.mjs` — 페이지 구조(charset/viewport/lang), 로컬 자산 연결, `getElementById` id 일치, label 연결, 반응형 규칙, 가격·PIPA 문구

## 수익 연결 자리

- **무료 플랜**: 후기 10개까지 공개, 워터마크 포함. 스튜디오 전 기능 무료 공개.
- **크몽 판매 중**: 후기 모음 위젯 1년 이용권 + 설치 세팅 — <https://kmong.com/gig/887004>
  STANDARD 29,000 / DELUXE 49,000 / PREMIUM 79,000원. 랜딩 요금제 카드와 스튜디오의 플랜 영역 CTA가 이 주소로 연결됩니다.
- 월 구독(스탠다드 9,900원) 결제는 아직 열려 있지 않습니다.

## 설치 채널

| 채널 | 방법 |
|---|---|
| 자체 홈페이지·티스토리·워드프레스 | `<iframe>` (자동 높이) |
| 노션 | `/embed` + 공유 링크 |
| 크몽·스마트스토어·리틀리 | 상품 설명에 공유 링크 / 배지 HTML (iframe 차단) |
| 네이버 블로그·인스타 | 본문 링크·프로필 링크 |

## 알려진 한계 (다음 단계 후보)

- **후기 전달이 수동**: 고객이 만든 코드를 판매자가 붙여넣는 방식. 카카오 알림톡 자동 발송·자동 수집은 서버(Supabase)와 발신 프로필이 필요.
- **결제 없음**: 월 구독(스탠다드 9,900원) 결제는 미연결 — 지금은 크몽 1년 이용권 주문과 플랜 미리보기만.
- **영상 후기 없음**: MediaRecorder + R2 업로드가 2단계 과제.
- 링크 길이: 후기 50개 이상이면 URL이 길어짐 → 압축(LZ-string) 또는 서버 저장 필요.
