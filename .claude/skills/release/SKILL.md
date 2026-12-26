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
5. Wait for the checks **of this commit**. Right after a push, `gh pr checks` can still show the previous result:

   ```sh
   [ "$(gh pr view --json headRefOid -q .headRefOid)" = "$(git rev-parse HEAD)" ] && gh pr checks --watch --fail-fast
   ```

6. `gh pr merge --squash --delete-branch`, then watch the `main` run through `Deploy`. The merge is not the release;
   the passing `Check the live site` step is.
7. If the deploy fails, say so at once. The previous version normally stays live; `bun run verify-live` tells.
8. Report the version, what was tested with fakes, and what only the iPhone can confirm.
