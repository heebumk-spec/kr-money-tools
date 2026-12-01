#!/usr/bin/env bash
# 후기담 테스트 — Node 18+ 필요
# 사용법: bash run-tests.sh
set -euo pipefail
cd "$(dirname "$0")"
NODE_BIN="${NODE_BIN:-node}"
"$NODE_BIN" --test tests/*.test.mjs
