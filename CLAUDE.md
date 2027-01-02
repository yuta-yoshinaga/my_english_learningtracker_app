# CLAUDE.md

A small English speaking practice app for Japanese speakers. Vanilla JavaScript without a build step, served as
static files by one Cloudflare Worker that also turns iPhone recordings into text. One user, one environment.

## Commands

```sh
bun install            # development tools only; the app itself has no dependencies
bun run check          # lint + unit tests + 80% coverage gate; must pass before a commit
bun run e2e            # Playwright: desktop Chromium, iPhone WebKit, iPhone Chromium
bun run e2e --project iphone-chromium --project desktop   # where WebKit cannot run
bun run dev            # local Worker; transcription and feedback still run on Cloudflare and count as usage
bun run verify-live    # does the live site match this checkout?
```

## Layout

| Path | Content |
|---|---|
| `public/js/content` | lessons |
| `public/js/core` | grading, progress, lesson flow; pure functions |
| `public/js/speech` | recognizers, recorder, sample voice, diagnostics |
| `public/js/ui` | screens and cards |
| `worker/index.js` | speech and feedback API: passcode, limits, transcription, feedback |
| `test/` | unit tests; `test/support/dom.js` runs the whole app in Node |
| `e2e/` | browser tests with fake microphone and speech API |
| `docs/adr/` | decisions and their reasons |

## Rules that are easy to break

- **iOS never starts `SpeechRecognition`, not even once.** Safari hears only the first one of a tab, and recording
  fails afterwards. See [ADR 1](docs/adr/0001-transcribe-ios-speech-on-the-server.md).
- **The microphone is released on every path:** stop, cancel, card change, leaving, a late permission answer.
- **One rating per rendered card** (`rateOnce` in `public/js/app.js`). Extra taps once corrupted progress.
- **Saved progress must stay readable.** It is keyed by card id, so never rename, remove or reuse an id; give a new
  sentence a new id. Changing the shape in `public/js/core/progress.js` needs a new `version` and a migration for
  phones and old backups. `test/saved-data.test.js` notices lost ids and unreadable data, but not an id that now
  stands for another sentence.
- **Transcripts are never steered to the expected sentence** (no `initial_prompt`), or mistakes disappear.
- **Audio and text are never stored or logged.** Diagnostics hold counts and codes, never words. If audio goes
  somewhere new, change the notice in `speech-panel.js` and the README in the same commit.
- **No runtime dependencies, no `innerHTML`, no remote resources.** `test/static-security.test.js` and the
  content security policy in `public/_headers` enforce it.
- **Bump `APP_VERSION`** in `public/js/version.js` whenever `public/` or `worker/` changes. CI checks it; the
  number is how a report from the phone is matched to code.

## Tests

Write the failing test first. Coverage must stay at 80% for lines, branches and functions, but the number is not
the goal: name the change to the code that would make a new test fail, and prove it with the `mutation-proof` skill.
Fakes do not show layout or real Safari behaviour. Check layout in `e2e/`; only the user's iPhone settles the rest,
so say clearly what was tested with fakes.

## Shipping

1. Work on a branch and open a pull request. `main` accepts nothing else.
2. `Test` and `E2E` must pass. Merging deploys to production, then `verify-live` compares the live site. Then a
   `vX.Y.Z` tag and a GitHub release are made from the commit types; never tag by hand. `APP_VERSION` stays separate.
3. Do not deploy by hand while the pipeline works. To undo a release, revert the pull request, or run
   `bunx wrangler rollback` when it is urgent.

Commit messages follow Conventional Commits (`feat`, `fix`, `refactor`, `docs`, `test`, `chore`, `perf`, `ci`),
without attribution lines.

## Public repository

- The passcode exists only as the Worker secret `PASSCODE` and in the ignored `.dev.vars`. A stolen passcode costs
  money, so keep it long and random; the rate limit is only approximate.
- Commit with the GitHub noreply address. Stage named files. Never push `--mirror` or `refs/original`.

The two repository-specific guards are `.claude/hooks/git-guard.mjs` and `commit-guard.mjs`. The other hooks
are copies from `repo-standards`; change them there, then run `scripts/shared-hooks.sh sync <SHA>` here. Use
`python3` and `jq` for the shared-hook and merge-gate scripts. Hook tests live under `.claude/hooks` and
`.agents/hooks` and run with `scripts/hooks-test.sh`.

A refusal explains itself; fix the cause instead of working around it.
