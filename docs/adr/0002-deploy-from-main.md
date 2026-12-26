# 2. Deploy from main through GitHub Actions

Status: accepted, 2026-12-26

## Context

Releases were made by hand: test, push, deploy, compare the live files. Steps could be forgotten, and code could be
live without being in the repository. For about a minute after a deploy, Cloudflare can serve a mix of old and new
modules, and the app then does not start.

## Decision

`main` takes only pull requests with passing `Test` and `E2E` checks. Each merge deploys to production, then
`scripts/verify-live.mjs` waits until every live file matches and checks that the API still demands a passcode.
There is no staging environment: one user, and pull requests are tested in real browser engines.

Tools (Biome, Playwright, Wrangler) are development dependencies with pinned versions. The app stays free of
dependencies and of a build step.

## Consequences

- `main` is what is live. Undo a release by reverting its pull request.
- The pipeline needs the repository secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. The passcode stays on
  the Worker and is not in GitHub.
