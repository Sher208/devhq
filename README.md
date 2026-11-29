# DevHQ

DevHQ is a planned self-hosted AI development platform for an 8 GB Raspberry Pi. It will let an owner manage multiple GitHub projects from Telegram, respond to actual coding-agent permission requests, review work in GitHub Mobile and test isolated pull request previews.

## Setup today

Open the repository root in your editor or coding agent. Read [AGENTS.md](AGENTS.md), [current progress](docs/progress.md) and the linked phase. This checkout currently contains planning documentation and has no application setup, dependency installation or service startup steps. After owner approval, use the [Phase 0 checklist](docs/phases/00-environment.md) to inventory the target Pi before choosing any setup commands. See [operations](docs/operations.md) for where to record the results.

## Coding agents

- Codex discovers root `AGENTS.md`. [Codex project instructions](https://developers.openai.com/codex/guides/agents-md)
- Claude Code loads root `CLAUDE.md`, which imports shared `AGENTS.md` using its documented import syntax. [Claude Code project memory](https://code.claude.com/docs/en/memory#import-additional-files)
- Antigravity CLI can discover root `AGENTS.md` directly. [Antigravity CLI workspace configuration](https://antigravity.google/docs/cli/best-practices?1=1#write-a-codebase-rule-file)
- For other tools, open `AGENTS.md` explicitly and verify their conventions before introducing a provider-specific file.

See the [roadmap](docs/roadmap.md) for milestones, [requirements](docs/requirements.md) for product scope and [plan.md](plan.md) for the original brief.
