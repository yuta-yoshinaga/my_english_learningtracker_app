#!/usr/bin/env bash
set -uo pipefail
pr=${1:?usage: merge-gate.sh <pr-number> [expected-head-sha]}
expected=${2:-$(git rev-parse HEAD 2>/dev/null)}
fail=0
# Retry transient GitHub CLI failures; one failed request is not a successful gate.
gh() {
  local out status try
  for try in 1 2 3; do
    out=$(command gh "$@"); status=$?
    if [[ $status == 0 || ( "$1 $2" == 'pr checks' && -n $out ) ]]; then printf '%s\n' "$out"; return 0; fi
    [[ $try == 3 ]] || sleep "${GATE_RETRY_WAIT:-2}"
  done
  return 1
}
say() { printf '  %-6s %s\n' "$1" "$2"; }
echo "merge gate: PR #$pr"
if ! head=$(gh pr view "$pr" --json headRefOid --jq .headRefOid 2>/dev/null); then say FAIL 'cannot read PR head (gh command failed)'; exit 1; fi
if [[ -n $head && $head == "$expected" ]]; then say ok "head matches ($head)"; else say FAIL "PR head '$head' != expected '$expected'"; fail=1; fi
if ! checks=$(gh pr checks "$pr" --json bucket,name 2>/dev/null); then say FAIL 'cannot read checks (gh command failed)'; echo 'VERDICT: BLOCKED'; exit 1; fi
if ! parsed=$(printf '%s' "$checks" | python3 -I -c 'import json,sys; c=[x for x in json.load(sys.stdin) if not (x.get("name")=="renovate/stability-days" and x.get("bucket")=="pending")]; print(sum(x.get("bucket")=="pending" for x in c)); print(", ".join(x.get("name","") for x in c if x.get("bucket") not in ("pass","skipping","pending"))); print(len(c))' 2>/dev/null); then say FAIL 'cannot parse checks returned by gh'; echo 'VERDICT: BLOCKED'; exit 1; fi
pending=$(printf '%s\n' "$parsed" | sed -n '1p'); failing=$(printf '%s\n' "$parsed" | sed -n '2p'); total=$(printf '%s\n' "$parsed" | sed -n '3p')
if [[ $pending == 0 ]]; then say ok "no pending checks ($total total)"; else say FAIL "$pending check(s) pending -- wait for them to finish"; fail=1; fi
if [[ -z $failing ]]; then say ok 'no failing, cancelled, or unknown checks'; else say FAIL "failing/cancelled/unknown: $failing"; fail=1; fi
required='["Test","E2E"]'
if missing=$(printf '%s' "$checks" | jq -r --argjson required "$required" '$required - [.[]|select(.bucket=="pass").name] | join(", ")' 2>/dev/null) && [[ -z $missing ]]; then say ok 'Test and E2E passed'; else say FAIL "required checks not passed or not reported: ${missing:-unreadable}"; fail=1; fi
if ! comments=$(gh pr view "$pr" --json comments --jq '[.comments[]]|length' 2>/dev/null); then say FAIL 'cannot retrieve review comments'; fail=1; else say note "$comments review comment(s) -- read them all"; fi
if ! reviews=$(gh pr view "$pr" --json reviews --jq '[.reviews[]]|length' 2>/dev/null); then say FAIL 'cannot retrieve PR reviews'; fail=1; else say note "$reviews PR review(s) -- read their bodies"; fi
if ! inline=$(gh api "repos/{owner}/{repo}/pulls/$pr/comments" --jq '.[]|"  inline: \(.path):\(.line // "outdated") \(.user.login)"' 2>/dev/null); then say FAIL 'cannot retrieve inline review comments'; fail=1; elif [[ -n $inline ]]; then printf '%s\n' "$inline"; fi
if [[ $fail -ne 0 ]]; then echo 'VERDICT: BLOCKED'; exit 1; fi
echo 'VERDICT: gate passed -- report result; merge only on explicit current-session instruction'
