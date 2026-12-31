# Agent instructions

Follow [`CLAUDE.md`](CLAUDE.md). It is the only source of project rules.

Other agents should also follow `.agents/rules/` and use the hooks in `.agents/hooks/`.

The hooks in `.claude/hooks` run only in Claude Code. Other agents: do not commit, push, reset, restore or stash;
leave changes in the working tree, run `bun run check`, and report the result.
