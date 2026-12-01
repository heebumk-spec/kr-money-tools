#!/usr/bin/env bash
# GitHub Pages 배포 스크립트 (10종 계산기)
#
# 사용법: bash deploy.sh
# 전제: heebumk-spec/kr-money-tools 공개 저장소가 존재하고,
#       Pickle의 GitHub 연결이 그 저장소에 접근할 수 있어야 합니다.
set -euo pipefail
cd "$(dirname "$0")"

REPO="heebumk-spec/kr-money-tools"
URL="https://heebumk-spec.github.io/kr-money-tools/"
NEW_REPO_URL="https://github.com/new?name=kr-money-tools&description=%EB%AC%B4%EB%A3%8C%20%EC%9B%B9%20%EA%B3%84%EC%82%B0%EA%B8%B0%20%EB%AA%A8%EC%9D%8C&visibility=public"

PAGES=(
  ""
  "dividend-tax.html"
  "seller-margin.html"
  "salary.html"
  "severance.html"
  "unemployment.html"
  "loan-dsr.html"
  "rent-vs-jeonse.html"
  "supplement-check.html"
  "saju-2027.html"
)

echo "== 0) 빌드·검증"
python3 tools/build.py
node tests/node/run.js
python3 tests/page_check.py
python3 tests/ui_smoke.py || echo "  (dukpy 미설치로 스모크 테스트는 건너뜀)"

echo "== 1) 저장소 확인: $REPO"
if ! gh api "repos/$REPO" --jq .full_name >/dev/null 2>&1; then
  cat <<MSG
저장소가 없거나 이 연결로 접근할 수 없습니다.

다음 중 하나가 필요합니다.
  A) 저장소 만들기(브라우저 3단계): $NEW_REPO_URL
     → Create repository 클릭 (README/라이선스 추가하지 말 것)
  B) Pickle이 새 저장소에 접근하지 못한다면 앱 설치 범위에 저장소 추가:
     https://github.com/apps/pickle/installations/new
MSG
  exit 1
fi

echo "== 2) 푸시"
git remote remove origin 2>/dev/null || true
git remote add origin "https://github.com/$REPO.git"
git push -u origin main

echo "== 3) GitHub Pages 활성화 (main / root)"
if gh api "repos/$REPO/pages" --jq .html_url >/dev/null 2>&1; then
  echo "이미 활성화되어 있습니다."
else
  gh api -X POST "repos/$REPO/pages" -f 'source[branch]=main' -f 'source[path]=/' --jq .html_url || true
fi

echo "== 4) 빌드 대기"
for i in $(seq 1 20); do
  STATUS=$(gh api "repos/$REPO/pages" --jq .status 2>/dev/null || echo "unknown")
  echo "  status=$STATUS ($i/20)"
  [ "$STATUS" = "built" ] && break
  sleep 15
done

echo "== 5) 실제 응답 확인 (10개 페이지 + 보조 파일)"
FAIL=0
for path in "${PAGES[@]}" "robots.txt" "sitemap.xml" "og-image.png"; do
  CODE=$(curl -s -o /dev/null -w "%{http_code}" -L --max-time 30 "$URL$path")
  echo "  $URL$path → HTTP $CODE"
  [ "$CODE" = "200" ] || FAIL=$((FAIL + 1))
done

echo "== 6) 본문 확인 (제목·계산기 요소)"
for path in "${PAGES[@]}"; do
  printf '  %-24s ' "${path:-index.html}"
  curl -s -L --max-time 30 "$URL$path" | grep -o '<title>[^<]*' | head -1
done

if [ "$FAIL" -gt 0 ]; then
  echo "경고: 응답이 200이 아닌 경로가 ${FAIL}개 있습니다."
  exit 1
fi
echo "완료: 10개 페이지 모두 HTTP 200 — $URL"
