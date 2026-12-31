---
globs: ["public/**", "worker/**", "test/**", "e2e/**"]
---
`test/support/dom.js` `launchApp` runs the whole app in Node with a fake DOM, so it cannot show layout or Safari behavior; check layout in `e2e/`.
WebKit does not run on this PC. Run `bun run e2e --project iphone-chromium --project desktop` locally; WebKit runs in CI.
Do not put conditional checks (`expect` inside `if`) or checks against empty lists in e2e; a check once never ran. Check the count first.
Text wrapping cannot be determined from `scrollHeight`; inspect line height or use `getClientRects`.
Bump `APP_VERSION` when changing `public/` or `worker/`; do not bump it for other changes.
