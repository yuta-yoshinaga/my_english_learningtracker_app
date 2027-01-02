---
name: release
description: Take a finished change to production - version, checks, pull request, merge, deploy and live verification. Use when asked to release, ship, publish or merge a change of this app ("公開して", "リリースして", "マージして").
---

# Release

Merging deploys to production. Merge only when the user asked for the change to go live.

1. Bump `APP_VERSION` in `public/js/version.js` if `public/` or `worker/` changed: today's date, `.1` for the first
   release of the day.
2. Run `bun run check` and `bun run e2e` side by side. Look at screenshots when the layout changed.
3. Have the diff reviewed, with `speech-path-auditor` when speech code changed. Fix what is real.
4. Commit named files, push the branch, open a pull request with what changed and how it was tested.
5. First wait for the checks to finish with `gh pr checks <PR> --watch --fail-fast`. A push can briefly show the
   previous commit's results. Then run the read-only merge gate to confirm the results belong to **this commit**;
   it checks the PR head against `HEAD`, confirms both required checks passed, and prints review notes to read:

   ```sh
   ./.claude/skills/release/scripts/merge-gate.sh <PR-number>
   ```

6. `gh pr merge --squash --delete-branch`, then watch the `main` run through `Deploy`. The merge is not the release;
   the passing `Check the live site` step is.
7. If the deploy fails, say so at once. The previous version normally stays live; `bun run verify-live` tells.
8. Check that the `Release` job passed and that the new tag from `git ls-remote origin 'refs/tags/v*'` is on the merge
   commit. If a newer merge replaced the run, its tag covers both. The pipeline makes the tag; do not push one. If only
   the GitHub release failed, a repeated run skips it: use `gh release create <tag> --verify-tag --generate-notes`.
9. Report the version and the tag, what was tested with fakes, and what only the iPhone can confirm.
