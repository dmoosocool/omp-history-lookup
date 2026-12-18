#!/bin/bash
set -euo pipefail
root=$(mktemp -d)
root=$(cd "$root" && pwd -P)
trap 'rm -rf "$root"' EXIT
export PI_CODING_AGENT_DIR="$root/agent" HINDSIGHT_AUTO_RETAIN=false
mkdir -p "$PI_CODING_AGENT_DIR" "$root/project"
cd "$(dirname "$0")"
entry=$PWD/smoke.ts
cd "$root/project"
printf 'memory:\n  backend: hindsight\nhindsight:\n  apiUrl: http://127.0.0.1:1\n  scoping: per-project\n' > "$PI_CODING_AGENT_DIR/config.yml"
omp --mode rpc --no-session --no-extensions --no-context-files --no-skills -e "$entry" </dev/null 2>&1 | tee "$root/output" | grep -Fx 'history-check: passed' || { grep -v '^{' "$root/output" >&2; exit 1; }
grep -Fq '导出报表失败的根因是磁盘空间不足。expected。' "$root/output"
