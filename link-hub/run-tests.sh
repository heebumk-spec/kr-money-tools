#!/usr/bin/env bash
# 모아링크 테스트 — Node 18+ 필요
# 사용법: bash run-tests.sh        (NODE_BIN=/path/to/node 로 경로 지정 가능)
set -euo pipefail
cd "$(dirname "$0")"
NODE_BIN="${NODE_BIN:-node}"

echo "== 1) hub-css.js 재생성"
"$NODE_BIN" tools/build_css.mjs

echo "== 2) Node 테스트"
"$NODE_BIN" --test tests/*.test.mjs
