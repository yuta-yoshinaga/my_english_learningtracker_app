#!/usr/bin/env bash
set -uo pipefail
root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
cd "$root"
if [[ ${1:-} == quick ]]; then
  bun run lint
  exit $?
fi
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
run() { local name=$1; shift; ("$@" >"$tmp/$name.log" 2>&1; echo $? >"$tmp/$name.rc") & }
run check bun run check
run hooks bash scripts/hooks-test.sh
wait
status=0
for name in check hooks; do
  rc=$(cat "$tmp/$name.rc")
  if [[ $rc != 0 ]]; then echo "FAIL $name (exit $rc)"; tail -n 40 "$tmp/$name.log"; status=1; else echo "PASS $name"; fi
done
exit "$status"
