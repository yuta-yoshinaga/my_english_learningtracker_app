#!/usr/bin/env bash
set -uo pipefail
root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
shopt -s nullglob
files=("$root"/.claude/hooks/*.test.sh "$root"/.agents/hooks/*.test.sh)
if ((${#files[@]} == 0)); then echo 'hooks-test: no hook test scripts found' >&2; exit 1; fi
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
status=0
names=()
for i in "${!files[@]}"; do names[$i]=${files[$i]#"$root"/}; done
for ((base=0; base<${#files[@]}; base+=4)); do
  pids=()
  end=$((base + 4)); ((end > ${#files[@]})) && end=${#files[@]}
  for ((i=base; i<end; i++)); do
    (cd "$root" && bash "${files[$i]}" >"$tmp/$i.log" 2>&1; echo $? >"$tmp/$i.rc") & pids[$i]=$!
  done
  for ((i=base; i<end; i++)); do wait "${pids[$i]}" || true; done
done
for i in "${!files[@]}"; do
  rc=$(cat "$tmp/$i.rc")
  if [[ $rc != 0 ]]; then echo "FAIL ${names[$i]} (exit $rc)"; cat "$tmp/$i.log"; status=1; fi
done
exit "$status"
