# Agent instructions

Follow [`CLAUDE.md`](CLAUDE.md). It is the only source of project rules.

The hooks in `.claude/hooks` run only in Claude Code. Other agents: do not commit, push, reset, restore or stash;
leave changes in the working tree, run `bun run check`, and report the result.
