# Phase 0 environment inventory

Inspected 2026-11-29 on the target Raspberry Pi, from the checkout at `/home/jackkk208/Documents/devhq`. The owner authorized starting the first phase in this session. Phase 0 is complete with the explicit gaps below; no runtime proof is claimed.

## Host and installed tools

| Item | Observed evidence |
| --- | --- |
| Hardware | Raspberry Pi 5 Model B Rev 1.1, `aarch64` |
| OS | Debian GNU/Linux 12 (bookworm), kernel `6.12.34+rpt-rpi-2712` |
| Memory | 7.9 GiB RAM, approximately 6.2 GiB available during inspection; 511 MiB swap, unused |
| Root storage | `/dev/mmcblk0p2`, 29 GiB total, 15 GiB used, 13 GiB available, 54% used |
| Inspection identity | Non-root UID 1000; host user belongs to `sudo` and `adm`, but not `docker` |
| Herdr | `~/.local/bin/herdr`, 0.9.5; running server also 0.9.5, protocol 22 |
| Default Node/npm | `/usr/bin/node` v18.19.0, npm 9.2.0 |
| NVM Node | `~/.nvm/versions/node/v24.22.3/bin/node`, v24.22.3; `~/.nvm/nvm.sh` exists |
| Codex | NVM `bin/codex`, `codex-cli 0.172.0`; package requires Node >=16 and declares a Linux ARM64 optional package |
| Other requested agents | Claude, Antigravity (`antigravity`/`agy`), Gemini and OpenCode absent from this process's PATH; no matching binaries found in the inspected NVM bin directories |
| Git/GitHub CLI | Git 2.39.5, gh 2.23.0; authentication and repository protection untested |
| Containers | Docker client 28.3.3, Compose v2.39.1; Docker service active |
| Tailscale | 1.104.7; daemon active, backend `Running`, local node online, TUN enabled |
| SSH | OpenSSH 9.2p1 Debian-2+deb12u7; SSH service active; current execution environment has SSH connection metadata |
| Other tools | `n8n`, `traefik`, `psql` absent from PATH; container installations remain unknown |

These are point-in-time measurements. Herdr, both Node versions and Codex version/help commands executed successfully on ARM64. This verifies executable compatibility, not agent authentication, model connectivity or workload capacity. Other agents' ARM64 compatibility remains unknown until an exact provider/version is selected; do not install based on Herdr recognition alone.

## Herdr contracts and capabilities

The installed binary's `herdr api schema --json` is the primary version-specific contract: protocol **22**, schema version **1**, JSON Schema draft 2020-12. Client/server versions and protocol agree. A read-only raw `ping` returned `pong`, version 0.9.5 and protocol 22.

The [official v0.9.5 request definitions](https://github.com/herdrdev/herdr/blob/v0.9.5/src/api/schema.rs) match the installed method families. The [v0.9.5 CLI implementation](https://github.com/herdrdev/herdr/blob/v0.9.5/src/cli.rs) also routes these command families. Use the installed schema and help over unversioned examples.

The [official socket reference](https://herdr.dev/tui/docs/socket-api/) describes newline-delimited JSON on Unix domain sockets, correlated string request IDs and persistent event subscriptions. The inspected server accepted this request:

```json
{"id":"devhq-phase0-inventory","method":"ping","params":{}}
```

Default socket: `~/.config/herdr/herdr.sock`, owner UID/GID 1000, mode **0600**. Its parent directory is 0755. The client socket was also observed as 0600. Named sessions and socket overrides must be resolved explicitly before targeting an operation. Server capabilities include live handoff, detached server daemon, endpoint generation 1, surface interest, health check and SSH agent registration.

| Required capability | Installed contract | Verification level / limitation |
| --- | --- | --- |
| Start interactive agent | `agent.start`; CLI `herdr agent start <NAME> --kind codex --pane <ID> [-- <AGENT_ARG>...]` | Schema/help verified; requires an existing pane at an interactive shell prompt; launch untested |
| Workspace/pane lifecycle | `workspace.create`, `tab.create`, `pane.split`, `pane.close` | Schema verified; not executed |
| Prompt | `agent.prompt` with `target`, `text`, optional `wait` | Schema/help verified; already-blocked submission is rejected; live behavior untested |
| Status and identity | `agent.list`, `agent.get`, `agent.explain`, `session.snapshot` | Schema verified; statuses include idle, working, blocked, done, unknown; live agent identity untested |
| Output | `agent.read`, `pane.read`; CLI sources visible/recent/recent-unwrapped/detection | Schema/help verified; no existing terminal contents collected |
| Events | `events.subscribe`, `events.wait`, `agent.wait`, `pane.wait_for_output` | Schema verified; event delivery and reconnect untested |
| Input | `agent.send_keys`, `pane.send_text`, `pane.send_keys`, `pane.send_input` | Schema verified; no input sent |
| Permission / clarification response | No dedicated decision RPC in the inspected method list | Safe response is unknown; raw terminal input does not prove request validation or atomic delivery |
| Interrupt / terminate | Key input and pane close are available primitives | Graceful interrupt, process termination and recovery semantics untested |
| Resume | CLI advertises `codex resume`; Herdr has agent-session reporting | Same-session restoration untested |
| Manual observation | CLI `herdr agent attach <TARGET>` and normal Herdr attach | Help verified; owner phone/Termius access to the same session still needs demonstration |

Bundled schema stdout SHA-256: `9e2af207e9aa8183d4aeca5fde9cc48e7909bb40cdbd7cf21608a6d3ea78075b`. Regenerate from the installed binary when implementing; check server version/protocol before using it.

`herdr integration status` reports Codex **current (v10)**; all other listed integrations are absent. Do not reinstall it. The current [web integration guide](https://herdr.dev/tui/docs/integrations/) describes a different Codex integration revision (v5), so it cannot establish the installed hook's behavior. Local hook marker inspection found session/state-report method names but no explicit approval marker; this is not a full hook audit or proof of blocked-state semantics.

Codex 0.172.0 help exposes experimental `app-server`, schema generation and local stdio/Unix transports. Its [versioned upstream notes](https://github.com/openai/codex/blob/rust-v0.172.0/codex-rs/app-server/README.md) describe human-command approval request IDs and decisions. This is a candidate interface only: compatibility with the exact Herdr-launched session has not been established. Keep structured approval delivery unavailable until that binding is proved, per [ADR 0002](decisions/0002-runtime-approvals.md).

## Existing services and security boundaries

Host systemd shows Docker, SSH, Tailscale and `code-server@jackkk208` active. No matching Herdr, n8n, Traefik or PostgreSQL units appeared in the inspected loaded system/user service lists. Herdr is nevertheless running; its startup/supervision mechanism remains unknown. An unloaded unit or container installation is not ruled out.

Docker socket host metadata is root:991, mode 0660. `docker ps --all` fails with permission denied as the host user even outside the execution sandbox. Container versions, n8n/Traefik configuration, mounts, labels, networks and published ports are therefore unknown. No sudo, Docker-group change or socket-permission change was attempted. Obtain an owner-supplied sanitized inventory or separately authorized administrator inspection before planning infrastructure changes. Retain the Docker boundary for agents.

Listening TCP metadata shows SSH port 22 on IPv4/IPv6 wildcard addresses, port 8080 on loopback, CUPS port 631 on loopback, several other loopback listeners and port 443 plus other listeners on specific addresses. Addresses were redacted. Listener ownership, firewall rules, Tailscale Serve/Funnel configuration, ACLs and internet reachability remain unverified; online Tailscale and a non-wildcard listener do not prove private exposure.

The current owner account is not a suitable final restricted worker identity: it has sudo-group membership and owns the live Herdr control socket. Socket 0600 excludes other users but does not separate same-user agents from control authority. Later execution isolation must keep this socket, deployment/publishing credentials and the Docker socket outside agent access. No sandbox or permission enforcement tests were run in Phase 0.

Manual recovery currently has an active SSH service and connection metadata as evidence. Private Tailscale-to-SSH routing, Termius on the owner's phone and attaching to the exact proof session remain explicit Phase 1 checks. Preserve the existing services while validating that path.

## Phase 1 path and downstream constraints

Phase 1 has a supported contract path: reuse the existing Herdr 0.9.5 server and Codex 0.172.0, establish the proof pane's executable lookup, then launch one controlled interactive session and verify observation and manual access. This inspection session does not find Codex on PATH; it finds system Node 18 while Codex is installed under NVM Node 24. Use an explicit process environment or scoped launch configuration in the proof; do not overwrite shell profiles or restart the existing server as a speculative fix. The existing Herdr pane's own PATH has not been read.

Before an autonomous worker is enabled, establish a restricted execution boundary. Before Telegram approval delivery, prove prompt identity, choices, scope, expiry, serialized delivery and replay rejection against the live originating session. A blocked status alone cannot authorize a response. Phase 2 also needs a second provider with verified ARM64 support. Later container/preview phases need the missing administrative inventory; the Docker access gap does not block a Herdr-only proof.

No application, agent session, permission prompt or service was started for verification. No installation, service restart, configuration overwrite or production change was performed. Codex version/help emitted a warning that it could not create PATH aliases on a read-only filesystem; the commands still exited 0. Recheck launch behavior in Phase 1 rather than treating this warning as successful runtime validation.

## Command evidence and verification

All commands ran on this Pi. Ordinary inventory ran under the execution sandbox; read-only sandbox-blocked checks were retried outside it with tool approval. Host ownership/groups from outside the sandbox supersede the remapped IDs/groups visible inside it.

| Commands / checks | Outcome |
| --- | --- |
| `uname -smr`, `cat /etc/os-release`, `id`, `free -h`, `df -h /`; selected `/proc/cpuinfo` and `/proc/meminfo` fields | Passed; host facts above |
| Python `shutil.which` for listed tools; targeted NVM/local-bin globs; version subprocesses with a 15-second timeout | Passed; PATH distinction and version inventory above |
| `herdr --version`, `herdr --help`, `herdr api --help`, `herdr api schema`, `herdr api schema --json` | Passed; schema parsed with Python `json`, methods/selected definitions inspected |
| `herdr agent --help`, `herdr pane --help`, `herdr integration --help`, `herdr status --help` | Passed |
| `herdr agent start --help`, `herdr agent prompt --help`, `herdr agent read --help`, `herdr agent attach --help`, `herdr api snapshot --help` | Passed; help only |
| `herdr integration status` | Passed; Codex v10 current |
| `herdr status --json` | Sandbox denied; approved host retry passed |
| Raw Unix socket `ping` using Python `socket`, 5-second timeout | Passed outside sandbox; no control methods invoked |
| `systemctl list-units --all --type=service --no-pager --plain --no-legend` and its `--user` variant | Sandbox denied; approved host reads passed |
| `docker --version`, `docker compose version`, `ssh -V`, `tailscale version` | Passed |
| `docker ps --all --format '{{.Image}}\t{{.State}}\t{{.Ports}}'` | Sandbox denied; approved host retry also denied by host socket permissions |
| `tailscale status --json`, parsed to version/backend/TUN/online only | Sandbox denied; approved host read passed; peer names, IPs and account details not saved |
| `ss -H -lnt`, reduced to port and address scope; Python `stat` for socket/parent metadata and host `id` | Passed outside sandbox; addresses omitted |
| NVM `node --version`, `codex --version`, `codex --help`, `codex app-server --help`, with NVM bin prepended to the subprocess environment | Passed; Codex alias warning noted above |
| Selected local Codex package metadata and hook marker inspection | Passed; no credentials or full configurations collected |
| Official Herdr site, v0.9.5 README/schema/CLI source and versioned Codex notes | Reviewed; guessed Herdr documentation source paths returned 404/cache miss, so were not used as evidence |
| Repository Markdown link/anchor checks, phase checklist check, `git status --short`, `git diff --check` | Recorded in [progress](progress.md) |

Application tests, lint and type checks are skipped because no application or package scripts exist. Runtime and permission tests are deferred by Phase 0 scope. Host rollback is unnecessary; repository documentation can be reverted independently. Temporary sanitized inspection helpers/schema were kept under `/tmp`, not installed on the host.
