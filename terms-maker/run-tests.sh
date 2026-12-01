#!/usr/bin/env bash
# 약관한장 테스트 — Node 18+ 필요
# 사용법: bash run-tests.sh   (NODE_BIN=/path/to/node 로 경로 지정 가능)
set -euo pipefail
cd "$(dirname "$0")"
NODE_BIN="${NODE_BIN:-node}"
"$NODE_BIN" --test tests/*.test.mjs
