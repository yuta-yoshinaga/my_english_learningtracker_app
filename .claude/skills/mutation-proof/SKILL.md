---
name: mutation-proof
description: Prove that a test notices when the code it covers is broken. Use after writing a test for a guard or branch, and before saying a test is effective.
argument-hint: "<file> <old text> <new text> -- <test command...>"
---

# Mutation proof

```sh
node .claude/skills/mutation-proof/mutate.mjs public/js/app.js 'if (rated) return;' 'if (false) return;' \
  -- node --test test/app-iphone.test.js
```

The script changes one text that occurs exactly once, runs the test, restores the file and runs the test again.

- `PROVEN`: the broken code failed and the restored code passed.
- `NOT PROVEN`: the test passed with broken code. Strengthen the test.
- `BROKEN BASELINE`: the test fails anyway. Nothing was shown.

Break the behaviour, not the program: a mutation that throws on load fails every test and proves nothing. Do not edit
the file while the script runs, and do not undo a mutation with git, which would also discard uncommitted work.
