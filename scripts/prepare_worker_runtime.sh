#!/usr/bin/env bash
# Stage the installed native ARM64 runtime for a disposable worker proof.
# This does not install a service, create an account, or copy credentials.
set -euo pipefail

source_dir="${HOME}/.nvm/versions/node/v24.22.3/lib/node_modules/@openai/codex/node_modules/@openai/codex-linux-arm64/vendor/aarch64-unknown-linux-musl"
if [[ $(uname -m) != aarch64 || ! -x "$source_dir/bin/codex" || ! -x "$source_dir/codex-path/rg" || ! -x "$source_dir/codex-resources/bwrap" ]]; then
  echo 'The expected installed ARM64 Codex 0.172.0 runtime is unavailable.' >&2
  exit 1
fi
runtime_dir=$(mktemp -d "${TMPDIR:-/tmp}/devhq-worker-runtime.XXXXXXXX")
chmod 700 "$runtime_dir"
mkdir -p "$runtime_dir/bin" "$runtime_dir/codex-path" "$runtime_dir/codex-resources" "$runtime_dir/check-home"
cp -- "$source_dir/bin/codex" "$runtime_dir/bin/codex"
cp -- "$source_dir/codex-path/rg" "$runtime_dir/codex-path/rg"
cp -- "$source_dir/codex-resources/bwrap" "$runtime_dir/codex-resources/bwrap"
chmod 700 "$runtime_dir/bin/codex" "$runtime_dir/codex-path/rg" "$runtime_dir/codex-resources/bwrap" "$runtime_dir/check-home"
version=$(env -i HOME="$runtime_dir/check-home" PATH=/usr/bin:/bin "$runtime_dir/bin/codex" --version)
if [[ $version != 'codex-cli 0.172.0' ]]; then
  echo 'Staged Codex version does not match 0.172.0; do not use this directory.' >&2
  exit 1
fi
printf 'Staged runtime: %s\nVersion: %s\n' "$runtime_dir" "$version"
printf '%s\n' 'Only the native binary, rg and bubblewrap were copied; no authentication or configuration was copied.'
printf '%s\n' 'This is an owner-only staging directory, not an installed worker. Voice and code-mode resources are not included.'
